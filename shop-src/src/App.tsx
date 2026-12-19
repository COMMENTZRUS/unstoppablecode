import React, { useEffect, useMemo, useState } from "react";
import { usePrivy, useWallets } from "@privy-io/react-auth";
import {
  useSignAndSendTransaction as useSolanaSignAndSend,
  useWallets as useSolanaWallets,
} from "@privy-io/react-auth/solana";
import {
  ORDER_NOTIFICATION_EMAIL,
  PRIVY_SERVER_WALLET_EVM,
  PRIVY_SERVER_WALLET_SOLANA,
  PRODUCTS,
  type Product,
} from "./config";
import { payEvmUsdc, paySolanaUsdc, type EvmChainChoice } from "./usdcPay";

interface CartItem {
  key: string;
  product: Product;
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

type PayMethod = "solana" | "base" | "ethereum";

function shortAddr(addr: string | undefined): string {
  if (!addr) return "";
  return addr.length > 12 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr;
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

export default function App() {
  const { ready, authenticated, user, login, logout } = usePrivy();
  const { wallets: evmWallets } = useWallets();
  const { wallets: solanaWallets } = useSolanaWallets();
  const { signAndSendTransaction } = useSolanaSignAndSend();

  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() =>
    Object.fromEntries(PRODUCTS.map((p) => [p.id, p.options[p.options.length > 2 ? 2 : 0]])),
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [zoomProduct, setZoomProduct] = useState<Product | null>(null);

  const [payMethod, setPayMethod] = useState<PayMethod>("solana");
  const [shipping, setShipping] = useState<ShippingInfo>({
    fullName: "",
    email: "",
    address1: "",
    address2: "",
    city: "",
    state: "",
    postalCode: "",
    country: "United States",
    notes: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState<{
    orderId: string;
    totalUsd: number;
    txHash?: string;
    mode: "onchain" | "reserved";
  } | null>(null);

  // Auto-fill email from Privy user when logged in
  useEffect(() => {
    const privyEmail = user?.email?.address;
    if (privyEmail && !shipping.email) {
      setShipping((prev) => ({ ...prev, email: privyEmail }));
    }
  }, [user?.email?.address, shipping.email]);

  const totalItems = useMemo(() => cart.reduce((acc, item) => acc + item.qty, 0), [cart]);
  const subtotalUsd = useMemo(
    () => cart.reduce((acc, item) => acc + item.product.priceUsd * item.qty, 0),
    [cart],
  );

  const primarySolWallet = solanaWallets[0];
  const primaryEvmWallet = evmWallets[0];

  const hasSolanaTreasury = Boolean(PRIVY_SERVER_WALLET_SOLANA.trim());
  const hasEvmTreasury = Boolean(PRIVY_SERVER_WALLET_EVM.trim());
  const hasAnyTreasury = hasSolanaTreasury || hasEvmTreasury;

  const userDisplay =
    user?.email?.address ||
    shortAddr(primarySolWallet?.address) ||
    shortAddr(primaryEvmWallet?.address) ||
    "Connected";

  const addToCart = (product: Product) => {
    const option = selectedOptions[product.id] || product.options[0];
    const key = `${product.id}__${option}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { key, product, option, qty: 1 }];
    });
    setOrderSuccess(null);
    setStatusError(null);
    setCartOpen(true);
    trackShopEvent("shop_add_to_cart", {
      item_id: product.id,
      item_name: product.name,
      variant: option,
      value: product.priceUsd,
    });
  };

  const updateQty = (key: string, delta: number) => {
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

    if (!authenticated) {
      login();
      return;
    }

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

    setSubmitting(true);
    const orderId = `UC-${Date.now().toString(36).toUpperCase()}`;
    let txHash = "";
    let mode: "onchain" | "reserved" = "reserved";

    try {
      // Execute on-chain USDC transfer to Privy Server Wallet if configured
      if (payMethod === "solana" && hasSolanaTreasury) {
        if (!primarySolWallet) {
          throw new Error("No Solana wallet connected in Privy. Please link a Solana wallet.");
        }
        txHash = await paySolanaUsdc({
          fromAddress: primarySolWallet.address,
          recipient: PRIVY_SERVER_WALLET_SOLANA.trim(),
          amountUsd: subtotalUsd,
          signAndSend: async (serializedTx) => {
            const res = await signAndSendTransaction({
              transaction: serializedTx,
              wallet: primarySolWallet,
            });
            return typeof res === "string"
              ? res
              : Buffer.from((res as { signature: Uint8Array }).signature).toString("base64");
          },
        });
        mode = "onchain";
      } else if ((payMethod === "base" || payMethod === "ethereum") && hasEvmTreasury) {
        if (!primaryEvmWallet) {
          throw new Error("No EVM wallet connected in Privy. Please link an Ethereum/Base wallet.");
        }
        txHash = await payEvmUsdc({
          wallet: primaryEvmWallet,
          recipient: PRIVY_SERVER_WALLET_EVM.trim(),
          amountUsd: subtotalUsd,
          chain: payMethod as EvmChainChoice,
        });
        mode = "onchain";
      }

      // Forward order details to llccmnt@gmail.com
      const itemsSummary = cart
        .map(
          (i) =>
            `${i.qty}x ${i.product.name} (${i.option}) — $${i.product.priceUsd * i.qty}`,
        )
        .join("\n");

      const shippingBlock = [
        shipping.fullName,
        shipping.address1,
        shipping.address2,
        `${shipping.city}, ${shipping.state} ${shipping.postalCode}`,
        shipping.country,
      ]
        .filter(Boolean)
        .join("\n");

      const res = await fetch(`https://formsubmit.co/ajax/${ORDER_NOTIFICATION_EMAIL}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          order_id: orderId,
          payment_status:
            mode === "onchain"
              ? `PAID ON-CHAIN (${payMethod.toUpperCase()} USDC)`
              : "PRIVY VERIFIED ORDER (Awaiting Server Wallet Settlement)",
          total_usd: `$${subtotalUsd} USDC`,
          items: itemsSummary,
          buyer_name: shipping.fullName,
          buyer_email: shipping.email,
          privy_user_id: user?.id || "",
          buyer_solana_wallet: primarySolWallet?.address || "none",
          buyer_evm_wallet: primaryEvmWallet?.address || "none",
          transaction_hash: txHash || "pending-treasury-address",
          shipping_address: shippingBlock,
          notes: shipping.notes || "none",
          _subject: `[Unstoppable Code Shop] Order ${orderId} — $${subtotalUsd} (${shipping.fullName})`,
          _replyto: shipping.email,
          _template: "table",
          _captcha: "false",
        }),
      });

      if (!res.ok) {
        throw new Error(`Order dispatch failed (HTTP ${res.status}).`);
      }

      setOrderSuccess({ orderId, totalUsd: subtotalUsd, txHash: txHash || undefined, mode });
      setCart([]);
      trackShopEvent("shop_checkout_complete", {
        order_id: orderId,
        value: subtotalUsd,
        currency: "USD",
        mode,
      });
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

      {/* Top Navigation */}
      <nav className="shop-nav">
        <div className="shop-nav-inner">
          <div className="shop-nav-left">
            <a href="/" className="brand-pill">
              <span className="brand-cube" aria-hidden="true">U</span>
              <span className="brand-name">unstoppablecode.com</span>
            </a>
            <a href="/" className="back-home-link">← Main Site</a>
          </div>

          <div className="shop-nav-right">
            {ready && authenticated ? (
              <div className="privy-user-pill">
                <span className="privy-dot" aria-hidden="true" />
                <span className="privy-user-label">{userDisplay}</span>
                <button type="button" className="privy-logout-btn" onClick={() => logout()}>
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="cp-btn cp-btn-sm cp-btn-purple"
                disabled={!ready}
                onClick={() => login()}
              >
                <span className="cp-btn-badge" aria-hidden="true">⚡</span>
                <span>Privy Login</span>
              </button>
            )}

            <button
              type="button"
              className="cp-btn cp-btn-sm"
              onClick={() => setCartOpen(true)}
            >
              <span className="cp-btn-badge" aria-hidden="true">{totalItems}</span>
              <span>Cart</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Shop Header */}
      <header className="shop-hero">
        <div className="shop-hero-inner">
          <div className="shop-hero-badges">
            <span className="order-badge badge-gold">🛍️ OFFICIAL MERCH DROP</span>
            <span className="order-badge badge-green">ALL ITEMS $69</span>
            <span className="order-badge badge-purple">PRIVY CHECKOUT</span>
          </div>
          <h1 className="shop-title">Unstoppable Code Shop</h1>
          <p className="shop-subtitle">
            Limited-run <strong>AI Hollywood</strong> &amp; <strong>Unstoppable Code</strong> gear. Every drop is <strong>$69</strong> (stickers come in a <strong>100-pack</strong>) — sign in with <strong>Privy</strong> to check out in seconds.
          </p>
        </div>
      </header>

