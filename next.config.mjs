// next.config.mjs

/* ---------------------------------------------------------
   false = 307 (temporary) — testing ke liye
   Live jaane se pehle  true  kar dena  => 301 (permanent, SEO ke liye)
--------------------------------------------------------- */
const PERMANENT = false;

const redirect = (source, destination) => ({
  source,
  destination,
  permanent: PERMANENT,
});

/* Shopify pages: URL dikhega /pages/<name>, page wahi purana /<name> ka hai */
const PAGE_SLUGS = [
  "about-us",
  "contact-us",
  "how-to-order",
  "prescription-guide",
  "faq",
  "shipping-delivery",
  "return-refund",
  "privacy-policy",
  "terms-conditions",
  "sale",
];

/* =========================================================
   COLLECTION URLs
   Public URL  = Shopify collection handle  (/collections/<handle>)
   Page        = site ka andar wala purana route (rewrite)
   Purane URLs = Shopify handle par redirect

   NOTE: Shopify handles list: /api/collections-list (7 Dec 2026)
========================================================= */

const SUN_SHAPES = [
  "square", "rectangle", "round", "oval", "cat-eye", "geometric",
  "aviator", "butterfly", "hexagon", "navigator", "octagon", "pilot",
  /* Shopify me abhi collection nahi: wayfarer-sunglasses, sports-sunglasses */
  "wayfarer", "sports",
];

const EYE_SHAPES = [
  "square", "rectangle", "round", "oval", "cat-eye", "butterfly",
  "hexagon", "pilot", "wayfarer",
];

/* [site ka andar wala naam, Shopify handle ka prefix] */
const CATEGORIES = [
  ["women", "womens"],
  ["men", "mens"],
  ["kids", "kids"],
  ["unisex", "unisex"],
];

/* Shopify me nahi hain, sirf site me */
const SITE_ONLY_CATEGORIES = ["new-arrivals", "bestsellers"];

const SUN_BRANDS = [
  "idee", "idee-black", "idee-young", "irus", "police", "fila", "guess", "furla", "roberto-cavalli",
];

const EYE_BRANDS = [
  "idee", "idee-black", "idee-young", "irus", "fila", "guess", "ana-hickmann", "furla",
];

/* { handle: Shopify handle, page: andar wala route } */
const ROUTES = [
  /* main pages */
  { handle: "eyeglasses", page: "/eyeglasses" },
  { handle: "sunglasses", page: "/sunglasses" },
  { handle: "contact-lenses", page: "/contact-lenses" },

  /* lens type */
  { handle: "daily-disposable-contact-lenses", page: "/lens-type/daily" },
  { handle: "weekly-disposable-contact-lenses", page: "/lens-type/weekly" },
  { handle: "monthly-disposable-contact-lenses", page: "/lens-type/monthly" },
  { handle: "multifocal-contact-lenses-for-presbyopia", page: "/lens-type/multifocal" },
  { handle: "toric-contact-lenses-for-astigmatism", page: "/lens-type/toric" },
  { handle: "colour-contact-lenses", page: "/lens-type/color" },
  { handle: "yearly-disposable-contact-lenses", page: "/lens-type/yearly" },
  { handle: "quarterly-disposable-contact-lenses", page: "/lens-type/quarterly" },

  /* sunglasses */
  ...CATEGORIES.map(([page, prefix]) => ({
    handle: `${prefix}-sunglasses`,
    page: `/sunglasses/category/${page}`,
  })),
  ...SITE_ONLY_CATEGORIES.map((c) => ({
    handle: `${c}-sunglasses`,
    page: `/sunglasses/category/${c}`,
  })),
  ...SUN_SHAPES.map((s) => ({
    handle: `${s}-sunglasses`,
    page: `/sunglasses/shape/${s}`,
  })),
  ...SUN_BRANDS.map((b) => ({
    handle: `${b}-sunglasses`,
    page: `/sunglasses/brand/${b}`,
  })),

  /* eyeglasses */
  ...CATEGORIES.map(([page, prefix]) => ({
    handle: `${prefix}-eyeglasses`,
    page: `/eyeglasses/category/${page}`,
  })),
  ...SITE_ONLY_CATEGORIES.map((c) => ({
    handle: `${c}-eyeglasses`,
    page: `/eyeglasses/category/${c}`,
  })),
  ...EYE_SHAPES.map((s) => ({
    handle: `${s}-eyeglasses`,
    page: `/eyeglasses/shape/${s}`,
  })),
  ...EYE_BRANDS.map((b) => ({
    handle: `${b}-eyeglasses`,
    page: `/eyeglasses/brand/${b}`,
  })),
];

