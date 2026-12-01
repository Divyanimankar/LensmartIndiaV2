import SunglassesClient from "./SunglassesClient";
import { getSunglassesProducts } from "@/lib/shopify-products";
import { getCollectionContent } from "@/lib/collectionContent";

export const revalidate = 120;

/* Shopify collection handle of the Sunglasses collection */
const COLLECTION_HANDLE = "sunglasses";

export default async function SunglassesPage() {
  const [products, collection] = await Promise.all([
    getSunglassesProducts(),
    getCollectionContent(COLLECTION_HANDLE),
  ]);

  return (
    <SunglassesClient
      products={products}
      collectionHtml={collection.html}
      collectionFaqs={collection.faqs}
    />
  );
}