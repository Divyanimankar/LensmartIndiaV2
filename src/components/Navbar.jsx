"use client";

import { useEffect, useState } from "react";
import { useBump, useStoredCount, useStoredUnits } from "@/lib/motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import "../styles/navbar.css";
import { createSlug } from "@/lib/slug";
import SearchBox from "./SearchBox";

/* =========================================================
   NAVBAR:  HOME | BRANDS | MEN | WOMEN | KIDS | SALE | ABOUT US

   MEN / WOMEN / KIDS  ->  Eyeglasses, Sunglasses,
                           Computer Glasses, Reading Glasses
   (Shape filter ab page ke filter me hai, menu me nahi)

   IMAGES:  har tile ki apni alag image hai (neeche NAV_IMAGES me).
   Image public/images/nav/ folder me daalo:
     MEN / WOMEN / KIDS tiles -> portrait 4:5 (jaise 800x1000)
     BRANDS tiles             -> landscape 4:3 (jaise 1200x900)
   Agar file .jpg ya .png hai to NAV_IMAGES me sirf us line ka extension badlo.
   Image na mile to fallback image dikhti hai, menu kabhi khaali nahi dikhega.
========================================================= */

const NAV_IMAGES = {
  brands: {
    eyeglasses: "/images/brands-eyeglasses.webp",
    sunglasses: "/images/brands-sunglasses.webp",
  },
  men: {
    eyeglasses: "/images/men-eyeglasses.webp",
    sunglasses: "/images/men-sunglasses.webp",
    computer: "/images/men-computer.webp",
    reading: "/images/men-reading.webp",
  },
  women: {
    eyeglasses: "/images/women-eyeglasses.webp",
    sunglasses: "/images/women-sunglasses.webp",
    computer: "/images/women-computer.webp",
    reading: "/images/women-reading.webp",
  },
  kids: {
    eyeglasses: "/images/kids-eyeglasses.webp",
    sunglasses: "/images/kids-sunglasses.webp",
    computer: "/images/kids-computer.webp",
    reading: "/images/kids-reading.webp",
  },
};

/* MEN / WOMEN / KIDS ke andar ke 4 items */
const GLASS_ITEMS = [
  {
    key: "eyeglasses",
    label: "Eyeglasses",
    suffix: "eyeglasses",
    fallback: "/images/eyeglasses.webp",
  },
  {
    key: "sunglasses",
    label: "Sunglasses",
    suffix: "sunglasses",
    fallback: "/images/sunglasses.png",
  },
  {
    key: "computer",
    label: "Computer Glasses",
    suffix: "computer-glasses",
    fallback: "/images/categorycomputerglasses.png",
  },
  {
    key: "reading",
    label: "Reading Glasses",
    suffix: "reading-glasses",
    fallback: "/images/categoryreadingglasses.png",
  },
];

/* handle = Shopify collection ka naam:
   /collections/mens-sunglasses, /collections/womens-computer-glasses,
   /collections/kids-reading-glasses ... */
const GENDERS = [
  { key: "men", label: "MEN", title: "Men", handle: "mens" },
  { key: "women", label: "WOMEN", title: "Women", handle: "womens" },
  { key: "kids", label: "KIDS", title: "Kids", handle: "kids" },
];

/* Brands (dono me same 3 brands) */
const EYEGLASS_BRANDS = [
  { label: "IDEE" },
  { label: "IDEE Young" },
  { label: "IDEE Black" },
];

const SUNGLASS_BRANDS = [
  { label: "IDEE" },
  { label: "IDEE Young" },
  { label: "IDEE Black" },
];

const BRAND_TILES = [
  {
    label: "Eyeglasses",
    sub: "Shop all brands",
    href: "/collections/eyeglasses",
    image: NAV_IMAGES.brands.eyeglasses,
    fallback: "/images/eyeglasses.webp",
  },
  {
    label: "Sunglasses",
    sub: "Shop all brands",
    href: "/collections/sunglasses",
    image: NAV_IMAGES.brands.sunglasses,
    fallback: "/images/sunglasses.png",
  },
];

/* =========================================================
   LINK HELPERS
========================================================= */

const HANDLE_OF = Object.fromEntries(GENDERS.map((g) => [g.key, g.handle]));

/* gender = "men" | "women" | "kids"  ->  /collections/mens-sunglasses etc. */
const itemHref = (gender, item) =>
  item.href || `/collections/${HANDLE_OF[gender]}-${item.suffix}`;

