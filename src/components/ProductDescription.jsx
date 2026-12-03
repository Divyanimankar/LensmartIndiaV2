"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import RichText from "@/components/RichText";
import "../styles/productDescription.css";

/* =========================================================
   ProductDescription — one description section for
   contact lenses, sunglasses and eyeglasses

   Props
   - productType    "contact-lenses" | "sunglasses" | "eyeglasses"
   - product        the product object from the page
   - storeName      (optional) default "LensMartIndia"
   - defaultOpen    (optional) id of the panel open on first load
                    (default "details"; "" opens none)
   - className      (optional) extra class on the section

   Glasses only
   - selectedSize   currently selected frame size ("S", "M" ...)

   Contact lenses only (already worked out by the page)
   - lensKind       e.g. "Spherical" / "Toric"
   - scheduleLabel  e.g. "Monthly"
   - packLabel      e.g. "30 lenses/box"

   Layout and behaviour come from the sunglasses/eyeglasses
   section (intro + accordions, product specs, size, care,
   shipping). The keyword-rich heading, intro copy and
   brand / manufacturer details come from the contact lens
   section.

   SEO
   - Every panel is always in the HTML. Closed panels are only
     hidden, never removed, so the text is there for crawlers and
     for text-only readers.
   - One <h2> for the section; each accordion title is an <h3>.
   - Specs use a <dl> (term / value pairs).

   Accessibility
   - Standard accordion pattern: button inside a heading,
     aria-expanded, aria-controls, and a labelled region.
========================================================= */

const SIZE_NAMES = { S: "Small", M: "Medium", L: "Large", XL: "Extra Large" };

const filled = (value) =>
  value !== undefined && value !== null && String(value).trim() !== "";

/* Shopify product description (HTML): the page already has one H1,
   so <h1> becomes <h2>, and empty paragraphs (big gaps) are removed */
const cleanDescriptionHtml = (product) => {
  const raw =
    product.descriptionHtml || product.description_html || product.bodyHtml || "";

  return filled(raw)
    ? String(raw)
        .replace(/<h1(\s|>)/gi, "<h2$1")
        .replace(/<\/h1>/gi, "</h2>")
        .replace(/<p[^>]*>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, "")
        .trim()
    : "";
};

/* ---------- content for each product type ---------- */

function buildContact({ product, storeName, lensKind, scheduleLabel, packLabel }) {
  const name = product.name;

  /* Shopify metaobject "Contact Lenses Product Details" first,
     old values as fallback when a product has no metaobject linked */
  const d = product.details || {};

  const specs = [
    ["Replacement Schedule", d.replacement_schedule || scheduleLabel],
    ["Lens Type", d.lens_type || lensKind],
    ["Lenses per Box", d.lenses_per_box || packLabel],
    ["Material", d.material],
    ["Water Content", d.water_content],
    ["Base Curve", d.base_curve],
    ["Diameter", d.diameter],
    ["Brand", d.brand || product.brand],
    ["Manufacturer", d.manufacturer || product.manufacturer],
  ];

  /* "About the lenses" text written in Shopify (metaobject field
     "about_lenses" or product metafield). One paragraph per line.
     If it is empty, the old template text below is shown. */
  const aboutRaw = d.about_lenses || product.aboutLenses;
  const aboutParagraphs = filled(aboutRaw)
    ? String(aboutRaw)
        .split(/\r?\n+/)
        .map((line) => line.trim())
        .filter(Boolean)
    : [];

  /* Product description written in Shopify (Products > Description).
     Page already has one H1, so any <h1> inside is shown as <h2>. */
  const rawHtml =
    product.descriptionHtml || product.description_html || product.bodyHtml || "";
  const descriptionHtml = filled(rawHtml)
    ? String(rawHtml)
        .replace(/<h1(\s|>)/gi, "<h2$1")
        .replace(/<\/h1>/gi, "</h2>")
        /* remove empty paragraphs (they create big gaps) */
        .replace(/<p[^>]*>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, "")
        .trim()
    : "";

  return {
    eyebrow: "ABOUT THE LENSES",
    descriptionHtml,
    heading: `Buy ${name} Contact Lenses Online in India`,
    intro: aboutParagraphs.length ? aboutParagraphs : [
      <>
        Buy <strong>{name}</strong> contact lenses online from {storeName}.
        This product is designed for comfortable and convenient everyday
        vision use. Please check your contact lens prescription and product
        specifications before placing your order.
      </>,
      filled(product.brand) && (
        <>
          <strong>{name}</strong> is from <strong>{product.brand}</strong>
          {filled(product.manufacturer)
            ? ` and is manufactured by ${product.manufacturer}.`
            : "."}
          {filled(packLabel) ? ` This product is available as ${packLabel}.` : ""}
        </>
      ),
    ],
    sections: [
      { id: "details", title: "Product Details", specs },
      ...(filled(product.designedFor)
        ? [
            {
              id: "designed-for",
              title: "Contacts Designed For",
              richText: product.designedFor,
            },
          ]
        : []),
      {
        id: "shipping",
        title: "Shipping & Returns",
        text: "Delivery and replacement are subject to store policy. Please check your order details at checkout.",
      },
    ],
  };
}

