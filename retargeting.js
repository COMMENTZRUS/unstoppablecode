// ============================================================================
// Unstoppable Code — Unified Retargeting Hub (GA4, Google Ads, Meta, X & FTDP)
// Single source of truth loaded by /, /shop/, and /ebooks/.
// Fill in any Pixel/Tag ID below to activate that retargeting network site-wide.
// ============================================================================
(function () {
  var cfg = (window.UC_RETARGETING_CONFIG = {
    ga4Id: "G-H02ZJPGLG8",
    googleAdsId: "", // Paste Google Ads Tag ID (e.g. "AW-1234567890")
    metaPixelId: "", // Paste Meta Pixel ID (e.g. "123456789012345")
    xPixelId: "", // Paste X/Twitter Pixel ID (e.g. "o1abc")
    ftdpDeploymentId: "0xc23082c9f333ba6346fa5fd950b934439e171832921c08697ad766498acd2221",
    ftdpWallet: "4s35d4zUFAv1kkRtP1rCE2cvoGW2Aca9W9aM4atRbBpU",
  });

  // 1. Google Ads Remarketing (reuses already-loaded gtag.js)
  if (cfg.googleAdsId && typeof window.gtag === "function") {
    window.gtag("config", cfg.googleAdsId, {
      allow_google_signals: true,
      allow_ad_personalization_signals: true,
    });
  }

  // 2. Meta (Facebook / Instagram) Pixel — loaded only when metaPixelId is set
  if (cfg.metaPixelId) {
    (function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = true;
      n.version = "2.0";
      n.queue = [];
      t = b.createElement(e);
      t.async = true;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");

    window.fbq("init", cfg.metaPixelId);
    window.fbq("track", "PageView");
  }

  // 3. X (Twitter) Universal Pixel — loaded only when xPixelId is set
  if (cfg.xPixelId) {
    (function (e, t, n, s, u, a) {
      if (e.twq) return;
      s = e.twq = function () {
        s.exe ? s.exe.apply(s, arguments) : s.queue.push(arguments);
      };
      s.version = "1.1";
      s.queue = [];
      u = t.createElement(n);
      u.async = true;
      u.src = "https://static.ads-twitter.com/uwt.js";
      a = t.getElementsByTagName(n)[0];
      a.parentNode.insertBefore(u, a);
    })(window, document, "script");

    window.twq("config", cfg.xPixelId);
  }

  // 4. Unified cross-platform retargeting dispatcher
  window.ucRetarget = function (eventName, params) {
    var p = params || {};
    var value = typeof p.value === "number" ? p.value : undefined;
    var currency = p.currency || "USD";
    var contentIds = Array.isArray(p.items)
      ? p.items.map(function (i) { return i.item_id || i.id; }).filter(Boolean)
      : p.item_id
        ? [p.item_id]
        : [];

    // Meta Pixel standard e-commerce & lead events
    if (typeof window.fbq === "function") {
      if (eventName === "view_item") {
        window.fbq("track", "ViewContent", {
          content_ids: contentIds,
          content_name: p.item_name || "",
          content_type: "product",
          value: value,
          currency: currency,
        });
      } else if (eventName === "add_to_cart") {
        window.fbq("track", "AddToCart", {
          content_ids: contentIds,
          content_type: "product",
          value: value,
          currency: currency,
        });
      } else if (eventName === "begin_checkout") {
        window.fbq("track", "InitiateCheckout", {
          content_ids: contentIds,
          content_type: "product",
          value: value,
          currency: currency,
        });
      } else if (eventName === "purchase") {
        window.fbq("track", "Purchase", {
          content_ids: contentIds,
          content_type: "product",
          value: value || 0,
          currency: currency,
        });
      } else if (eventName === "generate_lead" || eventName === "lead") {
        window.fbq("track", "Lead", {
          content_name: p.source || p.event_label || "website_lead",
        });
      } else if (eventName === "page_view") {
        window.fbq("track", "PageView");
      }
    }

    // Google Ads dynamic remarketing signals (when googleAdsId is configured)
    if (cfg.googleAdsId && typeof window.gtag === "function") {
      if (eventName === "view_item" || eventName === "add_to_cart" || eventName === "purchase") {
        window.gtag("event", eventName, {
          send_to: cfg.googleAdsId,
          value: value,
          currency: currency,
          ecomm_prodid: contentIds,
          ecomm_pagetype:
            eventName === "purchase"
              ? "purchase"
              : eventName === "add_to_cart"
                ? "cart"
                : "product",
          ecomm_totalvalue: value,
        });
      } else if (eventName === "generate_lead" || eventName === "lead") {
        window.gtag("event", "generate_lead", {
          send_to: cfg.googleAdsId,
          event_label: p.source || "drop_list",
        });
      }
    }

    // X (Twitter) pixel tracking (when xPixelId is configured)
    if (cfg.xPixelId && typeof window.twq === "function") {
      if (eventName === "purchase" || eventName === "add_to_cart" || eventName === "generate_lead" || eventName === "lead") {
        window.twq("track", eventName === "purchase" ? "Purchase" : eventName === "add_to_cart" ? "AddToCart" : "Lead", {
          value: value,
          currency: currency,
        });
      }
    }
  };
})();
