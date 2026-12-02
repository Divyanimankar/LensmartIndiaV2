import EyeglassesClient from "./EyeglassesClient";
import { getEyeglassesProducts } from "@/lib/shopify-products";
import { getCollectionContent } from "@/lib/collectionContent";
import { getCollectionSeo } from "@/lib/shopify-seo";

export const revalidate = 120;

/* Shopify collection handle of the Eyeglasses collection */
const COLLECTION_HANDLE = "eyeglasses";

/* ---------- SEO: title + description come from Shopify
   (Collections > eyeglasses > Search engine listing).
   Canonical is the public /collections/eyeglasses URL. ---------- */
export async function generateMetadata() {
  const seo = await getCollectionSeo(COLLECTION_HANDLE);
  const title = seo.title || "Buy Eyeglasses Online | LensMartIndia";
  const description =
    seo.description ||
    "Shop stylish eyeglasses and frames online at LensMart India from trusted brands.";
  const url = `/collections/${COLLECTION_HANDLE}`;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}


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