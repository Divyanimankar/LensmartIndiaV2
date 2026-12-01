/* =========================================================
   TERMS & CONDITIONS - Shopify se content
   Shopify: Pages -> "Terms & Conditions"
     - Metafield "Privacy & TC"  (TC-1 ... TC-13)  -> sections
     - Metafield "Content Blocks" (term-condition) -> hero
   Sirf server par chalta hai.
========================================================= */

/* Page ka handle pakka nahi pata tha, isliye ye naam try hote hain */
const HANDLES = [
  "terms-conditions",
  "terms-and-conditions",
  "terms-condition",
  "term-condition",
  "terms",
  "terms-of-service",
];

const FIELDS = `handle type fields { key type value }`;

const QUERY = `
  query TermsSections {
    ${HANDLES.map(
      (handle, i) => `
    p${i}: page(handle: "${handle}") {
      handle
      m: metafield(namespace: "custom", key: "privacy_tc") {
        references(first: 50) { nodes { ... on Metaobject { ${FIELDS} } } }
      }
    }`,
    ).join("\n")}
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

/* "TC-12" -> 12 */
const orderOf = (node) => {
  const id = getField(node, "term_id") || node.handle || "";
  const num = String(id).match(/(\d+)/);
  return num ? Number(num[1]) : 9999;
};

/* returns { handle, sections }  -  sections: [{ title, paragraphs, email, phone }] ya null */
export async function getTermsSections() {
  const domain = process.env.SHOPIFY_STORE_DOMAIN;
  const token = process.env.SHOPIFY_STOREFRONT_TOKEN;

  if (!domain || !token) return { handle: HANDLES[0], sections: null };

  try {
    const res = await fetch(`https://${domain}/api/2025-01/graphql.json`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": token,
      },
      body: JSON.stringify({ query: QUERY }),
      next: { revalidate: 120 },
    });

    if (!res.ok) return { handle: HANDLES[0], sections: null };

    const json = await res.json();
    const data = json?.data || {};

    /* jis handle ka page mila wahi lo */
    let page = null;
    for (let i = 0; i < HANDLES.length; i++) {
      if (data[`p${i}`]) {
        page = data[`p${i}`];
        break;
      }
    }

    if (!page) return { handle: HANDLES[0], sections: null };

    const nodes = (page.m?.references?.nodes || []).filter((n) => n && n.fields);

    const sections = nodes.length
      ? [...nodes]
          .sort((a, b) => orderOf(a) - orderOf(b))
          .map((node) => ({
            title: getField(node, "heading", "title"),
            paragraphs: toParagraphs(getField(node, "content", "text", "body")),
            email: getField(node, "email"),
            phone: getField(node, "phone"),
          }))
          .filter((s) => s.title || s.paragraphs.length)
      : null;

    return { handle: page.handle, sections };
  } catch (error) {
    console.error("Terms sections error:", error);
    return { handle: HANDLES[0], sections: null };
  }
}