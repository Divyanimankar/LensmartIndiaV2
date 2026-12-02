import AllProductsClient from "./AllProductsClient";
import { getContactLensProducts } from "@/lib/shopify-products";
import { storefront } from "@/lib/shopify-storefront";
import { getCollectionSeo } from "@/lib/shopify-seo";

export const revalidate = 120;

/* Shopify collection handle of the Contact Lenses collection */
const COLLECTION_HANDLE = "contact-lenses";


/* ---------- SEO: title + description come from Shopify
   (Collections > contact-lenses > Search engine listing).
   Canonical is the public /collections/contact-lenses URL. ---------- */
export async function generateMetadata() {
  const seo = await getCollectionSeo(COLLECTION_HANDLE);
  const title = seo.title || "Buy Contact Lenses Online | LensMartIndia";
  const description =
    seo.description ||
    "Shop daily and monthly contact lenses from trusted brands at LensMart India.";
  const url = `/collections/${COLLECTION_HANDLE}`;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

const COLLECTION_QUERY = `
query ContactLensCollection($handle: String!) {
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

/* Shopify collection description (+ optional custom.faqs).
   If anything fails, the page still opens with the default text. */
async function getCollectionContent() {
  try {
    const data = await storefront(COLLECTION_QUERY, {
      handle: COLLECTION_HANDLE,
    });
    const collection = data?.collection;
    if (!collection) return { html: "", faqs: [] };

    /* first FAQ metafield that has a value; accepts
       {question, answer} or {q, a} */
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
    console.error("Collection description failed:", error);
    return { html: "", faqs: [] };
  }
}

export default async function ContactLensesPage() {
  const [products, collection] = await Promise.all([
    getContactLensProducts(),
    getCollectionContent(),
  ]);

  return (
    <AllProductsClient
      products={products}
      collectionHtml={collection.html}
      collectionFaqs={collection.faqs}
    />
  );
}