// components/BrandsWeCarry.jsx
"use client";

const brands = [
  { src: "/images/b1.png", alt: "IDEE Eyewear", height: 110 },
  { src: "/images/b2.png", alt: "Police Eyewear", height: 85 },
  { src: "/images/b3.png", alt: "Irus Eyewear", height: 110 },
  { src: "/images/b4.png", alt: "Guess", height: 75 },
  { src: "/images/b5.png", alt: "Furla", height: 95 },
  { src: "/images/b6.jpeg", alt: "Fila Eyewear", height: 95 },
  { src: "/images/b7.png", alt: "Chopard", height: 80 },
];

/* Hover: card upar uthta hai, white ho jata hai, halka teal border + shadow aata hai
   (contact lens page ke "Biofinity" card jaisa) */
const hoverCss = `
  .bwc-scroll {
    max-width: 1300px;
    margin: 0 auto;
    overflow-x: auto;
    /* shadow / upar uthne par kat na jaye */
    padding: 14px 0 22px;
  }

  .bwc-grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 16px;
    min-width: 900px;
  }

  .bwc-item {
    position: relative;
    height: 130px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 14px;
    box-sizing: border-box;
    border: 1px solid #e8e1d6;
    border-radius: 12px;
    background: #ffffff;
    cursor: pointer;
    transition:
      transform 0.25s ease,
      background 0.25s ease,
      border-color 0.25s ease,
      box-shadow 0.25s ease;
  }

  .bwc-item:hover,
  .bwc-item:focus-visible {
    z-index: 2;
    transform: translateY(-6px) scale(1.05);
    background: #ffffff;
    border-color: #bfe3e1;
    box-shadow: 0 14px 30px rgba(27, 107, 106, 0.16);
    outline: none;
  }

  .bwc-logo {
    width: 100%;
    display: block;
    object-fit: contain;
    object-position: center;
    mix-blend-mode: multiply;
    transition: transform 0.25s ease;
  }

  .bwc-item:hover .bwc-logo,
  .bwc-item:focus-visible .bwc-logo {
    transform: scale(1.04);
  }

  @media (prefers-reduced-motion: reduce) {
    .bwc-item,
    .bwc-logo {
      transition: none;
    }
    .bwc-item:hover,
    .bwc-item:focus-visible {
      transform: none;
    }
  }
`;

export default function BrandsWeCarry() {
  return (
    <section
      style={{
        backgroundColor: "#fffdf9",
        padding: "70px 20px",
        borderTop: "1px solid #eee6da",
      }}
    >
      <style>{hoverCss}</style>

      {/* Heading */}
      <div style={{ textAlign: "center", marginBottom: "50px" }}>
        <div
          style={{
            width: "60px",
            height: "1px",
            backgroundColor: "#8a7a66",
            margin: "0 auto 24px",
          }}
        />
        <h2
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: "48px",
            fontWeight: 400,
            letterSpacing: "2px",
            textTransform: "uppercase",
            color: "#1a1a1a",
            margin: 0,
          }}
        >
          Brands We Carry
        </h2>
      </div>

      {/* Brands row (7 cards in one line) */}
      <div className="bwc-scroll">
        <div className="bwc-grid">
          {brands.map((brand) => (
            <div className="bwc-item" key={brand.alt} tabIndex={0}>
              <img
                className="bwc-logo"
                src={brand.src}
                alt={brand.alt}
                style={{ height: `${brand.height}px` }}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}