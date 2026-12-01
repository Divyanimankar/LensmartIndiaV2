import "../styles/collectionDescription.css";

/* =========================================
   ProductFaq

   <ProductFaq faqs={extras.faqs} title="U4 Yearly: common questions" />

   faqs: list from Shopify "Product FAQs" metafield
         [{ question, answer }]  ({ q, a } also works)
   Nothing is shown when the list is empty.
   Same look as the collection page FAQ.
   FAQ schema (JSON-LD) is added for Google.
========================================= */

const toJsonLd = (data) => JSON.stringify(data).replace(/</g, "\\u003c");

export default function ProductFaq({ faqs = [], title = "Common questions" }) {
  const list = (faqs || [])
    .map((f) => ({
      q: String(f?.question || f?.q || "").trim(),
      a: String(f?.answer || f?.a || "").trim(),
    }))
    .filter((f) => f.q && f.a);

  if (list.length === 0) return null;

  const schema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: list.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };

  return (
    <section
      className="collection-desc product-faq"
      aria-label="Frequently asked questions"
    >
      <style>{`
        .collection-desc.product-faq{margin:0 auto;padding-top:24px;padding-bottom:24px}
        .product-faq .collection-desc__block{margin:0;padding-top:0;padding-bottom:0;border-top:0}
      `}</style>
      <div className="collection-desc__block">
        <div className="collection-desc__block-head">
          <h2 className="collection-desc__subtitle">{title}</h2>
        </div>

        <div className="collection-desc__faq">
          {list.map(({ q, a }) => (
            <details key={q} className="collection-desc__item">
              <summary>
                <span>{q}</span>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(schema) }}
      />
    </section>
  );
}