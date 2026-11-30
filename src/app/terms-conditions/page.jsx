import TermsClient from "./TermsClient";
import { getPageBlocks, getPageSeo } from "../../lib/pageContentBlocks";
import { getTermsSections } from "@/lib/termsSections";

const SEO_FALLBACK = {
  title: "Terms & Conditions",
  description:
    "Read the terms and conditions for using the LensMartIndia website and placing orders.",
};

export async function generateMetadata() {
  const { handle } = await getTermsSections();
  const seo = await getPageSeo(handle);

  return {
    title: seo?.title?.trim() || SEO_FALLBACK.title,
    description: seo?.description?.trim() || SEO_FALLBACK.description,
    alternates: { canonical: "/pages/terms-conditions" },
  };
}

/* Server component: Shopify se content laata hai, UI client file me hai */
export default async function TermsPage() {
  const { handle, sections } = await getTermsSections();
  const blocks = await getPageBlocks(handle);

  /* Content Blocks me block_id = "term-condition" */
  const block = blocks?.["term-condition"] || {};

  const hero = {
    label: block.eyebrow || "",
    heading: block.heading || block.title || "",
    intro: block.body || block.text || "",
  };

  return (
    <TermsClient
      hero={hero}
      sections={sections}
      lastUpdated={block.note || ""}
    />
  );
}