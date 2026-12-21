import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  getAccessToken,
  readCustomerMeta,
  writeCustomerMeta,
} from "@/lib/customer-api";

export const dynamic = "force-dynamic";

/* =========================================================
   LensMartIndia cart  ->  Shopify Cart (Storefront API)

   Cart ID browser me httpOnly cookie "lm_cart" me rehti hai.
   Browser ko cart "items" ki form me wapas milta hai (purane
   localStorage wale shape jaisa), taaki UI same rahe.

   POST /api/cart   body: { action, ... }
     get
     add     { item }
     update  { key, side, quantity }   side: "right" | "left" | "all"
     remove  { key }
========================================================= */

const COOKIE = "lm_cart";
const BUYER = "lm_cart_buyer"; /* kaunsa cart ID customer se jud chuka */
const SYNCED = "lm_cart_synced"; /* kaunsa cart ID customer metafield me save ho chuka */
const API_VERSION = "2025-01";

const env = (name) => String(process.env[name] || "").trim();
const text = (v) => String(v ?? "").trim();

const STOREFRONT_URL = () =>
  `https://${env("SHOPIFY_STORE_DOMAIN")}/api/${API_VERSION}/graphql.json`;

/* ---------- Shopify call ---------- */

async function shopify(query, variables) {
  const res = await fetch(STOREFRONT_URL(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": env("SHOPIFY_STOREFRONT_TOKEN"),
    },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });

  const json = await res.json();

  if (json?.errors?.length) {
    const error = new Error(json.errors[0].message || "Shopify error");
    error.detail = JSON.stringify(json.errors).slice(0, 400);
    throw error;
  }

  return json.data;
}

/* ---------- GraphQL ---------- */

const CART_FIELDS = `
  id
  checkoutUrl
  totalQuantity
  discountCodes { code applicable }
  discountAllocations { discountedAmount { amount } }
  cost {
    subtotalAmount { amount }
    totalAmount { amount }
  }
  lines(first: 100) {
    nodes {
      id
      quantity
      attributes { key value }
      discountAllocations { discountedAmount { amount } }
      cost {
        amountPerQuantity { amount }
        compareAtAmountPerQuantity { amount }
      }
      merchandise {
        ... on ProductVariant {
          id
          title
          selectedOptions { name value }
          image { url }
          product {
            id
            title
            handle
            vendor
            featuredImage { url }
          }
        }
      }
    }
  }
`;

const Q_CART = `query Cart($id: ID!) { cart(id: $id) { ${CART_FIELDS} } }`;

/* variant ka SKU aur options (colour wagairah) - add karte waqt order me dikhane ke liye */
const Q_VARIANT = `query Variant($id: ID!) {
  node(id: $id) {
    ... on ProductVariant {
      sku
      selectedOptions { name value }
      product {
        variants(first: 100) {
          nodes {
            id
            selectedOptions { name value }
          }
        }
      }
    }
  }
}`;

async function variantInfo(id) {
  if (!id) return {};
  try {
    const data = await shopify(Q_VARIANT, { id });
    return data?.node || {};
  } catch {
    return {};
  }
}

const M_CREATE = `mutation CartCreate($input: CartInput!) {
  cartCreate(input: $input) { cart { ${CART_FIELDS} } userErrors { message } warnings { code message } }
}`;

const M_ADD = `mutation CartAdd($cartId: ID!, $lines: [CartLineInput!]!) {
  cartLinesAdd(cartId: $cartId, lines: $lines) { cart { ${CART_FIELDS} } userErrors { message } warnings { code message } }
}`;

const M_UPDATE = `mutation CartUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
  cartLinesUpdate(cartId: $cartId, lines: $lines) { cart { ${CART_FIELDS} } userErrors { message } warnings { code message } }
}`;

const M_REMOVE = `mutation CartRemove($cartId: ID!, $lineIds: [ID!]!) {
  cartLinesRemove(cartId: $cartId, lineIds: $lineIds) { cart { ${CART_FIELDS} } userErrors { message } }
}`;