/* purane / galat URL  ->  sahi Shopify handle */
const OLD_COLLECTION_URLS = [
  /* women / men: pehle "women-" tha, Shopify me "womens-" hai */
  ["women-sunglasses", "womens-sunglasses"],
  ["men-sunglasses", "mens-sunglasses"],
  ["women-eyeglasses", "womens-eyeglasses"],
  ["men-eyeglasses", "mens-eyeglasses"],

  /* lens type */
  ["multifocal-contact-lenses", "multifocal-contact-lenses-for-presbyopia"],
  ["toric-contact-lenses", "toric-contact-lenses-for-astigmatism"],
  ["color-contact-lenses", "colour-contact-lenses"],

  /* brand / manufacturer */
  ["bausch-plus-lomb", "bausch-lomb"],
  ["johnson-johnson", "acuvue"],
  ["precision1", "precision1-contact-lenses-by-alcon"],
];

/* /brands/<x> aur /manufacturer/<x> jinka slug Shopify handle se alag hai */
const OLD_BRAND_URLS = [
  ["/manufacturer/bausch-plus-lomb", "/collections/bausch-lomb"],
  ["/manufacturer/johnson-johnson", "/collections/acuvue"],
  ["/brands/precision1", "/collections/precision1-contact-lenses-by-alcon"],
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      /* purana /about-us -> naya /pages/about-us */
      ...PAGE_SLUGS.map((slug) => ({
        source: `/${slug}`,
        destination: `/pages/${slug}`,
        permanent: false,
      })),

      /* blog */
      { source: "/blog", destination: "/blogs/news", permanent: false },
      {
        source: "/blog/:slug",
        destination: "/blogs/news/:slug",
        permanent: false,
      },

      { source: "/all-products", destination: "/collections/contact-lenses", permanent: true },

      /* purane andar ke URLs  ->  /collections/<shopify handle> */
      ...ROUTES.map(({ handle, page }) => redirect(page, `/collections/${handle}`)),

      /* purane / galat /collections/... URLs  ->  sahi handle */
      ...OLD_COLLECTION_URLS.map(([from, to]) =>
        redirect(`/collections/${from}`, `/collections/${to}`),
      ),

      /* brand / manufacturer: khaas cases pehle, phir general rule */
      ...OLD_BRAND_URLS.map(([from, to]) => redirect(from, to)),
      redirect("/manufacturer/:slug", "/collections/:slug"),
      redirect("/brands/:slug", "/collections/:slug"),
    ];
  },

  async rewrites() {
    return [
      /* /pages/about-us par wahi purana /about-us page dikhega */
      ...PAGE_SLUGS.map((slug) => ({
        source: `/pages/${slug}`,
        destination: `/${slug}`,
      })),

      /* /blogs/news par wahi purana /blog page */
      { source: "/blogs/news", destination: "/blog" },
      { source: "/blogs/news/:slug", destination: "/blog/:slug" },

      /* /collections/<shopify handle> par andar ka page dikhega */
      ...ROUTES.map(({ handle, page }) => ({
        source: `/collections/${handle}`,
        destination: page,
      })),
    ];
  },

  images: {
    remotePatterns: [
      { protocol: "https", hostname: "idee-eyewear.com" },
      { protocol: "https", hostname: "cdn.shopify.com" },
      { protocol: "https", hostname: "www.iruseyewear.com" },
      { protocol: "https", hostname: "filaeyewear.com" },
      { protocol: "https", hostname: "www.rkumar.in" },
      { protocol: "https", hostname: "images.furla.com" },
      { protocol: "https", hostname: "www.robertocavalli.com" },
      { protocol: "https", hostname: "objects-prod.cdn.chopard.com" },
      { protocol: "https", hostname: "www.plein.com" },
      { protocol: "https", hostname: "moscot.com" },
      { protocol: "https", hostname: "images-static.nykaa.com" },
      { protocol: "https", hostname: "www.smartbuyglasses.co.in" },
      { protocol: "https", hostname: "himalayaoptical.com" },
    ],
  },
};

export default nextConfig;