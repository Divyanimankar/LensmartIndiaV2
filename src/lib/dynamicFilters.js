/* =========================================================
   Filter options ab PRODUCTS (Shopify) se aate hain

   withDynamicOptions(config, products)
   - har checkbox/pill group (brand, shape, material, colour, size, category,
  lens type, schedule, manufacturer) ke options = jo values products me hain
   - config me jo naam pehle se likha hai (jaise "IDEE Young") uska
     likha hua spelling use hota hai aur order bhi wahi rehta hai
   - jo naya brand/shape products me mila wo list me aa jata hai (A-Z)
   - jo option kisi product me nahi hai wo list se hat jata hai
   - price slider waise hi rehta hai
========================================================= */

/* in groups ke options hardcoded hi rehne dene hain (price slider alag hai) */
const SKIP_KEYS = ["price"];

const norm = (v) => String(v ?? "").trim().toLowerCase();

/* "IDEE BLACK" -> "IDEE Black", "NEW BRAND" -> "New Brand"
   pehla shabd config ke jaisa likha ho (jaise IDEE) to wahi spelling */
const pretty = (v, known = new Map()) => {
  const text = String(v).trim();
  if (text !== text.toUpperCase() && text !== text.toLowerCase()) return text;
  return text
    .toLowerCase()
    .split(/\s+/)
    .map((w, i) =>
      i === 0 && known.has(w) ? known.get(w) : w[0].toUpperCase() + w.slice(1),
    )
    .join(" ");
};

export function withDynamicOptions(config, products = []) {
  if (!config?.groups || !products.length) return config;

  const groups = config.groups.map((group) => {
    if (
      SKIP_KEYS.includes(group.key) ||
      group.type === "price" ||
      typeof group.getValues !== "function"
    ) {
      return group;
    }

    /* products me jo values hain (case ignore) */
    const found = new Map();
    for (const product of products) {
      for (const value of group.getValues(product) || []) {
        if (!value) continue;
        const key = norm(value);
        if (!found.has(key)) found.set(key, String(value));
      }
    }

    /* alias wale spelling (Vogue -> Vogue Eyewear) */
    const aliasToLabel = new Map();
    for (const [label, list] of Object.entries(group.aliases || {})) {
      for (const alias of list) aliasToLabel.set(norm(alias), label);
    }

    /* config ke pehle shabd ki spelling (idee -> IDEE) */
    const known = new Map(
      (group.options || []).map((o) => [norm(String(o).split(/\s+/)[0]), String(o).split(/\s+/)[0]]),
    );

    const used = new Set();
    const options = [];

    /* 1) config ke options, usi order me, sirf wahi jo products me hain */
    for (const label of group.options || []) {
      const key = norm(label);
      const hasAlias = [...aliasToLabel].some(
        ([alias, l]) => l === label && found.has(alias),
      );
      if (found.has(key) || hasAlias) {
        options.push(label);
        used.add(key);
        for (const [alias, l] of aliasToLabel) if (l === label) used.add(alias);
      }
    }

    /* 2) naye values jo config me nahi the (A-Z) */
    const extra = [...found.entries()]
      .filter(([key]) => !used.has(key))
      .map(([, value]) => pretty(value, known))
      .sort((a, b) => a.localeCompare(b));

    return { ...group, options: [...options, ...extra] };
  });

  return { ...config, groups };
}   