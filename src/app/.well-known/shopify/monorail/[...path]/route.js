export const dynamic = "force-dynamic";

/* =========================================================
   Shopify analytics events ka same-domain route
   Path: /.well-known/shopify/monorail/<...>
   (sendShopifyAnalytics page views yahan POST karta hai)
   Isse Shopify ke Online Store domain par aage bhej dete hain.
========================================================= */

const DOMAIN = () => String(process.env.SHOPIFY_STORE_DOMAIN || "").trim();

export async function POST(request, { params }) {
  const { path = [] } = await params;

  if (!DOMAIN()) return new Response("Not found", { status: 404 });

  const upstream = await fetch(
    `https://${DOMAIN()}/.well-known/shopify/monorail/${path.join("/")}`,
    {
      method: "POST",
      headers: {
        "content-type": request.headers.get("content-type") || "text/plain",
        "user-agent": request.headers.get("user-agent") || "",
      },
      body: await request.text(),
      cache: "no-store",
    },
  );

  return new Response(await upstream.text(), {
    status: upstream.status,
    headers: {
      "content-type": upstream.headers.get("content-type") || "text/plain",
    },
  });
}