/* coupon code lagao / hatao (khali list = hata do) */
const M_DISCOUNT = `mutation CartDiscount($cartId: ID!, $discountCodes: [String!]!) {
  cartDiscountCodesUpdate(cartId: $cartId, discountCodes: $discountCodes) {
    cart { ${CART_FIELDS} }
    userErrors { message }
    warnings { code message }
  }
}`;

/* login customer ko cart se jodo (checkout par email pehle se bhara aata hai,
   aur abandoned checkout customer ke naam se Shopify me dikhta hai) */
const M_BUYER = `mutation CartBuyer($cartId: ID!, $buyerIdentity: CartBuyerIdentityInput!) {
  cartBuyerIdentityUpdate(cartId: $cartId, buyerIdentity: $buyerIdentity) {
    cart { ${CART_FIELDS} }
    userErrors { message }
  }
}`;

/* userErrors ho to throw karo */
function unwrap(result) {
  /* DEBUG: Shopify ne line badli ho to wajah terminal me dikhegi */
  if (result?.warnings?.length) {
    console.warn("CART WARNINGS:", JSON.stringify(result.warnings));
  }

  const errors = result?.userErrors || [];
  if (errors.length) {
    const error = new Error(errors[0].message || "Could not update cart.");
    error.user = true;
    throw error;
  }
  return result?.cart || null;
}

/* ---------- attributes helpers ---------- */

const attrMap = (line) => {
  const map = {};
  (line.attributes || []).forEach(({ key, value }) => {
    map[key] = value;
  });
  return map;
};

/* visible attributes (checkout par dikhte hain); khali values skip */
const visible = (pairs) =>
  pairs
    .filter(([, value]) => text(value) !== "")
    .map(([key, value]) => ({ key, value: text(value) }));

const prescriberText = (p = {}) =>
  [p.doctorName, p.clinicName, p.city, p.phone]
    .map(text)
    .filter(Boolean)
    .join(", ");

