/* =========================================================
   PRIVACY POLICY - sections Shopify se
   Shopify: Pages -> "Privacy Policy" -> Metafield "Privacy & TC"
   (P-1, P-2 ... P-13; har entry me Term_id, Heading, Content, Email, Phone)
   Sirf server par chalta hai.
========================================================= */

/* Metafield ka key pata nahi tha, isliye ye saare naam try hote hain.
   Jo mil jaye wahi use hota hai. Sahi key pata chal jaye to sirf wahi rakh sakti ho. */
export const SECTION_KEYS = ["privacy_tc"];

const FIELDS = `handle type fields { key type value }`;

const QUERY = `
  query PrivacySections($handle: String!) {
    page(handle: $handle) {
      ${SECTION_KEYS.map(
        (key, i) => `
      m${i}: metafield(namespace: "custom", key: "${key}") {
        key
        references(first: 50) { nodes { ... on Metaobject { ${FIELDS} } } }
      }`,
      ).join("\n")}
    }
  }
`;

const getField = (node, ...keys) => {
  for (const key of keys) {
    const value = node?.fields?.find((f) => f.key === key)?.value;
    if (value && String(value).trim()) return String(value).trim();
  }
  return "";
};

const toParagraphs = (text) =>
  String(text || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

/* "P-12" -> 12, "p-2" -> 2 (sahi order ke liye) */
const orderOf = (node) => {
  const id = getField(node, "term_id") || node.handle || "";
  const num = String(id).match(/(\d+)/);
  return num ? Number(num[1]) : 9999;
};

/* returns [{ title, paragraphs, email, phone }]  ya  null (default dikhao) */
export async function getPrivacySections() {
  const domain = process.env.SHOPIFY_STORE_DOMAIN;
  const token = process.env.SHOPIFY_STOREFRONT_TOKEN;

  if (!domain || !token) return null;

  try {
    const res = await fetch(`https://${domain}/api/2025-01/graphql.json`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": token,
      },
      body: JSON.stringify({
        query: QUERY,
        variables: { handle: "privacy-policy" },
      }),
      next: { revalidate: 300 },
    });

    if (!res.ok) return null;

    const json = await res.json();
    const page = json?.data?.page;
    if (!page) return null;

    /* jis key me entries mili wahi lo */
    let nodes = [];
    for (let i = 0; i < SECTION_KEYS.length; i++) {
      const list = page[`m${i}`]?.references?.nodes || [];
      if (list.length) {
        nodes = list.filter((n) => n && n.fields);
        break;
      }
    }

    if (!nodes.length) return null;

    return [...nodes]
      .sort((a, b) => orderOf(a) - orderOf(b))
      .map((node) => ({
        title: getField(node, "heading", "title"),
        paragraphs: toParagraphs(getField(node, "content", "text", "body")),
        email: getField(node, "email"),
        phone: getField(node, "phone"),
      }))
      .filter((s) => s.title || s.paragraphs.length);
  } catch (error) {
    console.error("Privacy sections error:", error);
    return null;
  }
}