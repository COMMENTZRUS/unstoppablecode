// ============================================================================
// Unstoppable Code — Unified Retargeting Hub
// Supports:
//   1. Panorama Protocol + FTDP Zero-Cookie Retargeting (Warm Category
//      Abandonment Pools, First-Party Cohort Passes, Context-Slot Attention
//      Auctions, and Blind "Already Bought" SHA-256 Suppressions — 0 PII)
//   2. FTDP v1.7.0 Compliance Opt-In / Revocation Bridge (`default-contacts`)
//   3. GA4 + Optional Google Ads, Meta & X Pixels (activate by pasting IDs)
// Single source of truth loaded by /, /shop/, and /ebooks/.
// ============================================================================
(function () {
  var cfg = (window.UC_RETARGETING_CONFIG = {
    ga4Id: "G-H02ZJPGLG8",
    googleAdsId: "", // Paste Google Ads Tag ID (e.g. "AW-1234567890")
    metaPixelId: "", // Paste Meta Pixel ID (e.g. "123456789012345")
    xPixelId: "", // Paste X/Twitter Pixel ID (e.g. "o1abc")
    ftdpDeploymentId: "0xc23082c9f333ba6346fa5fd950b934439e171832921c08697ad766498acd2221",
    ftdpWallet: "4s35d4zUFAv1kkRtP1rCE2cvoGW2Aca9W9aM4atRbBpU",
    ftdpEndpoint: "https://ftdp-node-production.up.railway.app",
    panoramaApiBase: "https://panorama-market-api-production.up.railway.app",
    ftdpUnionId: "ftdp-panorama-behavioral-ad-union",
    ftdpMerchantId: "unstoppablecode",
    retargetingDomain: "unstoppablecode.com",
    policyVersion: "2026-04-v1",
  });

  var COHORT_PASS_KEY = "uc_ftdp_cohort_pass_v1";
  var SUPPRESSION_HASH_KEY = "uc_panorama_suppression_hash_v1";
  var ABANDONMENT_DEDUP_PREFIX = "uc_ftdp_abandon_v1:";

  function isGpcEnabled() {
    try {
      return Boolean(navigator && navigator.globalPrivacyControl === true);
    } catch (_) {
      return false;
    }
  }

  function currentIsoWeekBucket() {
    var now = new Date();
    var utc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    var dayNum = utc.getUTCDay() || 7;
    utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
    var yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
    var weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    return utc.getUTCFullYear() + "-W" + String(weekNo).padStart(2, "0");
  }

  function currentUtcDayBucket() {
    var d = new Date();
    var m = String(d.getUTCMonth() + 1).padStart(2, "0");
    var day = String(d.getUTCDate()).padStart(2, "0");
    return d.getUTCFullYear() + "-" + m + "-" + day;
  }

  // Strictly maps storefront activity to coarse, zero-PII category slugs (never SKUs or URLs)
  function inferCoarseCategory(params) {
    var p = params || {};
    var path = (typeof window !== "undefined" && window.location && window.location.pathname || "").toLowerCase();
    if (path.indexOf("/ebooks") === 0) return "ebooks";
    var items = Array.isArray(p.items) ? p.items : [];
    for (var i = 0; i < items.length; i++) {
      var cat = String((items[i] && items[i].item_category) || "").toLowerCase();
      if (cat.indexOf("book") !== -1 || cat.indexOf("ebook") !== -1) return "ebooks";
    }
    var listId = String(p.item_list_id || "").toLowerCase();
    if (listId.indexOf("ebook") !== -1) return "ebooks";
    if (path.indexOf("/shop") === 0) return "merch";
    return "ai-hollywood";
  }

  async function sha256Hex0x(input) {
    if (!window.crypto || !window.crypto.subtle || typeof TextEncoder === "undefined") return "";
    var bytes = new TextEncoder().encode(String(input || ""));
    var digest = await window.crypto.subtle.digest("SHA-256", bytes);
    var arr = Array.from(new Uint8Array(digest));
    return "0x" + arr.map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  // Computes a blind 0x<64hex> "Already Bought" suppression hash strictly inside the browser.
  // Raw emails NEVER leave the browser for retargeting suppression.
  window.ucComputeBlindSuppressionHash = async function (rawEmail) {
    var normalized = String(rawEmail || "").trim().toLowerCase();
    if (!normalized || normalized.indexOf("@") === -1) return "";
    return sha256Hex0x(cfg.ftdpDeploymentId + ":suppress:" + cfg.retargetingDomain + ":" + normalized);
  };

  window.ucGetSuppressionHash = function () {
    try {
      var val = window.localStorage.getItem(SUPPRESSION_HASH_KEY) || "";
      return /^0x[0-9a-f]{64}$/i.test(val) ? val.toLowerCase() : "";
    } catch (_) {
      return "";
    }
  };

  window.ucGetCohortPass = function () {
    try {
      var raw = window.localStorage.getItem(COHORT_PASS_KEY) || "";
      return /^[a-z0-9][a-z0-9_-]{1,47}:[a-z0-9_-]{2,24}:\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/.test(raw)
        ? raw
        : "";
    } catch (_) {
      return "";
    }
  };

  function setLocalCohortPass(category, stage) {
    if (isGpcEnabled()) return;
    try {
      var pass = category + ":" + stage + ":" + currentIsoWeekBucket();
      window.localStorage.setItem(COHORT_PASS_KEY, pass);
    } catch (_) {}
  }

  function clearLocalCohortPass() {
    try {
      window.localStorage.removeItem(COHORT_PASS_KEY);
    } catch (_) {}
  }

  // Reports a strictly zero-PII Warm Category Abandonment signal to Panorama -> FTDP
  // (allowlisted keys only: unionId, merchantId, category, stage, dayBucket, count).
  function reportZeroPiiAbandonment(category, stage) {
    if (isGpcEnabled()) return;
    if (stage !== "comparison" && stage !== "cart" && stage !== "checkout") return;
    var dayBucket = currentUtcDayBucket();
    var dedupKey = ABANDONMENT_DEDUP_PREFIX + category + ":" + stage + ":" + dayBucket;
    try {
      if (window.sessionStorage && window.sessionStorage.getItem(dedupKey)) return;
      if (window.sessionStorage) window.sessionStorage.setItem(dedupKey, "1");
    } catch (_) {}

    var payload = {
      unionId: cfg.ftdpUnionId,
      merchantId: cfg.ftdpMerchantId,
      category: category,
      stage: stage,
      dayBucket: dayBucket,
      count: 1,
    };

    var endpoint = cfg.panoramaApiBase + "/v1/x402/ftdp/retargeting/abandonments";
    try {
      if (typeof window.fetch === "function") {
        window.fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload),
          keepalive: true,
        }).catch(function () {});
      }
    } catch (_) {}
  }

  // First-Party Context-Slot Auction lookup (uses FTDP.getContextSlot when available,
  // with Panorama proxy fallback and zero cookies / zero PII).
  window.ucGetContextSlot = async function (opts) {
    var o = opts || {};
    var topic = String(o.topic || inferCoarseCategory(o) || "ai-hollywood").toLowerCase();
    var cohortPass = o.cohortPass || window.ucGetCohortPass() || undefined;
    var dwellSeconds = typeof o.dwellSeconds === "number" ? o.dwellSeconds : 0;
    var scrollPct = typeof o.scrollPct === "number" ? o.scrollPct : 0;
    var interactions = typeof o.interactions === "number" ? o.interactions : 0;

    if (window.FTDP && typeof window.FTDP.getContextSlot === "function") {
      try {
        return await window.FTDP.getContextSlot({
          endpoint: cfg.ftdpEndpoint,
          unionId: cfg.ftdpUnionId,
          topic: topic,
          cohortPass: cohortPass,
          dwellSeconds: dwellSeconds,
          scrollPct: scrollPct,
          interactions: interactions,
        });
      } catch (_) {}
    }

    var params = new URLSearchParams({
      topic: topic,
      unionId: cfg.ftdpUnionId,
      dwellSeconds: String(Math.max(0, Math.round(dwellSeconds))),
      scrollPct: String(Math.max(0, Math.min(100, Math.round(scrollPct)))),
      interactions: String(Math.max(0, Math.round(interactions))),
    });
    if (cohortPass) params.set("cohortPass", cohortPass);

    var res = await window.fetch(
      cfg.panoramaApiBase + "/v1/x402/ftdp/retargeting/context-slot?" + params.toString(),
      { method: "GET", headers: { Accept: "application/json" } }
    );
    if (!res.ok) throw new Error("Context-slot lookup failed (HTTP " + res.status + ")");
    var json = await res.json();
    return json && json.data ? json.data : json;
  };

  // Plain-English, legally solid consent copy (explicit opt-in, purpose, zero-PII privacy, right to erase)
  var PLAIN_ENGLISH_OPT_IN =
    "Yes, email me about Unstoppable Code drops, releases, and updates. Your email stays private and is never sold or shared publicly — consent is logged privately via FTDP and you can opt out or erase it anytime.";

  // Fetch regional jurisdiction & policy version metadata while keeping clear plain-English copy
  window.ucGetFtdpLegalWording = async function () {
    var fallback = {
      jurisdiction: "GLOBAL",
      version: cfg.policyVersion,
      optInText: PLAIN_ENGLISH_OPT_IN,
      optOutText:
        "Your opt-out and erasure request is recorded immediately with a private FTDP proof receipt.",
    };
    if (window.FTDP && typeof window.FTDP.getLegalConsentText === "function") {
      try {
        var local = window.FTDP.getLegalConsentText("AUTO", "email", ["marketing_email"]);
        if (local) {
          fallback.jurisdiction = String(local.jurisdiction || fallback.jurisdiction);
          fallback.version = String(local.version || fallback.version);
        }
      } catch (_) {}
    }
    try {
      var res = await window.fetch(
        cfg.ftdpEndpoint + "/v1/compliance/legal-text?jurisdiction=AUTO&channel=email",
        { method: "GET", headers: { Accept: "application/json" }, signal: AbortSignal.timeout ? AbortSignal.timeout(4500) : undefined }
      );
      if (res.ok) {
        var json = await res.json();
        var active = (json && json.active) || (json && json.data && json.data.active);
        if (active) {
          return {
            jurisdiction: String(active.jurisdiction || fallback.jurisdiction),
            version: String(active.version || cfg.policyVersion),
            optInText: PLAIN_ENGLISH_OPT_IN,
            optOutText: fallback.optOutText,
          };
        }
      }
    } catch (_) {}
    return fallback;
  };

  // Records explicit opt-in into FTDP `default-contacts` list with cryptographic receipt
  window.ucRecordDropOptIn = async function (opts) {
    var o = opts || {};
    var email = String(o.email || "").trim().toLowerCase();
    if (!email) return { ok: false, skipped: true };
    if (window.FTDP && typeof window.FTDP.recordOptIn === "function") {
      try {
        var receipt = await window.FTDP.recordOptIn({
          email: email,
          listSlug: "default-contacts",
          purposes: ["marketing_email"],
          jurisdiction: "AUTO",
          policyVersion: cfg.policyVersion,
          optInMethod: "checkbox_form",
          legalBasis: "explicit_opt_in",
          consentTextSnapshot: o.consentTextSnapshot || undefined,
        });
        return {
          ok: true,
          consentProofHash: receipt && receipt.consentProofHash ? String(receipt.consentProofHash) : "",
          subjectHash: receipt && receipt.subjectHash ? String(receipt.subjectHash) : "",
        };
      } catch (err) {
        return { ok: false, error: err && err.message ? err.message : "ftdp_optin_failed" };
      }
    }
    return { ok: false, skipped: true };
  };

  // Records zero-PII opt-out / revocation into FTDP `default-contacts` (only subjectHash leaves browser)
  window.ucRevokeDropOptIn = async function (email) {
    var clean = String(email || "").trim().toLowerCase();
    if (!clean || clean.indexOf("@") === -1) {
      throw new Error("Please enter a valid email address to opt out.");
    }
    if (!window.FTDP || typeof window.FTDP.recordRevocation !== "function") {
      throw new Error("Compliance opt-out service is still loading — please try again in a moment.");
    }
    return window.FTDP.recordRevocation({
      email: clean,
      listSlug: "default-contacts",
      purposes: ["marketing_email"],
      jurisdiction: "AUTO",
      reason: "user_drop_list_unsubscribe",
    });
  };

  // 1-3. Consent-Gated Web2 Retargeting Pixels (strictly gated on FTDP consent bit 8: AD_PERSONALIZATION)
  var adPixelsBooted = false;
  function hasAdConsent() {
    if (isGpcEnabled()) return false;
    if (window.FTDP && typeof window.FTDP.hasConsent === "function") {
      return Boolean(window.FTDP.hasConsent(8));
    }
    return false;
  }

  function initAdPixels() {
    if (adPixelsBooted || !hasAdConsent()) return;
    adPixelsBooted = true;

    // 1. Google Ads Remarketing (reuses already-loaded gtag.js)
    if (cfg.googleAdsId && typeof window.gtag === "function") {
      window.gtag("config", cfg.googleAdsId, {
        allow_google_signals: true,
        allow_ad_personalization_signals: true,
      });
    }

    // 2. Meta (Facebook / Instagram) Pixel — loaded only when metaPixelId is set & bit 8 granted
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

    // 3. X (Twitter) Universal Pixel — loaded only when xPixelId is set & bit 8 granted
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
  }

  var onConsentHooked = false;
  function attachConsentGate() {
    if (onConsentHooked) return;
    if (window.FTDP && typeof window.FTDP.onConsent === "function") {
      onConsentHooked = true;
      window.FTDP.onConsent(8, initAdPixels);
      return;
    }
    if (hasAdConsent()) initAdPixels();
  }
  attachConsentGate();
  window.addEventListener("ftdp:consent-change", attachConsentGate);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", attachConsentGate);
  } else {
    setTimeout(attachConsentGate, 0);
  }

  // 3B. Zero-Email Blind Follow Helper (1-click restock / price-drop / offer alerts via FTDP OfferBox)
  window.ucBlindFollow = async function (alertTypes, topic) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error("Web Crypto API unavailable for zero-email Blind Follow");
    }
    var storageKey = "ftdp_uc_follow_seed";
    var seed = "";
    try {
      seed = window.localStorage.getItem(storageKey) || "";
      if (!seed) {
        var bytes = new Uint8Array(32);
        window.crypto.getRandomValues(bytes);
        seed = Array.from(bytes).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
        window.localStorage.setItem(storageKey, seed);
      }
    } catch (_) {
      seed = String(Date.now()) + "-" + Math.random();
    }
    var digest = await window.crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(seed + ":unstoppablecode.com")
    );
    var followHash =
      "0x" + Array.from(new Uint8Array(digest)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    var res = await fetch(cfg.ftdpEndpoint + "/v1/retargeting/follows", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        domain: "unstoppablecode.com",
        followHash: followHash,
        alertTypes: Array.isArray(alertTypes) && alertTypes.length ? alertTypes : ["price_drop", "restock", "offer"],
        topic: topic || "merch-drops",
      }),
    });
    if (!res.ok) throw new Error("Blind Follow failed (HTTP " + res.status + ")");
    return res.json();
  };

  // 4. Unified cross-platform retargeting dispatcher (strictly gated on FTDP consent bit 8)
  window.ucRetarget = function (eventName, params) {
    if (!hasAdConsent()) return;
    initAdPixels();
    var p = params || {};
    var value = typeof p.value === "number" ? p.value : undefined;
    var currency = p.currency || "USD";
    var contentIds = Array.isArray(p.items)
      ? p.items.map(function (i) { return i.item_id || i.id; }).filter(Boolean)
      : p.item_id
        ? [p.item_id]
        : [];

    // 4a. Panorama + FTDP Zero-Cookie Retargeting (Warm Category Abandonment + Blind Buyer Suppression)
    var coarseCategory = inferCoarseCategory(p);
    if (eventName === "view_item") {
      setLocalCohortPass(coarseCategory, "comparison");
      reportZeroPiiAbandonment(coarseCategory, "comparison");
    } else if (eventName === "add_to_cart") {
      setLocalCohortPass(coarseCategory, "cart");
      reportZeroPiiAbandonment(coarseCategory, "cart");
    } else if (eventName === "begin_checkout") {
      setLocalCohortPass(coarseCategory, "checkout");
      reportZeroPiiAbandonment(coarseCategory, "checkout");
    } else if (eventName === "purchase") {
      // Clear abandonment intent immediately so recent buyers are not retargeted
      clearLocalCohortPass();
      if (typeof p._suppressEmail === "string" && p._suppressEmail.indexOf("@") !== -1) {
        window.ucComputeBlindSuppressionHash(p._suppressEmail).then(function (hash) {
          if (hash) {
            try {
              window.localStorage.setItem(SUPPRESSION_HASH_KEY, hash);
            } catch (_) {}
          }
        }).catch(function () {});
      }
    }

    // 4b. Meta Pixel standard e-commerce & lead events (only active when metaPixelId is set)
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

    // 4c. Google Ads dynamic remarketing signals (when googleAdsId is configured)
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

    // 4d. X (Twitter) pixel tracking (when xPixelId is configured)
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
