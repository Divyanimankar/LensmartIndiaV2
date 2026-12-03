import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/* =========================================================
   Same-domain Storefront API proxy
   Path: /api/<version>/graphql.json   (e.g. /api/2026-07/graphql.json)

   Shopify ke naye tracking cookies tab sahi set hote hain jab browser
   apne hi domain (www.lensmartindia.com) se Storefront API ko call kare.
   Ye route wahi call Shopify tak pahunchata hai.
   Token server par rehta hai (browser ko nahi bhejte).
========================================================= */

const DOMAIN = () => String(process.env.SHOPIFY_STORE_DOMAIN || "").trim();
const TOKEN = () => String(process.env.SHOPIFY_STOREFRONT_TOKEN || "").trim();

const FORWARD = [
  "content-type",
  "accept",
  "accept-language",
  "user-agent",
  "cookie",
  "x-shopify-visittoken",
  "x-shopify-uniquetoken",
  "x-shopify-client-ip",
];

export async function POST(request, { params }) {
  const { version } = await params;

  if (!/^(\d{4}-\d{2}|unstable)$/.test(version) || !DOMAIN() || !TOKEN()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const headers = new Headers();
  FORWARD.forEach((name) => {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  });
  headers.set("X-Shopify-Storefront-Access-Token", TOKEN());
  if (!headers.get("content-type")) headers.set("content-type", "application/json");

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "";
  if (ip) headers.set("X-Forwarded-For", ip);

  const upstream = await fetch(
    `https://${DOMAIN()}/api/${version}/graphql.json`,
    {
      method: "POST",
      headers,
      body: await request.text(),
      cache: "no-store",
    },
  );

  const out = new Headers();
  out.set(
    "content-type",
    upstream.headers.get("content-type") || "application/json",
  );

  /* Shopify ke cookies hamare domain par set karo (Domain=... hata do) */
  const cookies =
    typeof upstream.headers.getSetCookie === "function"
      ? upstream.headers.getSetCookie()
      : [];
  cookies.forEach((cookie) =>
    out.append("set-cookie", cookie.replace(/;\s*domain=[^;]*/i, "")),
  );

  const visit = upstream.headers.get("x-shopify-visittoken");
  const unique = upstream.headers.get("x-shopify-uniquetoken");
  if (visit) out.set("x-shopify-visittoken", visit);
  if (unique) out.set("x-shopify-uniquetoken", unique);

  return new Response(await upstream.text(), {
    status: upstream.status,
    headers: out,
  });
}