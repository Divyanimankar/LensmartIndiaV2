import { cache } from "react";
import { storefront } from "./shopify-storefront";
import { getHandleCandidates } from "@/data/collectionHandles";

const QUERY = `
  query Collection($handle: String!) {
    collection(handle: $handle) {
      id
      handle
      title
      description
      descriptionHtml
      seo {
        title
        description
      }
      image {
        url
        altText
      }
      bannerMeta: metafields(identifiers: [
        { namespace: "custom", key: "collection_mobile_banner" },
        { namespace: "custom", key: "mobile_banner" },
        { namespace: "custom", key: "collection_mobile_image" },
        { namespace: "custom", key: "mobile_image" }
      ]) {
        key
        reference {
          ... on MediaImage {
            image {
              url
            }
          }
        }
      }
      faqMeta: metafields(identifiers: [
        { namespace: "custom", key: "collection_faqs" },
        { namespace: "custom", key: "collection_faq" },
        { namespace: "custom", key: "faqs" },
        { namespace: "custom", key: "faq" }
      ]) {
        key
        value
      }
    }
  }
`;

/* JSON list ko [{ q, a }] banata hai.
   Shopify me {question, answer} ya {q, a} dono chalte hain
   ({"faqs": [...]} wala wrapper bhi) */
function parseFaqs(raw) {
  if (!raw) return [];
  try {
    let list = JSON.parse(raw);
    if (list && !Array.isArray(list) && Array.isArray(list.faqs)) list = list.faqs;
    if (!Array.isArray(list)) return [];

    return list
      .map((f) => ({
        q: String(f?.question || f?.q || "").trim(),
        a: String(f?.answer || f?.a || "").trim(),
      }))
      .filter((f) => f.q && f.a);
  } catch {
    return [];
  }
}

export const getCollection = cache(async (handle) => {
  if (!handle) return null;

  try {
    const data = await storefront(QUERY, { handle });
    const collection = data?.collection;

    if (!collection) return null;

    /* Banner: desktop = collection ki Image, mobile = "Collection Mobile Banner" metafield */
    const mobile =
      (collection.bannerMeta || []).find((m) => m?.reference?.image?.url)
        ?.reference.image.url || "";
    const desktop = collection.image?.url || "";

    return {
      ...collection,
      banner:
        desktop || mobile
          ? {
              desktop: desktop || mobile,
              mobile: mobile || desktop,
              alt: collection.image?.altText || collection.title || "",
            }
          : null,
      /* pehla FAQ metafield jisme value ho */
      faqs: parseFaqs(
        (collection.faqMeta || []).find((m) => m && m.value)?.value,
      ),
    };
  } catch (error) {
    console.error("getCollection failed:", handle, error);
    return null;
  }
});

/* page type + slug se sahi Shopify collection dhoondhta hai */
export const getCollectionFor = cache(async (type, slug) => {
  for (const handle of getHandleCandidates(type, slug)) {
    const found = await getCollection(handle);
    if (found) return found;
  }
  return null;
});

/* ---------------------------------------------------------
   Shopify collection ke andar ke products (sirf ID list).
   Collection nahi mili / error -> null (page purane tareeke se chalega)
--------------------------------------------------------- */
const PRODUCTS_QUERY = `
  query CollectionProducts($handle: String!, $after: String) {
    collection(handle: $handle) {
      products(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes { id }
      }
    }
  }
`;

export const getCollectionProductIds = cache(async (handle) => {
  if (!handle) return null;

  try {
    const ids = [];
    let after = null;

    for (let page = 0; page < 20; page++) {
      const data = await storefront(PRODUCTS_QUERY, { handle, after });
      const list = data?.collection?.products;

      if (!list) return null;

      ids.push(...list.nodes.map((n) => n.id));

      if (!list.pageInfo.hasNextPage) break;
      after = list.pageInfo.endCursor;
    }

    return ids;
  } catch (error) {
    console.error("getCollectionProductIds failed:", handle, error);
    return null;
  }
});