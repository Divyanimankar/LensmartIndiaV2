import { cache } from "react";
import { storefront } from "./shopify-storefront";

/* =========================================================
   getProductSeo(handle)

   Reads the SEO fields written in Shopify:
   Products > (product) > Search engine listing
     - Page title        -> seo.title
     - Meta description  -> seo.description

   Returns { title, description }. A field is an empty string
   when nobody has filled it in Shopify, so the page can use
   its own fallback text.
========================================================= */

const QUERY = `
query ProductSeo($handle: String!) {
  product(handle: $handle) {
    seo { title description }
  }
}`;

export const getProductSeo = cache(async (handle) => {
  if (!handle) return { title: "", description: "" };

  try {
    const data = await storefront(QUERY, { handle });
    const seo = data?.product?.seo;

    return {
      title: String(seo?.title || "").trim(),
      description: String(seo?.description || "").trim(),
    };
  } catch (error) {
    console.error("Product SEO failed:", handle, error);
    return { title: "", description: "" };
  }
});