function buildGlasses({ product, productType, storeName, selectedSize }) {
  const isSun = productType === "sunglasses";
  const noun = isSun ? "sunglasses" : "eyeglasses";
  const sizeKey = selectedSize || product.frameSize;
  const fit = SIZE_NAMES[sizeKey] || sizeKey;

  /* extra data from Shopify (sunglasses + eyeglasses): frame details, lens, care */
  const fd = product.frameDetails || {};
  const mm = (value) => (filled(value) ? `${value} mm` : "");
  const lens = product.lensCompatibility;
  const care = product.care;
  const hasLens = lens && (lens.info || (lens.types || []).length);
  const hasCare =
    care && (care.cleaning || care.maintenance || care.storage);

  /* Lens Specifications (Shopify "Lens Details" metaobject): [label, value] rows */
  const lensRows = (Array.isArray(product.lensDetails) ? product.lensDetails : [])
    .map((row) => [row?.label, row?.value])
    .filter(([label, value]) => filled(label) && filled(value));

  /* "This Rectangle frame from VOGUE is made of Acetate." — only the parts we have */
  const facts = [
    filled(product.shape) && `${product.shape} frame`,
    filled(product.brand) && `from ${product.brand}`,
  ]
    .filter(Boolean)
    .join(" ");

  const factSentence = facts
    ? `This ${facts}${
        filled(product.material) ? ` is made of ${product.material}` : ""
      }.`
    : "";

  return {
    eyebrow: "ABOUT THE FRAME",
    descriptionHtml: cleanDescriptionHtml(product),
    heading: `Buy ${product.name} Online in India`,
    intro: [
      <>
        Buy <strong>{product.name}</strong> online from {storeName}.{" "}
        {factSentence}
      </>,
      filled(product.description) && product.description,
    ],
    sections: [
      {
        id: "details",
        title: "Product Details",
        specs: [
          ["Brand", product.brand],
          ["Material", product.material],
          ["Shape", product.shape],
          ["Fit", fit],
          ["Gender", fd.gender || product.category],
          ["Frame Type", fd.type],
          ["Lens Width", mm(fd.lensWidth)],
          ["Bridge Width", mm(fd.bridgeWidth)],
          ["Temple Length", mm(fd.templeLength)],
        ],
      },
      ...(lensRows.length
        ? [
            {
              id: "lens-specs",
              title: "Lens Specifications",
              specs: lensRows,
            },
          ]
        : []),
      {
        id: "size",
        title: "Size & Fit",
        text: filled(selectedSize) ? (
          <>
            Selected frame size: <strong>{selectedSize}</strong>. Choose the
            size that feels comfortable for you.
          </>
        ) : (
          "Choose the frame size that feels comfortable for you."
        ),
      },
      hasLens
        ? {
            id: "lens",
            title: "Lens Compatibility",
            blocks: [
              [
                "Prescription lenses",
                lens.prescriptionCompatible
                  ? "Yes, prescription lenses can be fitted in this frame."
                  : "Prescription lenses are not available for this frame.",
              ],
              [
                "Compatible lens types",
                (lens.types || []).join(", "),
              ],
              ["Lens information", lens.info],
            ],
          }
        : {
            id: "care",
            title: "Care Instructions",
            text: isSun
              ? "Keep your sunglasses in a protective case and clean the lenses with a soft microfiber cloth."
              : "Keep your eyewear in a protective case and clean the lenses with a soft microfiber cloth.",
          },
      hasCare
        ? {
            id: "maintenance",
            title: "Care & Maintenance",
            blocks: [
              ["Cleaning", care.cleaning],
              ["Maintenance", care.maintenance],
              ["Storage", care.storage],
            ],
          }
        : {
            id: "shipping",
            title: "Shipping & Returns",
            text: "Check delivery by pincode above. Easy replacement is available subject to store policy.",
          },
    ],
  };
}

