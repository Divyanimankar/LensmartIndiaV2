import { cache } from "react";
import { storefront } from "./shopify-storefront";

/* =========================================================
   Shopify SEO fields ("Search engine listing")
   - getProductSeo(handle)     -> Products > (product)
   - getCollectionSeo(handle)  -> Collections > (collection)
   Both return { title, description }. A field is an empty
   string when it is not filled in Shopify, so the page can
   use its own fallback text.
========================================================= */

const PRODUCT_QUERY = `
query ProductSeo($handle: String!) {
  product(handle: $handle) {
    seo { title description }
  }
}`;

const COLLECTION_QUERY = `
query CollectionSeo($handle: String!) {
  collection(handle: $handle) {
    seo { title description }
  }
}`;

const clean = (seo) => ({
  title: String(seo?.title || "").trim(),
  description: String(seo?.description || "").trim(),
});

export const getProductSeo = cache(async (handle) => {
  if (!handle) return { title: "", description: "" };
  try {
    const data = await storefront(PRODUCT_QUERY, { handle });
    return clean(data?.product?.seo);
  } catch (error) {
    console.error("Product SEO failed:", handle, error);
    return { title: "", description: "" };
  }
});

export const getCollectionSeo = cache(async (handle) => {
  if (!handle) return { title: "", description: "" };
  try {
    const data = await storefront(COLLECTION_QUERY, { handle });
    return clean(data?.collection?.seo);
  } catch (error) {
    console.error("Collection SEO failed:", handle, error);
    return { title: "", description: "" };
  }
});