const brandLinks = (list, suffix) =>
  list.map((b) => ({
    ...b,
    href: `/collections/${createSlug(b.label)}-${suffix}`,
  }));

const eyeBrandLinks = brandLinks(EYEGLASS_BRANDS, "eyeglasses");
const sunBrandLinks = brandLinks(SUNGLASS_BRANDS, "sunglasses");

const BRAND_SLUGS = [
  ...new Set(
    [...EYEGLASS_BRANDS, ...SUNGLASS_BRANDS].map((b) => createSlug(b.label))
  ),
];

/* =========================================================
   ICONS
========================================================= */

const ChevronDown = () => (
  <svg className="nav-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M6 9L12 15L18 9"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ArrowRight = () => (
  <svg className="menu-arrow" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M5 12H19M14 7L19 12L14 17"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="M16 16L21 21" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const UserIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.6" />
    <path
      d="M5 21C5 17.1 8.1 14 12 14C15.9 14 19 17.1 19 21"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

const HeartIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M20.8 4.6C18.8 2.6 15.5 2.6 13.5 4.6L12 6.1L10.5 4.6C8.5 2.6 5.2 2.6 3.2 4.6C1.1 6.7 1.1 10 3.2 12L12 20.8L20.8 12C22.9 10 22.9 6.7 20.8 4.6Z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

const CartIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M3 4H5L7 16H18L21 8H6"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="9" cy="20" r="1.2" fill="currentColor" />
    <circle cx="18" cy="20" r="1.2" fill="currentColor" />
  </svg>
);

const MenuIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 7H20M4 12H20M4 17H20" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M6 6L18 18M18 6L6 18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);


const SaleLogo = () => <span className="sale-logo" role="img" aria-label="Sale" />;

/* =========================================================
   SMALL SHARED PIECES
========================================================= */

function Badge({ text }) {
  if (!text) return null;
  return <span className={`menu-badge menu-badge-${createSlug(text)}`}>{text}</span>;
}

/* image tile: pehle apni image, na mile to fallback */
function Tile({ href, label, sub = "Shop now", image, fallback }) {
  return (
    <Link href={href} className="nm-tile">
      <span
        className="nm-tile-img"
        style={{ backgroundImage: `url(${image}), url(${fallback})` }}
        aria-hidden="true"
      />
      <span className="nm-tile-label">
        <strong>{label}</strong>
        <span>
          {sub}
          <ArrowRight />
        </span>
      </span>
    </Link>
  );
}

/* =========================================================
   DESKTOP MEGA MENUS
========================================================= */

function GenderMegaMenu({ gender }) {
  return (
    <div className="mega-menu">
      <div className="nm-layout">
        <div className="nm-links-col">
          <p className="nm-links-title">SHOP {gender.label}</p>
          <div className="nm-links">
            {GLASS_ITEMS.map((item) => (
              <Link href={itemHref(gender.key, item)} key={item.key}>
                {item.label}
                <ArrowRight />
              </Link>
            ))}
          </div>
        </div>

        <div className="nm-tiles">
          {GLASS_ITEMS.map((item) => (
            <Tile
              key={item.key}
              href={itemHref(gender.key, item)}
              label={item.label}
              image={NAV_IMAGES[gender.key][item.key]}
              fallback={item.fallback}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function BrandsMegaMenu() {
  const column = (title, links) => (
    <div className="nm-links-col">
      <p className="nm-links-title">{title}</p>
      <div className="nm-links">
        {links.map((link) => (
          <Link href={link.href} key={link.label}>
            <span>
              {link.label}
              <Badge text={link.badge} />
            </span>
            <ArrowRight />
          </Link>
        ))}
      </div>
    </div>
  );

  return (
    <div className="mega-menu">
      <div className="nm-layout nm-layout--brands">
        {column("EYEGLASS BRANDS", eyeBrandLinks)}
        {column("SUNGLASS BRANDS", sunBrandLinks)}

        <div className="nm-tiles nm-tiles--two">
          {BRAND_TILES.map((tile) => (
            <Tile key={tile.label} {...tile} />
          ))}
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   MOBILE
========================================================= */

function MobileAccordion({
  title,
  children,
  activeMenu,
  setActiveMenu,
  active = false,
}) {
  const isOpen = activeMenu === title;

  return (
    <div className={`mobile-accordion ${isOpen ? "mobile-accordion-open" : ""} ${active ? "mobile-current-section" : ""}`}>
      <button
        type="button"
        className="mobile-accordion-button"
        onClick={() => setActiveMenu(isOpen ? null : title)}
        aria-expanded={isOpen}
      >
        <span>{title}</span>
        <ChevronDown />
      </button>
      {isOpen && <div className="mobile-accordion-content">{children}</div>}
    </div>
  );
}

function MobileSubAccordion({ title, links, scroll = false, onNavigate }) {
  const [open, setOpen] = useState(false);

  return (
    <div className={`mobile-sub-accordion ${open ? "mobile-sub-accordion-open" : ""}`}>
      <button
        type="button"
        className="mobile-sub-accordion-button"
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
      >
        <span>{title}</span>
        <span className="mobile-sub-toggle" />
      </button>

      {open && (
        <div className={scroll ? "mobile-brand-scroll" : "mobile-sub-content"}>
          {links.map((link) => (
            <Link href={link.href} key={link.label} onClick={onNavigate}>
              <span>
                {link.label}
                <Badge text={link.badge} />
              </span>
              <ArrowRight />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function MobileGenderMenu({ gender, onNavigate }) {
  return (
    <div className="mobile-category-menu">
      <div className="mobile-primary-links">
        {GLASS_ITEMS.map((item) => (
          <Link
            href={itemHref(gender.key, item)}
            key={item.key}
            onClick={onNavigate}
          >
            <span>{item.label}</span>
            <ArrowRight />
          </Link>
        ))}
      </div>
    </div>
  );
}

function MobileBrandsMenu({ onNavigate }) {
  return (
    <div className="mobile-category-menu">
      <MobileSubAccordion
        title="Eyeglass brands"
        links={eyeBrandLinks}
        onNavigate={onNavigate}
      />
      <MobileSubAccordion
        title="Sunglass brands"
        links={sunBrandLinks}
        onNavigate={onNavigate}
      />
    </div>
  );
}

/* =========================================================
   WISHLIST COUNT
========================================================= */

function useWishlistCount() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const update = () => {
      try {
        const saved = JSON.parse(localStorage.getItem("lensmartWishlist"));
        const valid = Array.isArray(saved)
          ? saved.filter((item) => item && item.id !== undefined)
          : [];
        setCount(valid.length);
      } catch {
        setCount(0);
      }
    };

    update();
    window.addEventListener("wishlistUpdated", update);
    window.addEventListener("storage", update);

    return () => {
      window.removeEventListener("wishlistUpdated", update);
      window.removeEventListener("storage", update);
    };
  }, []);

  return count;
}

/* =========================================================
   MAIN NAVBAR
========================================================= */

/* menu prop abhi use nahi hota (menu ab code me hai); purane callers na tootein
   isliye accept karte hain */
export default function Navbar() {
  const pathname = usePathname();
  const wishlistCount = useWishlistCount();
  const cartCount = useStoredCount("lensmartCart", "cartUpdated");
  const wishBump = useBump(wishlistCount);
  const cartUnits = useStoredUnits("lensmartCart", "cartUpdated");
  const cartBump = useBump(cartUnits);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeMobileMenu, setActiveMobileMenu] = useState(null);
  const [showMobileSearch, setShowMobileSearch] = useState(false);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setActiveMobileMenu(null);
    setShowMobileSearch(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      setMobileMenuOpen(false);
      setActiveMobileMenu(null);
      setShowMobileSearch(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  /* ---------- active states ---------- */
  const isHomeActive = pathname === "/";

  const isBrandsActive = BRAND_SLUGS.some(
    (slug) =>
      pathname.startsWith(`/collections/${slug}-`) ||
      pathname.startsWith(`/eyeglasses/brand/${slug}`) ||
      pathname.startsWith(`/sunglasses/brand/${slug}`)
  );

  const isGenderActive = (key) => {
    const slugs = [key, key === "women" ? "womens" : key === "men" ? "mens" : key];
    return slugs.some(
      (s) =>
        pathname.startsWith(`/collections/${s}-`) ||
        pathname.startsWith(`/eyeglasses/category/${s}`) ||
        pathname.startsWith(`/sunglasses/category/${s}`)
    );
  };

  const isOffersActive = pathname === "/sale" || pathname.startsWith("/sale/");
  const isAboutActive = pathname === "/about-us" || pathname.startsWith("/about-us/");
  const isAccountActive =
    pathname === "/my-account" ||
    pathname.startsWith("/my-account/") ||
    pathname === "/register";
  const isWishlistActive = pathname === "/wishlist" || pathname.startsWith("/wishlist/");
  const isCartActive = pathname === "/cart" || pathname.startsWith("/cart/");

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    setActiveMobileMenu(null);
  };

  const toggleMobileMenu = () => {
    setMobileMenuOpen((previous) => {
      const next = !previous;
      if (next) {
        setShowMobileSearch(false);
      } else {
        setActiveMobileMenu(null);
      }
      return next;
    });
  };

  const toggleMobileSearch = () => {
    setShowMobileSearch((previous) => {
      const next = !previous;
      if (next) {
        setMobileMenuOpen(false);
        setActiveMobileMenu(null);
      }
      return next;
    });
  };

  const handleDesktopCategoryClick = (event) => {
    const menuItem = event.currentTarget.closest(".mega-menu-parent");
    if (menuItem) menuItem.blur?.();
  };

  const renderDesktopCategory = ({ href, label, active, children }) => (
    <div className={`nav-menu-item mega-menu-parent ${active ? "nav-item-active" : ""}`}>
      <div className="main-nav-link">
        <Link
          href={href}
          className="main-nav-category-link"
          onClick={handleDesktopCategoryClick}
        >
          {label}
        </Link>
        <span className="nav-dropdown-icon">
          <ChevronDown />
        </span>
      </div>
      {children}
    </div>
  );

  return (
    <>
      <header className="main-header">
        <div className="navbar-container">
          <button
            type="button"
            className="mobile-menu-button"
            onClick={toggleMobileMenu}
            aria-label="Navigation menu"
            aria-controls="mobile-navigation"
            aria-expanded={mobileMenuOpen}
          >
            <MenuIcon />
          </button>

          <Link href="/" className="navbar-logo" onClick={closeMobileMenu}>
            <img src="/images/logo.png" alt="LensMartIndia" />
          </Link>

          {/* DESKTOP NAVIGATION */}
          <nav
            className="desktop-navigation"
            onClickCapture={(event) => {
              /* picking a link closes the open mega menu straight away; it
                 stays closed until the pointer leaves it, so it never
                 lingers over the page that is loading. */
              const link = event.target.closest?.("a");
              const parent = link?.closest(".mega-menu-parent");
              if (parent) {
                parent.setAttribute("data-menu-closed", "true");
                link.blur?.();
              }
            }}
            onMouseOut={(event) => {
              const parent = event.target.closest?.(".mega-menu-parent");
              if (
                parent?.hasAttribute("data-menu-closed") &&
                !parent.contains(event.relatedTarget)
              ) {
                parent.removeAttribute("data-menu-closed");
              }
            }}
          >
            <div className={`nav-menu-item ${isHomeActive ? "nav-item-active" : ""}`}>
              <Link href="/" className="main-nav-link simple-link">HOME</Link>
            </div>

            {renderDesktopCategory({
              href: "/collections/eyeglasses",
              label: "BRANDS",
              active: isBrandsActive,
              children: <BrandsMegaMenu />,
            })}

            {GENDERS.map((gender) => (
              <div key={gender.key} className="nav-menu-slot">
                {renderDesktopCategory({
                  href: `/collections/${gender.handle}-eyeglasses`,
                  label: gender.label,
                  active: isGenderActive(gender.key),
                  children: <GenderMegaMenu gender={gender} />,
                })}
              </div>
            ))}

            <div className={`nav-menu-item ${isOffersActive ? "nav-item-active" : ""}`}>
              <Link href="/sale" className="main-nav-link simple-link sale-nav-link" aria-label="Sale">
                <SaleLogo />
              </Link>
            </div>

            <div className={`nav-menu-item ${isAboutActive ? "nav-item-active" : ""}`}>
              <Link href="/about-us" className="main-nav-link simple-link">ABOUT US</Link>
            </div>
          </nav>

          {/* DESKTOP ACTIONS */}
          <div className="navbar-actions">
            <div className="navbar-search-wrap">
              <SearchBox variant="desktop" />
            </div>

            <Link href="/my-account" className={`navbar-action-icon ${isAccountActive ? "action-active" : ""}`} aria-label="My Account">
              <UserIcon />
            </Link>

            <Link
              href="/wishlist"
              className={`navbar-action-icon ${isWishlistActive ? "action-active" : ""}`}
              aria-label={`Wishlist${wishlistCount ? `, ${wishlistCount} items` : ""}`}
            >
              <HeartIcon />
              {wishlistCount > 0 && (
                <span className="wishlist-badge" key={wishBump}>
                  {wishlistCount > 99 ? "99+" : wishlistCount}
                </span>
              )}
            </Link>

            <Link
              href="/cart"
              className={`navbar-action-icon ${isCartActive ? "action-active" : ""}`}
              aria-label={`Cart${cartCount ? `, ${cartCount} items` : ""}`}
              data-bumped={cartBump ? "true" : undefined}
            >
              <CartIcon key={`icon-${cartBump}`} />
              {cartCount > 0 && (
                <span className="wishlist-badge cart-badge" key={`badge-${cartBump}`}>
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </Link>
          </div>

          {/* MOBILE ACTIONS */}
          <div className="mobile-header-actions">
            <button
              type="button"
              className={`mobile-header-icon ${showMobileSearch ? "action-active" : ""}`}
              onClick={toggleMobileSearch}
              aria-label="Search"
            >
              {showMobileSearch ? <CloseIcon /> : <SearchIcon />}
            </button>
            <Link href="/my-account" className={`mobile-header-icon ${isAccountActive ? "action-active" : ""}`} onClick={closeMobileMenu} aria-label="My Account">
              <UserIcon />
            </Link>

            <Link
              href="/wishlist"
              className={`mobile-header-icon ${isWishlistActive ? "action-active" : ""}`}
              onClick={closeMobileMenu}
              aria-label={`Wishlist${wishlistCount ? `, ${wishlistCount} items` : ""}`}
            >
              <HeartIcon />
              {wishlistCount > 0 && (
                <span className="wishlist-badge" key={wishBump}>
                  {wishlistCount > 99 ? "99+" : wishlistCount}
                </span>
              )}
            </Link>

            <Link
              href="/cart"
              className={`mobile-header-icon ${isCartActive ? "action-active" : ""}`}
              onClick={closeMobileMenu}
              aria-label={`Cart${cartCount ? `, ${cartCount} items` : ""}`}
              data-bumped={cartBump ? "true" : undefined}
            >
              <CartIcon key={`icon-${cartBump}`} />
              {cartCount > 0 && (
                <span className="wishlist-badge cart-badge" key={`badge-${cartBump}`}>
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {showMobileSearch && (
          <div className="mobile-header-search-wrapper">
            <SearchBox
              variant="mobile"
              autoFocus
              onNavigate={() => {
                closeMobileMenu();
                setShowMobileSearch(false);
              }}
            />
          </div>
        )}
      </header>

      {/* MOBILE DRAWER */}
      <nav
        id="mobile-navigation"
        className={`mobile-navigation ${mobileMenuOpen ? "mobile-navigation-open" : ""}`}
        aria-hidden={!mobileMenuOpen}
      >
        <div className="mobile-drawer-header">
          <div className="mobile-drawer-title">MENU</div>
          <button type="button" className="mobile-drawer-close" onClick={closeMobileMenu} aria-label="Close menu">
            <CloseIcon />
          </button>
        </div>

        <div className="mobile-menu-content">
          <Link
            href="/"
            className={`mobile-simple-link ${isHomeActive ? "mobile-current-link" : ""}`}
            onClick={closeMobileMenu}
          >
            HOME
          </Link>

          <MobileAccordion
            title="BRANDS"
            activeMenu={activeMobileMenu}
            setActiveMenu={setActiveMobileMenu}
            active={isBrandsActive}
          >
            <MobileBrandsMenu onNavigate={closeMobileMenu} />
          </MobileAccordion>

          {GENDERS.map((gender) => (
            <MobileAccordion
              key={gender.key}
              title={gender.label}
              activeMenu={activeMobileMenu}
              setActiveMenu={setActiveMobileMenu}
              active={isGenderActive(gender.key)}
            >
              <MobileGenderMenu gender={gender} onNavigate={closeMobileMenu} />
            </MobileAccordion>
          ))}

          <Link
            href="/sale"
            className={`mobile-simple-link mobile-sale-link ${isOffersActive ? "mobile-current-link" : ""}`}
            onClick={closeMobileMenu}
            aria-label="Sale"
          >
            <SaleLogo />
          </Link>

          <Link
            href="/about-us"
            className={`mobile-simple-link ${isAboutActive ? "mobile-current-link" : ""}`}
            onClick={closeMobileMenu}
          >
            ABOUT US
          </Link>
        </div>
      </nav>

      {mobileMenuOpen && (
        <button
          type="button"
          className="mobile-menu-overlay"
          onClick={closeMobileMenu}
          aria-label="Close menu"
        />
      )}
    </>
  );
}