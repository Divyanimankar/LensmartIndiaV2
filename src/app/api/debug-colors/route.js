import { NextResponse } from "next/server";
import { storefront } from "@/lib/shopify-storefront";

export const dynamic = "force-dynamic";

/* SIRF LOCAL TEST — product ke colour variants aur unki photos dikhata hai.
   Kholo: http://localhost:3000/api/debug-colors?handle=idee-2509
   Kaam hone ke baad ye file DELETE kar dena. */

const QUERY = `
  query Debug($handle: String!) {
    product(handle: $handle) {
      title
      options { name values }
      featuredImage { url }
      images(first: 12) { nodes { url altText } }
      variants(first: 50) {
        nodes {
          title
          selectedOptions { name value }
          image { url }
        }
      }
    }
  }
`;

const file = (url) => String(url || "").split("/").pop().split("?")[0];

export async function GET(request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "disabled" }, { status: 404 });
  }

  const handle = new URL(request.url).searchParams.get("handle");
  if (!handle) return NextResponse.json({ error: "?handle=idee-2509 likho" });

  try {
    const data = await storefront(QUERY, { handle });
    const p = data.product;
    if (!p) return NextResponse.json({ error: "product nahi mila", handle });

    return NextResponse.json({
      title: p.title,
      options: p.options.map((o) => `${o.name}: ${o.values.join(", ")}`),
      featuredImage: file(p.featuredImage?.url),
      productImages: p.images.nodes.map((i) => `${file(i.url)}  | alt: ${i.altText || "-"}`),
      variants: p.variants.nodes.map(
        (v) =>
          `${v.selectedOptions.map((o) => `${o.name}=${o.value}`).join(", ")}  ->  image: ${file(v.image?.url) || "NONE"}`,
      ),
    });
  } catch (error) {
    return NextResponse.json({ error: String(error).slice(0, 300) }, { status: 500 });
  }
}