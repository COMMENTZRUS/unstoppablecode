import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  EBOOK_PRODUCTS,
  FORMSUBMIT_ENDPOINT,
  MERCH_PRODUCTS,
  PRINTFUL_API_BASE,
  PRODUCTS,
  PROMO_CODES,
  SHIPPING_COUNTRIES,
  SHIPPING_INTL_USD,
  SHIPPING_US_USD,
  SUPPORT_EMAIL,
  TREASURY_WALLET_EVM,
  TREASURY_WALLET_SOLANA,
  getProductById,
  getRecommendedProducts,
  type Product,
  type PromoCodeConfig,
} from "./config";
import {
  connectEvmWallet,
  connectSolanaWallet,
  disconnectSolanaWallet,
  fetchEvmUsdcBalance,
  fetchSolanaUsdcBalance,
  payEvmUsdc,
  paySolanaUsdc,
  subscribeWalletEvents,
  type EvmChainChoice,
} from "./usdcPay";

interface CartItem {
  key: string;
  product: Product;
  option: string;
  qty: number;
}

interface StoredCartEntry {
  productId: string;
  option: string;
  qty: number;
}

interface ShippingInfo {
  fullName: string;
  email: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  notes: string;
}

type CheckoutTab = "card" | "wallet";
type WalletChain = "solana" | "base" | "ethereum";
type DetailTab = "description" | "specs" | "shipping";
type StoreSection = "shop" | "ebooks";

const CART_STORAGE_KEY = "uc_shop_cart_v1";
const PROMO_STORAGE_KEY = "uc_shop_promo_v1";
const PENDING_TX_STORAGE_KEY = "uc_pending_usdc_tx_v1";
const DOWNLOAD_TOKEN_STORAGE_KEY = "uc_dl_token_v1";
const DROP_POPUP_DISMISSED_KEY = "uc_drop_popup_dismissed_v1";
const DROP_LIST_SUBSCRIBED_KEY = "uc_drop_list_subscribed_v1";
const DROP_POPUP_DELAY_MS = 40_000;
const DROP_POPUP_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_ITEM_QTY = 20;

interface PendingUsdcTx {
  txHash: string;
  chain: WalletChain;
  orderId: string;
  cartSignature: string;
}

function readStoreSectionFromUrl(): StoreSection {
  try {
    if (window.location.pathname.toLowerCase().startsWith("/ebooks")) {
      return "ebooks";
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "ebooks" || params.get("download") === "1") {
      return "ebooks";
    }
    const prod = getProductById(params.get("product"));
    if (prod?.isBook) return "ebooks";
  } catch {
    // ignore URL parse errors
  }
  return "shop";
}

interface DownloadProductInfo {
  id: string;
  sku: string;
  name: string;
  subtitle: string;
  pages: number;
  fileSizeLabel: string;
  coverImage: string;
  downloadFilename: string;
  downloadUrl: string;
  viewUrl: string;
}

interface DownloadVerification {
  orderId: string;
  email: string;
  totalUsd: number;
  paymentMethod: string;
  hasPhysical: boolean;
  token: string;
  products: DownloadProductInfo[];
}

interface DownloadQuery {
  sessionId?: string;
  token?: string;
  orderId?: string;
}

function readTokenFromHash(): string | undefined {
  try {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return undefined;
    const hashParams = new URLSearchParams(hash);
    const t = hashParams.get("token");
    return t || undefined;
  } catch {
    return undefined;
  }
}

function readDownloadQueryFromUrl(): DownloadQuery | null {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("download") !== "1") return null;
    const sessionId = params.get("session_id") || undefined;
    let token = readTokenFromHash() || params.get("token") || undefined;
    if (!token && !sessionId) {
      const saved = window.localStorage.getItem(DOWNLOAD_TOKEN_STORAGE_KEY);
      if (saved) token = saved;
    }
    const orderId = params.get("order_id") || undefined;
    return { sessionId, token, orderId };
  } catch {
    return null;
  }
}

function shortAddr(addr: string | undefined | null): string {
  if (!addr) return "";
  return addr.length > 12 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr;
}

function readProductIdFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get("product");
    if (fromQuery && getProductById(fromQuery)) return fromQuery;

    const hashMatch = window.location.hash.match(/^#\/?product\/([^/?#]+)/);
    if (hashMatch && getProductById(hashMatch[1])) return hashMatch[1];
  } catch {
    // ignore URL parse errors
  }
  return null;
}

function loadSavedCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredCartEntry[];
    if (!Array.isArray(parsed)) return [];
    const hydrated: CartItem[] = [];
    for (const entry of parsed) {
      const product = getProductById(entry.productId);
      if (!product || product.isFreeDownload || !entry.qty || entry.qty < 1) continue;
      const option = product.options.includes(entry.option) ? entry.option : product.options[0];
      const maxForProduct = product.isDigital ? 1 : MAX_ITEM_QTY;
      hydrated.push({
        key: `${product.id}__${option}`,
        product,
        option,
        qty: Math.min(maxForProduct, Math.floor(entry.qty)),
      });
    }
    return hydrated;
  } catch {
    return [];
  }
}

