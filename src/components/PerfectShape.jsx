import PerfectShapeClient from "./PerfectShapeClient";
import {
  getEyeglassesProducts,
  getSunglassesProducts,
} from "@/lib/shopify-products";

/* ==========================================================
   Perfect Shape section
   1) Pehle Shopify metaobject se shapes (eyeglasses_shape / sunglasses_shape)
   2) Agar metaobject se kuch na mile to purana tareeka (products se) - fallback
========================================================== */

export const revalidate = 120;

const SHAPE_ORDER = ["Rectangle", "Cat-Eye", "Aviator", "Geometric", "Round", "Oval", "Square"];

const keyOf = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const slugOf = (t) =>
  String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/* "Cat Eye Eyeglasses" -> "Cat Eye", "Square-Sunglasses" -> "Square" */
const cleanName = (text, category) => {
  const word = category === "eyeglasses" ? "eyeglasses|glasses" : "sunglasses|glasses";
  return String(text || "")
    .replace(new RegExp(`[\\s\\-_]*(${word})\\s*$`, "i"), "")
    .trim();
};

const smallImage = (url) => {
  const src = String(url || "").trim();
  if (!src) return "";
  if (!/cdn\.shopify\.com/.test(src)) return src;
  return `${src}${src.includes("?") ? "&" : "?"}width=600`;
};

const titleFromHandle = (h) =>
  String(h || "").replace(/-+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();

/* ---------- Shopify metaobject fetch ---------- */

const QUERY = `
  query PerfectShape($type: String!) {
    metaobjects(type: $type, first: 1) {
      nodes {
        fields {
          key
          type
          references(first: 50) {
            nodes {
              __typename
              ... on Metaobject {
                handle
                fields {
                  key
                  type
                  value
                  reference {
                    __typename
                    ... on MediaImage { image { url } }
                    ... on Collection { handle title image { url } }
                  }
                }
              }
              ... on Collection { handle title image { url } }
              ... on Product { handle title featuredImage { url } }
              ... on MediaImage { image { url } }
            }
          }
        }
      }
    }
  }
`;

async function fetchShapeNodes(type) {
  const domain = process.env.SHOPIFY_STORE_DOMAIN;
  const token = process.env.SHOPIFY_STOREFRONT_TOKEN;
  if (!domain || !token) return [];

  const res = await fetch(`https://${domain}/api/2025-01/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": token,
    },
    body: JSON.stringify({ query: QUERY, variables: { type } }),
    next: { revalidate: 120 },
  });

  const json = await res.json();
  const fields = json?.data?.metaobjects?.nodes?.[0]?.fields || [];
  const list = fields.find((f) => f.references?.nodes?.length);
  return list?.references?.nodes || [];
}

/* ek node (metaobject / collection / product) ko {name,image,link} me badlo */
function normalizeNode(node, category) {
  let rawName = "";
  let image = "";
  let customLink = "";

  if (node.__typename === "Metaobject") {
    const fields = node.fields || [];

    for (const f of fields) {
      const k = String(f.key).toLowerCase();
      const v = String(f.value || "").trim();

      if (!rawName && /^(name|title|label|shape|shape_name)$/.test(k) && v) rawName = v;

      if (!image) {
        const ref = f.reference;
        const url = ref?.image?.url;
        if (url) image = url;
        else if (/^https?:\/\//.test(v) && /(jpe?g|png|webp|avif)/i.test(v)) image = v;
      }

      if (!customLink && /link|url|path/.test(k) && v.startsWith("/")) customLink = v;
    }

    if (!rawName) {
      const firstText = fields.find(
        (f) => /text/.test(f.type || "") && String(f.value || "").trim()
      );
      rawName = firstText ? String(firstText.value).trim() : titleFromHandle(node.handle);
    }
  } else if (node.__typename === "Collection") {
    rawName = node.title;
    image = node.image?.url || "";
  } else if (node.__typename === "Product") {
    rawName = node.title;
    image = node.featuredImage?.url || "";
  }

  const name = cleanName(rawName, category) || rawName;
  if (!name || !image) return null;

  const slug = slugOf(name);

  return {
    id: `${category}-${slug}`,
    name: name.toUpperCase(),
    slug,
    image: smallImage(image),
    productName: rawName,
    brand: "",
    link: customLink || `/collections/${slug}-${category}`,
  };
}

async function shapesFromMetaobject(category) {
  try {
    const nodes = await fetchShapeNodes(`${category}_shape`);
    const seen = new Set();
    return nodes
      .map((n) => normalizeNode(n, category))
      .filter((s) => {
        if (!s || seen.has(s.slug)) return false;
        seen.add(s.slug);
        return true;
      });
  } catch (err) {
    console.error(`PerfectShape metaobject error (${category}):`, err);
    return [];
  }
}

/* ---------- Purana tareeka (fallback) ---------- */

const buildShapesFromProducts = (products, category) => {
  const withImage = products.filter((item) => item.shape && item.image);
  const names = [];

  SHAPE_ORDER.forEach((name) => {
    if (withImage.some((item) => keyOf(item.shape) === keyOf(name))) names.push(name);
  });
  withImage.forEach((item) => {
    if (!names.some((name) => keyOf(name) === keyOf(item.shape))) names.push(item.shape.trim());
  });

  return names.map((name) => {
    const product = withImage.find((item) => keyOf(item.shape) === keyOf(name));
    const slug = slugOf(name);
    return {
      id: product.id,
      name: name.toUpperCase(),
      slug,
      image: smallImage(product.image),
      productName: product.name,
      brand: product.brand,
      link: `/collections/${slug}-${category}`,
    };
  });
};

export default async function PerfectShape() {
  const [eyeMeta, sunMeta] = await Promise.all([
    shapesFromMetaobject("eyeglasses"),
    shapesFromMetaobject("sunglasses"),
  ]);

  let eyeglasses = eyeMeta;
  let sunglasses = sunMeta;

  if (!eyeglasses.length) {
    const products = await getEyeglassesProducts().catch(() => []);
    eyeglasses = buildShapesFromProducts(products, "eyeglasses");
  }
  if (!sunglasses.length) {
    const products = await getSunglassesProducts().catch(() => []);
    sunglasses = buildShapesFromProducts(products, "sunglasses");
  }

  const shapesData = { eyeglasses, sunglasses };

  if (!shapesData.eyeglasses.length && !shapesData.sunglasses.length) return null;

  return <PerfectShapeClient shapesData={shapesData} />;
}