import { notFound } from "next/navigation";
import GlassesCatalogPage from "@/components/GlassesCatalogPage";
import { getHeadingParts, getProductsFor } from "@/lib/glassesCatalog";
import {
  getEyeglassesProducts,
  getSunglassesProducts,
} from "@/lib/shopify-products";
import { getCollection } from "@/lib/shopify-collections";

/* sunglasses and eyeglasses both come from Shopify */
const loadProducts = async (category) =>
  category === "sunglasses"
    ? await getSunglassesProducts()
    : await getEyeglassesProducts();

/* site ka slug -> Shopify handle ka naam (women -> womens, men -> mens) */
const SLUG_ALIASES = { women: "womens", men: "mens" };

/* Shopify collection handle: <slug>-eyeglasses / <slug>-sunglasses */
function handleCandidates(category, slug) {
  const list = [`${slug}-${category}`];
  if (SLUG_ALIASES[slug]) list.unshift(`${SLUG_ALIASES[slug]}-${category}`);
  return list;
}

/* Poori Shopify collection (banner + description + FAQ) */
async function loadCollection(category, slug) {
  try {
    for (const handle of handleCandidates(category, slug)) {
      const found = await getCollection(handle);
      if (found) return found;
    }
  } catch {
    /* collection nahi mili to purana hero / default text dikhega */
  }
  return null;
}

export function makeRoute(category, group) {
  return {
    generateMetadata: async ({ params }) => {
      const { slug } = await params;
      const products = await loadProducts(category);
      const { pre, name, post } = getHeadingParts(category, group, slug, products);
      return {
        title: `${pre}${name}${post} | LensMartIndia`,
        description: `Shop ${pre}${name}${post} online at LensMartIndia.`,
      };
    },

    Page: async function Page({ params }) {
      const { slug } = await params;
      const products = await loadProducts(category);

      if (getProductsFor(category, group, slug, products).length === 0) notFound();

      const collection = await loadCollection(category, slug);

      return (
        <GlassesCatalogPage
          category={category}
          group={group}
          slug={slug}
          products={products}
          banner={collection?.banner || null}
          collectionHtml={collection?.descriptionHtml || null}
          collectionFaqs={collection?.faqs || []}
        />
      );
    },
  };
}