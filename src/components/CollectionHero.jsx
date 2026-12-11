import "@/styles/collectionHero.css";

/* true karoge to image ke upar "Contact Lenses by Alcon" heading bhi dikhegi.
   false = heading sirf Google / screen reader ke liye (image me text ho to false rakho) */
const SHOW_TITLE = false;

/* Collection banner: desktop image + mobile image (768px se chhoti screen par)
   banner = { desktop, mobile, alt }                                          */
export default function CollectionHero({ banner, title, name }) {
  if (!banner) return null;

  return (
    <section className="chero">
      <picture>
        {banner.mobile && (
          <source media="(max-width: 768px)" srcSet={banner.mobile} />
        )}
        <img
          className="chero-img"
          src={banner.desktop || banner.mobile}
          alt={banner.alt || title}
          fetchPriority="high"
        />
      </picture>

      <h1 className={SHOW_TITLE ? "chero-title" : "chero-title chero-title--hidden"}>
        {title}
      </h1>
    </section>
  );
}