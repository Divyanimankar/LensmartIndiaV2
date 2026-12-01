import { storefront } from "@/lib/shopify-storefront";

/* =========================================================
   getCollectionContent(handle)

   Reads from the Shopify collection:
   - Description (HTML)  -> heading + paragraphs on the page
   - "Collection FAQs" metafield -> FAQ section
       JSON: [{ "question": "...", "answer": "..." }]

   Returns { html, faqs }. If anything is missing or fails,
   it returns empty values, so the page keeps its default text.
========================================================= */

const QUERY = `
query CollectionContent($handle: String!) {
  collection(handle: $handle) {
    descriptionHtml
    faqMeta: metafields(identifiers: [
      { namespace: "custom", key: "collection_faqs" },
      { namespace: "custom", key: "collection_faq" },
      { namespace: "custom", key: "faqs" },
      { namespace: "custom", key: "faq" }
    ]) { key value }
  }
}`;

export async function getCollectionContent(handle) {
  try {
    const data = await storefront(QUERY, { handle });
    const collection = data?.collection;
    if (!collection) return { html: "", faqs: [] };

    let faqs = [];
    const raw = (collection.faqMeta || []).find((m) => m && m.value)?.value;

    try {
      const parsed = JSON.parse(raw || "[]");
      if (Array.isArray(parsed)) {
        faqs = parsed
          .map((f) => ({
            q: f?.question || f?.q || "",
            a: f?.answer || f?.a || "",
          }))
          .filter((f) => f.q && f.a);
      }
    } catch {}

    return { html: collection.descriptionHtml || "", faqs };
  } catch (error) {
    console.error("Collection content failed:", handle, error);
    return { html: "", faqs: [] };
  }
}