/* ---------- component ---------- */

export default function ProductDescription({
  productType = "contact-lenses",
  product,
  storeName = "LensMartIndia",
  defaultOpen = "details",
  className = "",
  selectedSize,
  lensKind,
  scheduleLabel,
  packLabel,
}) {
  const baseId = useId();
  const [openId, setOpenId] = useState(defaultOpen);
  const router = useRouter();

  /* Shopify me data badalke is tab par wapas aane par page naya data le leta hai
     (har 15 second me ek baar se zyada nahi) */
  useEffect(() => {
    let last = Date.now();

    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - last < 15000) return;
      last = Date.now();
      router.refresh();
    };

    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);

    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [router]);

  if (!product) return null;

  const content =
    productType === "contact-lenses"
      ? buildContact({ product, storeName, lensKind, scheduleLabel, packLabel })
      : buildGlasses({ product, productType, storeName, selectedSize });

  const headingId = `${baseId}-heading`;

  /* FAQs from Shopify "Product FAQs" (contact lenses only) */
  const faqList = (product.faqs || [])
    .map((f) => ({
      q: String(f?.question || f?.q || "").trim(),
      a: String(f?.answer || f?.a || "").trim(),
    }))
    .filter((f) => f.q && f.a);

  const faqSchema = faqList.length
    ? JSON.stringify({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqList.map(({ q, a }) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      }).replace(/</g, "\\u003c")
    : "";

  return (
    <section
      className={`pd pd--${productType} ${faqList.length ? "pd--has-faq" : ""} ${className}`.trim()}
      {...(content.descriptionHtml
        ? { "aria-label": "About the lenses" }
        : { "aria-labelledby": headingId })}
    >
      <style>{`
        .pd-desc{font-size:15px;line-height:1.75;color:inherit;text-align:justify;text-justify:inter-word;-webkit-hyphens:auto;hyphens:auto;overflow-wrap:break-word}
        .pd-desc h2{font-size:26px;line-height:1.25;margin:0 0 16px;text-align:left;-webkit-hyphens:none;hyphens:none}
        .pd-desc h3{font-size:17px;line-height:1.3;margin:24px 0 8px;text-align:left;-webkit-hyphens:none;hyphens:none}
        .pd-desc p{margin:0 0 14px}
        .pd-desc p > strong:only-child{display:block;margin-top:24px;font-size:16px;line-height:1.3;text-align:left;-webkit-hyphens:none;hyphens:none}
        .pd-desc ul,.pd-desc ol{margin:0 0 16px;padding-left:22px}
        .pd-desc li{margin:0 0 8px;padding-left:2px}
        .pd-desc li:last-child{margin-bottom:0}
        @media (max-width:640px){.pd-desc{font-size:14.5px;line-height:1.7}.pd-desc h2{font-size:24px}}
        .pd-desc img{max-width:100%;height:auto}
        .pd-desc > :last-child{margin-bottom:0}
        .pd--has-faq .pd-grid{margin-bottom:0;padding-bottom:0;min-height:0}
        .pd--has-faq .pd-intro{margin-bottom:0;padding-bottom:0}
        .pd--has-faq .pd-accordions{margin-bottom:0}
        .pd-faq{margin-top:40px;padding-top:0}
        .pd-faq-title{margin:0 0 12px;font-size:32px;font-weight:600;line-height:1.25}
        @media (max-width:640px){.pd-faq{margin-top:28px}.pd-faq-title{font-size:24px}}
        .pd-faq .pd-item{margin:0}
        .pd-faq details > summary{list-style:none;cursor:pointer}
        .pd-faq details > summary::-webkit-details-marker{display:none}
        .pd-faq .pd-faq-minus{display:none}
        .pd-faq details[open] .pd-faq-plus{display:none}
        .pd-faq details[open] .pd-faq-minus{display:inline}
        .pd-faq .pd-faq-answer{margin:0 0 14px}
      `}</style>
      <div className="pd-inner">
        <div className="pd-grid">
          {/* INTRO */}

          <div className="pd-intro">
            <p className="pd-eyebrow">{content.eyebrow}</p>

            {content.descriptionHtml ? (
              <>
                {/* Shopify text has no heading of its own -> show the default one */}
                {!/^\s*<h[1-6][\s>]/i.test(content.descriptionHtml) && (
                  <h2 className="pd-heading" id={headingId}>
                    {content.heading}
                  </h2>
                )}
                <div
                  className="pd-desc"
                  dangerouslySetInnerHTML={{ __html: content.descriptionHtml }}
                />
              </>
            ) : (
              <>
                <h2 className="pd-heading" id={headingId}>
                  {content.heading}
                </h2>

                {content.intro.filter(Boolean).map((paragraph, index) => (
                  <p className="pd-text" key={index}>
                    {paragraph}
                  </p>
                ))}
              </>
            )}
          </div>

          {/* ACCORDIONS */}

          <div className="pd-accordions">
            {content.sections.map((section) => {
              const open = openId === section.id;
              const buttonId = `${baseId}-${section.id}-button`;
              const panelId = `${baseId}-${section.id}-panel`;
              const rows = (section.specs || []).filter(([, value]) =>
                filled(value),
              );

              return (
                <div className="pd-item" key={section.id}>
                  <h3 className="pd-item-title">
                    <button
                      type="button"
                      id={buttonId}
                      className="pd-trigger"
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={() => setOpenId(open ? "" : section.id)}
                    >
                      <span>{section.title}</span>
                      <span className="pd-icon" aria-hidden="true">
                        {open ? "−" : "+"}
                      </span>
                    </button>
                  </h3>

                  <div
                    className="pd-panel"
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    hidden={!open}
                  >
                    {section.specs ? (
                      <dl className="pd-specs">
                        {rows.map(([label, value]) => (
                          <div className="pd-spec" key={label}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : section.blocks ? (
                      <div className="pd-blocks">
                        {section.blocks
                          .filter(([, value]) => filled(value))
                          .map(([label, value]) => (
                            <div className="pd-block" key={label}>
                              <h4 className="pd-block-title">{label}</h4>
                              <p className="pd-text">{value}</p>
                            </div>
                          ))}
                      </div>
                    ) : section.richText ? (
                      <div className="pd-richtext">
                        <RichText value={section.richText} />
                      </div>
                    ) : (
                      <p className="pd-text">{section.text}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* FAQ — straight after the About section */}
        {faqList.length > 0 && (
          <div className="pd-faq">
            <h2 className="pd-item-title pd-faq-title">
              FAQ&apos;s
            </h2>

            {faqList.map(({ q, a }) => (
              <div className="pd-item" key={q}>
                <details>
                  <summary className="pd-trigger">
                    <span>{q}</span>
                    <span className="pd-icon pd-faq-plus" aria-hidden="true">
                      +
                    </span>
                    <span className="pd-icon pd-faq-minus" aria-hidden="true">
                      −
                    </span>
                  </summary>
                  <p className="pd-text pd-faq-answer">{a}</p>
                </details>
              </div>
            ))}

            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: faqSchema }}
            />
          </div>
        )}
      </div>
    </section>
  );
}