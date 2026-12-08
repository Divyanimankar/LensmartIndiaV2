"use client";

import { parseVariantName, frameStyle, lensStyle } from "@/lib/variantColor";
import "../styles/colorPicker.css";

/* Swatch: outer ring = frame colour(s), centre = lens (only if the name has "|") */
export function Swatch({ name, size = "md" }) {
  const { frame, lens } = parseVariantName(name);
  const lensBg = lensStyle(lens);

  return (
    <span className={`colorpick-swatch colorpick-swatch--${size}`} style={frameStyle(frame)} aria-hidden="true">
      {lensBg && <span className="colorpick-swatch-lens" style={lensBg} />}
    </span>
  );
}

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

/*
  colors   : [{ name }]            name = exact Shopify value, e.g. "Shiny Gold | Smoke Gradient"
  selected : selected colour name
  onSelect : (colorObject) => void
*/
export default function ColorPicker({ colors = [], selected, onSelect }) {
  const current = parseVariantName(selected);

  return (
    <div className="colorpick">
      <div className="colorpick-head">
        <span className="colorpick-title">Color</span>
        <span className="colorpick-count">{colors.length} options</span>
      </div>

      {/* chosen colour: frame and lens on their own lines */}
      <dl className="colorpick-current" aria-live="polite">
        <div>
          <dt>Frame</dt>
          <dd>{current.frame || "-"}</dd>
        </div>
        {current.lens && (
          <div>
            <dt>Lens</dt>
            <dd>{current.lens}</dd>
          </div>
        )}
      </dl>

      <div className="colorpick-list" role="group" aria-label="Choose a color">
        {colors.map((color) => {
          const { frame, lens } = parseVariantName(color.name);
          const active = color.name === selected;

          return (
            <button
              type="button"
              key={color.name}
              className={`colorpick-card${active ? " is-active" : ""}`}
              onClick={() => onSelect(color)}
              aria-pressed={active}
              title={color.name}
            >
              <Swatch name={color.name} />
              <span className="colorpick-text">
                <span className="colorpick-frame">{frame}</span>
                {lens && <span className="colorpick-lens">{lens}</span>}
              </span>
              {active && (
                <span className="colorpick-tick">
                  <CheckIcon />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}