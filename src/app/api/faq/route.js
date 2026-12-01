import { NextResponse } from "next/server";
import { storefront } from "@/lib/shopify-storefront";

/* =========================================================
   GET /api/homepage-faq

   Reads the Shopify metaobject "Homepage Faq" (type: homepage_faq).
   Its "FAQ (Json)" field looks like:
     [{ "question": "...", "answer": "..." }, ...]

   Returns { faqs: [{ question, answer }] }.
   If anything is missing, faqs is an empty list and the website
   keeps showing its default questions.
========================================================= */

export const revalidate = 120;

const TYPE = "homepage_faq";

const QUERY = `
query HomepageFaq($type: String!) {
  metaobjects(type: $type, first: 1) {
    nodes {
      fields { key value }
    }
  }
}`;

/* find the field that holds a JSON list (works whatever the field key is) */
function readFaqs(fields = []) {
  for (const field of fields) {
    try {
      const parsed = JSON.parse(field.value || "");
      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => ({
            question: String(item?.question || item?.q || "").trim(),
            answer: String(item?.answer || item?.a || "").trim(),
          }))
          .filter((item) => item.question && item.answer);
      }
    } catch {
      /* not JSON, try the next field */
    }
  }
  return [];
}

export async function GET() {
  try {
    const data = await storefront(QUERY, { type: TYPE });
    const fields = data?.metaobjects?.nodes?.[0]?.fields || [];

    return NextResponse.json(
      { faqs: readFaqs(fields) },
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
        },
      },
    );
  } catch (error) {
    console.error("Homepage FAQ failed:", error);
    return NextResponse.json({ faqs: [] });
  }
}