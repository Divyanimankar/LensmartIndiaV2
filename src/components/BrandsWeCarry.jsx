// components/BrandsWeCarry.jsx
"use client";

/* height = logo height on desktop (px). On smaller screens it shrinks by CSS. */
const brands = [
  { src: "/images/b1.png", alt: "IDEE Eyewear", height: 110 },
  { src: "/images/b2.png", alt: "Police Eyewear", height: 85 },
  { src: "/images/b3.png", alt: "Irus Eyewear", height: 110 },
  { src: "/images/b4.png", alt: "Guess", height: 75 },
  { src: "/images/b5.png", alt: "Furla", height: 95 },
  { src: "/images/b6.jpeg", alt: "Fila Eyewear", height: 95 },
  { src: "/images/b7.png", alt: "Chopard", height: 80 },
];

/* Layout (no horizontal scroll anywhere):
   - Desktop (1100px+)  : 7 cards in one row
   - Tablet (700-1099px): 4 cards per row, last row centered
   - Mobile (below 700px): one row, swipe left-right (no scrollbar shown)
   Hover: card lifts, turns white, soft teal border + shadow. */
const css = `
  .bwc-section {
    background-color: #fffdf9;
    padding: 70px 20px;
    border-top: 1px solid #eee6da;
    overflow-x: clip;
  }

  .bwc-head {
    text-align: center;
    margin-bottom: 50px;
  }

  .bwc-line {
    width: 60px;
    height: 1px;
    background-color: #8a7a66;
    margin: 0 auto 24px;
  }

  .bwc-title {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-size: 48px;
    font-weight: 400;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: #1a1a1a;
    margin: 0;
  }

  .bwc-wrap {
    max-width: 1300px;
    margin: 0 auto;
    /* space for the hover lift + shadow */
    padding: 14px 0 22px;
  }

  .bwc-grid {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 16px;
  }

  .bwc-item {
    position: relative;
    flex: 0 0 calc((100% - 6 * 16px) / 7);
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
    display: block;
    width: 100%;
    max-width: 100%;
    height: var(--logo-h);
    object-fit: contain;
    object-position: center;
    mix-blend-mode: multiply;
    transition: transform 0.25s ease;
  }

  .bwc-item:hover .bwc-logo,
  .bwc-item:focus-visible .bwc-logo {
    transform: scale(1.04);
  }

  /* TABLET: 4 per row */
  @media (max-width: 1099px) {
    .bwc-item {
      flex-basis: calc((100% - 3 * 16px) / 4);
      height: 120px;
    }
    .bwc-logo {
      height: calc(var(--logo-h) * 0.85);
    }
    .bwc-title {
      font-size: 40px;
    }
  }

  /* MOBILE: ek hi line me, ungli se left-right swipe (scrollbar nahi dikhta) */
  @media (max-width: 699px) {
    .bwc-section {
      padding: 40px 16px;
    }
    .bwc-head {
      margin-bottom: 22px;
    }
    .bwc-line {
      margin-bottom: 16px;
    }
    .bwc-title {
      font-size: 28px;
      letter-spacing: 1.5px;
    }
    .bwc-wrap {
      padding: 4px 0 8px;
    }
    .bwc-grid {
      flex-wrap: nowrap;
      justify-content: flex-start;
      gap: 12px;
      overflow-x: auto;
      scroll-snap-type: x mandatory;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: none;
      /* screen ke edge tak swipe ho */
      margin: 0 -16px;
      padding: 6px 16px 10px;
      scroll-padding-left: 16px;
    }
    .bwc-grid::-webkit-scrollbar {
      display: none;
    }
    .bwc-item {
      flex: 0 0 140px;
      height: 90px;
      padding: 0 10px;
      border-radius: 10px;
      scroll-snap-align: start;
    }
    .bwc-logo {
      height: calc(var(--logo-h) * 0.55);
    }
    /* no hover on touch screens: keep it still */
    .bwc-item:hover {
      transform: none;
    }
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
    <section className="bwc-section" aria-labelledby="bwc-heading">
      <style>{css}</style>

      {/* Heading */}
      <div className="bwc-head">
        <div className="bwc-line" />
        <h2 className="bwc-title" id="bwc-heading">
          Brands We Carry
        </h2>
      </div>

      {/* Brands */}
      <div className="bwc-wrap">
        <div className="bwc-grid">
          {brands.map((brand) => (
            <div className="bwc-item" key={brand.alt} tabIndex={0}>
              <img
                className="bwc-logo"
                src={brand.src}
                alt={brand.alt}
                style={{ "--logo-h": `${brand.height}px` }}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}