import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  EBOOK_PRODUCTS,
  MERCH_PRODUCTS,
  ORDER_NOTIFICATION_EMAIL,
  PRINTFUL_API_BASE,
  PRODUCTS,
  PROMO_CODES,
  SHIPPING_COUNTRIES,
  SHIPPING_INTL_USD,
  SHIPPING_US_USD,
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
  fetchEvmUsdcBalance,
  fetchSolanaUsdcBalance,
  payEvmUsdc,
  paySolanaUsdc,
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

function readStoreSectionFromUrl(): StoreSection {
  try {
    if (window.location.pathname.toLowerCase().startsWith("/ebooks")) {
      return "ebooks";
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "ebooks") return "ebooks";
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

const CART_STORAGE_KEY = "uc_shop_cart_v1";

function readDownloadQueryFromUrl(): DownloadQuery | null {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("download") !== "1") return null;
    const sessionId = params.get("session_id") || undefined;
    const token = params.get("token") || undefined;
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
      if (!product || !entry.qty || entry.qty < 1) continue;
      const option = product.options.includes(entry.option) ? entry.option : product.options[0];
      hydrated.push({
        key: `${product.id}__${option}`,
        product,
        option,
        qty: Math.min(99, Math.floor(entry.qty)),
      });
    }
    return hydrated;
  } catch {
    return [];
  }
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

function trackShopEvent(eventName: string, params?: Record<string, unknown>) {
  const w = window as unknown as {
    gtag?: (cmd: string, name: string, data?: Record<string, unknown>) => void;
    clarity?: (cmd: string, name: string) => void;
  };
  if (typeof w.gtag === "function") {
    w.gtag("event", eventName, { ...params, transport_type: "beacon" });
  }
  if (typeof w.clarity === "function") {
    w.clarity("event", eventName);
  }
}

