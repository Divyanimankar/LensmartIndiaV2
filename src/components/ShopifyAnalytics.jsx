"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  useShopifyCookies,
  sendShopifyAnalytics,
  AnalyticsEventName,
  getClientBrowserParameters,
  ShopifySalesChannel,
} from "@shopify/hydrogen-react";

/* =========================================================
   ShopifyAnalytics
   Har page visit Shopify ko bhejta hai, taaki Shopify Home par
   Sessions / Live visitors dikhe.

   Props (layout.jsx se aate hain)
   - shopId   Shopify shop ka number (SHOPIFY_SHOP_ID)
========================================================= */

const pageTypeOf = (path) => {
  if (path === "/") return "home";
  if (path.startsWith("/products/")) return "product";
  if (path.startsWith("/collections/")) return "collection";
  if (path.startsWith("/cart")) return "cart";
  if (path.startsWith("/search")) return "search";
  if (path.startsWith("/blogs") || path.startsWith("/blog")) return "article";
  return "page";
};

export default function ShopifyAnalytics({ shopId }) {
  const pathname = usePathname();

  /* tracking cookies / consent: same-domain proxy /api/<version>/graphql.json se */
  const ready = useShopifyCookies({ fetchTrackingValues: true });

  useEffect(() => {
    if (!ready || !shopId) return;

    /* localhost par https nahi hota, isliye wahan analytics nahi bhejte */
    if (/^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)) return;

    try {
      sendShopifyAnalytics(
        {
          eventName: AnalyticsEventName.PAGE_VIEW,
          payload: {
            ...getClientBrowserParameters(),
            shopifySalesChannel: ShopifySalesChannel.headless,
            shopId: `gid://shopify/Shop/${String(shopId).trim()}`,
            currency: "INR",
            acceptedLanguage: "EN",
            hasUserConsent: true,
            analyticsAllowed: true,
            marketingAllowed: false,
            saleOfDataAllowed: false,
            pageType: pageTypeOf(pathname || "/"),
          },
        },
        window.location.host,
      ).catch((error) => console.warn("Shopify analytics:", error));
    } catch (error) {
      console.warn("Shopify analytics:", error);
    }
  }, [ready, pathname, shopId]);

  return null;
}