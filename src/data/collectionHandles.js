/* page slug  ->  Shopify collection handle(s)
   Ek se zyada handle ho to list me likho: pehla jo Shopify me mile wahi use hoga.
   (page.jsx pehle URL ke slug ko bhi seedha handle maan kar dekhta hai) */
export const COLLECTION_HANDLES = {
  /* /brands/[slug] */
  brand: {
    acuvue: "acuvue",
    "air-optix": "air-optix",
    airoptix: "air-optix",
    dailies: "dailies",
    freshlook: "freshlook",
    precision1: ["precision1-contact-lenses-by-alcon", "precision"],
    aspire: "aspire",
    biofinity: "biofinity",
    biotrue: "biotrue",
    biomedics: "biomedics",
    myday: "myday",
    proclear: "proclear",
    iconnect: "iconnect",
    lacelle: "lacelle",
    purevision: "purevision",
    soflens: "soflens",
    ultra: "ultra",
  },

  /* /lens-type/[slug]
     Shopify me abhi Weekly collection ka handle "monthly-disposable-contact-lenses"
     hai aur Monthly ka "monthly-disposable-contact-lenses-1" (ulta).
     Dono tarah ke handle likhe hain, Shopify me handle theek hone par bhi chalega. */
  "lens-type": {
    daily: "daily-disposable-contact-lenses",
    weekly: ["weekly-disposable-contact-lenses", "monthly-disposable-contact-lenses"],
    monthly: ["monthly-disposable-contact-lenses-1", "monthly-disposable-contact-lenses"],
    yearly: "yearly-disposable-contact-lenses",
    quarterly: "quarterly-disposable-contact-lenses",
    color: "colour-contact-lenses",
    colour: "colour-contact-lenses",
    multifocal: "multifocal-contact-lenses-for-presbyopia",
    toric: "toric-contact-lenses-for-astigmatism",
  },

  /* /manufacturer/[slug] */
  manufacturer: {
    alcon: "alcon",
    "bausch-plus-lomb": "bausch-lomb",
    bauschlomb: "bausch-lomb",
    coopervision: "coopervision",
    "johnson-johnson": "acuvue",
    johnsonjohnson: "acuvue",
  },
};

const PREFIX = { brand: "brand", "lens-type": "type", manufacturer: "manufacturer" };

export function getHandleCandidates(type, slug) {
  const mapped = COLLECTION_HANDLES[type]?.[slug];

  return [
    ...(Array.isArray(mapped) ? mapped : [mapped]),
    `${PREFIX[type]}-${slug}`,
  ].filter(Boolean);
}