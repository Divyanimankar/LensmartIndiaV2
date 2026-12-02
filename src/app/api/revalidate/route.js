import { revalidatePath, revalidateTag } from "next/cache";

// Shopify Flow (ya koi webhook) is route ko call karta hai jab product, collection,
// page ya blog article create / update / delete hota hai. Site 2 minute ka wait
// kiye bina turant naya data dikhati hai.
//
// Request: POST /api/revalidate   header:  x-revalidate-secret: <REVALIDATE_SECRET>
export async function POST(request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || request.headers.get("x-revalidate-secret") !== secret) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  // blog (pehle jaisa)
  revalidateTag("blog", "max");

  // poori site: products, collections, pages, homepage FAQ, blog sab
  revalidatePath("/", "layout");

  return Response.json({ ok: true, revalidatedAt: new Date().toISOString() });
}