function loadSavedPromo(): PromoCodeConfig | null {
  try {
    const fromQuery = new URLSearchParams(window.location.search).get("promo")?.trim().toUpperCase();
    if (fromQuery && Object.prototype.hasOwnProperty.call(PROMO_CODES, fromQuery)) {
      return PROMO_CODES[fromQuery];
    }
    const saved = window.localStorage.getItem(PROMO_STORAGE_KEY)?.trim().toUpperCase();
    if (saved && Object.prototype.hasOwnProperty.call(PROMO_CODES, saved)) {
      return PROMO_CODES[saved];
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function loadPendingUsdcTx(): PendingUsdcTx | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_TX_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingUsdcTx>;
    if (parsed.txHash && parsed.chain && parsed.orderId && parsed.cartSignature) {
      return parsed as PendingUsdcTx;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function buildCartSignature(cart: CartItem[], country: string, promoCode?: string): string {
  const itemsSig = cart
    .map((i) => `${i.product.id}:${i.option}:${i.qty}`)
    .sort()
    .join("|");
  return `${itemsSig}__${country.toUpperCase()}__${promoCode || ""}`;
}

function toGaItem(product: Product, variant?: string, quantity = 1) {
  return {
    item_id: product.id,
    item_name: product.name,
    item_brand: "Unstoppable Code",
    item_category: product.category,
    item_variant: variant || product.options[0],
    price: product.priceUsd,
    quantity,
  };
}

const FTDP_COMMERCE_EVENTS = new Set([
  "view_item_list",
  "view_item",
  "select_item",
  "add_to_cart",
  "remove_from_cart",
  "view_cart",
  "begin_checkout",
  "add_shipping_info",
  "add_payment_info",
  "purchase",
]);

function trackShopEvent(eventName: string, params?: Record<string, unknown>) {
  const w = window as unknown as {
    gtag?: (cmd: string, name: string, data?: Record<string, unknown>) => void;
    clarity?: (cmd: string, name: string) => void;
    ucRetarget?: (name: string, data?: Record<string, unknown>) => void;
    FTDP?: {
      trackEcommerce?: (name: string, data?: Record<string, unknown>) => Promise<unknown>;
      track?: (name: string, data?: Record<string, unknown>) => Promise<unknown>;
    };
  };
  if (typeof w.gtag === "function") {
    const gaParams = params ? { ...params } : {};
    delete gaParams._suppressEmail;
    w.gtag("event", eventName, { ...gaParams, transport_type: "beacon" });
  }
  if (typeof w.clarity === "function") {
    w.clarity("event", eventName);
  }
  if (typeof w.ucRetarget === "function") {
    w.ucRetarget(eventName, params);
  }
  // Explicit zero-PII FTDP commerce funnel mirror (deduplicated against gtag in ftdp-snippet.js)
  if (FTDP_COMMERCE_EVENTS.has(eventName) && w.FTDP) {
    const safeParams = params ? { ...params } : {};
    delete safeParams._suppressEmail;
    delete safeParams.printful_order_id;
    delete safeParams.email;
    const call =
      typeof w.FTDP.trackEcommerce === "function"
        ? w.FTDP.trackEcommerce(eventName, safeParams)
        : typeof w.FTDP.track === "function"
          ? w.FTDP.track(eventName, safeParams)
          : null;
    if (call && typeof call.catch === "function") {
      call.catch(() => {});
    }
  }
}

function trackVirtualPageView(title: string) {
  const w = window as unknown as {
    gtag?: (cmd: string, name: string, data?: Record<string, unknown>) => void;
    ucRetarget?: (name: string, data?: Record<string, unknown>) => void;
  };
  if (typeof w.gtag === "function") {
    const safeUrl = new URL(window.location.href);
    safeUrl.searchParams.delete("token");
    safeUrl.searchParams.delete("session_id");
    safeUrl.hash = "";
    w.gtag("event", "page_view", {
      page_title: title,
      page_location: safeUrl.toString(),
      page_path: `${safeUrl.pathname}${safeUrl.search}`,
    });
  }
  if (typeof w.ucRetarget === "function") {
    w.ucRetarget("page_view", { title });
  }
}

export default function App() {
  const [storeSection, setStoreSection] = useState<StoreSection>(() => readStoreSectionFromUrl());
  const [activeProductId, setActiveProductId] = useState<string | null>(() => readProductIdFromUrl());
  const [downloadQuery, setDownloadQuery] = useState<DownloadQuery | null>(() =>
    readDownloadQueryFromUrl(),
  );
  const [downloadLoading, setDownloadLoading] = useState<boolean>(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadData, setDownloadData] = useState<DownloadVerification | null>(null);
  const [pdpQty, setPdpQty] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<DetailTab>("description");
  const [sizeGuideOpen, setSizeGuideOpen] = useState<boolean>(false);

  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() =>
    Object.fromEntries(PRODUCTS.map((p) => [p.id, p.options[p.options.length > 2 ? 2 : 0]])),
  );
  const [cart, setCart] = useState<CartItem[]>(() => loadSavedCart());
  const [cartOpen, setCartOpen] = useState(false);
  const [zoomProduct, setZoomProduct] = useState<Product | null>(null);

  // Guest checkout state (Credit Card OR Direct Wallet — zero login required!)
  const [checkoutTab, setCheckoutTab] = useState<CheckoutTab>("card");
  const [walletChain, setWalletChain] = useState<WalletChain>("solana");
  const [solanaWallet, setSolanaWallet] = useState<{ address: string; walletName: string } | null>(
    null,
  );
  const [evmWallet, setEvmWallet] = useState<{ address: string; walletName: string } | null>(null);
  const [usdcBalances, setUsdcBalances] = useState<{
    solana: number | null;
    base: number | null;
    ethereum: number | null;
  }>({ solana: null, base: null, ethereum: null });
  const [loadingBalances, setLoadingBalances] = useState(false);

  const [shipping, setShipping] = useState<ShippingInfo>({
    fullName: "",
    email: "",
    address1: "",
    address2: "",
    city: "",
    state: "",
    postalCode: "",
    country: "US",
    notes: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [downloadRetryNonce, setDownloadRetryNonce] = useState(0);
  const [copiedDlLink, setCopiedDlLink] = useState(false);
  const [pendingUsdcTx, setPendingUsdcTx] = useState<PendingUsdcTx | null>(() => loadPendingUsdcTx());
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<PromoCodeConfig | null>(() => loadSavedPromo());
  const [promoError, setPromoError] = useState<string | null>(null);
  const [dropEmail, setDropEmail] = useState("");
  const [dropHoney, setDropHoney] = useState("");
  const [dropConsent, setDropConsent] = useState(false);
  const [dropLegal, setDropLegal] = useState<{
    jurisdiction: string;
    version: string;
    optInText: string;
  }>({
    jurisdiction: "GLOBAL",
    version: "2026-04-v1",
    optInText:
      "Yes, email me about Unstoppable Code drops, releases, and updates. Your email stays private and is never sold or shared publicly — consent is logged privately via FTDP and you can opt out or erase it anytime.",
  });
  const [dropSubmitting, setDropSubmitting] = useState(false);
  const [dropRevoking, setDropRevoking] = useState(false);
  const [dropMessage, setDropMessage] = useState<string | null>(null);
  const [dropError, setDropError] = useState<string | null>(null);
  const [dropPopupOpen, setDropPopupOpen] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<{
    orderId: string;
    printfulOrderId?: number;
    printfulStatus?: string;
    totalUsd: number;
    txHash?: string;
    promoCode?: string;
    mode: "card_stripe" | "wallet_usdc" | "promo_free";
  } | null>(null);

  const activeProduct = useMemo(() => getProductById(activeProductId), [activeProductId]);
  const recommendedProducts = useMemo(
    () => (activeProduct ? getRecommendedProducts(activeProduct) : []),
    [activeProduct],
  );

  // Detect return from hosted Stripe Checkout (?order_success=1 or ?canceled=1)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("order_success") === "1") {
        const oid = params.get("order_id") || `UC-${Date.now().toString(36).toUpperCase()}`;
        const rawTotal = params.get("total");
        const totalParam = rawTotal !== null ? Number(rawTotal) : 69;
        const safeTotal = Number.isFinite(totalParam) && totalParam >= 0 ? totalParam : 69;
        setOrderSuccess({
          orderId: oid,
          totalUsd: safeTotal,
          mode: "card_stripe",
        });
        setCart([]);
        setAppliedPromo(null);
        setCartNotice(null);
        setCartOpen(true);

        const dedupKey = `uc_tracked_order_${oid}`;
        if (!window.sessionStorage.getItem(dedupKey)) {
          window.sessionStorage.setItem(dedupKey, "1");
          trackShopEvent("purchase", {
            transaction_id: oid,
            value: safeTotal,
            currency: "USD",
            payment_type: "card_stripe",
          });
        }

        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("order_success");
        cleanUrl.searchParams.delete("order_id");
        cleanUrl.searchParams.delete("total");
        cleanUrl.searchParams.delete("session_id");
        window.history.replaceState({}, "", cleanUrl.toString());
      } else if (params.get("canceled") === "1") {
        setCartNotice("Checkout was canceled — your cart is still saved below whenever you're ready.");
        setCartOpen(true);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("canceled");
        window.history.replaceState({}, "", cleanUrl.toString());
      }
    } catch {
      // ignore URL errors
    }
  }, []);

  // Persist cart across page navigation & reloads
  useEffect(() => {
    try {
      const serialized: StoredCartEntry[] = cart.map((i) => ({
        productId: i.product.id,
        option: i.option,
        qty: i.qty,
      }));
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(serialized));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  // Persist applied promo code across reloads
  useEffect(() => {
    try {
      if (appliedPromo) {
        window.localStorage.setItem(PROMO_STORAGE_KEY, appliedPromo.code);
      } else {
        window.localStorage.removeItem(PROMO_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [appliedPromo]);

  // Persist pending USDC tx in sessionStorage to prevent double-charge on transient API failure
  useEffect(() => {
    try {
      if (pendingUsdcTx) {
        window.sessionStorage.setItem(PENDING_TX_STORAGE_KEY, JSON.stringify(pendingUsdcTx));
      } else {
        window.sessionStorage.removeItem(PENDING_TX_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [pendingUsdcTx]);

  const cartOpenRef = useRef(cartOpen);
  const zoomProductRef = useRef(zoomProduct);
  const downloadQueryRef = useRef(downloadQuery);
  useEffect(() => {
    cartOpenRef.current = cartOpen;
  }, [cartOpen]);
  useEffect(() => {
    zoomProductRef.current = zoomProduct;
  }, [zoomProduct]);
  useEffect(() => {
    downloadQueryRef.current = downloadQuery;
  }, [downloadQuery]);

  const dismissDropPopup = useCallback(() => {
    setDropPopupOpen(false);
    try {
      window.localStorage.setItem(DROP_POPUP_DISMISSED_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
    trackShopEvent("drop_popup_dismissed", { section: storeSection });
  }, [storeSection]);

  // Show the AI Hollywood Drop List popup after 40 seconds on the store page
  useEffect(() => {
    try {
      if (window.localStorage.getItem(DROP_LIST_SUBSCRIBED_KEY) === "1") return;
      const dismissedAt = Number(window.localStorage.getItem(DROP_POPUP_DISMISSED_KEY) || "0");
      if (dismissedAt && Date.now() - dismissedAt < DROP_POPUP_COOLDOWN_MS) return;
    } catch {
      // ignore storage errors
    }

    const timerId = window.setTimeout(() => {
      if (cartOpenRef.current || zoomProductRef.current || downloadQueryRef.current) {
        return;
      }
      setDropPopupOpen(true);
      trackShopEvent("drop_popup_shown", { delay_seconds: 40 });
    }, DROP_POPUP_DELAY_MS);

    return () => window.clearTimeout(timerId);
  }, []);

  // Escape-key handler for lightbox, drop-list popup & cart drawer dialogs
  useEffect(() => {
    if (!zoomProduct && !cartOpen && !dropPopupOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        if (zoomProduct) setZoomProduct(null);
        else if (dropPopupOpen) dismissDropPopup();
        else if (cartOpen) setCartOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomProduct, cartOpen, dropPopupOpen, dismissDropPopup]);

  // Verify payment & unlock gated PDF download page when arriving at ?download=1
  useEffect(() => {
    if (!downloadQuery) {
      setDownloadData(null);
      setDownloadError(null);
      setDownloadLoading(false);
      return;
    }

    if (downloadData && downloadQuery.token && downloadData.token === downloadQuery.token) {
      return;
    }

    const qs = downloadQuery.token
      ? `token=${encodeURIComponent(downloadQuery.token)}`
      : downloadQuery.sessionId
        ? `session_id=${encodeURIComponent(downloadQuery.sessionId)}`
        : "";

    if (!qs) {
      setDownloadError(
        `Missing payment confirmation details. If you just paid, email ${SUPPORT_EMAIL} with your receipt and we will send your PDF right away.`,
      );
      setDownloadLoading(false);
      return;
    }

    let cancelled = false;
    setDownloadLoading(true);
    setDownloadError(null);

    fetch(`${PRINTFUL_API_BASE}/api/verify-download?${qs}`)
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as Partial<DownloadVerification> & {
          ok?: boolean;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.token || !Array.isArray(data.products)) {
          throw new Error(data.error || "Could not verify payment for this PDF download.");
        }
        return data as DownloadVerification;
      })
      .then((verified) => {
        if (cancelled) return;
        setDownloadData(verified);
        setCart([]);
        setAppliedPromo(null);
        setCartOpen(false);
        try {
          window.localStorage.setItem(DOWNLOAD_TOKEN_STORAGE_KEY, verified.token);
        } catch {
          // ignore storage errors
        }
        // Store bearer token in URL hash (#token=...) so it never leaks to query logs or analytics
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("product");
        cleanUrl.searchParams.delete("session_id");
        cleanUrl.searchParams.delete("token");
        cleanUrl.searchParams.delete("total");
        cleanUrl.searchParams.set("download", "1");
        if (verified.orderId) cleanUrl.searchParams.set("order_id", verified.orderId);
        cleanUrl.hash = `token=${encodeURIComponent(verified.token)}`;
        window.history.replaceState({}, "", cleanUrl.toString());

        if (downloadQuery.sessionId) {
          const dedupKey = `uc_tracked_order_${verified.orderId}`;
          if (!window.sessionStorage.getItem(dedupKey)) {
            window.sessionStorage.setItem(dedupKey, "1");
            trackShopEvent("purchase", {
              transaction_id: verified.orderId,
              value: verified.totalUsd,
              shipping: 0,
              currency: "USD",
              payment_type: verified.paymentMethod,
              _suppressEmail: verified.email || undefined,
              items: verified.products.map((p) => ({
                item_id: p.id,
                item_name: p.name,
                price: 69,
                quantity: 1,
              })),
            });
          }
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setDownloadError(
          err instanceof Error ? err.message : "Could not verify payment for this PDF download.",
        );
      })
      .finally(() => {
        if (!cancelled) setDownloadLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [downloadQuery, downloadRetryNonce]);

  // Listen to browser Back/Forward buttons
  useEffect(() => {
    const onPopState = () => {
      setStoreSection(readStoreSectionFromUrl());
      setActiveProductId(readProductIdFromUrl());
      setDownloadQuery(readDownloadQueryFromUrl());
      setPdpQty(1);
      setActiveTab("description");
      setSizeGuideOpen(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const hasTrackedInitialPageRef = useRef(false);
  const isEbooksView = storeSection === "ebooks";
  const visibleProducts = isEbooksView ? EBOOK_PRODUCTS : MERCH_PRODUCTS;
  const storeBasePath = isEbooksView ? "/ebooks/" : "/shop/";

  // Update page title, virtual SPA page_view & GA4 view_item / view_item_list
  useEffect(() => {
    const nextTitle = downloadQuery
      ? "Download Your PDF Ebook — Unstoppable Code E-Books"
      : activeProduct
        ? `${activeProduct.name} (${activeProduct.isFreeDownload || activeProduct.priceUsd === 0 ? "FREE" : `$${activeProduct.priceUsd}`}) — Unstoppable Code ${activeProduct.isBook ? "E-Books" : "Shop"}`
        : isEbooksView
          ? "E-Books — Unstoppable Code Books & Direct PDFs"
          : "Shop — Unstoppable Code Merch ($69)";
    document.title = nextTitle;

    if (hasTrackedInitialPageRef.current) {
      trackVirtualPageView(nextTitle);
    } else {
      hasTrackedInitialPageRef.current = true;
    }

    if (downloadQuery) return;

    if (activeProduct) {
      trackShopEvent("view_item", {
        currency: "USD",
        value: activeProduct.priceUsd,
        item_id: activeProduct.id,
        item_name: activeProduct.name,
        items: [toGaItem(activeProduct, selectedOptions[activeProduct.id], 1)],
      });
    } else {
      trackShopEvent("view_item_list", {
        item_list_id: isEbooksView ? "unstoppable_code_ebooks" : "unstoppable_code_merch",
        item_list_name: isEbooksView ? "Unstoppable Code E-Books" : "Unstoppable Code Shop",
        items: visibleProducts.map((p, idx) => ({ ...toGaItem(p, undefined, 1), index: idx })),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProduct, downloadQuery, isEbooksView]);

  const navigateToSection = useCallback((section: StoreSection) => {
    const targetPath = section === "ebooks" ? "/ebooks/" : "/shop/";
    window.history.pushState({ section }, "", targetPath);
    setStoreSection(section);
    setDownloadQuery(null);
    setActiveProductId(null);
    setPdpQty(1);
    setActiveTab("description");
    setSizeGuideOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const navigateToProduct = useCallback(
    (productId: string | null, source: "catalog" | "recommended" | "nav" = "nav") => {
      let nextSection: StoreSection = storeSection;
      if (productId) {
        const target = getProductById(productId);
        if (target) {
          nextSection = target.isBook ? "ebooks" : "shop";
          const listId =
            source === "recommended"
              ? "recommended_products"
              : target.isBook
                ? "unstoppable_code_ebooks"
                : "unstoppable_code_merch";
          const listName =
            source === "recommended"
              ? "You May Also Like"
              : target.isBook
                ? "Unstoppable Code E-Books"
                : "Unstoppable Code Shop";
          trackShopEvent("select_item", {
            item_list_id: listId,
            item_list_name: listName,
            items: [toGaItem(target, selectedOptions[target.id], 1)],
          });
          if (source === "recommended") {
            trackShopEvent("recommended_item_click", {
              source_product_id: activeProductId || "",
              target_product_id: target.id,
              target_product_name: target.name,
            });
          }
        }
      }
      const nextBasePath = nextSection === "ebooks" ? "/ebooks/" : "/shop/";
      const url = new URL(nextBasePath, window.location.origin);
      if (productId) {
        url.searchParams.set("product", productId);
      }
      window.history.pushState({ productId, section: nextSection }, "", url.toString());
      setStoreSection(nextSection);
      setDownloadQuery(null);
      setActiveProductId(productId);
      setPdpQty(1);
      setActiveTab("description");
      setSizeGuideOpen(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [activeProductId, selectedOptions, storeSection],
  );

  const totalItems = useMemo(() => cart.reduce((acc, item) => acc + item.qty, 0), [cart]);
  const subtotalUsd = useMemo(
    () => cart.reduce((acc, item) => acc + item.product.priceUsd * item.qty, 0),
    [cart],
  );
  const hasPhysicalItems = useMemo(() => cart.some((i) => !i.product.isDigital), [cart]);
  const hasDigitalItems = useMemo(() => cart.some((i) => Boolean(i.product.isDigital)), [cart]);
  const isDigitalOnlyCart = cart.length > 0 && !hasPhysicalItems;
  const isUsShipping = shipping.country.trim().toUpperCase() === "US";
  const shippingUsd = hasPhysicalItems ? (isUsShipping ? SHIPPING_US_USD : SHIPPING_INTL_USD) : 0;
  const preDiscountTotalUsd = subtotalUsd + shippingUsd;
  const discountUsd = appliedPromo ? Math.min(preDiscountTotalUsd, appliedPromo.amountOffUsd) : 0;
  const grandTotalUsd = Math.max(0, Number((preDiscountTotalUsd - discountUsd).toFixed(2)));
  const isFreeOrder = Boolean(appliedPromo && cart.length > 0 && grandTotalUsd === 0);

  const handleApplyPromo = () => {
    const cleaned = promoInput.trim().toUpperCase();
    if (!cleaned) {
      setPromoError("Enter a discount code first.");
      return;
    }
    const found = Object.prototype.hasOwnProperty.call(PROMO_CODES, cleaned)
      ? PROMO_CODES[cleaned]
      : undefined;
    if (!found) {
      setPromoError(`"${cleaned}" is not a valid discount code.`);
      return;
    }
    setAppliedPromo(found);
    setPromoInput("");
    setPromoError(null);
    setStatusError(null);
    trackShopEvent("promo_code_applied", {
      code: found.code,
      amount_off_usd: found.amountOffUsd,
    });
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoError(null);
    setStatusError(null);
  };

  useEffect(() => {
    const w = window as unknown as {
      ucGetFtdpLegalWording?: () => Promise<{
        jurisdiction: string;
        version: string;
        optInText: string;
      }>;
    };
    if (typeof w.ucGetFtdpLegalWording !== "function") return;
    let cancelled = false;
    w.ucGetFtdpLegalWording()
      .then((res) => {
        if (!cancelled && res && res.optInText) {
          setDropLegal({
            jurisdiction: res.jurisdiction || "GLOBAL",
            version: res.version || "2026-04-v1",
            optInText: res.optInText,
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDropListRevoke = async () => {
    setDropError(null);
    setDropMessage(null);
    const email = dropEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      setDropError("Enter your email above first, then click Opt out.");
      return;
    }
    const w = window as unknown as {
      ucRevokeDropOptIn?: (em: string) => Promise<unknown>;
    };
    if (typeof w.ucRevokeDropOptIn !== "function") {
      setDropError("Opt-out service is still loading — please try again in a moment.");
      return;
    }
    setDropRevoking(true);
    try {
      await w.ucRevokeDropOptIn(email);
      setDropEmail("");
      setDropConsent(false);
      setDropMessage("Opt-out recorded in FTDP (hashed suppression active — zero raw email sent).");
    } catch (err) {
      setDropError(err instanceof Error ? err.message : "Could not process opt-out right now.");
    } finally {
      setDropRevoking(false);
    }
  };

  const handleDropListSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDropError(null);
    setDropMessage(null);
    const email = dropEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      setDropError("Please enter a valid email address.");
      return;
    }
    if (!dropConsent) {
      setDropError("Please check the opt-in consent box below to join the drop list.");
      return;
    }
    setDropSubmitting(true);
    try {
      const source = isEbooksView ? "ebooks_drop_list" : "shop_drop_list";
      const w = window as unknown as {
        ucRecordDropOptIn?: (opts: {
          email: string;
          source: string;
          consentTextSnapshot?: string;
        }) => Promise<{ ok: boolean; consentProofHash?: string; error?: string }>;
      };

      type FtdpOptInRes = { ok: boolean; consentProofHash?: string; error?: string };
      const ftdpPromise: Promise<FtdpOptInRes> =
        typeof w.ucRecordDropOptIn === "function"
          ? w.ucRecordDropOptIn({
              email,
              source,
              consentTextSnapshot: dropLegal.optInText,
            })
          : Promise.resolve({ ok: false });

      const relayPromise = fetch(`${PRINTFUL_API_BASE}/api/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          source,
          page: window.location.pathname,
          _honey: dropHoney,
        }),
      })
        .then(async (res) => {
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            useBrowserRelay?: boolean;
            message?: string;
            error?: string;
          };
          return { ok: Boolean(res.ok && data.ok), data };
        })
        .catch(() => ({
          ok: false,
          data: {} as { useBrowserRelay?: boolean; message?: string; error?: string },
        }));

      const [ftdpResult, relayResult] = await Promise.all([ftdpPromise, relayPromise]);

      if (!ftdpResult.ok && !relayResult.ok) {
        throw new Error(
          relayResult.data?.error ||
            ftdpResult.error ||
            "Could not join drop list right now.",
        );
      }

      if (relayResult.data?.useBrowserRelay && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        fetch(FORMSUBMIT_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            list: "AI Hollywood Drop & Updates List",
            email,
            subscriber_email: email,
            source,
            page: window.location.pathname,
            _subject: `[Unstoppable Code Drop List] New Subscriber: ${email}`,
            _replyto: email,
            _template: "table",
            _captcha: "false",
          }),
        }).catch(() => {});
      }

      const proofSuffix =
        ftdpResult.ok && ftdpResult.consentProofHash
          ? ` (FTDP receipt ${ftdpResult.consentProofHash.slice(0, 10)}…)`
          : "";
      setDropEmail("");
      setDropConsent(false);
      try {
        window.localStorage.setItem(DROP_LIST_SUBSCRIBED_KEY, "1");
      } catch {
        // ignore storage errors
      }
      setDropMessage(
        `${relayResult.data?.message || "You're on the list! Watch your inbox for new drops."}${proofSuffix}`,
      );
      trackShopEvent("generate_lead", { source });
    } catch (err) {
      setDropError(err instanceof Error ? err.message : "Could not join drop list right now.");
    } finally {
      setDropSubmitting(false);
    }
  };

  const hasSolanaTreasury = Boolean(TREASURY_WALLET_SOLANA.trim());
  const hasEvmTreasury = Boolean(TREASURY_WALLET_EVM.trim());

  const refreshUsdcBalances = useCallback(
    async (solAddr?: string | null, evmAddr?: string | null) => {
      const sAddr = solAddr !== undefined ? solAddr : solanaWallet?.address;
      const eAddr = evmAddr !== undefined ? evmAddr : evmWallet?.address;
      if (!sAddr && !eAddr) return;
      setLoadingBalances(true);
      try {
        const [solBal, baseBal, ethBal] = await Promise.all([
          sAddr ? fetchSolanaUsdcBalance(sAddr) : Promise.resolve(null),
          eAddr ? fetchEvmUsdcBalance(eAddr, "base") : Promise.resolve(null),
          eAddr ? fetchEvmUsdcBalance(eAddr, "ethereum") : Promise.resolve(null),
        ]);
        setUsdcBalances({ solana: solBal, base: baseBal, ethereum: ethBal });
      } finally {
        setLoadingBalances(false);
      }
    },
    [solanaWallet?.address, evmWallet?.address],
  );

  const handleConnectWallet = async (chain: WalletChain) => {
    setStatusError(null);
    trackShopEvent("wallet_connect_click", { chain });
    try {
      if (chain === "solana") {
        const connected = await connectSolanaWallet();
        setSolanaWallet(connected);
        void refreshUsdcBalances(connected.address, evmWallet?.address);
      } else {
        const connected = await connectEvmWallet();
        setEvmWallet(connected);
        void refreshUsdcBalances(solanaWallet?.address, connected.address);
      }
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Wallet connection cancelled.");
    }
  };

  const handleDisconnectWallets = useCallback(() => {
    void disconnectSolanaWallet();
    setSolanaWallet(null);
    setEvmWallet(null);
    setUsdcBalances({ solana: null, base: null, ethereum: null });
  }, []);

  // Keep connected wallet state & USDC balances synced when user switches accounts/networks
  useEffect(() => {
    if (!solanaWallet && !evmWallet) return;
    return subscribeWalletEvents({
      onEvmAccountsChanged: (accounts) => {
        if (!accounts.length) {
          setEvmWallet(null);
          setUsdcBalances((prev) => ({ ...prev, base: null, ethereum: null }));
        } else {
          setEvmWallet((prev) => (prev ? { ...prev, address: accounts[0] } : prev));
          void refreshUsdcBalances(solanaWallet?.address, accounts[0]);
        }
      },
      onEvmChainChanged: () => {
        if (evmWallet?.address) {
          void refreshUsdcBalances(solanaWallet?.address, evmWallet.address);
        }
      },
      onSolanaAccountChanged: (pubkey) => {
        if (!pubkey) {
          setSolanaWallet(null);
          setUsdcBalances((prev) => ({ ...prev, solana: null }));
        } else {
          setSolanaWallet((prev) => (prev ? { ...prev, address: pubkey } : prev));
          void refreshUsdcBalances(pubkey, evmWallet?.address);
        }
      },
    });
  }, [solanaWallet, evmWallet, refreshUsdcBalances]);

  const activeWalletConnected =
    walletChain === "solana" ? Boolean(solanaWallet) : Boolean(evmWallet);

  const navDisplayWallet =
    walletChain === "solana"
      ? solanaWallet || evmWallet
      : evmWallet || solanaWallet;

  const activeUsdcBalance =
    walletChain === "solana"
      ? usdcBalances.solana
      : walletChain === "base"
        ? usdcBalances.base
        : usdcBalances.ethereum;

  const hasEnoughUsdc =
    typeof activeUsdcBalance === "number" && activeUsdcBalance >= grandTotalUsd;

  const currentCartSignature = useMemo(
    () => buildCartSignature(cart, shipping.country, appliedPromo?.code),
    [cart, shipping.country, appliedPromo?.code],
  );

  const matchingPendingTx =
    pendingUsdcTx && pendingUsdcTx.cartSignature === currentCartSignature ? pendingUsdcTx : null;

  const openCartDrawer = (source: "nav" | "add" | "buy_now" = "nav") => {
    setCartOpen(true);
    if (source === "nav") {
      trackShopEvent("view_cart", {
        currency: "USD",
        value: subtotalUsd,
        items: cart.map((i) => toGaItem(i.product, i.option, i.qty)),
      });
      trackShopEvent("cart_open", { item_count: totalItems, value: subtotalUsd });
    }
  };

  const addToCart = (
    product: Product,
    qtyToAdd = 1,
    openDrawer = true,
    source: "catalog" | "pdp" | "recommended" | "buy_now" = "catalog",
  ) => {
    const option = selectedOptions[product.id] || product.options[0];
    const key = `${product.id}__${option}`;
    const maxForProduct = product.isDigital ? 1 : MAX_ITEM_QTY;
    const safeQty = product.isDigital ? 1 : Math.max(1, Math.min(MAX_ITEM_QTY, qtyToAdd));
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key ? { ...i, qty: Math.min(maxForProduct, i.qty + safeQty) } : i,
        );
      }
      return [...prev, { key, product, option, qty: safeQty }];
    });
    setOrderSuccess(null);
    setStatusError(null);
    setCartNotice(null);
    if (openDrawer) {
      openCartDrawer(source === "buy_now" ? "buy_now" : "add");
    }
    const gaItem = toGaItem(product, option, safeQty);
    const totalValue = product.priceUsd * safeQty;
    trackShopEvent("add_to_cart", {
      currency: "USD",
      value: totalValue,
      source,
      items: [gaItem],
    });
    trackShopEvent("shop_add_to_cart", {
      item_id: product.id,
      item_name: product.name,
      variant: option,
      quantity: safeQty,
      value: totalValue,
      source,
    });
  };

  const handleBuyNow = (product: Product, qtyToAdd: number) => {
    const option = selectedOptions[product.id] || product.options[0];
    const safeQty = product.isDigital ? 1 : Math.max(1, Math.min(MAX_ITEM_QTY, qtyToAdd));
    const totalValue = product.priceUsd * safeQty;
    trackShopEvent("buy_now_click", {
      item_id: product.id,
      item_name: product.name,
      variant: option,
      quantity: safeQty,
      value: totalValue,
    });
    addToCart(product, safeQty, true, "buy_now");
  };

  const updateQty = (key: string, delta: number) => {
    const target = cart.find((i) => i.key === key);
    if (target && delta < 0) {
      trackShopEvent("remove_from_cart", {
        currency: "USD",
        value: target.product.priceUsd * Math.abs(delta),
        items: [toGaItem(target.product, target.option, Math.abs(delta))],
      });
    }
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.key !== key) return i;
          const maxForProduct = i.product.isDigital ? 1 : MAX_ITEM_QTY;
          return { ...i, qty: Math.min(maxForProduct, i.qty + delta) };
        })
        .filter((i) => i.qty > 0),
    );
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setCartNotice(null);

    if (cart.length === 0) {
      setStatusError("Your cart is empty.");
      return;
    }

    const checkoutItems = cart.map((i) => toGaItem(i.product, i.option, i.qty));
    trackShopEvent("begin_checkout", {
      currency: "USD",
      value: subtotalUsd,
      payment_tab: checkoutTab,
      items: checkoutItems,
    });

    const countryCode = shipping.country.trim().toUpperCase();
    const stateCode = shipping.state.trim().toUpperCase();

    if (isDigitalOnlyCart) {
      if (!shipping.fullName.trim() || !shipping.email.trim()) {
        setStatusError("Please enter your full name and email address to unlock your PDF download.");
        return;
      }
    } else {
      if (
        !shipping.fullName.trim() ||
        !shipping.email.trim() ||
        !shipping.address1.trim() ||
        !shipping.city.trim() ||
        !shipping.postalCode.trim()
      ) {
        setStatusError("Please fill in your name, email, and shipping address.");
        return;
      }

      if ((countryCode === "US" || countryCode === "CA") && !/^[A-Z]{2}$/.test(stateCode)) {
        setStatusError(`Please enter a 2-letter State/Province code for ${countryCode} (e.g., CA, NY, ON).`);
        return;
      }
      if (countryCode === "AU" && !/^[A-Z]{2,3}$/.test(stateCode)) {
        setStatusError("Please enter a 2-3 letter Australian State/Territory code (e.g., NSW, VIC, QLD, WA).");
        return;
      }
    }

    setSubmitting(true);
    let orderId = matchingPendingTx?.orderId || `UC-${Date.now().toString(36).toUpperCase()}`;
    let txHash = matchingPendingTx?.txHash || "";
    let effectiveChain: WalletChain = matchingPendingTx?.chain || walletChain;
    let mode: "card_stripe" | "wallet_usdc" | "promo_free" = isFreeOrder
      ? "promo_free"
      : checkoutTab === "card"
        ? "card_stripe"
        : "wallet_usdc";

    const recipientPayload = {
      fullName: shipping.fullName.trim(),
      email: shipping.email.trim(),
      address1: shipping.address1.trim(),
      address2: shipping.address2.trim(),
      city: shipping.city.trim(),
      stateCode,
      countryCode,
      postalCode: shipping.postalCode.trim(),
    };

    const itemsPayload = cart.map((i) => ({
      productId: i.product.id,
      option: i.option,
      qty: i.qty,
    }));

    try {
      if (isFreeOrder) {
        mode = "promo_free";
      } else if (matchingPendingTx) {
        // Reuse already-broadcast on-chain USDC payment without double-charging the buyer!
        txHash = matchingPendingTx.txHash;
        effectiveChain = matchingPendingTx.chain;
        orderId = matchingPendingTx.orderId;
        mode = "wallet_usdc";
      } else if (checkoutTab === "card") {
        const stripeRes = await fetch(`${PRINTFUL_API_BASE}/api/stripe-checkout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId,
            returnSection: storeSection,
            promoCode: appliedPromo?.code || undefined,
            recipient: recipientPayload,
            items: itemsPayload,
          }),
        });
        const stripeData = (await stripeRes.json().catch(() => ({}))) as {
          ok?: boolean;
          configured?: boolean;
          freeOrder?: boolean;
          checkoutUrl?: string;
          error?: string;
        };

        if (stripeRes.ok && stripeData.checkoutUrl) {
          window.location.href = stripeData.checkoutUrl;
          return;
        }
        if (stripeRes.ok && stripeData.freeOrder) {
          mode = "promo_free";
        } else {
          throw new Error(
            stripeData.error ||
              "Could not start Credit Card checkout right now. Please try again or pay with USDC.",
          );
        }
      } else {
        // Wallet USDC guest checkout (no login!)
        let activeSolAddr = solanaWallet?.address || "";
        let activeEvmAddr = evmWallet?.address || "";

        if (walletChain === "solana" && !activeSolAddr) {
          const connected = await connectSolanaWallet();
          setSolanaWallet(connected);
          activeSolAddr = connected.address;
          void refreshUsdcBalances(connected.address, activeEvmAddr || null);
        } else if ((walletChain === "base" || walletChain === "ethereum") && !activeEvmAddr) {
          const connected = await connectEvmWallet();
          setEvmWallet(connected);
          activeEvmAddr = connected.address;
          void refreshUsdcBalances(activeSolAddr || null, connected.address);
        }

        if (walletChain === "solana" && hasSolanaTreasury) {
          txHash = await paySolanaUsdc({
            fromAddress: activeSolAddr,
            recipient: TREASURY_WALLET_SOLANA.trim(),
            amountUsd: grandTotalUsd,
          });
          mode = "wallet_usdc";
        } else if ((walletChain === "base" || walletChain === "ethereum") && hasEvmTreasury) {
          txHash = await payEvmUsdc({
            fromAddress: activeEvmAddr,
            recipient: TREASURY_WALLET_EVM.trim(),
            amountUsd: grandTotalUsd,
            chain: walletChain as EvmChainChoice,
          });
          mode = "wallet_usdc";
        } else {
          throw new Error("USDC treasury wallet is not configured for this network.");
        }

        // Persist txHash immediately so any transient API failure can be retried with zero double-charge
        if (txHash) {
          setPendingUsdcTx({
            txHash,
            chain: walletChain,
            orderId,
            cartSignature: currentCartSignature,
          });
        }
      }

      // Submit verified USDC or $0 promo order to hardened backend API
      const pfRes = await fetch(`${PRINTFUL_API_BASE}/api/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          txHash: txHash || undefined,
          promoCode: appliedPromo?.code || undefined,
          payMethod: mode === "promo_free" ? "promo_free" : effectiveChain,
          recipient: recipientPayload,
          items: itemsPayload,
        }),
      });

      const pfData = (await pfRes.json().catch(() => ({}))) as {
        ok?: boolean;
        externalId?: string;
        printfulOrderId?: number | null;
        status?: string;
        downloadToken?: string | null;
        digitalProducts?: DownloadProductInfo[];
        error?: string;
      };

      if (!pfRes.ok || !pfData.ok) {
        throw new Error(pfData.error || `Order submission failed (HTTP ${pfRes.status}).`);
      }

      const finalOrderId = pfData.externalId || orderId;
      setPendingUsdcTx(null);

      const purchasedItems = cart.map((i) => toGaItem(i.product, i.option, i.qty));
      trackShopEvent("purchase", {
        transaction_id: finalOrderId,
        value: grandTotalUsd,
        shipping: shippingUsd,
        currency: "USD",
        payment_type: mode,
        printful_order_id: pfData.printfulOrderId || undefined,
        _suppressEmail: shipping.email.trim() || undefined,
        items: purchasedItems,
      });
      trackShopEvent("shop_checkout_complete", {
        order_id: finalOrderId,
        printful_order_id: pfData.printfulOrderId || undefined,
        value: grandTotalUsd,
        shipping: shippingUsd,
        currency: "USD",
        mode,
      });

      if (hasDigitalItems && pfData.downloadToken && Array.isArray(pfData.digitalProducts)) {
        const verifiedObj: DownloadVerification = {
          orderId: finalOrderId,
          email: shipping.email.trim(),
          totalUsd: grandTotalUsd,
          paymentMethod: mode,
          hasPhysical: hasPhysicalItems,
          token: pfData.downloadToken,
          products: pfData.digitalProducts,
        };
        setDownloadData(verifiedObj);
        setDownloadError(null);
        setDownloadLoading(false);
        setCart([]);
        setAppliedPromo(null);
        setCartOpen(false);
        try {
          window.localStorage.setItem(DOWNLOAD_TOKEN_STORAGE_KEY, pfData.downloadToken);
        } catch {
          // ignore storage errors
        }
        const dlUrl = new URL("/ebooks/", window.location.origin);
        dlUrl.searchParams.set("download", "1");
        dlUrl.searchParams.set("order_id", finalOrderId);
        dlUrl.hash = `token=${encodeURIComponent(pfData.downloadToken)}`;
        window.history.pushState({ download: true }, "", dlUrl.toString());
        setStoreSection("ebooks");
        setActiveProductId(null);
        setDownloadQuery({ token: pfData.downloadToken, orderId: finalOrderId });
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setOrderSuccess({
          orderId: finalOrderId,
          printfulOrderId: pfData.printfulOrderId || undefined,
          printfulStatus: pfData.status,
          totalUsd: grandTotalUsd,
          txHash: txHash || undefined,
          promoCode: appliedPromo?.code,
          mode,
        });
        setCart([]);
        setAppliedPromo(null);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Checkout failed. Please try again.";
      setStatusError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="starfield" aria-hidden="true" />

      {/* Top Navigation — No Forced Login */}
      <nav className="shop-nav">
        <div className="shop-nav-inner">
          <div className="shop-nav-left">
            <a href="/" className="brand-pill">
              <span className="brand-cube" aria-hidden="true">U</span>
              <span className="brand-name">unstoppablecode.com</span>
            </a>
            {activeProduct || downloadQuery ? (
              <button
                type="button"
                className="back-home-link back-shop-btn"
                onClick={() => navigateToProduct(null)}
              >
                {isEbooksView ? "← All E-Books" : "← All Merch"}
              </button>
            ) : (
              <a href="/" className="back-home-link">← Main Site</a>
            )}
            <a
              href={isEbooksView ? "/shop/" : "/ebooks/"}
              className="back-home-link"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection(isEbooksView ? "shop" : "ebooks");
              }}
            >
              {isEbooksView ? "🛍️ Merch Shop" : "📚 E-Books"}
            </a>
          </div>

          <div className="shop-nav-right">
            {navDisplayWallet && (
              <div className="privy-user-pill">
                <span className="privy-dot" aria-hidden="true" />
                <span className="privy-user-label">
                  {shortAddr(navDisplayWallet.address)}
                </span>
                <button
                  type="button"
                  className="privy-logout-btn"
                  onClick={handleDisconnectWallets}
                >
                  Disconnect
                </button>
              </div>
            )}

            <button
              type="button"
              className="cp-btn cp-btn-sm"
              onClick={() => openCartDrawer("nav")}
            >
              <span className="cp-btn-badge" aria-hidden="true">{totalItems}</span>
              <span>Cart</span>
            </button>
          </div>
        </div>
      </nav>

      {downloadQuery ? (
        /* ================= POST-PAYMENT PDF DOWNLOAD PAGE ================= */
        <main className="pdp-main download-main">
          <div className="pdp-breadcrumb-bar">
            <nav className="pdp-breadcrumbs" aria-label="Breadcrumb">
              <a href="/">Home</a>
              <span className="crumb-sep">/</span>
              <a
                href="/ebooks/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToSection("ebooks");
                }}
              >
                E-Books
              </a>
              <span className="crumb-sep">/</span>
              <span className="crumb-current">PDF Download</span>
            </nav>

            <button
              type="button"
              className="pdp-back-pill"
              onClick={() => navigateToSection("ebooks")}
            >
              ← Back to E-Books
            </button>
          </div>

          {downloadLoading ? (
            <section className="download-status-card">
              <div className="success-icon">⏳</div>
              <h1>Verifying Payment &amp; Unlocking Your PDF…</h1>
              <p>
                Confirming your receipt now. Your private direct download link will appear in just a second.
              </p>
            </section>
          ) : downloadError || !downloadData ? (
            <section className="download-status-card" role="alert">
              <div className="success-icon">🔒</div>
              <h1>PDF Download Locked</h1>
              <p>{downloadError || "We couldn't verify payment for this download link."}</p>
              <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
                {(downloadQuery.token || downloadQuery.sessionId) && (
                  <button
                    type="button"
                    className="cp-btn"
                    onClick={() => setDownloadRetryNonce((n) => n + 1)}
                  >
                    <span className="cp-btn-badge" aria-hidden="true">↻</span>
                    <span>Retry Verification</span>
                  </button>
                )}
                <button
                  type="button"
                  className="cp-btn cp-btn-purple"
                  onClick={() => navigateToProduct("infinite-greed-ebook", "nav")}
                >
                  <span className="cp-btn-badge" aria-hidden="true">📖</span>
                  <span>View Infinite Greed Ebook</span>
                </button>
                <a href={`mailto:${SUPPORT_EMAIL}`} className="pdp-back-pill">
                  Email Support ({SUPPORT_EMAIL})
                </a>
              </div>
            </section>
          ) : (
            downloadData.products.map((prod) => (
              <section key={prod.id} className="download-hero-card">
                <div className="download-cover-col">
                  <div className="download-cover-frame">
                    <img
                      src={prod.coverImage}
                      alt={prod.name}
                      className="download-cover-img"
                    />
                  </div>
                </div>

                <div className="download-info-col">
                  <span className="download-verified-pill">
                    ✅ PAYMENT VERIFIED • READY TO DOWNLOAD
                  </span>
                  <h1 className="download-title">{prod.name}</h1>
                  <p className="download-subtitle">{prod.subtitle}</p>

                  <div className="download-receipt-grid">
                    <div className="download-receipt-item">
                      <span className="download-receipt-label">Order ID</span>
                      <span className="download-receipt-val">{downloadData.orderId}</span>
                    </div>
                    <div className="download-receipt-item">
                      <span className="download-receipt-label">Amount Paid</span>
                      <span className="download-receipt-val">${downloadData.totalUsd}</span>
                    </div>
                    <div className="download-receipt-item">
                      <span className="download-receipt-label">Format</span>
                      <span className="download-receipt-val">
                        {prod.pages} Pages • {prod.fileSizeLabel}
                      </span>
                    </div>
                    <div className="download-receipt-item">
                      <span className="download-receipt-label">Receipt Email</span>
                      <span className="download-receipt-val">
                        {downloadData.email || "Verified Guest"}
                      </span>
                    </div>
                  </div>

                  <div className="download-btn-group">
                    <a
                      href={`${PRINTFUL_API_BASE}${prod.downloadUrl}`}
                      className="cp-btn cp-btn-lg full-width"
                      download={prod.downloadFilename}
                      onClick={() =>
                        trackShopEvent("ebook_pdf_download", {
                          order_id: downloadData.orderId,
                          item_id: prod.id,
                          action: "download",
                        })
                      }
                    >
                      <span className="cp-btn-badge" aria-hidden="true">↓</span>
                      <span>Download PDF Now ({prod.downloadFilename})</span>
                    </a>

                    <a
                      href={`${PRINTFUL_API_BASE}${prod.viewUrl}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cp-btn cp-btn-lg cp-btn-purple full-width"
                      onClick={() =>
                        trackShopEvent("ebook_pdf_download", {
                          order_id: downloadData.orderId,
                          item_id: prod.id,
                          action: "read_in_browser",
                        })
                      }
                    >
                      <span className="cp-btn-badge" aria-hidden="true">📖</span>
                      <span>Read PDF in Browser</span>
                    </a>
                    <button
                      type="button"
                      className="pdp-back-pill"
                      onClick={() => {
                        const bookmarkUrl = `${window.location.origin}/ebooks/?download=1&order_id=${encodeURIComponent(downloadData.orderId)}#token=${encodeURIComponent(downloadData.token)}`;
                        navigator.clipboard?.writeText(bookmarkUrl).then(() => {
                          setCopiedDlLink(true);
                          window.setTimeout(() => setCopiedDlLink(false), 2500);
                        }).catch(() => {});
                      }}
                    >
                      {copiedDlLink ? "✓ Private Download Link Copied!" : "🔗 Copy Private 30-Day Download Link"}
                    </button>
                  </div>

                  {downloadData.hasPhysical && (
                    <div className="download-mixed-note">
                      📦 Your physical merch items from this order have also been sent to Printful fulfillment — tracking will be emailed to{" "}
                      <strong>{downloadData.email || "your checkout email"}</strong>.
                    </div>
                  )}

                  <p className="download-tip">
                    💡 <strong>Bookmark this page:</strong> your private download link stays active for 30 days. Need another copy later? Email{" "}
                    <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with Order ID{" "}
                    <strong>{downloadData.orderId}</strong>.
                  </p>
                </div>
              </section>
            ))
          )}
        </main>
      ) : activeProduct ? (
        /* ================= INNER E-COMMERCE PRODUCT PAGE (PDP) ================= */
        <main className="pdp-main">
          <div className="pdp-breadcrumb-bar">
            <nav className="pdp-breadcrumbs" aria-label="Breadcrumb">
              <a href="/">Home</a>
              <span className="crumb-sep">/</span>
              <a
                href={activeProduct.isBook ? "/ebooks/" : "/shop/"}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToSection(activeProduct.isBook ? "ebooks" : "shop");
                }}
              >
                {activeProduct.isBook ? "E-Books" : "Shop"}
              </a>
              <span className="crumb-sep">/</span>
              <span className="crumb-current">{activeProduct.name}</span>
            </nav>

            <button
              type="button"
              className="pdp-back-pill"
              onClick={() => navigateToSection(activeProduct.isBook ? "ebooks" : "shop")}
            >
              {activeProduct.isBook ? "← Back to E-Books" : "← Back to Shop"}
            </button>
          </div>

          <section
            className="pdp-hero-card"
            style={{ "--card-shadow": activeProduct.shadowColor } as React.CSSProperties}
          >
            <div className="pdp-gallery-col">
              <button
                type="button"
                className="pdp-img-frame"
                onClick={() => {
                  setZoomProduct(activeProduct);
                  trackShopEvent("product_image_zoom", {
                    item_id: activeProduct.id,
                    item_name: activeProduct.name,
                  });
                }}
                aria-label={`Zoom ${activeProduct.name}`}
              >
                <img
                  src={activeProduct.image}
                  alt={activeProduct.name}
                  className="pdp-main-img"
                />
                <span
                  className="product-badge"
                  style={{ backgroundColor: activeProduct.badgeColor }}
                >
                  {activeProduct.badge}
                </span>
                <span className="pdp-zoom-hint">🔍 Click to Zoom</span>
              </button>

              <div className="pdp-trust-strip">
                {activeProduct.externalUrl ? (
                  <>
                    <div className="trust-pill">📖 Instant Kindle</div>
                    <div className="trust-pill">🛒 Amazon Checkout</div>
                    <div className="trust-pill">✍️ Unstoppable Code</div>
                  </>
                ) : activeProduct.isFreeDownload ? (
                  <>
                    <div className="trust-pill">📄 Instant PDF Download</div>
                    <div className="trust-pill">🎁 100% Free</div>
                    <div className="trust-pill">✨ No Email or Card</div>
                  </>
                ) : activeProduct.isDigital ? (
                  <>
                    <div className="trust-pill">📄 Instant PDF Download</div>
                    <div className="trust-pill">💳 Card or USDC</div>
                    <div className="trust-pill">✨ $0 Shipping • DRM-Free</div>
                  </>
                ) : (
                  <>
                    <div className="trust-pill">🚀 Worldwide Shipping</div>
                    <div className="trust-pill">💳 Card or USDC</div>
                    <div className="trust-pill">✨ No Login Needed</div>
                  </>
                )}
              </div>
            </div>

            <div className="pdp-buy-col">
              <div className="pdp-meta-row">
                <span className="pdp-category-tag">{activeProduct.category}</span>
                <span className="pdp-stock-pill">
                  <span className="stock-dot" aria-hidden="true" />
                  {activeProduct.isFreeDownload
                    ? "Free Download"
                    : activeProduct.externalUrl || activeProduct.isDigital
                      ? "Instant Delivery"
                      : "In Stock"}
                </span>
              </div>

              <h1 className="pdp-title">{activeProduct.name}</h1>
              <p className="pdp-tagline">{activeProduct.tagline}</p>

              <div className="pdp-price-row">
                <span className="pdp-price-badge">
                  {activeProduct.isFreeDownload || activeProduct.priceUsd === 0
                    ? "FREE"
                    : `$${activeProduct.priceUsd}`}
                </span>
                <div className="pdp-price-notes">
                  <strong>
                    {activeProduct.externalUrl
                      ? "Sold & Delivered on Amazon"
                      : activeProduct.isFreeDownload
                        ? "Free Direct PDF • No Email or Card Required"
                        : activeProduct.isDigital
                          ? "Instant PDF Download • $0 Shipping"
                          : "Credit Card / Apple Pay or USDC"}
                  </strong>
                  <span>{activeProduct.edition} • SKU: {activeProduct.sku}</span>
                </div>
              </div>

              <div className="pdp-option-block">
                <div className="pdp-option-header">
                  <span className="options-label">
                    {activeProduct.optionsLabel}:{" "}
                    <strong>{selectedOptions[activeProduct.id] || activeProduct.options[0]}</strong>
                  </span>
                  {activeProduct.sizeGuide && (
                    <button
                      type="button"
                      className="size-guide-toggle"
                      onClick={() => {
                        setSizeGuideOpen((prev) => {
                          if (!prev) {
                            trackShopEvent("size_guide_open", {
                              item_id: activeProduct.id,
                              item_name: activeProduct.name,
                            });
                          }
                          return !prev;
                        });
                      }}
                    >
                      📏 {sizeGuideOpen ? "Hide Size Guide" : "Size Guide"}
                    </button>
                  )}
                </div>

                <div className="options-row pdp-options-row">
                  {activeProduct.options.map((opt) => {
                    const isSelected =
                      (selectedOptions[activeProduct.id] || activeProduct.options[0]) === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        aria-pressed={isSelected}
                        className={`option-pill pdp-option-pill ${isSelected ? "active" : ""}`}
                        onClick={() =>
                          setSelectedOptions((prev) => ({ ...prev, [activeProduct.id]: opt }))
                        }
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {sizeGuideOpen && activeProduct.sizeGuide && (
                  <div className="size-guide-box">
                    <div className="size-guide-title">Unisex Studio Fit Measurements (Inches)</div>
                    <table className="size-guide-table">
                      <thead>
                        <tr>
                          <th>Size</th>
                          <th>Chest</th>
                          <th>Body Length</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeProduct.sizeGuide.map((row) => (
                          <tr key={row.size}>
                            <td><strong>{row.size}</strong></td>
                            <td>{row.chest}</td>
                            <td>{row.length}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {!activeProduct.externalUrl && !activeProduct.isDigital && (
                <div className="pdp-qty-block">
                  <span className="options-label">Quantity:</span>
                  <div className="pdp-qty-control">
                    <button
                      type="button"
                      className="pdp-qty-btn"
                      disabled={pdpQty <= 1}
                      onClick={() => setPdpQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="pdp-qty-num">{pdpQty}</span>
                    <button
                      type="button"
                      className="pdp-qty-btn"
                      disabled={pdpQty >= MAX_ITEM_QTY}
                      onClick={() => setPdpQty((q) => Math.min(MAX_ITEM_QTY, q + 1))}
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              {activeProduct.externalUrl ? (
                <div className="pdp-cta-single">
                  <a
                    href={activeProduct.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cp-btn cp-btn-lg cp-btn-amazon full-width"
                    onClick={() =>
                      trackShopEvent("amazon_buy_click", {
                        item_id: activeProduct.id,
                        item_name: activeProduct.name,
                        value: activeProduct.priceUsd,
                        source: "pdp",
                      })
                    }
                  >
                    <span className="cp-btn-badge" aria-hidden="true">↗</span>
                    <span>{activeProduct.externalCtaLabel || `Buy on Amazon — $${activeProduct.priceUsd}`}</span>
                  </a>
                </div>
              ) : activeProduct.isFreeDownload && activeProduct.freeDownloadUrl ? (
                <div className="pdp-cta-stack">
                  <a
                    href={activeProduct.freeDownloadUrl}
                    download={activeProduct.freeDownloadFilename}
                    className="cp-btn cp-btn-lg full-width"
                    onClick={() =>
                      trackShopEvent("ebook_free_download", {
                        item_id: activeProduct.id,
                        item_name: activeProduct.name,
                        action: "download",
                        source: "pdp",
                      })
                    }
                  >
                    <span className="cp-btn-badge" aria-hidden="true">↓</span>
                    <span>Download Free PDF</span>
                  </a>

                  {activeProduct.freeViewUrl && (
                    <a
                      href={activeProduct.freeViewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cp-btn cp-btn-lg cp-btn-purple full-width"
                      onClick={() =>
                        trackShopEvent("ebook_free_download", {
                          item_id: activeProduct.id,
                          item_name: activeProduct.name,
                          action: "read_in_browser",
                          source: "pdp",
                        })
                      }
                    >
                      <span className="cp-btn-badge" aria-hidden="true">📖</span>
                      <span>Read PDF in Browser</span>
                    </a>
                  )}
                </div>
              ) : (
                <div className="pdp-cta-stack">
                  <button
                    type="button"
                    className="cp-btn cp-btn-lg full-width"
                    onClick={() => addToCart(activeProduct, pdpQty, true, "pdp")}
                  >
                    <span className="cp-btn-badge" aria-hidden="true">+</span>
                    <span>Add to Cart — ${activeProduct.priceUsd * pdpQty}</span>
                  </button>

                  <button
                    type="button"
                    className="cp-btn cp-btn-lg cp-btn-purple full-width"
                    onClick={() => handleBuyNow(activeProduct, pdpQty)}
                  >
                    <span className="cp-btn-badge" aria-hidden="true">⚡</span>
                    <span>
                      {activeProduct.isDigital ? "Buy & Download PDF" : "Buy Now (Guest)"}
                    </span>
                  </button>
                </div>
              )}

              <div className="pdp-highlights-box">
                <div className="pdp-highlights-title">Why You'll Love It</div>
                <ul className="pdp-highlights-list">
                  {activeProduct.highlights.map((item) => (
                    <li key={item}>
                      <span className="check-dot" aria-hidden="true">✓</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <section className="pdp-details-card">
            <div className="pdp-tabs" role="tablist" aria-label="Product details">
              <button
                type="button"
                id="pdp-tab-description"
                role="tab"
                aria-selected={activeTab === "description"}
                aria-controls="pdp-panel-description"
                className={`pdp-tab-btn ${activeTab === "description" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("description");
                  trackShopEvent("product_tab_click", {
                    tab: "description",
                    item_id: activeProduct.id,
                  });
                }}
              >
                📝 Description
              </button>
              <button
                type="button"
                id="pdp-tab-specs"
                role="tab"
                aria-selected={activeTab === "specs"}
                aria-controls="pdp-panel-specs"
                className={`pdp-tab-btn ${activeTab === "specs" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("specs");
                  trackShopEvent("product_tab_click", { tab: "specs", item_id: activeProduct.id });
                }}
              >
                🧵 Specs &amp; Materials
              </button>
              <button
                type="button"
                id="pdp-tab-shipping"
                role="tab"
                aria-selected={activeTab === "shipping"}
                aria-controls="pdp-panel-shipping"
                className={`pdp-tab-btn ${activeTab === "shipping" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("shipping");
                  trackShopEvent("product_tab_click", {
                    tab: "shipping",
                    item_id: activeProduct.id,
                  });
                }}
              >
                {activeProduct.isFreeDownload ? "📥 Download & Support" : "📦 Shipping & Support"}
              </button>
            </div>

            <div
              className="pdp-tab-panel"
              role="tabpanel"
              id={`pdp-panel-${activeTab}`}
              aria-labelledby={`pdp-tab-${activeTab}`}
            >
              {activeTab === "description" && (
                <div className="pdp-story-copy">
                  {activeProduct.longDescription.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                </div>
              )}

              {activeTab === "specs" && (
                <div className="pdp-specs-grid">
                  {activeProduct.specs.map((spec) => (
                    <div key={spec.label} className="pdp-spec-row">
                      <span className="pdp-spec-label">{spec.label}</span>
                      <span className="pdp-spec-val">{spec.value}</span>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "shipping" && (
                <div className="pdp-shipping-panel">
                  <p>
                    <strong>{activeProduct.isFreeDownload ? "Instant Delivery:" : "Fulfillment & Delivery:"}</strong> {activeProduct.shippingNote}
                  </p>
                  {activeProduct.isFreeDownload ? (
                    <p>
                      <strong>100% Free Direct Download:</strong> Click <strong>Download Free PDF</strong> above to save the full e-book immediately — no credit card, email, or login required.
                    </p>
                  ) : (
                    <p>
                      <strong>No-Login Guest Checkout:</strong> Pay directly with Credit Card / Apple Pay or connect your Solana/Base wallet to pay in USDC — no account creation required.
                    </p>
                  )}
                  <p>
                    <strong>{activeProduct.isFreeDownload ? "Questions?" : "Questions or Exchanges?"}</strong> Email our studio team anytime at{" "}
                    <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
                  </p>
                </div>
              )}
            </div>
          </section>

          <section className="pdp-recommended-section" aria-labelledby="recommended-heading">
            <div className="pdp-rec-header">
              <div>
                <span className="order-badge badge-gold">✨ COMPLETE THE DROP</span>
                <h2 id="recommended-heading" className="pdp-rec-title">
                  You May Also Like
                </h2>
              </div>
              <button
                type="button"
                className="pdp-back-pill"
                onClick={() => navigateToSection(activeProduct.isBook ? "ebooks" : "shop")}
              >
                {activeProduct.isBook
                  ? `View All ${EBOOK_PRODUCTS.length} E-Books →`
                  : `View All ${MERCH_PRODUCTS.length} Items →`}
              </button>
            </div>

            <div className={`rec-grid ${recommendedProducts.length === 2 ? "rec-grid-2" : ""}`}>
              {recommendedProducts.map((rec) => (
                <article
                  key={rec.id}
                  className="product-card rec-card"
                  style={{ "--card-shadow": rec.shadowColor } as React.CSSProperties}
                >
                  <a
                    href={`${rec.isBook ? "/ebooks/" : "/shop/"}?product=${rec.id}`}
                    className="product-img-btn"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToProduct(rec.id, "recommended");
                    }}
                    aria-label={`View ${rec.name}`}
                  >
                    <img src={rec.image} alt={rec.name} className="product-img" loading="lazy" />
                    <span
                      className="product-badge"
                      style={{ backgroundColor: rec.badgeColor }}
                    >
                      {rec.badge}
                    </span>
                    <span className="product-price-tag">
                      {rec.isFreeDownload || rec.priceUsd === 0 ? "FREE" : `$${rec.priceUsd}`}
                    </span>
                  </a>

                  <div className="product-body">
                    <h3 className="product-name">
                      <a
                        href={`${rec.isBook ? "/ebooks/" : "/shop/"}?product=${rec.id}`}
                        className="product-name-link"
                        onClick={(e) => {
                          e.preventDefault();
                          navigateToProduct(rec.id, "recommended");
                        }}
                      >
                        {rec.name}
                      </a>
                    </h3>
                    <p className="product-desc">{rec.description}</p>

                    <div className="rec-card-actions">
                      <button
                        type="button"
                        className="rec-view-btn"
                        onClick={() => navigateToProduct(rec.id, "recommended")}
                      >
                        View Details →
                      </button>
                      {rec.externalUrl ? (
                        <a
                          href={rec.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cp-btn cp-btn-sm cp-btn-amazon"
                          onClick={() =>
                            trackShopEvent("amazon_buy_click", {
                              item_id: rec.id,
                              item_name: rec.name,
                              value: rec.priceUsd,
                              source: "recommended",
                            })
                          }
                        >
                          <span className="cp-btn-badge" aria-hidden="true">↗</span>
                          <span>Amazon</span>
                        </a>
                      ) : rec.isFreeDownload && rec.freeDownloadUrl ? (
                        <a
                          href={rec.freeDownloadUrl}
                          download={rec.freeDownloadFilename}
                          className="cp-btn cp-btn-sm"
                          onClick={() =>
                            trackShopEvent("ebook_free_download", {
                              item_id: rec.id,
                              item_name: rec.name,
                              action: "download",
                              source: "recommended",
                            })
                          }
                        >
                          <span className="cp-btn-badge" aria-hidden="true">↓</span>
                          <span>Free PDF</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          className="cp-btn cp-btn-sm"
                          onClick={() => addToCart(rec, 1, true, "recommended")}
                        >
                          <span className="cp-btn-badge" aria-hidden="true">+</span>
                          <span>Add — ${rec.priceUsd}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </main>
      ) : (
        /* ================= MAIN SHOP CATALOG GRID ================= */
        <>
          <header className="shop-hero">
            <div className="shop-hero-inner">
              {isEbooksView ? (
                <>
                  <div className="shop-hero-badges">
                    <span className="order-badge badge-gold">📚 OFFICIAL E-BOOKS</span>
                    <span className="order-badge badge-green">KINDLE &amp; FREE PDF</span>
                    <span className="order-badge badge-purple">INSTANT ACCESS</span>
                  </div>
                  <h1 className="shop-title">Unstoppable Code E-Books</h1>
                  <p className="shop-subtitle">
                    Unfiltered books on crypto, finance &amp; decentralization by <strong>Unstoppable Code</strong> — available on <strong>Amazon Kindle</strong> plus <strong>Infinite Greed</strong> as a <strong>free direct PDF download</strong>.
                  </p>
                </>
              ) : (
                <>
                  <div className="shop-hero-badges">
                    <span className="order-badge badge-gold">🛍️ OFFICIAL MERCH DROP</span>
                    <span className="order-badge badge-green">EVERY ITEM $69</span>
                    <span className="order-badge badge-purple">CARD OR CRYPTO WALLET</span>
                  </div>
                  <h1 className="shop-title">Unstoppable Code Shop</h1>
                  <p className="shop-subtitle">
                    Limited-run <strong>AI Hollywood</strong> &amp; <strong>Unstoppable Code</strong> gear. Every drop is <strong>$69</strong> — guest checkout with <strong>Credit Card</strong> or <strong>USDC Wallet</strong>, no account required.
                  </p>
                </>
              )}
            </div>
          </header>

          <main className="shop-main">
            <div className="shop-grid">
              {visibleProducts.map((product) => {
                const chosen = selectedOptions[product.id] || product.options[0];
                return (
                  <article
                    key={product.id}
                    className="product-card"
                    style={{ "--card-shadow": product.shadowColor } as React.CSSProperties}
                  >
                    <a
                      href={`${storeBasePath}?product=${product.id}`}
                      className="product-img-btn"
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToProduct(product.id, "catalog");
                      }}
                      aria-label={`View ${product.name}`}
                    >
                      <img src={product.image} alt={product.name} className="product-img" loading="lazy" />
                      <span
                        className="product-badge"
                        style={{ backgroundColor: product.badgeColor }}
                      >
                        {product.badge}
                      </span>
                      <span className="product-price-tag">
                        {product.isFreeDownload || product.priceUsd === 0 ? "FREE" : `$${product.priceUsd}`}
                      </span>
                    </a>

                    <div className="product-body">
                      <h2 className="product-name">
                        <a
                          href={`${storeBasePath}?product=${product.id}`}
                          className="product-name-link"
                          onClick={(e) => {
                            e.preventDefault();
                            navigateToProduct(product.id, "catalog");
                          }}
                        >
                          {product.name}
                        </a>
                      </h2>
                      <p className="product-desc">{product.description}</p>

                      <div className="product-options">
                        <div className="options-label">{product.optionsLabel}:</div>
                        <div className="options-row">
                          {product.options.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              aria-pressed={chosen === opt}
                              className={`option-pill ${chosen === opt ? "active" : ""}`}
                              onClick={() =>
                                setSelectedOptions((prev) => ({ ...prev, [product.id]: opt }))
                              }
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="card-cta-group">
                        {product.externalUrl ? (
                          <a
                            href={product.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="cp-btn cp-btn-amazon product-add-btn"
                            onClick={() =>
                              trackShopEvent("amazon_buy_click", {
                                item_id: product.id,
                                item_name: product.name,
                                value: product.priceUsd,
                                source: "catalog",
                              })
                            }
                          >
                            <span className="cp-btn-badge" aria-hidden="true">↗</span>
                            <span>{product.externalCtaLabel || `Buy on Amazon — $${product.priceUsd}`}</span>
                          </a>
                        ) : product.isFreeDownload && product.freeDownloadUrl ? (
                          <a
                            href={product.freeDownloadUrl}
                            download={product.freeDownloadFilename}
                            className="cp-btn product-add-btn"
                            onClick={() =>
                              trackShopEvent("ebook_free_download", {
                                item_id: product.id,
                                item_name: product.name,
                                action: "download",
                                source: "catalog",
                              })
                            }
                          >
                            <span className="cp-btn-badge" aria-hidden="true">↓</span>
                            <span>Download Free PDF</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            className="cp-btn product-add-btn"
                            onClick={() => addToCart(product, 1, true, "catalog")}
                          >
                            <span className="cp-btn-badge" aria-hidden="true">
                              {product.isDigital ? "↓" : "+"}
                            </span>
                            <span>
                              {product.isDigital
                                ? `Buy PDF Ebook — $${product.priceUsd}`
                                : `Add to Cart — $${product.priceUsd}`}
                            </span>
                          </button>
                        )}
                        <a
                          href={`${storeBasePath}?product=${product.id}`}
                          className="card-details-link"
                          onClick={(e) => {
                            e.preventDefault();
                            navigateToProduct(product.id, "catalog");
                          }}
                        >
                          View Product Details →
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </main>
        </>
      )}

      {/* Footer */}
      <footer className="shop-footer">
        <div className="shop-footer-inner">
          <span>
            <strong>UNSTOPPABLE CODE</strong> — {isEbooksView ? "Official E-Books" : "Official Merch Store"}
          </span>
          <div className="shop-footer-links">
            <a href="/">Home</a>
            <a
              href="/shop/"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection("shop");
              }}
            >
              Unstoppable Shop
            </a>
            <a
              href="/ebooks/"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection("ebooks");
              }}
            >
              E-Books
            </a>
            <button
              type="button"
              className="shop-footer-link-btn"
              onClick={() => {
                setDropError(null);
                setDropPopupOpen(true);
              }}
            >
              ⚡ Drop List
            </button>
            <a href="/#contact">Support</a>
            <a href={`mailto:${SUPPORT_EMAIL}`}>Order Help</a>
          </div>
        </div>
      </footer>

      {/* 40-Second AI Hollywood Drop List Popup Modal */}
      {dropPopupOpen && (
        <div
          className="drop-popup-backdrop"
          onClick={dismissDropPopup}
          role="dialog"
          aria-modal="true"
          aria-labelledby="drop-popup-title"
        >
          <div className="drop-popup-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="drawer-close drop-popup-close"
              onClick={dismissDropPopup}
              aria-label="Close drop list popup"
            >
              ✕
            </button>

            <div className="drop-list-meta">
              <span className="order-badge badge-gold">⚡ Early Access</span>
              <span className="drop-list-chip">Zero Spam • Opt Out Anytime</span>
            </div>

            <h2 id="drop-popup-title" className="drop-list-title">
              Join the AI Hollywood Drop List
            </h2>
            <p className="drop-list-desc">
              Get first dibs on new protocol launches, limited <strong>Unstoppable Shop</strong> merch drops, new e-books, and creator prize pools.
            </p>

            <form className="drop-list-form" onSubmit={handleDropListSubmit} data-ftdp-ignore>
              <input
                type="text"
                name="_honey"
                value={dropHoney}
                onChange={(e) => setDropHoney(e.target.value)}
                style={{ display: "none" }}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
              />
              <div className="drop-list-row">
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  aria-label="Email address for drop alerts"
                  className="drop-list-input"
                  placeholder="you@domain.com"
                  value={dropEmail}
                  onChange={(e) => {
                    setDropEmail(e.target.value);
                    if (dropError) setDropError(null);
                  }}
                  required
                />
                <button type="submit" className="cp-btn" disabled={dropSubmitting}>
                  <span className="cp-btn-badge" aria-hidden="true">→</span>
                  <span>{dropSubmitting ? "Joining..." : "Join Drop List"}</span>
                </button>
              </div>
              <label className="drop-list-consent-row">
                <input
                  type="checkbox"
                  checked={dropConsent}
                  onChange={(e) => {
                    setDropConsent(e.target.checked);
                    if (dropError) setDropError(null);
                  }}
                  required
                />
                <span>
                  <span className="drop-list-legal-badge">
                    FTDP Private · {dropLegal.jurisdiction} {dropLegal.version}
                  </span>
                  <span>{dropLegal.optInText}</span>
                </span>
              </label>
              <div className="drop-list-footer-row">
                <div>
                  {dropMessage && (
                    <div className="drop-list-feedback ok" role="status">
                      ✓ {dropMessage}
                    </div>
                  )}
                  {dropError && (
                    <div className="drop-list-feedback err" role="alert">
                      {dropError}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="drop-list-revoke-btn"
                  onClick={handleDropListRevoke}
                  disabled={dropRevoking}
                >
                  {dropRevoking ? "Recording opt-out..." : "Opt out / erase email"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Zoom Lightbox */}
      {zoomProduct && (
        <div
          className="lightbox-backdrop"
          onClick={() => setZoomProduct(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Image preview: ${zoomProduct.name}`}
        >
          <div className="lightbox-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="drawer-close" onClick={() => setZoomProduct(null)} aria-label="Close preview">
              ✕
            </button>
            <img src={zoomProduct.image} alt={zoomProduct.name} className="lightbox-img" />
            <div className="lightbox-caption">
              <strong>{zoomProduct.name}</strong> —{" "}
              {zoomProduct.isFreeDownload || zoomProduct.priceUsd === 0 ? "FREE" : `$${zoomProduct.priceUsd}`}
            </div>
          </div>
        </div>
      )}

      {/* Slide-out Guest Cart & Checkout Drawer (No Login Required!) */}
      {cartOpen && (
        <div
          className="drawer-backdrop"
          onClick={() => setCartOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-drawer-title"
        >
          <aside className="cart-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <h2 id="cart-drawer-title">🛒 Guest Checkout ({totalItems})</h2>
              <button
                type="button"
                className="drawer-close"
                onClick={() => setCartOpen(false)}
                aria-label="Close cart"
              >
                ✕
              </button>
            </div>

            <div className="drawer-body">
              {orderSuccess ? (
                <div className="order-success-box">
                  <div className="success-icon">🎉</div>
                  <h3>Order Confirmed!</h3>
                  <p>
                    Order <strong>{orderSuccess.orderId}</strong> (${orderSuccess.totalUsd}){" "}
                    {orderSuccess.mode === "promo_free"
                      ? `was confirmed with promo code ${orderSuccess.promoCode || "USC100"}!`
                      : orderSuccess.mode === "wallet_usdc"
                        ? "was verified on-chain (USDC) and sent to fulfillment!"
                        : "was paid via Stripe and sent to fulfillment!"}
                  </p>
                  {orderSuccess.promoCode && (
                    <div className="tx-box">
                      <span>Promo Applied:</span> <code>{orderSuccess.promoCode}</code>
                    </div>
                  )}
                  {orderSuccess.printfulOrderId && (
                    <div className="tx-box">
                      <span>Printful Fulfillment:</span> <code>#{orderSuccess.printfulOrderId}</code>{" "}
                      ({orderSuccess.printfulStatus || "draft"})
                    </div>
                  )}
                  {orderSuccess.txHash && (
                    <div className="tx-box">
                      <span>Transaction:</span> <code>{shortAddr(orderSuccess.txHash)}</code>
                    </div>
                  )}
                  <p className="success-sub">
                    We'll email tracking &amp; confirmation to <strong>{shipping.email || "your checkout email"}</strong>.
                  </p>
                  <button
                    type="button"
                    className="cp-btn"
                    onClick={() => {
                      setOrderSuccess(null);
                      setCartOpen(false);
                    }}
                  >
                    <span className="cp-btn-badge" aria-hidden="true">✓</span>
                    <span>Back to {isEbooksView ? "E-Books" : "Shop"}</span>
                  </button>
                </div>
              ) : cart.length === 0 ? (
                <div className="cart-empty">
                  <p>Your cart is empty! Browse Unstoppable Code merch &amp; e-books.</p>
                </div>
              ) : (
                <>
                  {cartNotice && (
                    <div className="cart-notice-banner" role="status">
                      {cartNotice}
                    </div>
                  )}

                  {/* Cart Line Items */}
                  <div className="cart-items">
                    {cart.map((item) => (
                      <div key={item.key} className="cart-item">
                        <img src={item.product.image} alt={item.product.name} className="cart-thumb" />
                        <div className="cart-item-info">
                          <div className="cart-item-name">{item.product.name}</div>
                          <div className="cart-item-meta">
                            {item.option} • ${item.product.priceUsd} each
                          </div>
                          <div className="cart-qty-row">
                            {item.product.isDigital ? (
                              <button
                                type="button"
                                className="cart-remove-btn"
                                onClick={() => updateQty(item.key, -item.qty)}
                                aria-label={`Remove ${item.product.name}`}
                              >
                                Remove
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="qty-btn"
                                  onClick={() => updateQty(item.key, -1)}
                                  aria-label={`Decrease quantity for ${item.product.name}`}
                                >
                                  −
                                </button>
                                <span className="qty-val">{item.qty}</span>
                                <button
                                  type="button"
                                  className="qty-btn"
                                  disabled={item.qty >= MAX_ITEM_QTY}
                                  onClick={() => updateQty(item.key, 1)}
                                  aria-label={`Increase quantity for ${item.product.name}`}
                                >
                                  +
                                </button>
                              </>
                            )}
                            <strong className="cart-line-total">
                              ${item.product.priceUsd * item.qty}
                            </strong>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Shipping Region Selector ($10 US / $16 International) or Instant Digital Delivery ($0) */}
                  <div className="cart-summary-card">
                    {isDigitalOnlyCart ? (
                      <div className="digital-delivery-pill">
                        📄 Instant PDF Download — FREE ($0 Shipping)
                      </div>
                    ) : (
                      <div className="shipping-tier-row">
                        <button
                          type="button"
                          aria-pressed={isUsShipping}
                          className={`ship-tier-btn ${isUsShipping ? "active" : ""}`}
                          onClick={() =>
                            setShipping((prev) => ({
                              ...prev,
                              country: "US",
                              state: prev.country === "US" ? prev.state : "",
                            }))
                          }
                        >
                          🇺🇸 US Shipping — ${SHIPPING_US_USD}
                        </button>
                        <button
                          type="button"
                          aria-pressed={!isUsShipping}
                          className={`ship-tier-btn ${!isUsShipping ? "active" : ""}`}
                          onClick={() =>
                            setShipping((prev) => ({
                              ...prev,
                              country: prev.country === "US" ? "CA" : prev.country,
                              state: prev.country === "US" ? "" : prev.state,
                            }))
                          }
                        >
                          🌍 International — ${SHIPPING_INTL_USD}
                        </button>
                      </div>
                    )}
                    {/* Discount / Promo Code Box */}
                    <div className="promo-box">
                      {appliedPromo ? (
                        <div className="promo-applied-pill">
                          <span>
                            🏷️ <strong>{appliedPromo.code}</strong> applied (−${discountUsd})
                          </span>
                          <button
                            type="button"
                            className="promo-remove-btn"
                            onClick={handleRemovePromo}
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <div className="promo-input-row">
                          <input
                            type="text"
                            className="promo-input"
                            placeholder="Discount code"
                            value={promoInput}
                            onChange={(e) => {
                              setPromoInput(e.target.value);
                              if (promoError) setPromoError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleApplyPromo();
                              }
                            }}
                            aria-label="Discount code"
                          />
                          <button
                            type="button"
                            className="promo-apply-btn"
                            onClick={handleApplyPromo}
                          >
                            Apply
                          </button>
                        </div>
                      )}
                      {promoError && (
                        <div className="promo-error-msg" role="alert">
                          {promoError}
                        </div>
                      )}
                    </div>

                    <div className="summary-line">
                      <span>Subtotal</span>
                      <span>${subtotalUsd}</span>
                    </div>
                    <div className="summary-line">
                      <span>
                        {isDigitalOnlyCart
                          ? "Instant Digital Delivery"
                          : isUsShipping
                            ? "US Flat-Rate Shipping"
                            : "International Shipping"}
                      </span>
                      <span>{isDigitalOnlyCart ? "FREE ($0)" : `$${shippingUsd}`}</span>
                    </div>
                    {discountUsd > 0 && appliedPromo && (
                      <div className="summary-line summary-discount">
                        <span>Discount ({appliedPromo.code})</span>
                        <span>−${discountUsd}</span>
                      </div>
                    )}
                    <div className="summary-line summary-total">
                      <span>Total</span>
                      <strong>${grandTotalUsd}</strong>
                    </div>
                  </div>

                  {/* Step 1: Payment Method (or $0 Free Promo Confirmation) */}
                  <div className="checkout-box">
                    <div className="checkout-step-title">
                      {isFreeOrder
                        ? "1. Payment Covered by Promo Code"
                        : "1. Payment Method (No Login Required)"}
                    </div>
                    {isFreeOrder ? (
                      <div className="promo-free-banner">
                        🎉 <strong>{appliedPromo?.code}</strong> covers 100% of this order (<strong>$0 due</strong>). No credit card or wallet required — just enter your{" "}
                        {isDigitalOnlyCart ? "name and email" : "shipping details"} below!
                      </div>
                    ) : (
                      <>
                    <div className="checkout-method-tabs">
                      <button
                        type="button"
                        aria-pressed={checkoutTab === "card"}
                        className={`method-tab-btn ${checkoutTab === "card" ? "active" : ""}`}
                        onClick={() => {
                          setCheckoutTab("card");
                          setStatusError(null);
                        }}
                      >
                        💳 Credit Card / Apple Pay
                      </button>
                      <button
                        type="button"
                        aria-pressed={checkoutTab === "wallet"}
                        className={`method-tab-btn ${checkoutTab === "wallet" ? "active" : ""}`}
                        onClick={() => {
                          setCheckoutTab("wallet");
                          setStatusError(null);
                        }}
                      >
                        🪙 Pay with Wallet (USDC)
                      </button>
                    </div>

                    {checkoutTab === "card" ? (
                      <div className="guest-card-note">
                        Checkout directly as a guest with Visa, Mastercard, Amex, Apple Pay, or Google Pay — no account needed.
                      </div>
                    ) : (
                      <div className="privy-connected-info">
                        <div className="pay-chain-row" style={{ marginTop: 0 }}>
                          <span className="options-label">Choose USDC Network:</span>
                          <div className="options-row">
                            <button
                              type="button"
                              aria-pressed={walletChain === "solana"}
                              className={`option-pill ${walletChain === "solana" ? "active" : ""}`}
                              onClick={() => setWalletChain("solana")}
                            >
                              Solana USDC
                            </button>
                            <button
                              type="button"
                              aria-pressed={walletChain === "base"}
                              className={`option-pill ${walletChain === "base" ? "active" : ""}`}
                              onClick={() => setWalletChain("base")}
                            >
                              Base USDC
                            </button>
                            <button
                              type="button"
                              aria-pressed={walletChain === "ethereum"}
                              className={`option-pill ${walletChain === "ethereum" ? "active" : ""}`}
                              onClick={() => setWalletChain("ethereum")}
                            >
                              Ethereum USDC
                            </button>
                          </div>
                        </div>

                        {activeWalletConnected ? (
                          <>
                            <div className="privy-info-top" style={{ marginTop: "0.35rem" }}>
                              <span>
                                <strong>
                                  {walletChain === "solana"
                                    ? solanaWallet?.walletName
                                    : evmWallet?.walletName}
                                  :
                                </strong>{" "}
                                <code>
                                  {shortAddr(
                                    walletChain === "solana"
                                      ? solanaWallet?.address
                                      : evmWallet?.address,
                                  )}
                                </code>
                              </span>
                              <button
                                type="button"
                                className="usdc-refresh-btn"
                                disabled={loadingBalances}
                                onClick={() => void refreshUsdcBalances()}
                              >
                                {loadingBalances ? "Checking…" : "↻ Refresh"}
                              </button>
                            </div>
                            <div className="usdc-status-row">
                              <span
                                className={`usdc-status-tag ${hasEnoughUsdc ? "ready" : "low"}`}
                              >
                                {loadingBalances && activeUsdcBalance === null
                                  ? "Checking USDC balance…"
                                  : activeUsdcBalance === null
                                    ? "Balance unavailable — click Refresh"
                                    : hasEnoughUsdc
                                      ? `✓ ${activeUsdcBalance.toFixed(2)} USDC Ready`
                                      : `Balance: ${activeUsdcBalance.toFixed(2)} USDC (need $${grandTotalUsd})`}
                              </span>
                            </div>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="cp-btn cp-btn-purple cp-btn-sm full-width"
                            style={{ marginTop: "0.45rem" }}
                            onClick={() => void handleConnectWallet(walletChain)}
                          >
                            <span className="cp-btn-badge" aria-hidden="true">⚡</span>
                            <span>
                              {walletChain === "solana"
                                ? "Connect Phantom / Solflare"
                                : "Connect MetaMask / Coinbase"}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                      </>
                    )}
                  </div>

                  {/* Step 2: Shipping or Digital Delivery Form */}
                  <form className="checkout-form" onSubmit={handleCheckout}>
                    <div className="checkout-step-title">
                      {isDigitalOnlyCart
                        ? "2. Delivery Email (Instant PDF Access)"
                        : "2. Shipping Details"}
                    </div>

                    {matchingPendingTx && (
                      <div className="pending-tx-banner" role="status">
                        <div>
                          ⚡ Payment tx <code>{shortAddr(matchingPendingTx.txHash)}</code> is already on-chain ({matchingPendingTx.chain.toUpperCase()}). Submitting again will re-verify this exact transaction with <strong>zero double charge</strong>.
                        </div>
                        <div className="pending-tx-actions">
                          <button
                            type="button"
                            className="cart-remove-btn"
                            onClick={() => setPendingUsdcTx(null)}
                          >
                            Clear Saved Tx
                          </button>
                        </div>
                      </div>
                    )}

                    <input
                      type="text"
                      aria-label="Full Name"
                      autoComplete="name"
                      placeholder="Full Name *"
                      value={shipping.fullName}
                      onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                      required
                    />
                    <input
                      type="email"
                      aria-label="Email Address"
                      autoComplete="email"
                      placeholder={
                        isDigitalOnlyCart
                          ? "Email for Receipt & PDF Access *"
                          : "Email for Order Confirmation & Tracking *"
                      }
                      value={shipping.email}
                      onChange={(e) => setShipping({ ...shipping, email: e.target.value })}
                      required
                    />
                    {!isDigitalOnlyCart && (
                      <>
                        <input
                          type="text"
                          aria-label="Street Address"
                          autoComplete="address-line1"
                          placeholder="Street Address *"
                          value={shipping.address1}
                          onChange={(e) => setShipping({ ...shipping, address1: e.target.value })}
                          required
                        />
                        <input
                          type="text"
                          aria-label="Apartment or Suite"
                          autoComplete="address-line2"
                          placeholder="Apt / Suite (Optional)"
                          value={shipping.address2}
                          onChange={(e) => setShipping({ ...shipping, address2: e.target.value })}
                        />
                        <div className="form-2col">
                          <input
                            type="text"
                            aria-label="City"
                            autoComplete="address-level2"
                            placeholder="City *"
                            value={shipping.city}
                            onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                            required
                          />
                          <input
                            type="text"
                            aria-label="State or Province Code"
                            autoComplete="address-level1"
                            placeholder={
                              shipping.country === "AU"
                                ? "State Code * (e.g. NSW)"
                                : shipping.country === "US" || shipping.country === "CA"
                                  ? "State Code * (e.g. CA)"
                                  : "State / Region"
                            }
                            maxLength={
                              shipping.country === "AU"
                                ? 3
                                : shipping.country === "US" || shipping.country === "CA"
                                  ? 2
                                  : 12
                            }
                            value={shipping.state}
                            onChange={(e) =>
                              setShipping({ ...shipping, state: e.target.value.toUpperCase() })
                            }
                            required={
                              shipping.country === "US" ||
                              shipping.country === "CA" ||
                              shipping.country === "AU"
                            }
                          />
                        </div>
                        <div className="form-2col">
                          <input
                            type="text"
                            aria-label="ZIP or Postal Code"
                            autoComplete="postal-code"
                            placeholder="ZIP / Postal Code *"
                            value={shipping.postalCode}
                            onChange={(e) =>
                              setShipping({ ...shipping, postalCode: e.target.value })
                            }
                            required
                          />
                          <select
                            aria-label="Shipping Country"
                            autoComplete="country"
                            value={shipping.country}
                            onChange={(e) =>
                              setShipping({ ...shipping, country: e.target.value, state: "" })
                            }
                            required
                          >
                            {SHIPPING_COUNTRIES.map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <textarea
                          rows={2}
                          aria-label="Order Notes"
                          placeholder="Order notes (optional)"
                          value={shipping.notes}
                          onChange={(e) => setShipping({ ...shipping, notes: e.target.value })}
                        />
                      </>
                    )}

                    {statusError && (
                      <div className="checkout-error" role="alert">
                        {statusError}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="cp-btn cp-btn-lg full-width"
                      disabled={submitting}
                    >
                      <span className="cp-btn-badge" aria-hidden="true">✓</span>
                      <span>
                        {submitting
                          ? "Processing Order..."
                          : matchingPendingTx
                            ? "Retry Order Verification (No Double Charge)"
                            : isFreeOrder
                              ? isDigitalOnlyCart
                                ? "Complete Free Order ($0) & Unlock PDF"
                                : hasDigitalItems
                                  ? "Complete Free Order ($0) & Unlock PDF + Ship"
                                  : "Complete Free Order ($0)"
                              : checkoutTab === "card"
                                ? isDigitalOnlyCart
                                  ? `Pay $${grandTotalUsd} & Unlock PDF Download`
                                  : hasDigitalItems
                                    ? `Pay $${grandTotalUsd} — Unlock PDF & Ship Merch`
                                    : `Pay $${grandTotalUsd} with Card / Apple Pay`
                                : activeWalletConnected
                                  ? isDigitalOnlyCart
                                    ? `Pay $${grandTotalUsd} USDC & Unlock PDF`
                                    : hasDigitalItems
                                      ? `Pay $${grandTotalUsd} USDC — PDF & Ship Merch`
                                      : `Pay $${grandTotalUsd} USDC (${walletChain.toUpperCase()})`
                                  : `Connect Wallet & Pay $${grandTotalUsd} USDC`}
                      </span>
                    </button>
                  </form>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
