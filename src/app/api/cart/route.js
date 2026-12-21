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
const API_VERSION = "2025-07";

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
  lmData: metafield(namespace: "custom", key: "lm_data") { value }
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
            productType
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

/* site ka internal data (set / link / prescription file): cart metafield me, order me nahi dikhta */
const M_SETDATA = `mutation CartData($metafields: [CartMetafieldsSetInput!]!) {
  cartMetafieldsSet(metafields: $metafields) {
    metafields { key }
    userErrors { message }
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

  /* site ka internal data: cart metafield me jaata hai (order ki line me nahi) */
  const prescriberFilled = Object.values(item.prescriber || {}).some(
    (v) => text(v) !== "",
  );

  const metaFull = {
    t: type,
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

  const meta = Object.fromEntries(
    Object.entries(metaFull).filter(
      ([, v]) => v !== "" && v !== null && v !== undefined,
    ),
  );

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
        ],
      });
    });

    if (!lines.length) return { error: "Please select at least one eye." };

    return { set, type, meta, lines, contact: true, productId: item.id };
  }

  /* frames: ek line, colour / size ke saath */
  return {
    set,
    type,
    meta,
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

/* =========================================================
   SITE KA INTERNAL DATA  (cart metafield  custom.lm_data)
   { l: { lineId: setKey }, s: { setKey: meta } }
   Order ki lines me sirf prescription tak ki details jaati hain.
========================================================= */

const parseData = (cart) => {
  try {
    const raw = JSON.parse(cart?.lmData?.value || "{}") || {};
    return { l: raw.l || {}, s: raw.s || {} };
  } catch {
    return { l: {}, s: {} };
  }
};

const PATH_OF = {
  "contact-lens": "contact-lenses",
  eyeglasses: "eyeglasses",
  sunglasses: "sunglasses",
};

function typeOfLine(line) {
  if (attrMap(line).Eye) return "contact-lens";
  const kind = line.merchandise?.product?.productType || "";
  if (/sun/i.test(kind)) return "sunglasses";
  if (/eye|frame|spectacle/i.test(kind)) return "eyeglasses";
  return "item";
}

/* metafield me data na mile (purana cart / save fail) to line se andaza */
function deriveMeta(line) {
  const product = line.merchandise?.product || {};
  const attrs = attrMap(line);
  const type = typeOfLine(line);
  const title = product.title || "";
  const pack = (title.match(/\(([^)]*pack[^)]*)\)/i) || [])[1] || "";
  const upload = attrs["Prescription Method"] === "Image Upload";

  const meta = {
    t: type,
    id: numericId(product.id),
    link: product.handle && PATH_OF[type] ? `/${PATH_OF[type]}/${product.handle}` : "",
    brand: product.vendor || "",
    pack: pack.trim(),
    category:
      type === "contact-lens"
        ? "Contact Lens"
        : type === "eyeglasses"
          ? "Eyeglasses"
          : type === "sunglasses"
            ? "Sunglasses"
            : "",
  };

  if (type === "contact-lens") {
    meta.lensKind = /toric|astigmat/i.test(title)
      ? "Toric"
      : /multifocal|presbyop/i.test(title)
        ? "Multifocal"
        : "Spherical";
    if (upload) {
      meta.mode = "upload";
      meta.file = attrs["Prescription File Name"] || "";
      meta.fileUrl = attrs.Prescription || "";
    }
  }

  return meta;
}

/* purane carts: line me _set / _type / _meta attributes thi */
function legacyOf(line) {
  const attrs = attrMap(line);
  if (!attrs._set) return null;
  let meta = {};
  try {
    meta = JSON.parse(attrs._meta || "{}") || {};
  } catch {
    meta = {};
  }
  return { key: attrs._set, meta: { ...meta, t: attrs._type || "item" } };
}

/* har line ka set aur meta.
   Pehle naya assignment, phir metafield, phir purani attributes, phir andaza. */
function buildContext(cart, assigns = []) {
  const data = parseData(cart);
  const fresh = new Map(assigns);
  const setOf = new Map();
  const metaOf = new Map();
  const waiting = new Map();

  (cart?.lines?.nodes || []).forEach((line) => {
    const made = fresh.get(line.id);
    if (made) {
      setOf.set(line.id, made.set);
      if (!metaOf.has(made.set)) metaOf.set(made.set, made.meta);
      return;
    }

    const saved = data.l[line.id];
    if (saved && data.s[saved]) {
      setOf.set(line.id, saved);
      metaOf.set(saved, data.s[saved]);
      return;
    }

    const legacy = legacyOf(line);
    if (legacy) {
      setOf.set(line.id, legacy.key);
      if (!metaOf.has(legacy.key)) metaOf.set(legacy.key, legacy.meta);
      return;
    }

    /* andaza: ek hi product ki Right + Left line ek set */
    const attrs = attrMap(line);
    const productId = line.merchandise?.product?.id;

    if (attrs.Eye) {
      const side = String(attrs.Eye).startsWith("Right") ? "Right" : "Left";
      const other = side === "Right" ? "Left" : "Right";
      const open = waiting.get(`${productId}|${other}`);

      if (open) {
        waiting.delete(`${productId}|${other}`);
        setOf.set(line.id, open);
        return;
      }

      const key = `i${String(line.id).replace(/\D/g, "").slice(-12)}`;
      setOf.set(line.id, key);
      metaOf.set(key, deriveMeta(line));
      waiting.set(`${productId}|${side}`, key);
      return;
    }

    setOf.set(line.id, line.id);
    metaOf.set(line.id, deriveMeta(line));
  });

  return { setOf, metaOf };
}

const metaOfLine = (ctx, line) => ctx.metaOf.get(ctx.setOf.get(line.id)) || {};

/* cart ke saath internal data metafield me save karo (badla ho tabhi).
   Purani lines me _set / _type / _meta attributes ho to data save hone ke baad unhe line se hata do. */
async function finalizeData(cart, assigns = []) {
  if (!cart?.id) return cart;

  const ctx = buildContext(cart, assigns);
  const next = { l: {}, s: {} };

  (cart.lines?.nodes || []).forEach((line) => {
    const key = ctx.setOf.get(line.id);
    next.l[line.id] = key;
    next.s[key] = ctx.metaOf.get(key) || {};
  });

  const value = JSON.stringify(next);
  const current = cart.lmData?.value || "";
  let saved = value === current;

  if (!saved) {
    try {
      const data = await shopify(M_SETDATA, {
        metafields: [
          { ownerId: cart.id, key: "custom.lm_data", type: "json", value },
        ],
      });
      const errors = data?.cartMetafieldsSet?.userErrors || [];
      if (errors.length) {
        console.error("LM DATA SAVE FAILED:", JSON.stringify(errors));
      } else {
        saved = true;
      }
    } catch (error) {
      console.error("LM DATA SAVE FAILED:", error?.message || error);
    }
  }

  let result = { ...cart, lmData: { value } };

  /* data safe hai -> purani lines se _ wali attributes hata do */
  if (saved) {
    const dirty = (cart.lines?.nodes || []).filter((line) =>
      (line.attributes || []).some(({ key }) => String(key).startsWith("_")),
    );

    if (dirty.length) {
      try {
        const data = await shopify(M_UPDATE, {
          cartId: cart.id,
          lines: dirty.map((line) => ({
            id: line.id,
            attributes: (line.attributes || [])
              .filter(({ key }) => !String(key).startsWith("_"))
              .map(({ key, value: v }) => ({ key, value: v })),
          })),
        });
        const updated = unwrap(data.cartLinesUpdate);
        if (updated) result = { ...updated, lmData: { value } };
      } catch (error) {
        console.error("LM CLEAN OLD LINES FAILED:", error?.message || error);
      }
    }
  }

  return result;
}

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
  const ctx = buildContext(cart);

  (cart.lines?.nodes || []).forEach((line) => {
    const attrs = attrMap(line);
    const key = ctx.setOf.get(line.id) || line.id;

    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ line, attrs });
  });

  const items = [];

  groups.forEach((rows, key) => {
    const { line, attrs } = rows[0];
    const merch = line.merchandise || {};
    const product = merch.product || {};
    const meta = ctx.metaOf.get(key) || {};

    const price = Number(line.cost?.amountPerQuantity?.amount || 0);
    const compare = Number(line.cost?.compareAtAmountPerQuantity?.amount || 0);

    const base = {
      key,
      id: meta.id ?? numericId(product.id),
      variantId: merch.id,
      productType: meta.t || "item",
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
async function reconcile(guestId, out = { assigns: [] }) {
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

    const guestCtx = buildContext(guest);
    const guestLines = (guest?.lines?.nodes || []).filter(
      (line) => line.merchandise?.id,
    );

    const lines = guestLines.map((line) => ({
      merchandiseId: line.merchandise.id,
      quantity: line.quantity,
      attributes: (line.attributes || [])
        .filter(({ key }) => !String(key).startsWith("_"))
        .map(({ key, value }) => ({ key, value })),
    }));

    if (lines.length) {
      const before = new Set((saved.lines?.nodes || []).map((l) => l.id));
      const data = await shopify(M_ADD, { cartId: saved.id, lines });
      merged = unwrap(data.cartLinesAdd);

      /* nayi lines guest ki lines ke order me aati hain -> unke set yaad rakho */
      const added = (merged?.lines?.nodes || []).filter((l) => !before.has(l.id));
      if (added.length === guestLines.length) {
        added.forEach((line, i) => {
          const g = guestLines[i];
          const key = guestCtx.setOf.get(g.id);
          out.assigns.push([
            line.id,
            { set: key, meta: guestCtx.metaOf.get(key) || {} },
          ]);
        });
      }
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

const linesOfSet = (cart, key) => {
  const ctx = buildContext(cart);
  return (cart?.lines?.nodes || []).filter(
    (line) => ctx.setOf.get(line.id) === key,
  );
};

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
    return {
      cart,
      addedKey: built.set,
      assigns: (cart?.lines?.nodes || []).map((l) => [
        l.id,
        { set: built.set, meta: built.meta },
      ]),
    };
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

    /* cart ke lines ko set ke hisaab se group karo */
    const ctx = buildContext(cart);
    const sets = new Map();
    cart.lines.nodes.forEach((line) => {
      const attrs = attrMap(line);
      const lineMeta = metaOfLine(ctx, line);
      if (lineMeta.t !== built.type || !attrs.Eye) return;
      if (String(lineMeta.id) !== String(built.productId)) return;
      const k = ctx.setOf.get(line.id) || line.id;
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
    const ctxFrames = buildContext(cart);
    const same = cart.lines.nodes.find(
      (line) =>
        line.merchandise?.id === built.lines[0].merchandiseId &&
        metaOfLine(ctxFrames, line).t === built.type &&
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
        addedKey: ctxFrames.setOf.get(same.id) || same.id,
      };
    }
  }

  const before = new Set(cart.lines.nodes.map((l) => l.id));
  const data = await shopify(M_ADD, { cartId: cart.id, lines: built.lines });
  const updated = unwrap(data.cartLinesAdd);

  return {
    cart: updated,
    addedKey: built.set,
    assigns: (updated?.lines?.nodes || [])
      .filter((l) => !before.has(l.id))
      .map((l) => [l.id, { set: built.set, meta: built.meta }]),
  };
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
    const out = { assigns: [] };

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
        cart = loggedIn ? await reconcile(cartId, out) : await loadCart(cartId);
      } catch (error) {
        if (loggedIn && !error.user) {
          console.error("Cart login sync error:", error);
          cart = await loadCart(cartId);
        } else {
          throw error;
        }
      }
      result = { cart, assigns: out.assigns };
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

    /* site ka internal data cart metafield me save (order me nahi dikhta) */
    if (action !== "clear" && result.cart?.id) {
      result.cart = await finalizeData(result.cart, result.assigns || []);
    }

    /* login hai to cart ko customer se jodo (get par bhi, purane carts ke liye) */
    if (loggedIn && action !== "clear" && result.cart?.id) {
      const withData = result.cart;
      result.cart = await attachBuyer(result.cart);
      if (result.cart && !result.cart.lmData?.value && withData?.lmData) {
        result.cart = { ...result.cart, lmData: withData.lmData };
      }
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