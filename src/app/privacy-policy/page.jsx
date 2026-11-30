import PrivacyPolicyClient from "./PrivacyPolicyClient";
import { getPageBlocks, getPageSeo } from "../../lib/pageContentBlocks";
import { getPrivacySections } from "@/lib/privacySections";

const PAGE_HANDLE = "privacy-policy";

const SEO_FALLBACK = {
  title: "Privacy Policy",
  description:
    "Learn how LensMartIndia collects, uses and protects your personal information.",
};

export async function generateMetadata() {
  const seo = await getPageSeo(PAGE_HANDLE);

  return {
    title: seo?.title?.trim() || SEO_FALLBACK.title,
    description: seo?.description?.trim() || SEO_FALLBACK.description,
    alternates: { canonical: "/pages/privacy-policy" },
  };
}

/* Server component: Shopify se content laata hai, UI client file me hai */
export default async function PrivacyPolicyPage() {
  const [blocks, sections] = await Promise.all([
    getPageBlocks(PAGE_HANDLE),
    getPrivacySections(),
  ]);

  /* Content Blocks me block_id = "privacy-policy" */
  const block = blocks?.["privacy-policy"] || {};

  const hero = {
    label: block.eyebrow || "",
    heading: block.heading || block.title || "",
    intro: block.body || block.text || "",
  };

  return (
    <PrivacyPolicyClient
      hero={hero}
      sections={sections}
      lastUpdated={block.note || ""}
    />
  );
}