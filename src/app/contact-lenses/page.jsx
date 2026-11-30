import AllProductsClient from "./AllProductsClient";
import { getContactLensProducts } from "@/lib/shopify-products";
import { storefront } from "@/lib/shopify-storefront";

export const revalidate = 300;

/* Shopify collection handle of the Contact Lenses collection */
const COLLECTION_HANDLE = "contact-lenses";

const COLLECTION_QUERY = `
query ContactLensCollection($handle: String!) {
  collection(handle: $handle) {
    descriptionHtml
    faqsField: metafield(namespace: "custom", key: "faqs") { value }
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

    let faqs = [];
    try {
      const parsed = JSON.parse(collection.faqsField?.value || "[]");
      if (Array.isArray(parsed)) {
        faqs = parsed.filter((f) => f && f.q && f.a);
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