import { cache } from "react";
import { storefront } from "./shopify-storefront";

/* =========================================================
   Shopify Admin -> Content -> Menus -> "Main menu"  se navbar ka data

   Menu ka structure (jaisa abhi Shopify me hai):
     Eyeglasses  > Shop by Category / Shop by Shape / Shop by Brand  > links
     Sunglasses  > Shop by Category / Shop by Shape / Shop by Brand  > links
     Contact Lenses > Shop by Brand / Lens Type / Manufacturer       > links

   Naam ke saath badge lagana ho to:  "Guess | Popular"  likho
   (| ke baad wala shabd badge ban jata hai: New, Hot, Popular)
========================================================= */

const QUERY = `
  query MainMenu($handle: String!) {
    menu(handle: $handle) {
      items {
        title
        url
        items {
          title
          url
          items {
            title
            url
          }
        }
      }
    }
  }
`;

const SITE_HOST = /(^|\.)lensmartindia\.com$|\.myshopify\.com$/i;

/* Shopify ke galat/ajeeb handle  ->  site ka sahi handle */
const HANDLE_ALIASES = {
  "b4-u4-h04-contact-lenses-by-bausch-lomb": "bausch-lomb",
};

/* Contact lens type: link ka naam dekh kar sahi URL (Shopify ke handle ulte-seedhe hain) */
const LENS_TYPE_HANDLES = [
  [/daily/i, "daily-disposable-contact-lenses"],
  [/weekly/i, "weekly-disposable-contact-lenses"],
  [/monthly/i, "monthly-disposable-contact-lenses"],
  [/year/i, "yearly-disposable-contact-lenses"],
  [/multifocal|presbyopia/i, "multifocal-contact-lenses-for-presbyopia"],
  [/toric|astigmat/i, "toric-contact-lenses-for-astigmatism"],
  [/colou?r/i, "colour-contact-lenses"],
];

const slugify = (text) =>
  String(text || "")
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/^women$/, "womens")
    .replace(/^men$/, "mens");

/* https://www.lensmartindia.com/collections/x -> /collections/x
   /pages/about-us -> /about-us   ("#" ya khali -> "") */
function toPath(url) {
  if (!url) return "";

  try {
    const u = new URL(url);
    if (!SITE_HOST.test(u.hostname)) return url; // bahar ki site
    let path = (u.pathname.replace(/\/+$/, "") || "/").replace(/^\/pages\//, "/");
    const m = path.match(/^\/collections\/([^/]+)$/);
    if (m && HANDLE_ALIASES[m[1]]) path = `/collections/${HANDLE_ALIASES[m[1]]}`;
    return path + u.search;
  } catch {
    return url.startsWith("/") ? url.replace(/^\/pages\//, "/") : "";
  }
}

/* naam se apne aap badge (Shopify me "Naam | Badge" likha ho to wo pehle) */
const GLASSES_BADGES = {
  "new arrivals": "New",
  bestsellers: "Hot",
  guess: "Popular",
};
const CONTACT_POPULAR = ["acuvue", "air optix", "biofinity"];

function toLink(item, badges = {}, fallbackHref = "") {
  const [label = "", customBadge = ""] = String(item?.title || "")
    .split("|")
    .map((s) => s.trim());
  let href = toPath(item?.url);

  /* Shopify me link khali / Home ho to naam se collection ka URL banao */
  if ((!href || href === "/") && fallbackHref) href = fallbackHref;

  if (!label || !href || href === "/") return null;

  return {
    label,
    href,
    badge: customBadge || badges[label.toLowerCase()] || undefined,
  };
}

function glassesColumns(top, kind) {
  const columns = (top?.items || [])
    .map((col, index) => {
      const links = (col.items || [])
        .map((item) =>
          toLink(
            item,
            GLASSES_BADGES,
            /^all\b|^shop all\b/i.test(String(item.title || ""))
              ? `/collections/${kind}`
              : `/collections/${slugify(String(item.title || "").split("|")[0])}-${kind}`,
          ),
        )
        .filter(Boolean)
        .map((link, i) => ({
          ...link,
          strong: index === 0 && i === 0 && /^all\b/i.test(link.label) ? true : undefined,
          cta: /^shop all\b/i.test(link.label) ? true : undefined,
        }));

      return {
        title: col.title,
        group: /categor/i.test(col.title)
          ? "category"
          : /shape/i.test(col.title)
            ? "shape"
            : /brand/i.test(col.title)
              ? "brand"
              : "other",
        param: "",
        links,
      };
    })
    .filter((col) => col.links.length);

  return columns.length ? columns : null;
}

function linksOf(node, badges, fallback) {
  const list = (node?.items || [])
    .map((item) => toLink(item, badges, fallback ? fallback(item) : ""))
    .filter(Boolean);
  return list.length ? list : null;
}

/* Navbar ko chahiye wala data. Kuch bhi na mile to null (Navbar purana
   hardcoded menu dikhata hai, site kabhi khali nahi hoti). */
export const getNavMenu = cache(async (handle = "main-menu") => {
  try {
    const data = await storefront(QUERY, { handle });
    const items = data?.menu?.items;
    if (!Array.isArray(items) || !items.length) return null;

    let eye = null;
    let sun = null;
    let contact = null;

    for (const top of items) {
      const title = String(top.title || "");
      if (/contact\s*lens/i.test(title)) contact = top;
      else if (/sun/i.test(title)) sun = top;
      else if (/eye|spectacle/i.test(title)) eye = top;
    }

    const popular = Object.fromEntries(CONTACT_POPULAR.map((n) => [n, "Popular"]));
    const nav = {};

    const eyeColumns = glassesColumns(eye, "eyeglasses");
    if (eyeColumns) nav.eyeglassesColumns = eyeColumns;

    const sunColumns = glassesColumns(sun, "sunglasses");
    if (sunColumns) nav.sunglassesColumns = sunColumns;

    for (const child of contact?.items || []) {
      const title = String(child.title || "");
      if (/brand/i.test(title)) {
        const list = linksOf(child, popular, (item) => `/collections/${slugify(item.title)}`);
        if (list) nav.contactBrands = list;
      } else if (/type/i.test(title)) {
        const list = linksOf(child, undefined, (item) => {
          const hit = LENS_TYPE_HANDLES.find(([re]) => re.test(String(item.title || "")));
          return hit ? `/collections/${hit[1]}` : "";
        });
        /* lens type ka URL hamesha naam se (Shopify handle ulte hain) */
        if (list) {
          nav.contactTypes = list.map((link) => {
            const hit = LENS_TYPE_HANDLES.find(([re]) => re.test(link.label));
            return hit ? { ...link, href: `/collections/${hit[1]}` } : link;
          });
        }
      } else if (/manufactur/i.test(title)) {
        const list = linksOf(child, undefined, (item) => `/collections/${slugify(item.title)}`);
        if (list) nav.makers = list;
      }
    }

    return Object.keys(nav).length ? nav : null;
  } catch (error) {
    console.error("getNavMenu failed:", error);
    return null;
  }
});