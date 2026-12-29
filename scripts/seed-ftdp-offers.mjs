/**
 * Publishes signed zero-PII OfferBox offers and Blind Drop alerts for unstoppablecode.com
 * to the live FTDP node (du_ecommerce_shopping_intent & ftdp-panorama-behavioral-ad-union).
 *
 * Usage (requires either FTDP_API_KEY, FTDP_AGENT_KEY with manage:union, or FTDP_JWT):
 *   FTDP_JWT="<jwt>" node scripts/seed-ftdp-offers.mjs
 *   # or:
 *   FTDP_API_KEY="<operator-key>" node scripts/seed-ftdp-offers.mjs
 *
 * Dry run (validates payload locally without sending):
 *   node scripts/seed-ftdp-offers.mjs --dry-run
 */
const ENDPOINT = (process.env.FTDP_ENDPOINT || "https://ftdp-node-production.up.railway.app").replace(/\/+$/, "");
const DOMAIN = "unstoppablecode.com";
const DRY_RUN = process.argv.includes("--dry-run");

const OFFERS = [
  {
    offerId: "rto_uc_vintage_tee_drop1",
    sponsorName: "Unstoppable Code",
    unionId: "du_ecommerce_shopping_intent",
    domain: DOMAIN,
    topic: "streetwear",
    intentStages: ["comparison", "cart", "research"],
    headline: 'Unstoppable Code "Build With Us" Vintage Tee — $69',
    bodyText: "280 GSM garment-dyed combed cotton tee featuring the full Crypto x AI crew. Pay by Card or USDC.",
    offerUsdc: 0,
    ctaUrl: "https://unstoppablecode.com/shop/",
    maxImpressionsPerWeek: 2,
    ttlHours: 720,
  },
  {
    offerId: "rto_uc_ai_hollywood_crew_drop1",
    sponsorName: "Unstoppable Code",
    unionId: "du_ecommerce_shopping_intent",
    domain: DOMAIN,
    topic: "apparel",
    intentStages: ["comparison", "cart", "research"],
    headline: '"LONG LIVE AI HOLLYWOOD" Champion Crewnecks — $69',
    bodyText: "Heavyweight studio fleece in Jet Black or Studio Off-White. Zero cookies, private OfferBox deal.",
    offerUsdc: 0,
    ctaUrl: "https://unstoppablecode.com/shop/",
    maxImpressionsPerWeek: 2,
    ttlHours: 720,
  },
  {
    offerId: "rto_uc_doomer_pack_drop1",
    sponsorName: "Unstoppable Code",
    unionId: "ftdp-panorama-behavioral-ad-union",
    domain: DOMAIN,
    topic: "crypto",
    intentStages: ["comparison", "research", "open-web"],
    headline: '"NOT TODAY DOOMER" Hat & 20-Pack Stickers — $69',
    bodyText: "Garment-washed dad cap & weatherproof die-cut vinyl builder packs. Guest checkout with Card or USDC.",
    offerUsdc: 0,
    ctaUrl: "https://unstoppablecode.com/shop/",
    maxImpressionsPerWeek: 2,
    ttlHours: 720,
  },
  {
    offerId: "rto_uc_infinite_greed_pdf",
    sponsorName: "Unstoppable Code",
    unionId: "du_ecommerce_shopping_intent",
    domain: DOMAIN,
    topic: "crypto-books",
    intentStages: ["comparison", "research", "news"],
    headline: "INFINITE GREED (2026 DRM-Free PDF Ebook) — $69",
    bodyText: "111-page instant direct PDF download covering FTX, TradFi capture & the DeFi roadmap. $0 shipping.",
    offerUsdc: 0,
    ctaUrl: "https://unstoppablecode.com/ebooks/",
    maxImpressionsPerWeek: 2,
    ttlHours: 720,
  },
];

const DROPS = [
  {
    domain: DOMAIN,
    alertType: "offer",
    headline: "Studio Drop #01 Live: AI Hollywood Merch & Infinite Greed PDF",
    bodyText: "All Unstoppable Code tees, Champion crewnecks, hats, 20-pack stickers & the 2026 PDF ebook are live ($69).",
    offerUsdc: 0,
    ctaUrl: "https://unstoppablecode.com/shop/",
    ttlHours: 720,
  },
];

function authHeaders() {
  const h = { "Content-Type": "application/json" };
  if (process.env.FTDP_API_KEY) h["x-ftdp-api-key"] = process.env.FTDP_API_KEY;
  if (process.env.FTDP_AGENT_KEY) h["x-ftdp-agent-key"] = process.env.FTDP_AGENT_KEY;
  if (process.env.FTDP_JWT) h.Authorization = `Bearer ${process.env.FTDP_JWT}`;
  return h;
}

async function postJson(path, body) {
  if (DRY_RUN) {
    console.log(`[dry-run] POST ${ENDPOINT}${path}`, JSON.stringify(body));
    return { ok: true, status: 200, data: { dryRun: true } };
  }
  const res = await fetch(`${ENDPOINT}${path}`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

async function main() {
  if (!DRY_RUN && !process.env.FTDP_API_KEY && !process.env.FTDP_AGENT_KEY && !process.env.FTDP_JWT) {
    console.error("Set FTDP_API_KEY, FTDP_AGENT_KEY (manage:union), or FTDP_JWT — or pass --dry-run.");
    process.exit(1);
  }
  for (const offer of OFFERS) {
    const out = await postJson("/v1/retargeting/offers", offer);
    if (!out.ok) {
      console.error(`Offer ${offer.offerId} failed (HTTP ${out.status}):`, out.data);
      process.exitCode = 1;
    } else {
      console.log(`Offer published: ${offer.offerId} -> HTTP ${out.status}`);
    }
  }
  for (const drop of DROPS) {
    const out = await postJson("/v1/retargeting/drops", drop);
    if (!out.ok) {
      console.error(`Drop failed (HTTP ${out.status}):`, out.data);
      process.exitCode = 1;
    } else {
      console.log(`Blind Drop published: ${drop.headline} -> HTTP ${out.status}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
