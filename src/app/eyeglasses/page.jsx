import EyeglassesClient from "./EyeglassesClient";
import { getEyeglassesProducts } from "@/lib/shopify-products";
import { getCollectionContent } from "@/lib/collectionContent";

export const revalidate = 120;

/* Shopify collection handle of the Eyeglasses collection */
const COLLECTION_HANDLE = "eyeglasses";

export default async function EyeglassesPage() {
  const [products, collection] = await Promise.all([
    getEyeglassesProducts(),
    getCollectionContent(COLLECTION_HANDLE),
  ]);

  return (
    <EyeglassesClient
      products={products}
      collectionHtml={collection.html}
      collectionFaqs={collection.faqs}
    />
  );
}