const newSetId = () =>
  `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const clampQty = (value) =>
  Math.min(99, Math.max(1, parseInt(value, 10) || 1));

/* browser kabhi "quantity", kabhi "boxes" (ya qty) naam se bhejta hai */
const boxesOf = (eye) =>
  eye?.quantity ?? eye?.boxes ?? eye?.qty ?? eye?.boxCount ?? eye?.count;

/* =========================================================
   BROWSER ITEM  ->  Shopify cart lines
========================================================= */

/* Contact lens: Right (OD) ki line Right variant se, Left (OS) ki line Left variant se.
   Product me "Eye" option (Right / Left) na ho to wahi variant chalta hai. */
function variantForEye(info, fallbackId, side) {
  const opts = info?.selectedOptions || [];
  const eyeOpt = opts.find((o) => /^(eye|side)$/i.test(o.name || ""));
  if (!eyeOpt) return fallbackId;

  const want = side === "Right" ? /right|\bod\b/i : /left|\bos\b/i;
  const others = opts.filter((o) => o !== eyeOpt);

  const found = (info?.product?.variants?.nodes || []).find((v) => {
    const eye = (v.selectedOptions || []).find((o) => o.name === eyeOpt.name);
    if (!eye || !want.test(eye.value || "")) return false;
    return others.every((o) =>
      (v.selectedOptions || []).some((x) => x.name === o.name && x.value === o.value),
    );
  });

  return found?.id || fallbackId;
}

function linesFor(item, info = {}) {
  const name = item?.name || "This product";

  if (item?.selectedLens) {
    return {
      error: `${name}: lens options are not available at checkout yet. Please add the frame without a lens option.`,
    };
  }

  const variantId = text(item?.variantId);
  if (!variantId) {
    return {
      error: `${name} cannot be added right now (variant missing). Please refresh the page and try again.`,
    };
  }

  const set = newSetId();
  const type = text(item.productType) || "item";

  /* colour: frames "selectedColor" bhejte hain, contact lens page "color" */
  const optionColour = (info.selectedOptions || []).find((o) =>
    /colou?r/i.test(o.name || ""),
  )?.value;
  const colour = text(item.selectedColor || item.color || optionColour);
  const sku = text(info.sku);

  /* hidden data: cart page ko dobara banane ke kaam aata hai */
  const prescriberFilled = Object.values(item.prescriber || {}).some(
    (v) => text(v) !== "",
  );

  /* sirf site ke kaam ka data (customer / order me nahi dikhta, khaali fields hat jaati hain).
     Colour, size, power wagairah visible fields se hi padhe jaate hain. */
  const metaFull = {
    id: item.id,
    link: item.link || "",
    brand: item.brand || "",
    manufacturer: item.manufacturer || "",
    category: item.category || "",
    type: item.type || "",
    pack: item.pack || "",
    lensKind: item.lensKind || "",
    mode: item.prescriptionMode === "upload" ? "upload" : "",
    file: item.prescriptionFileName || "",
    fileUrl: item.prescriptionFileUrl || item.prescriptionUrl || "",
    prescriber: prescriberFilled ? item.prescriber : null,
  };

  /* khali values hata do */
  const meta = JSON.stringify(
    Object.fromEntries(
      Object.entries(metaFull).filter(
        ([, v]) => v !== "" && v !== null && v !== undefined,
      ),
    ),
  );

  const hidden = [
    { key: "_set", value: set },
    { key: "_type", value: type },
    { key: "_meta", value: meta },
  ];

  /* contact lens: har aankh ki alag line */
  if (item.rightEye || item.leftEye) {
    const manual = item.prescriptionMode !== "upload";
    const prescriber = prescriberText(item.prescriber);
    const lines = [];

    [
      ["Right (OD)", item.rightEye],
      ["Left (OS)", item.leftEye],
    ].forEach(([label, eye]) => {
      if (!eye?.selected) return;

      lines.push({
        merchandiseId: variantForEye(
          info,
          variantId,
          label.startsWith("Right") ? "Right" : "Left",
        ),
        quantity: clampQty(boxesOf(eye)),
        attributes: [
          ...visible([
            ["Eye", label],
            ["Colour", colour],
            ["Power", manual ? eye.power : ""],
            ["CYL", manual ? eye.cyl : ""],
            ["Axis", manual ? eye.axis : ""],
            ["Add", manual ? eye.addPower : ""],
            ["BC", manual ? eye.bc : ""],
            ["DIA", manual ? eye.dia : ""],
            ["Prescription Method", manual ? "Manual Entry" : "Image Upload"],
            ["Prescription", manual ? "" : item.prescriptionFileUrl || item.prescriptionUrl],
            ["Prescription File Name", manual ? "" : item.prescriptionFileName],
            ["Prescriber", prescriber],
          ]),
          ...hidden,
        ],
      });
    });

    if (!lines.length) return { error: "Please select at least one eye." };

    return { set, type, lines, contact: true, productId: item.id };
  }

  /* frames: ek line, colour / size ke saath */
  return {
    set,
    type,
    lines: [
      {
        merchandiseId: variantId,
        quantity: clampQty(item.quantity),
        attributes: [
          ...visible([
            ["Colour", colour],
            ["Size", item.selectedSize],
            ["SKU", sku],
          ]),
          ...hidden,
        ],
      },
    ],
  };
}

/* =========================================================
   SHOPIFY cart  ->  browser items (purane shape jaise)
========================================================= */

const numericId = (gid) => {
  const match = String(gid || "").match(/(\d+)$/);
  return match ? Number(match[1]) : gid;
};

const readMeta = (attrs) => {
  try {
    return JSON.parse(attrs._meta || "{}") || {};
  } catch {
    return {};
  }
};

function mapCart(cart) {
  if (!cart) {
    return {
      items: [],
      checkoutUrl: "",
      totalQuantity: 0,
      discountCodes: [],
      cost: { subtotal: 0, total: 0, discount: 0 },
    };
  }

  const groups = new Map();

  (cart.lines?.nodes || []).forEach((line) => {
    const attrs = attrMap(line);
    const key = attrs._set || line.id;

    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ line, attrs });
  });

  const items = [];

  groups.forEach((rows, key) => {
    const { line, attrs } = rows[0];
    const merch = line.merchandise || {};
    const product = merch.product || {};
    const meta = readMeta(attrs);

    const price = Number(line.cost?.amountPerQuantity?.amount || 0);
    const compare = Number(line.cost?.compareAtAmountPerQuantity?.amount || 0);

    const base = {
      key,
      id: meta.id ?? numericId(product.id),
      variantId: merch.id,
      productType: attrs._type || "item",
      name: product.title || "",
      brand: meta.brand || attrs.Brand || product.vendor || "",
      manufacturer: meta.manufacturer || "",
      category: meta.category || attrs.Category || "",
      type: meta.type || attrs["Lens type"] || "",
      pack: meta.pack || attrs.Pack || "",
      lensKind: meta.lensKind || attrs["Lens type"] || "",
      image: merch.image?.url || product.featuredImage?.url || "",
      price,
      oldPrice: compare > price ? compare : null,
      link: meta.link || (product.handle ? `/${product.handle}` : ""),
      lineIds: rows.map((row) => row.line.id),
    };

    /* colour: pehle saved value, warna variant ka Color option (purane cart items ke liye) */
    const optionColour = (merch.selectedOptions || []).find((o) =>
      /colou?r/i.test(o.name || ""),
    )?.value;
    const colour = text(meta.color || attrs.Colour || optionColour);

    const isContact = rows.some(({ attrs: a }) => a.Eye);

    if (isContact) {
      const eyeOf = (prefix) => {
        const row = rows.find(({ attrs: a }) =>
          String(a.Eye || "").startsWith(prefix),
        );
        if (!row) {
          return {
            selected: false,
            quantity: 0,
            boxes: 0,
            power: "",
            bc: "",
            dia: "",
            cyl: "",
            axis: "",
            addPower: "",
          };
        }

        const a = row.attrs;
        return {
          selected: true,
          quantity: row.line.quantity,
          boxes: row.line.quantity,
          power: a.Power || "",
          bc: a.BC || "",
          dia: a.DIA || "",
          cyl: a.CYL || "",
          axis: a.Axis || "",
          addPower: a.Add || "",
        };
      };

      const rightEye = eyeOf("Right");
      const leftEye = eyeOf("Left");

      items.push({
        ...base,
        color: colour,
        selectedColor: colour,
        rightEye,
        leftEye,
        prescriber: meta.prescriber || {},
        prescriptionMode: meta.mode || "manual",
        prescriptionFileName: meta.file || "",
        prescriptionFileUrl: meta.fileUrl || "",
        quantity:
          (rightEye.selected ? rightEye.quantity : 0) +
          (leftEye.selected ? leftEye.quantity : 0),
        boxes:
          (rightEye.selected ? rightEye.quantity : 0) +
          (leftEye.selected ? leftEye.quantity : 0),
      });
      return;
    }

    items.push({
      ...base,
      color: colour,
      selectedColor: colour,
      selectedSize: meta.size || attrs.Size || "",
      selectedLens: null,
      quantity: line.quantity,
    });
  });

  const subtotal = Number(cart.cost?.subtotalAmount?.amount || 0);
  const total = Number(cart.cost?.totalAmount?.amount || 0);

  /* coupon ka discount: Shopify kabhi cart level par, kabhi line level par
     batata hai (aur kabhi total me ghata deta hai). Jo sabse bada mile wahi. */
  const sumOf = (list) =>
    (list || []).reduce(
      (sum, a) => sum + Number(a?.discountedAmount?.amount || 0),
      0,
    );

  const cartLevel = sumOf(cart.discountAllocations);
  const lineLevel = (cart.lines?.nodes || []).reduce(
    (sum, line) => sum + sumOf(line.discountAllocations),
    0,
  );
  const fromTotals = Math.max(0, subtotal - total);
  const couponAmount = Math.max(cartLevel, lineLevel, fromTotals);

  return {
    items,
    checkoutUrl: cart.checkoutUrl || "",
    totalQuantity: cart.totalQuantity || 0,
    discountCodes: (cart.discountCodes || []).map((d) => ({
      code: d.code,
      applicable: Boolean(d.applicable),
    })),
    cost: {
      subtotal,
      total,
      discount: couponAmount,
    },
  };
}

/* =========================================================
   COOKIE
========================================================= */

async function readCartId() {
  const store = await cookies();
  return store.get(COOKIE)?.value || "";
}

async function saveCartId(id) {
  const store = await cookies();
  store.set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

async function clearCartId() {
  const store = await cookies();
  store.delete(COOKIE);
}

/* cart load; expire/invalid ho to cookie saaf */
async function loadCart(id, clearOnMissing = true) {
  if (!id) return null;

  const data = await shopify(Q_CART, { id });
  if (!data?.cart) {
    if (clearOnMissing) await clearCartId();
    return null;
  }
  return data.cart;
}

/* =========================================================
   LOGIN SYNC — cart ID customer metafield (custom.cart_id) me
========================================================= */

async function markSynced(id) {
  const store = await cookies();
  store.set(SYNCED, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

const saveSavedCartId = (ownerId, id) =>
  writeCustomerMeta(ownerId, "cart_id", "single_line_text_field", id);

/* login par purana saved cart wapas aaye to usme laga purana coupon hata do
   (customer ko coupon dobara khud lagana hoga) */
async function clearDiscounts(cart) {
  if (!cart?.id || !(cart.discountCodes || []).length) return cart;

  try {
    const data = await shopify(M_DISCOUNT, { cartId: cart.id, discountCodes: [] });
    return unwrap(data.cartDiscountCodesUpdate) || cart;
  } catch (error) {
    console.error("Clear old coupon failed:", error?.message || error);
    return cart;
  }
}

/* get par: login hai to saved cart + guest cart ko jodo */
async function reconcile(guestId) {
  const meta = await readCustomerMeta();

  /* customer API na chale to cart ko normal chalne do */
  if (meta.error) return loadCart(guestId);

  const savedId = meta.cartId;

  if (!guestId && !savedId) return null;

  if (savedId && savedId === guestId) {
    await markSynced(guestId);
    return loadCart(guestId);
  }

  /* sirf guest cart hai -> customer ke naam save */
  if (!savedId) {
    const cart = await loadCart(guestId);
    if (cart) {
      await saveSavedCartId(meta.id, cart.id);
      await markSynced(cart.id);
    }
    return cart;
  }

  const saved = await loadCart(savedId, false);

  /* purana saved cart expire ho gaya */
  if (!saved) {
    const guest = guestId ? await loadCart(guestId) : null;
    if (guest) {
      await saveSavedCartId(meta.id, guest.id);
      await markSynced(guest.id);
    }
    return guest;
  }

  /* dono hain -> guest ke products saved cart me daalo */
  let merged = null;

  if (guestId && guestId !== savedId) {
    const guest = await loadCart(guestId, false);

    const lines = (guest?.lines?.nodes || [])
      .map((line) => ({
        merchandiseId: line.merchandise?.id,
        quantity: line.quantity,
        attributes: (line.attributes || []).map(({ key, value }) => ({ key, value })),
      }))
      .filter((line) => line.merchandiseId);

    if (lines.length) {
      const data = await shopify(M_ADD, { cartId: saved.id, lines });
      merged = unwrap(data.cartLinesAdd);
    }
  }

  await saveCartId(saved.id);
  await markSynced(saved.id);

  return clearDiscounts(merged || saved);
}

/* mutation ke baad: naya cart ID customer ke naam save karo */
async function syncSavedCart(id) {
  const store = await cookies();
  if (!id || store.get(SYNCED)?.value === id) return;

  const meta = await readCustomerMeta();
  if (meta.error) return;

  if (meta.cartId !== id) await saveSavedCartId(meta.id, id);
  await markSynced(id);
}

/* login hai to cart ko customer se jodo (har cart ke liye sirf ek baar).
   Fail ho to cart normal chalta rahe, bas log me error dikhta hai. */
async function attachBuyer(cart) {
  if (!cart?.id) return cart;

  const store = await cookies();
  if (store.get(BUYER)?.value === cart.id) return cart;

  const token = await getAccessToken();
  if (!token) return cart;

  try {
    const data = await shopify(M_BUYER, {
      cartId: cart.id,
      buyerIdentity: { customerAccessToken: token },
    });
    const updated = unwrap(data.cartBuyerIdentityUpdate);

    store.set(BUYER, cart.id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return updated || cart;
  } catch (error) {
    console.error("Cart buyer identity error:", error?.message || error);
    return cart;
  }
}

/* _set na ho (aisi line) to line ka apna id hi key hai (mapCart bhi yahi key deta hai) */
const linesOfSet = (cart, key) =>
  (cart?.lines?.nodes || []).filter(
    (line) => (attrMap(line)._set || line.id) === key,
  );

/* =========================================================
   ACTIONS
========================================================= */

async function actionAdd(cartId, item) {
  const info = await variantInfo(text(item?.variantId));
  const built = linesFor(item, info);
  if (built.error) {
    const error = new Error(built.error);
    error.user = true;
    throw error;
  }

  let cart = await loadCart(cartId);

  /* cart hai hi nahi -> naya banao */
  if (!cart) {
    const data = await shopify(M_CREATE, { input: { lines: built.lines } });
    cart = unwrap(data.cartCreate);
    if (cart?.id) await saveCartId(cart.id);
    return { cart, addedKey: built.set };
  }

  /* contact lens: alag power = alag product (replace nahi hota).
     bilkul same power/BC/DIA/eye wala set pehle se ho to usi ke boxes badhao */
  if (built.contact) {
    const sig = (rows) =>
      rows
        .map((row) => {
          const a = row.attrs;
          return [
            row.merchandiseId,
            a.Eye, a.Power, a.CYL, a.Axis, a.Add, a.BC, a.DIA,
            a.Prescription,
          ]
            .map((v) => text(v))
            .join("|");
        })
        .sort()
        .join("##");

    const newSig = sig(
      built.lines.map((line) => {
        const a = {};
        line.attributes.forEach(({ key, value }) => (a[key] = value));
        return { merchandiseId: line.merchandiseId, attrs: a };
      }),
    );

    /* cart ke lines ko _set ke hisaab se group karo */
    const sets = new Map();
    cart.lines.nodes.forEach((line) => {
      const attrs = attrMap(line);
      if (attrs._type !== built.type || !attrs.Eye) return;
      if (String(readMeta(attrs).id) !== String(built.productId)) return;
      const k = attrs._set || line.id;
      if (!sets.has(k)) sets.set(k, []);
      sets.get(k).push({ line, attrs, merchandiseId: line.merchandise?.id });
    });

    for (const [setKey, rows] of sets) {
      if (sig(rows) !== newSig) continue;

      /* same set mila -> har aankh ki boxes jodo */
      const updates = rows
        .map((row) => {
          const eye = String(row.attrs.Eye).startsWith("Right") ? "Right" : "Left";
          const add = built.lines.find((l) =>
            l.attributes.some((x) => x.key === "Eye" && x.value.startsWith(eye)),
          );
          return {
            id: row.line.id,
            quantity: Math.min(99, row.line.quantity + (add?.quantity || 0)),
          };
        });

      const data = await shopify(M_UPDATE, { cartId: cart.id, lines: updates });
      return { cart: unwrap(data.cartLinesUpdate), addedKey: setKey };
    }
  } else {
    /* frames: same variant pehle se cart me ho to quantity badhao */
    const same = cart.lines.nodes.find(
      (line) =>
        line.merchandise?.id === built.lines[0].merchandiseId &&
        attrMap(line)._type === built.type &&
        !attrMap(line).Eye,
    );

    if (same) {
      const data = await shopify(M_UPDATE, {
        cartId: cart.id,
        lines: [
          {
            id: same.id,
            quantity: Math.min(99, same.quantity + built.lines[0].quantity),
          },
        ],
      });

      return {
        cart: unwrap(data.cartLinesUpdate),
        addedKey: attrMap(same)._set || same.id,
      };
    }
  }

  const data = await shopify(M_ADD, { cartId: cart.id, lines: built.lines });
  return { cart: unwrap(data.cartLinesAdd), addedKey: built.set };
}

async function actionUpdate(cartId, { key, side, quantity }) {
  const cart = await loadCart(cartId);
  if (!cart) return { cart: null };

  const lines = linesOfSet(cart, key);
  let target = null;

  if (side === "right" || side === "left") {
    const prefix = side === "right" ? "Right" : "Left";
    target = lines.find((line) => String(attrMap(line).Eye || "").startsWith(prefix));
  } else {
    target = lines[0];
  }

  if (!target) return { cart };

  const qty = parseInt(quantity, 10) || 0;

  if (qty < 1) {
    const data = await shopify(M_REMOVE, { cartId: cart.id, lineIds: [target.id] });
    return { cart: unwrap(data.cartLinesRemove) };
  }

  const data = await shopify(M_UPDATE, {
    cartId: cart.id,
    lines: [{ id: target.id, quantity: clampQty(qty) }],
  });

  return { cart: unwrap(data.cartLinesUpdate) };
}

/* coupon: code = "" ya khali -> hata do. Galat code ho to hata ke error do */
async function actionDiscount(cartId, { code }) {
  const cart = await loadCart(cartId);
  if (!cart) {
    const error = new Error("Your cart is empty.");
    error.user = true;
    throw error;
  }

  const wanted = text(code).toUpperCase();

  /* hatana */
  if (!wanted) {
    const data = await shopify(M_DISCOUNT, { cartId: cart.id, discountCodes: [] });
    return { cart: unwrap(data.cartDiscountCodesUpdate) };
  }

  const data = await shopify(M_DISCOUNT, { cartId: cart.id, discountCodes: [wanted] });
  const updated = unwrap(data.cartDiscountCodesUpdate);

  const applied = (updated?.discountCodes || []).find(
    (d) => d.code.toUpperCase() === wanted,
  );

  if (!applied || !applied.applicable) {
    /* lagne layak nahi -> hata do, user ko batao */
    await shopify(M_DISCOUNT, { cartId: cart.id, discountCodes: [] });
    const error = new Error(
      "This coupon code is not valid or does not apply to your cart.",
    );
    error.user = true;
    throw error;
  }

  return { cart: updated };
}

async function actionRemove(cartId, { key }) {
  const cart = await loadCart(cartId);
  if (!cart) return { cart: null };

  const lineIds = linesOfSet(cart, key).map((line) => line.id);
  if (!lineIds.length) return { cart };

  const data = await shopify(M_REMOVE, { cartId: cart.id, lineIds });
  return { cart: unwrap(data.cartLinesRemove) };
}

/* =========================================================
   HANDLER
========================================================= */

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  const action = text(body?.action);

  try {
    const cartId = await readCartId();
    const loggedIn = Boolean(await getAccessToken());
    let result;

    if (action === "clear") {
      /* logout ke baad is browser se cart hatao (Shopify cart delete nahi hota) */
      const store = await cookies();
      store.delete(COOKIE);
      store.delete(SYNCED);
      store.delete(BUYER);
      result = { cart: null };
    } else if (action === "get") {
      let cart;
      try {
        cart = loggedIn ? await reconcile(cartId) : await loadCart(cartId);
      } catch (error) {
        if (loggedIn && !error.user) {
          console.error("Cart login sync error:", error);
          cart = await loadCart(cartId);
        } else {
          throw error;
        }
      }
      result = { cart };
    } else if (action === "add") {
      result = await actionAdd(cartId, body.item);
    } else if (action === "update") {
      result = await actionUpdate(cartId, body);
    } else if (action === "remove") {
      result = await actionRemove(cartId, body);
    } else if (action === "discount") {
      result = await actionDiscount(cartId, body);
    } else {
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }

    /* login hai to cart ko customer se jodo (get par bhi, purane carts ke liye) */
    if (loggedIn && action !== "clear" && result.cart?.id) {
      result.cart = await attachBuyer(result.cart);
    }

    /* add/update/remove ke baad cart ID customer ke naam save */
    if (loggedIn && action !== "get" && action !== "clear" && result.cart?.id) {
      try {
        await syncSavedCart(result.cart.id);
      } catch (error) {
        console.error("Cart save-to-customer error:", error);
      }
    }

    return NextResponse.json({
      ...mapCart(result.cart),
      addedKey: result.addedKey || "",
      loggedIn,
    });
  } catch (error) {
    const friendly = error.user
      ? error.message
      : "Cart is not working right now. Please try again.";

    /* local testing me asli wajah dikhao */
    const message =
      process.env.NODE_ENV === "production" || error.user
        ? friendly
        : `${friendly} [${error.detail || String(error).slice(0, 300)}]`;

    return NextResponse.json({ error: message }, { status: error.user ? 400 : 502 });
  }
}