function trackVirtualPageView(title: string) {
  const w = window as unknown as {
    gtag?: (cmd: string, name: string, data?: Record<string, unknown>) => void;
  };
  if (typeof w.gtag === "function") {
    w.gtag("event", "page_view", {
      page_title: title,
      page_location: window.location.href,
      page_path: `${window.location.pathname}${window.location.search}`,
    });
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
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<PromoCodeConfig | null>(() => {
    try {
      const code = new URLSearchParams(window.location.search).get("promo")?.trim().toUpperCase();
      return code && PROMO_CODES[code] ? PROMO_CODES[code] : null;
    } catch {
      return null;
    }
  });
  const [promoError, setPromoError] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState<{
    orderId: string;
    printfulOrderId?: number;
    printfulStatus?: string;
    totalUsd: number;
    txHash?: string;
    promoCode?: string;
    mode: "card_stripe" | "card_order" | "wallet_usdc" | "wallet_reserved" | "promo_free";
  } | null>(null);

  const activeProduct = useMemo(() => getProductById(activeProductId), [activeProductId]);
  const recommendedProducts = useMemo(
    () => (activeProduct ? getRecommendedProducts(activeProduct) : []),
    [activeProduct],
  );

  // Detect return from hosted Stripe Checkout (?order_success=1&order_id=...)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("order_success") === "1") {
        const oid = params.get("order_id") || `UC-${Date.now().toString(36).toUpperCase()}`;
        const totalParam = Number(params.get("total") || "69");
        setOrderSuccess({
          orderId: oid,
          totalUsd: Number.isFinite(totalParam) && totalParam > 0 ? totalParam : 69,
          mode: "card_stripe",
        });
        setCart([]);
        setCartOpen(true);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("order_success");
        cleanUrl.searchParams.delete("order_id");
        cleanUrl.searchParams.delete("total");
        cleanUrl.searchParams.delete("session_id");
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
        "Missing payment confirmation details. If you just paid, email llccmnt@gmail.com with your receipt and we will send your PDF right away.",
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
        setCartOpen(false);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("product");
        cleanUrl.searchParams.delete("session_id");
        cleanUrl.searchParams.delete("total");
        cleanUrl.searchParams.set("download", "1");
        cleanUrl.searchParams.set("token", verified.token);
        if (verified.orderId) cleanUrl.searchParams.set("order_id", verified.orderId);
        window.history.replaceState({}, "", cleanUrl.toString());

        if (downloadQuery.sessionId) {
          trackShopEvent("purchase", {
            transaction_id: verified.orderId,
            value: verified.totalUsd,
            shipping: 0,
            currency: "USD",
            payment_type: verified.paymentMethod,
            items: verified.products.map((p) => ({
              item_id: p.id,
              item_name: p.name,
              price: 69,
              quantity: 1,
            })),
          });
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
  }, [downloadQuery]);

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
        ? `${activeProduct.name} ($${activeProduct.priceUsd}) — Unstoppable Code ${activeProduct.isBook ? "E-Books" : "Shop"}`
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
    const found = PROMO_CODES[cleaned];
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

  const activeWalletConnected =
    walletChain === "solana" ? Boolean(solanaWallet) : Boolean(evmWallet);

  const activeUsdcBalance =
    walletChain === "solana"
      ? usdcBalances.solana
      : walletChain === "base"
        ? usdcBalances.base
        : usdcBalances.ethereum;

  const hasEnoughUsdc =
    typeof activeUsdcBalance === "number" && activeUsdcBalance >= grandTotalUsd;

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
    const safeQty = Math.max(1, Math.min(20, qtyToAdd));
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + safeQty } : i));
      }
      return [...prev, { key, product, option, qty: safeQty }];
    });
    setOrderSuccess(null);
    setStatusError(null);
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
    const safeQty = Math.max(1, Math.min(20, qtyToAdd));
    const totalValue = product.priceUsd * safeQty;
    trackShopEvent("buy_now_click", {
      item_id: product.id,
      item_name: product.name,
      variant: option,
      quantity: safeQty,
      value: totalValue,
    });
    trackShopEvent("begin_checkout", {
      currency: "USD",
      value: totalValue,
      items: [toGaItem(product, option, safeQty)],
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
        .map((i) => (i.key === key ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0),
    );
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);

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
    const needsState = countryCode === "US" || countryCode === "CA" || countryCode === "AU";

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

      if (needsState && stateCode.length !== 2) {
        setStatusError("Please enter a 2-letter State/Province code (e.g., CA, NY, TX).");
        return;
      }
    }

    setSubmitting(true);
    const orderId = `UC-${Date.now().toString(36).toUpperCase()}`;
    let txHash = "";
    let mode: "card_stripe" | "card_order" | "wallet_usdc" | "wallet_reserved" | "promo_free" =
      isFreeOrder ? "promo_free" : checkoutTab === "card" ? "card_order" : "wallet_reserved";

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
      } else if (checkoutTab === "card") {
        // Attempt hosted Stripe guest checkout first if STRIPE_SECRET_KEY is configured on backend
        const stripeRes = await fetch(`${PRINTFUL_API_BASE}/api/stripe-checkout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId,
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

        if (stripeData.configured && stripeData.checkoutUrl) {
          window.location.href = stripeData.checkoutUrl;
          return;
        }
        if (stripeData.configured && !stripeData.ok) {
          throw new Error(stripeData.error || "Could not start Credit Card checkout.");
        }
        // If promo covers 100% or Stripe isn't configured yet, continue to /api/order cleanly
        mode = stripeData.freeOrder ? "promo_free" : "card_order";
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
          mode = "wallet_reserved";
        }
      }

      // Submit order directly to Printful / Digital API via the secure Vercel bridge
      const pfRes = await fetch(`${PRINTFUL_API_BASE}/api/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          txHash: txHash || undefined,
          promoCode: appliedPromo?.code || undefined,
          payMethod:
            mode === "promo_free"
              ? "promo_free"
              : checkoutTab === "card"
                ? "card_draft"
                : walletChain,
          recipient: recipientPayload,
          items: itemsPayload,
        }),
      });

      const pfData = (await pfRes.json().catch(() => ({}))) as {
        ok?: boolean;
        printfulOrderId?: number | null;
        status?: string;
        downloadToken?: string | null;
        digitalProducts?: DownloadProductInfo[];
        error?: string;
      };

      if (!pfRes.ok || !pfData.ok) {
        throw new Error(pfData.error || `Order submission failed (HTTP ${pfRes.status}).`);
      }

      // Send backup email notification to llccmnt@gmail.com
      const itemsSummary = cart
        .map(
          (i) =>
            `${i.qty}x ${i.product.name} (${i.option}) — $${i.product.priceUsd * i.qty}`,
        )
        .join("\n");

      const shippingBlock = isDigitalOnlyCart
        ? "Digital PDF Download — Instant Delivery ($0 Shipping)"
        : [
            shipping.fullName,
            shipping.address1,
            shipping.address2,
            `${shipping.city}, ${stateCode} ${shipping.postalCode}`,
            countryCode,
          ]
            .filter(Boolean)
            .join("\n");

      const paymentLabel =
        mode === "promo_free"
          ? `FREE ORDER — PROMO CODE ${appliedPromo?.code || "USC100"} (-$${discountUsd})`
          : mode === "wallet_usdc"
            ? `PAID ON-CHAIN (${walletChain.toUpperCase()} USDC)`
            : mode === "card_order"
              ? "GUEST CARD ORDER (Draft Created)"
              : `GUEST WALLET ORDER (${walletChain.toUpperCase()} — Draft Created)`;

      try {
        await fetch(`https://formsubmit.co/ajax/${ORDER_NOTIFICATION_EMAIL}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            order_id: orderId,
            printful_order_id: pfData.printfulOrderId
              ? `#${pfData.printfulOrderId}`
              : isDigitalOnlyCart
                ? "digital-only (no Printful)"
                : "pending",
            printful_status: pfData.status || "draft",
            payment_status: paymentLabel,
            promo_code: appliedPromo?.code || "none",
            discount_usd: discountUsd > 0 ? `-$${discountUsd}` : "$0",
            subtotal_usd: `$${subtotalUsd}`,
            shipping_usd: isDigitalOnlyCart
              ? "$0 (Instant Digital Delivery)"
              : `$${shippingUsd} (${isUsShipping ? "US" : "International"})`,
            total_usd: `$${grandTotalUsd}`,
            items: itemsSummary,
            buyer_name: shipping.fullName,
            buyer_email: shipping.email,
            buyer_solana_wallet: solanaWallet?.address || "none",
            buyer_evm_wallet: evmWallet?.address || "none",
            transaction_hash: txHash || "none",
            shipping_address: shippingBlock,
            notes: shipping.notes || "none",
            _subject: isDigitalOnlyCart
              ? `[Unstoppable Code Shop] Ebook Order ${orderId} — $${grandTotalUsd} (${shipping.fullName})`
              : `[Unstoppable Code Shop] Printful #${pfData.printfulOrderId || orderId} — $${grandTotalUsd} (${shipping.fullName})`,
            _replyto: shipping.email,
            _template: "table",
            _captcha: "false",
          }),
        });
      } catch {
        // Order already succeeded
      }

      const purchasedItems = cart.map((i) => toGaItem(i.product, i.option, i.qty));
      trackShopEvent("purchase", {
        transaction_id: orderId,
        value: grandTotalUsd,
        shipping: shippingUsd,
        currency: "USD",
        payment_type: mode,
        printful_order_id: pfData.printfulOrderId || undefined,
        items: purchasedItems,
      });
      trackShopEvent("shop_checkout_complete", {
        order_id: orderId,
        printful_order_id: pfData.printfulOrderId || undefined,
        value: grandTotalUsd,
        shipping: shippingUsd,
        currency: "USD",
        mode,
      });

      if (hasDigitalItems && pfData.downloadToken && Array.isArray(pfData.digitalProducts)) {
        const verifiedObj: DownloadVerification = {
          orderId,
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
        setCartOpen(false);
        const dlUrl = new URL(window.location.href);
        dlUrl.searchParams.delete("product");
        dlUrl.searchParams.set("download", "1");
        dlUrl.searchParams.set("token", pfData.downloadToken);
        dlUrl.searchParams.set("order_id", orderId);
        window.history.pushState({ download: true }, "", dlUrl.toString());
        setActiveProductId(null);
        setDownloadQuery({ token: pfData.downloadToken, orderId });
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setOrderSuccess({
          orderId,
          printfulOrderId: pfData.printfulOrderId || undefined,
          printfulStatus: pfData.status,
          totalUsd: grandTotalUsd,
          txHash: txHash || undefined,
          promoCode: appliedPromo?.code,
          mode,
        });
        setCart([]);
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
            {(solanaWallet || evmWallet) && (
              <div className="privy-user-pill">
                <span className="privy-dot" aria-hidden="true" />
                <span className="privy-user-label">
                  {shortAddr(solanaWallet?.address || evmWallet?.address)}
                </span>
                <button
                  type="button"
                  className="privy-logout-btn"
                  onClick={() => {
                    setSolanaWallet(null);
                    setEvmWallet(null);
                    setUsdcBalances({ solana: null, base: null, ethereum: null });
                  }}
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
            <section className="download-status-card">
              <div className="success-icon">🔒</div>
              <h1>PDF Download Locked</h1>
              <p>{downloadError || "We couldn't verify payment for this download link."}</p>
              <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="cp-btn"
                  onClick={() => navigateToProduct("infinite-greed-ebook", "nav")}
                >
                  <span className="cp-btn-badge" aria-hidden="true">📖</span>
                  <span>View Infinite Greed Ebook</span>
                </button>
                <a href={`mailto:${ORDER_NOTIFICATION_EMAIL}`} className="pdp-back-pill">
                  Email Support ({ORDER_NOTIFICATION_EMAIL})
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
                  </div>

                  {downloadData.hasPhysical && (
                    <div className="download-mixed-note">
                      📦 Your physical merch items from this order have also been sent to Printful fulfillment — tracking will be emailed to{" "}
                      <strong>{downloadData.email || "your checkout email"}</strong>.
                    </div>
                  )}

                  <p className="download-tip">
                    💡 <strong>Bookmark this page:</strong> your private download link stays active for 30 days. Need another copy later? Email{" "}
                    <a href={`mailto:${ORDER_NOTIFICATION_EMAIL}`}>{ORDER_NOTIFICATION_EMAIL}</a> with Order ID{" "}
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
                  {activeProduct.externalUrl || activeProduct.isDigital
                    ? "Instant Delivery"
                    : "In Stock"}
                </span>
              </div>

              <h1 className="pdp-title">{activeProduct.name}</h1>
              <p className="pdp-tagline">{activeProduct.tagline}</p>

              <div className="pdp-price-row">
                <span className="pdp-price-badge">${activeProduct.priceUsd}</span>
                <div className="pdp-price-notes">
                  <strong>
                    {activeProduct.externalUrl
                      ? "Sold & Delivered on Amazon"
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

              {!activeProduct.externalUrl && (
                <div className="pdp-qty-block">
                  <span className="options-label">Quantity:</span>
                  <div className="pdp-qty-control">
                    <button
                      type="button"
                      className="pdp-qty-btn"
                      onClick={() => setPdpQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="pdp-qty-num">{pdpQty}</span>
                    <button
                      type="button"
                      className="pdp-qty-btn"
                      onClick={() => setPdpQty((q) => Math.min(20, q + 1))}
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
            <div className="pdp-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "description"}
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
                role="tab"
                aria-selected={activeTab === "specs"}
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
                role="tab"
                aria-selected={activeTab === "shipping"}
                className={`pdp-tab-btn ${activeTab === "shipping" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("shipping");
                  trackShopEvent("product_tab_click", {
                    tab: "shipping",
                    item_id: activeProduct.id,
                  });
                }}
              >
                📦 Shipping &amp; Support
              </button>
            </div>

            <div className="pdp-tab-panel">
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
                    <strong>Fulfillment &amp; Delivery:</strong> {activeProduct.shippingNote}
                  </p>
                  <p>
                    <strong>No-Login Guest Checkout:</strong> Pay directly with Credit Card / Apple Pay or connect your Solana/Base wallet to pay in USDC — no account creation required.
                  </p>
                  <p>
                    <strong>Questions or Exchanges?</strong> Email our studio fulfillment team anytime at{" "}
                    <a href={`mailto:${ORDER_NOTIFICATION_EMAIL}`}>{ORDER_NOTIFICATION_EMAIL}</a>.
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

            <div className="rec-grid">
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
                    <span className="product-price-tag">${rec.priceUsd}</span>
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
                    <span className="order-badge badge-green">KINDLE &amp; INSTANT PDF</span>
                    <span className="order-badge badge-purple">CARD OR CRYPTO WALLET</span>
                  </div>
                  <h1 className="shop-title">Unstoppable Code E-Books</h1>
                  <p className="shop-subtitle">
                    Unfiltered books on crypto, finance &amp; decentralization by <strong>Unstoppable Code</strong> — available on <strong>Amazon Kindle</strong> and as an <strong>instant direct PDF download</strong>.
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
                      <span className="product-price-tag">${product.priceUsd}</span>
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
            <a href="/#contact">Support</a>
            <a href={`mailto:${ORDER_NOTIFICATION_EMAIL}`}>Order Help</a>
          </div>
        </div>
      </footer>

      {/* Image Zoom Lightbox */}
      {zoomProduct && (
        <div className="lightbox-backdrop" onClick={() => setZoomProduct(null)} role="dialog" aria-modal="true">
          <div className="lightbox-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="drawer-close" onClick={() => setZoomProduct(null)} aria-label="Close preview">
              ✕
            </button>
            <img src={zoomProduct.image} alt={zoomProduct.name} className="lightbox-img" />
            <div className="lightbox-caption">
              <strong>{zoomProduct.name}</strong> — ${zoomProduct.priceUsd}
            </div>
          </div>
        </div>
      )}

      {/* Slide-out Guest Cart & Checkout Drawer (No Login Required!) */}
      {cartOpen && (
        <div className="drawer-backdrop" onClick={() => setCartOpen(false)} role="dialog" aria-modal="true">
          <aside className="cart-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <h2>🛒 Guest Checkout ({totalItems})</h2>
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
                    Order <strong>{orderSuccess.orderId}</strong> (${orderSuccess.totalUsd}) has been sent to Printful fulfillment!
                  </p>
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
                    <span>Back to Shop</span>
                  </button>
                </div>
              ) : cart.length === 0 ? (
                <div className="cart-empty">
                  <p>Your cart is empty! Pick some AI Hollywood gear — everything is $69.</p>
                </div>
              ) : (
                <>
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
                            <button
                              type="button"
                              className="qty-btn"
                              onClick={() => updateQty(item.key, -1)}
                              aria-label="Decrease quantity"
                            >
                              −
                            </button>
                            <span className="qty-val">{item.qty}</span>
                            <button
                              type="button"
                              className="qty-btn"
                              onClick={() => updateQty(item.key, 1)}
                              aria-label="Increase quantity"
                            >
                              +
                            </button>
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
                          className={`ship-tier-btn ${isUsShipping ? "active" : ""}`}
                          onClick={() => setShipping((prev) => ({ ...prev, country: "US" }))}
                        >
                          🇺🇸 US Shipping — ${SHIPPING_US_USD}
                        </button>
                        <button
                          type="button"
                          className={`ship-tier-btn ${!isUsShipping ? "active" : ""}`}
                          onClick={() =>
                            setShipping((prev) => ({
                              ...prev,
                              country: prev.country === "US" ? "CA" : prev.country,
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
                      {promoError && <div className="promo-error-msg">{promoError}</div>}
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
                              className={`option-pill ${walletChain === "solana" ? "active" : ""}`}
                              onClick={() => setWalletChain("solana")}
                            >
                              Solana USDC
                            </button>
                            <button
                              type="button"
                              className={`option-pill ${walletChain === "base" ? "active" : ""}`}
                              onClick={() => setWalletChain("base")}
                            >
                              Base USDC
                            </button>
                            <button
                              type="button"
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
                                {activeUsdcBalance === null
                                  ? "Checking USDC balance…"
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
                    <input
                      type="text"
                      placeholder="Full Name *"
                      value={shipping.fullName}
                      onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                      required
                    />
                    <input
                      type="email"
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
                          placeholder="Street Address *"
                          value={shipping.address1}
                          onChange={(e) => setShipping({ ...shipping, address1: e.target.value })}
                          required
                        />
                        <input
                          type="text"
                          placeholder="Apt / Suite (Optional)"
                          value={shipping.address2}
                          onChange={(e) => setShipping({ ...shipping, address2: e.target.value })}
                        />
                        <div className="form-2col">
                          <input
                            type="text"
                            placeholder="City *"
                            value={shipping.city}
                            onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                            required
                          />
                          <input
                            type="text"
                            placeholder={
                              shipping.country === "US" ||
                              shipping.country === "CA" ||
                              shipping.country === "AU"
                                ? "State Code * (e.g. CA)"
                                : "State / Region"
                            }
                            maxLength={shipping.country === "US" ? 2 : 12}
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
                            placeholder="ZIP / Postal Code *"
                            value={shipping.postalCode}
                            onChange={(e) =>
                              setShipping({ ...shipping, postalCode: e.target.value })
                            }
                            required
                          />
                          <select
                            aria-label="Shipping Country"
                            value={shipping.country}
                            onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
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
                          placeholder="Order notes (optional)"
                          value={shipping.notes}
                          onChange={(e) => setShipping({ ...shipping, notes: e.target.value })}
                        />
                      </>
                    )}

                    {statusError && <div className="checkout-error">{statusError}</div>}

                    <button
                      type="submit"
                      className="cp-btn cp-btn-lg full-width"
                      disabled={submitting}
                    >
                      <span className="cp-btn-badge" aria-hidden="true">✓</span>
                      <span>
                        {submitting
                          ? "Processing Order..."
                          : isFreeOrder
                            ? isDigitalOnlyCart
                              ? "Complete Free Order ($0) & Unlock PDF"
                              : "Complete Free Order ($0)"
                            : checkoutTab === "card"
                              ? isDigitalOnlyCart
                                ? `Pay $${grandTotalUsd} & Unlock PDF Download`
                                : `Pay $${grandTotalUsd} with Card / Apple Pay`
                              : activeWalletConnected
                                ? isDigitalOnlyCart
                                  ? `Pay $${grandTotalUsd} USDC & Unlock PDF`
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