      {/* Product Grid */}
      <main className="shop-main">
        <div className="shop-grid">
          {PRODUCTS.map((product) => {
            const chosen = selectedOptions[product.id] || product.options[0];
            return (
              <article
                key={product.id}
                className="product-card"
                style={{ "--card-shadow": product.shadowColor } as React.CSSProperties}
              >
                <div className="product-card-top">
                  <span
                    className="product-badge"
                    style={{ backgroundColor: product.badgeColor }}
                  >
                    {product.badge}
                  </span>
                  <span className="product-price-tag">${product.priceUsd}</span>
                </div>

                <button
                  type="button"
                  className="product-img-btn"
                  style={{ backgroundColor: product.imageBg }}
                  onClick={() => setZoomProduct(product)}
                  aria-label={`Zoom ${product.name}`}
                >
                  <img src={product.image} alt={product.name} className="product-img" loading="lazy" />
                </button>

                <div className="product-body">
                  <h2 className="product-name">{product.name}</h2>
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

                  <button
                    type="button"
                    className="cp-btn product-add-btn"
                    onClick={() => addToCart(product)}
                  >
                    <span className="cp-btn-badge" aria-hidden="true">+</span>
                    <span>Add to Cart — ${product.priceUsd}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </main>

      {/* Footer */}
      <footer className="shop-footer">
        <div className="shop-footer-inner">
          <span>
            <strong>UNSTOPPABLE CODE LLC</strong> — Official Merch Store
          </span>
          <div className="shop-footer-links">
            <a href="/">Home</a>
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

      {/* Slide-out Cart & Privy Checkout Drawer */}
      {cartOpen && (
        <div className="drawer-backdrop" onClick={() => setCartOpen(false)} role="dialog" aria-modal="true">
          <aside className="cart-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <h2>🛒 Your Cart ({totalItems})</h2>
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
                    Order <strong>{orderSuccess.orderId}</strong> (${orderSuccess.totalUsd} USDC) has been submitted and sent to our fulfillment team!
                  </p>
                  {orderSuccess.txHash && (
                    <div className="tx-box">
                      <span>Transaction:</span> <code>{shortAddr(orderSuccess.txHash)}</code>
                    </div>
                  )}
                  <p className="success-sub">
                    We'll email tracking &amp; confirmation to <strong>{shipping.email || user?.email?.address}</strong>.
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

                  <div className="cart-subtotal-row">
                    <span>Subtotal</span>
                    <strong>${subtotalUsd} USDC</strong>
                  </div>

                  {/* Step 1: Privy Authentication */}
                  <div className="checkout-box">
                    <div className="checkout-step-title">1. Privy Checkout Account</div>
                    {authenticated ? (
                      <div className="privy-connected-info">
                        <div>
                          <strong>Signed in:</strong> {userDisplay}
                        </div>
                        {primarySolWallet && (
                          <div className="wallet-line">Solana: <code>{shortAddr(primarySolWallet.address)}</code></div>
                        )}
                        {primaryEvmWallet && (
                          <div className="wallet-line">EVM: <code>{shortAddr(primaryEvmWallet.address)}</code></div>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="cp-btn cp-btn-purple full-width"
                        disabled={!ready}
                        onClick={() => login()}
                      >
                        <span className="cp-btn-badge" aria-hidden="true">⚡</span>
                        <span>Sign In / Connect Wallet with Privy</span>
                      </button>
                    )}

                    {hasAnyTreasury && (
                      <div className="pay-chain-row">
                        <span className="options-label">Pay USDC on:</span>
                        <div className="options-row">
                          {hasSolanaTreasury && (
                            <button
                              type="button"
                              className={`option-pill ${payMethod === "solana" ? "active" : ""}`}
                              onClick={() => setPayMethod("solana")}
                            >
                              Solana USDC
                            </button>
                          )}
                          {hasEvmTreasury && (
                            <>
                              <button
                                type="button"
                                className={`option-pill ${payMethod === "base" ? "active" : ""}`}
                                onClick={() => setPayMethod("base")}
                              >
                                Base USDC
                              </button>
                              <button
                                type="button"
                                className={`option-pill ${payMethod === "ethereum" ? "active" : ""}`}
                                onClick={() => setPayMethod("ethereum")}
                              >
                                Ethereum USDC
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Step 2: Shipping Form */}
                  <form className="checkout-form" onSubmit={handleCheckout}>
                    <div className="checkout-step-title">2. Shipping Details</div>
                    <input
                      type="text"
                      placeholder="Full Name *"
                      value={shipping.fullName}
                      onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                      required
                    />
                    <input
                      type="email"
                      placeholder="Email for Order Confirmation *"
                      value={shipping.email}
                      onChange={(e) => setShipping({ ...shipping, email: e.target.value })}
                      required
                    />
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
                        placeholder="State / Province"
                        value={shipping.state}
                        onChange={(e) => setShipping({ ...shipping, state: e.target.value })}
                      />
                    </div>
                    <div className="form-2col">
                      <input
                        type="text"
                        placeholder="ZIP / Postal Code *"
                        value={shipping.postalCode}
                        onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                        required
                      />
                      <input
                        type="text"
                        placeholder="Country *"
                        value={shipping.country}
                        onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
                        required
                      />
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Order notes (optional)"
                      value={shipping.notes}
                      onChange={(e) => setShipping({ ...shipping, notes: e.target.value })}
                    />

                    {statusError && <div className="checkout-error">{statusError}</div>}

                    <button
                      type="submit"
                      className="cp-btn cp-btn-lg full-width"
                      disabled={submitting}
                    >
                      <span className="cp-btn-badge" aria-hidden="true">✓</span>
                      <span>
                        {submitting
                          ? "Processing Checkout..."
                          : !authenticated
                            ? `Connect Privy to Checkout ($${subtotalUsd})`
                            : hasAnyTreasury
                              ? `Pay $${subtotalUsd} USDC with Privy`
                              : `Complete Privy Checkout — $${subtotalUsd}`}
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
