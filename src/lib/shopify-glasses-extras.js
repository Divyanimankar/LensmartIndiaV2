import { cache } from "react";
import { storefront } from "./shopify-storefront";

/* =========================================================
   getGlassesExtras(handle)  (sunglasses + eyeglasses)

   From the Shopify product:
   - Description (HTML)   -> "About the frame" text
   - "Product FAQs" metafield (custom.product_faqs)
       JSON: [{ "question": "...", "answer": "..." }]
   - "Lens Details" metafield (metaobject) -> "Lens Specifications"
       every filled field of the metaobject becomes one row
       (label = field key, e.g. lens_width -> "Lens Width")

   Only fields that have a value are returned, so nothing
   already on the product is overwritten by an empty value.
========================================================= */

const QUERY = `
query GlassesExtras($handle: String!) {
  product(handle: $handle) {
    descriptionHtml
    productFaqs: metafield(namespace: "custom", key: "product_faqs") { value }
    lensMeta: metafields(identifiers: [
      { namespace: "custom", key: "lens_details" },
      { namespace: "custom", key: "lens_detail" },
      { namespace: "custom", key: "glasses_lens_details" }
    ]) {
      key
      reference { ... on Metaobject { fields { key type value } } }
    }
  }
}`;

const humanize = (key) =>
  String(key || "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

/* rich text field (JSON) -> plain text */
const richToText = (node) => {
  if (!node) return "";
  if (typeof node.value === "string") return node.value;
  const children = Array.isArray(node.children) ? node.children : [];
  const parts = children.map(richToText).filter(Boolean);
  const joiner = node.type === "list" || node.type === "root" ? "; " : "";
  return parts.join(joiner);
};

/* one metaobject field -> readable text ("" = skip this field) */
const fieldText = (field) => {
  const raw = String(field?.value ?? "").trim();
  if (!raw || raw.startsWith("gid://")) return "";

  const type = String(field?.type || "");

  if (type === "rich_text_field") {
    try {
      return richToText(JSON.parse(raw)).trim();
    } catch {
      return "";
    }
  }

  if (type.startsWith("list.")) {
    try {
      const list = JSON.parse(raw);
      if (
        Array.isArray(list) &&
        list.every((v) => typeof v === "string" && !v.startsWith("gid://"))
      ) {
        return list.join(", ");
      }
    } catch {}
    return "";
  }

  if (type === "boolean") return raw === "true" ? "Yes" : "No";

  return raw;
};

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

    /* first lens-details metafield that has a metaobject */
    const lensFields =
      (node.lensMeta || []).find((m) => m?.reference?.fields?.length)
        ?.reference.fields || [];

    const lensDetails = lensFields
      .map((f) => ({ label: humanize(f.key), value: fieldText(f) }))
      .filter((row) => row.label && row.value);

    return {
      ...(node.descriptionHtml ? { descriptionHtml: node.descriptionHtml } : {}),
      ...(faqs.length ? { faqs } : {}),
      ...(lensDetails.length ? { lensDetails } : {}),
    };
  } catch (error) {
    console.error("Glasses extras failed:", handle, error);
    return {};
  }
});