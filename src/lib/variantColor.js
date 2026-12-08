/* =========================================================
   Variant name helpers
   Sunglasses : "Shiny Gold & Rose Gold | Smoke Gradient"  -> frame + lens
   Eyeglasses : "Shiny Black & Grey"                       -> frame only
========================================================= */

/* "Frame | Lens" -> { frame, lens }.  No "|" -> lens is "" */
export function parseVariantName(name) {
  const [frame = "", ...rest] = String(name || "").split("|");
  return { frame: frame.trim(), lens: rest.join("|").trim() };
}

/* ---------- colour words -> hex ----------
   ORDER MATTERS: specific words first (rose gold before gold).
   New colour in Shopify? Add ONE line here. */
const FRAME_RULES = [
  [/rose\s*gold/i, "#d3998c"],
  [/light\s*gold|champagne/i, "#d9c27a"],
  [/gun\s*metal|gunmetal/i, "#5d6064"],
  [/gold/i, "#c8a951"],
  [/silver/i, "#bcbcbc"],
  [/black|nero/i, "#1f1f1f"],
  [/gr[ea]y/i, "#8f9498"],
  [/havana|tortoise/i, "#8b5e3c"],
  [/brown/i, "#795548"],
  [/crystal|transparent|clear/i, "#e9eef0"],
  [/blue|navy/i, "#315c9e"],
  [/green/i, "#2f6b4a"],
  [/red|burgundy|cherry|ciliegia/i, "#b3262d"],
  [/pink/i, "#e79ab3"],
  [/purple|violet/i, "#6b4a8a"],
  [/orange/i, "#e8812e"],
  [/white|ivory/i, "#f4f4f0"],
  /* "Demi" sabse last: "Blue Demi" = blue, "Black Demi" = black. Akela "Demi" = tortoise */
  [/demi/i, "#8b5e3c"],
];

const LENS_RULES = [
  [/smoke|grey|gray/i, "#6b6f73"],
  [/black/i, "#222222"],
  [/brown|amber/i, "#7a4e2d"],
  [/green|g-?15/i, "#3f6b4d"],
  [/blue/i, "#3b6aa8"],
  [/pink|rose/i, "#d98ca3"],
  [/purple|violet/i, "#7b5a9b"],
  [/yellow/i, "#e3c94a"],
  [/orange|sunset/i, "#e0873a"],
  [/silver|mirror/i, "#c7ccd1"],
  [/clear|transparent/i, "#e9eef0"],
];

const hexOf = (text, rules) => {
  const hit = rules.find(([rule]) => rule.test(text));
  return hit ? hit[1] : null;
};

/* "Shiny Silver & Grey & Black" -> ["#bcbcbc", "#8f9498", "#1f1f1f"]
   Words we do not know are skipped. */
export function frameHexes(frame) {
  return String(frame || "")
    .split("&")
    .map((part) => hexOf(part, FRAME_RULES))
    .filter(Boolean);
}

export function lensStyle(lens) {
  if (!lens) return null;
  const hex = hexOf(lens, LENS_RULES) || "#8f9498"; // unknown lens word -> grey
  if (/gradient|ombre|fade/i.test(lens)) {
    return {
      background: `linear-gradient(180deg, ${hex} 0%, color-mix(in srgb, ${hex} 25%, #fff) 100%)`,
    };
  }
  return { background: hex };
}

/* outer ring: one colour = solid, many = equal slices */
export function frameStyle(frame) {
  const hexes = frameHexes(frame);
  if (!hexes.length) return { background: "#c9cdd1" };
  if (hexes.length === 1) return { background: hexes[0] };

  const step = 100 / hexes.length;
  const stops = hexes
    .map((hex, i) => `${hex} ${i * step}% ${(i + 1) * step}%`)
    .join(", ");
  return { background: `conic-gradient(from 45deg, ${stops})` };
}

/* =========================================================
   GALLERY PER COLOUR
   Shopify (headless): only the FRAME image can be assigned to a variant.
   Rule: a colour's gallery = its frame image + the images after it,
   up to the next colour's frame image.
   alt text "shared" -> shown under every colour.

   images   : [{ url, alt }]            (product media, in Shopify order)
   variants : [{ color, image }]        (image = variant.image.url)
========================================================= */
const key = (url) => String(url || "").split("?")[0];
const isShared = (img) => String(img.alt || "").trim().toLowerCase() === "shared";

export function groupImages(images, variants, colorName) {
  const list = (images || []).filter((i) => i && i.url);
  if (!list.length) return [];

  const startOf = (color) => {
    const v = (variants || []).find((x) => x.color === color && x.image);
    if (!v) return -1;
    return list.findIndex((img) => key(img.url) === key(v.image));
  };

  const starts = [
    ...new Set((variants || []).map((v) => startOf(v.color)).filter((n) => n >= 0)),
  ].sort((a, b) => a - b);

  /* no variant has a frame image -> nothing to group, show everything */
  if (!starts.length) return list;

  const shared = list.filter(isShared);
  const mine = startOf(colorName);
  if (mine < 0) return shared; // this colour has no photo yet

  /* photos placed before the first frame image belong to the first colour */
  const from = mine === starts[0] ? 0 : mine;
  const next = starts.find((n) => n > mine);
  const to = next === undefined ? list.length : next;

  return list.filter((img, i) => i >= from && i < to && !isShared(img)).concat(shared);
}