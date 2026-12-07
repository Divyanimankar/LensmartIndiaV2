import { NextResponse } from "next/server";
import { storefront } from "@/lib/shopify-storefront";

export const dynamic = "force-dynamic";

/* SIRF LOCAL TEST — sabhi Shopify collections ke handle ki list.
   Kholo: http://localhost:3000/api/collections-list
   Kaam hone ke baad ye file DELETE kar dena (go-live se pehle). */

const QUERY = `
  query Collections($after: String) {
    collections(first: 100, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes { handle title }
    }
  }
`;

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "disabled" }, { status: 404 });
  }

  try {
    const list = [];
    let after = null;

    for (let page = 0; page < 10; page++) {
      const data = await storefront(QUERY, { after });
      list.push(...data.collections.nodes);

      if (!data.collections.pageInfo.hasNextPage) break;
      after = data.collections.pageInfo.endCursor;
    }

    list.sort((a, b) => a.handle.localeCompare(b.handle));

    return NextResponse.json({
      total: list.length,
      collections: list.map((c) => `${c.handle}  |  ${c.title}`),
    });
  } catch (error) {
    return NextResponse.json({ error: String(error).slice(0, 300) }, { status: 500 });
  }
}