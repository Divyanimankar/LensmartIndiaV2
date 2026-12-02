import SunglassesClient from "./SunglassesClient";
import { getSunglassesProducts } from "@/lib/shopify-products";
import { getCollectionContent } from "@/lib/collectionContent";
import { getCollectionSeo } from "@/lib/shopify-seo";

export const revalidate = 120;

/* Shopify collection handle of the Sunglasses collection */
const COLLECTION_HANDLE = "sunglasses";

/* ---------- SEO: title + description come from Shopify
   (Collections > sunglasses > Search engine listing).
   Canonical is the public /collections/sunglasses URL. ---------- */
export async function generateMetadata() {
  const seo = await getCollectionSeo(COLLECTION_HANDLE);
  const title = seo.title || "Buy Sunglasses Online | LensMartIndia";
  const description =
    seo.description ||
    "Shop stylish sunglasses online at LensMart India from trusted brands.";
  const url = `/collections/${COLLECTION_HANDLE}`;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}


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