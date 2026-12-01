import { cache } from "react";
import { storefront } from "./shopify-storefront";

/* =========================================================
   getGlassesExtras(handle)  (sunglasses + eyeglasses)

   From the Shopify product:
   - Description (HTML)   -> "About the frame" text
   - "Product FAQs" metafield (custom.product_faqs)
       JSON: [{ "question": "...", "answer": "..." }]

   Only fields that have a value are returned, so nothing
   already on the product is overwritten by an empty value.
========================================================= */

const QUERY = `
query GlassesExtras($handle: String!) {
  product(handle: $handle) {
    descriptionHtml
    productFaqs: metafield(namespace: "custom", key: "product_faqs") { value }
  }
}`;

export const getGlassesExtras = cache(async (handle) => {
  if (!handle) return {};

  try {
    const data = await storefront(QUERY, { handle });
    const node = data?.product;
    if (!node) return {};

    let faqs = [];
    try {
      const parsed = JSON.parse(node.productFaqs?.value || "[]");
      if (Array.isArray(parsed)) {
        faqs = parsed
          .map((f) => ({
            question: f?.question || f?.q || "",
            answer: f?.answer || f?.a || "",
          }))
          .filter((f) => f.question && f.answer);
      }
    } catch {}

    return {
      ...(node.descriptionHtml ? { descriptionHtml: node.descriptionHtml } : {}),
      ...(faqs.length ? { faqs } : {}),
    };
  } catch (error) {
    console.error("Glasses extras failed:", handle, error);
    return {};
  }
});