export const PRIVY_APP_ID = "cmxu9w6nn00m10hl6a009w9zh";

export const ORDER_NOTIFICATION_EMAIL = "llccmnt@gmail.com";

/**
 * Serverless Printful API bridge (Printful API token is stored securely in Vercel env secrets).
 */
export const PRINTFUL_API_BASE = "https://unstoppablecode-printful-api.vercel.app";

export const SHIPPING_COUNTRIES: Array<{ code: string; name: string }> = [
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "GB", name: "United Kingdom" },
  { code: "AU", name: "Australia" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "NL", name: "Netherlands" },
  { code: "ES", name: "Spain" },
  { code: "IT", name: "Italy" },
  { code: "JP", name: "Japan" },
  { code: "SG", name: "Singapore" },
  { code: "CH", name: "Switzerland" },
  { code: "SE", name: "Sweden" },
  { code: "MX", name: "Mexico" },
];

/**
 * Paste your Privy Server Wallet public address(es) below from:
 * Privy Dashboard -> App (cmxu9w6nn00m10hl6a009w9zh) -> Wallets -> Server Wallets
 *
 * Once populated, checkout executes a live on-chain $69 USDC transfer directly
 * to your Privy Server Wallet on Solana and/or Base/Ethereum before dispatching
 * the order confirmation to llccmnt@gmail.com.
 */
export const PRIVY_SERVER_WALLET_SOLANA = "";
export const PRIVY_SERVER_WALLET_EVM = "";

export const SOLANA_RPC_URL = "https://api.mainnet-beta.solana.com";
export const SOLANA_USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const BASE_USDC_CONTRACT = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const ETHEREUM_USDC_CONTRACT = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";

export interface ProductSpec {
  label: string;
  value: string;
}

export interface SizeRow {
  size: string;
  chest: string;
  length: string;
}

export interface Product {
  id: string;
  sku: string;
  category: string;
  edition: string;
  name: string;
  tagline: string;
  badge: string;
  badgeColor: string;
  shadowColor: string;
  priceUsd: number;
  image: string;
  description: string;
  longDescription: string[];
  highlights: string[];
  specs: ProductSpec[];
  sizeGuide?: SizeRow[];
  shippingNote: string;
  optionsLabel: string;
  options: string[];
  recommendedIds: string[];
}

const TEE_SIZE_GUIDE: SizeRow[] = [
  { size: "S", chest: '38" – 40"', length: '27.5"' },
  { size: "M", chest: '41" – 43"', length: '28.5"' },
  { size: "L", chest: '44" – 46"', length: '29.5"' },
  { size: "XL", chest: '47" – 49"', length: '30.5"' },
  { size: "XXL", chest: '50" – 52"', length: '31.5"' },
];

const CREWNECK_SIZE_GUIDE: SizeRow[] = [
  { size: "S", chest: '40" – 42"', length: '27.0"' },
  { size: "M", chest: '43" – 45"', length: '28.0"' },
  { size: "L", chest: '46" – 48"', length: '29.0"' },
  { size: "XL", chest: '49" – 51"', length: '30.0"' },
  { size: "XXL", chest: '52" – 54"', length: '31.0"' },
];

export const PRODUCTS: Product[] = [
  {
    id: "uc-vintage-tee",
    sku: "UC-TEE-001",
    category: "Apparel • Heavyweight Tee",
    edition: "Studio Drop #01 • Limited Run",
    name: 'Unstoppable Code "Build With Us" Vintage Tee',
    tagline: "Garment-dyed washed charcoal heavyweight tee featuring the full Crypto × AI Venture Studio crew.",
    badge: "HEAVYWEIGHT TEE",
    badgeColor: "#2563eb",
    shadowColor: "#38bdf8",
    priceUsd: 69,
    image: "/assets/shop/vintage-tee.jpg",
    description:
      "Washed charcoal heavyweight vintage tee featuring the full Unstoppable Code crew, holographic U cube, woven hem tag, and Crypto × AI Venture Studio art.",
    longDescription: [
      'Built for late-night shipping sessions, AI film premieres, and crypto conferences alike. Our flagship "Build With Us" Vintage Tee is cut from heavyweight 100% combed ring-spun cotton and enzyme-washed for that broken-in, vintage charcoal fade right out of the bag.',
      "The full-color chest print showcases the iconic Unstoppable Code crew gathering around the holographic U cube framed by cherry blossoms, circuit traces, and on-chain energy — finished with a custom woven hem label and printed neck stamp so there's zero itch.",
    ],
    highlights: [
      "Heavyweight 280 GSM garment-dyed 100% combed cotton",
      "Relaxed boxy vintage fit with reinforced ribbed collar",
      "High-definition vibrant DTG graphic print built to last wash after wash",
      "Custom Unstoppable Code woven hem tag & tagless inside neck print",
      "Unisex sizing from S to XXL — true to relaxed streetwear fit",
    ],
    specs: [
      { label: "Material", value: "100% Heavyweight Combed Cotton (280 GSM)" },
      { label: "Colorway", value: "Vintage Washed Charcoal" },
      { label: "Fit", value: "Relaxed Boxy Streetwear Fit" },
      { label: "Details", value: "Full-color front artwork + woven hem label" },
      { label: "Care", value: "Machine wash cold inside-out; hang dry recommended" },
      { label: "SKU", value: "UC-TEE-001" },
    ],
    sizeGuide: TEE_SIZE_GUIDE,
    shippingNote: "Ships worldwide in 5–8 business days with tracking emailed directly after checkout.",
    optionsLabel: "Size",
    options: ["S", "M", "L", "XL", "XXL"],
    recommendedIds: [
      "ai-hollywood-crewneck-black",
      "not-today-doomer-hat",
      "not-today-doomer-stickers",
    ],
  },
  {
    id: "ai-hollywood-crewneck-white",
    sku: "AIH-CRW-WHT",
    category: "Apparel • Heavyweight Fleece",
    edition: "AI Hollywood Capsule • Drop #01",
    name: '"LONG LIVE AI HOLLYWOOD" Crewneck — White',
    tagline: "Crisp off-white heavyweight studio fleece with bold retro black 'LONG LIVE AI HOLLYWOOD' chest typography.",
    badge: "CREWNECK • WHITE",
    badgeColor: "#7c3aed",
    shadowColor: "#a855f7",
    priceUsd: 69,
    image: "/assets/shop/long-live-ai-hollywood-white.jpg",
    description:
      "Ultra-soft heavyweight fleece crewneck in crisp off-white with bold retro black 'LONG LIVE AI HOLLYWOOD' chest typography.",
    longDescription: [
      'A manifesto you can wear. The "LONG LIVE AI HOLLYWOOD" Crewneck in crisp off-white pairs timeless vintage cinema typography with heavyweight studio-grade fleece that holds its structured silhouette all day.',
      "Whether you're directing your next generative short, building open media protocols, or backing the next wave of internet-native cinema, this piece makes your thesis unmistakable from across the room.",
    ],
    highlights: [
      "Plush 400 GSM cotton-rich brushed fleece interior for all-season comfort",
      "Drop-shoulder boxy silhouette with thick ribbed cuffs, collar, and waistband",
      "High-contrast jet-black puff-inspired retro screen print on chest",
      "Pre-shrunk fabric engineered to resist pilling and keep its crisp white tone",
      "Available in unisex sizes S through XXL",
    ],
    specs: [
      { label: "Material", value: "80% Ring-Spun Cotton / 20% Recycled Poly (400 GSM)" },
      { label: "Colorway", value: "Studio Off-White / Jet Black Ink" },
      { label: "Fit", value: "Structured Drop-Shoulder Crewneck" },
      { label: "Print", value: "Oversized retro block front typography" },
      { label: "Care", value: "Machine wash cold with like colors; tumble dry low" },
      { label: "SKU", value: "AIH-CRW-WHT" },
    ],
    sizeGuide: CREWNECK_SIZE_GUIDE,
    shippingNote: "Ships worldwide in 5–8 business days with tracking emailed directly after checkout.",
    optionsLabel: "Size",
    options: ["S", "M", "L", "XL", "XXL"],
    recommendedIds: [
      "ai-hollywood-crewneck-black",
      "uc-vintage-tee",
      "not-today-doomer-hat",
    ],
  },
  {
    id: "ai-hollywood-crewneck-black",
    sku: "AIH-CRW-BLK",
    category: "Apparel • Heavyweight Fleece",
    edition: "AI Hollywood Capsule • Drop #01",
    name: '"LONG LIVE AI HOLLYWOOD" Crewneck — Black',
    tagline: "Jet-black 400 GSM studio fleece with high-contrast white 'LONG LIVE AI HOLLYWOOD' vintage block lettering.",
    badge: "CREWNECK • BLACK",
    badgeColor: "#ec4899",
    shadowColor: "#f472b6",
    priceUsd: 69,
    image: "/assets/shop/long-live-ai-hollywood-black.jpg",
    description:
      "Heavyweight jet-black studio fleece crewneck with high-contrast white 'LONG LIVE AI HOLLYWOOD' vintage block lettering.",
    longDescription: [
      'The dark-mode uniform for the AI Hollywood stack. Cut from the exact same ultra-thick 400 GSM brushed studio fleece as our white edition, finished in deep jet-black with punchy optic-white chest lettering that pops on camera and on the street.',
      "Engineered with double-needle stitched seams, heavy ribbed trims, and a relaxed drop-shoulder drape so it layers effortlessly over a tee or stands on its own.",
    ],
    highlights: [
      "Heavyweight 400 GSM brushed fleece — warm, structured, and cloud-soft",
      "Deep jet-black dye paired with crisp optic-white vintage block print",
      "Reinforced double-needle stitching at shoulders, armholes, neck, and hem",
      "Relaxed drop-shoulder silhouette made for everyday studio rotation",
      "Available in unisex sizes S through XXL",
    ],
    specs: [
      { label: "Material", value: "80% Ring-Spun Cotton / 20% Recycled Poly (400 GSM)" },
      { label: "Colorway", value: "Jet Black / Optic White Ink" },
      { label: "Fit", value: "Structured Drop-Shoulder Crewneck" },
      { label: "Print", value: "Oversized retro block front typography" },
      { label: "Care", value: "Machine wash cold inside-out; tumble dry low" },
      { label: "SKU", value: "AIH-CRW-BLK" },
    ],
    sizeGuide: CREWNECK_SIZE_GUIDE,
    shippingNote: "Ships worldwide in 5–8 business days with tracking emailed directly after checkout.",
    optionsLabel: "Size",
    options: ["S", "M", "L", "XL", "XXL"],
    recommendedIds: [
      "ai-hollywood-crewneck-white",
      "not-today-doomer-hat",
      "uc-vintage-tee",
    ],
  },
  {
    id: "not-today-doomer-hat",
    sku: "NTD-HAT-001",
    category: "Headwear • Embroidered Dad Cap",
    edition: "Anti-Doomer Collection • Drop #01",
    name: '"NOT TODAY DOOMER" Washed Dad Hat',
    tagline: "Garment-washed unstructured cotton twill cap with raised white embroidery and antique brass buckle.",
    badge: "EMBROIDERED CAP",
    badgeColor: "#f97316",
    shadowColor: "#facc15",
    priceUsd: 69,
    image: "/assets/shop/not-today-doomer-hat.jpg?v=2",
    description:
      "Washed black unstructured cotton twill cap with raised white 'NOT TODAY DOOMER' embroidery, UNSTOPPABLE CODE back arch, and brass buckle.",
    longDescription: [
      'Optimism is a competitive advantage. Our "NOT TODAY DOOMER" Dad Hat brings vintage pigment-dyed cotton twill together with dense, high-relief white embroidery across the front crown and a clean arched "UNSTOPPABLE CODE" stitch above the back strap.',
      "Pre-curved brim, low-profile 6-panel unstructured crown, sewn eyelets, and a hideaway antique brass buckle closure mean it fits comfortably from day one — zero stiff break-in period.",
    ],
    highlights: [
      "100% pigment-dyed washed cotton twill in vintage charcoal-black",
      "Thick raised white 'NOT TODAY DOOMER' front embroidery with sparkle accents",
      "Embroidered 'UNSTOPPABLE CODE' back arch above the strap opening",
      "Antique brass slide buckle with tuck-in strap — one size fits most",
      "Low-profile 6-panel unstructured crown with pre-curved visor",
    ],
    specs: [
      { label: "Material", value: "100% Garment-Washed Cotton Twill" },
      { label: "Colorway", value: "Washed Vintage Black / White Thread" },
      { label: "Crown", value: "Low-Profile Unstructured 6-Panel" },
      { label: "Closure", value: "Adjustable strap with antique brass buckle" },
      { label: "Sizing", value: "One Size Fits Most (54cm – 61cm)" },
      { label: "SKU", value: "NTD-HAT-001" },
    ],
    shippingNote: "Ships in a crush-proof box worldwide in 5–8 business days with tracking.",
    optionsLabel: "Size",
    options: ["One Size (Adjustable)"],
    recommendedIds: [
      "uc-vintage-tee",
      "ai-hollywood-crewneck-black",
      "not-today-doomer-stickers",
    ],
  },
  {
    id: "not-today-doomer-stickers",
    sku: "NTD-STK-80",
    category: "Accessories • 80-Pack Sticker Sheets",
    edition: "Bulk Builder Pack • 20 Sheets (80 Stickers)",
    name: '"NOT TODAY DOOMER" Stickers (80 Pack)',
    tagline: "20 sheets × 4 thick weatherproof vinyl stickers (80 total) — enough for your laptop, crew, conference booth, and city.",
    badge: "80 PACK • 20 SHEETS",
    badgeColor: "#00c758",
    shadowColor: "#00c758",
    priceUsd: 69,
    image: "/assets/shop/not-today-doomer-stickers.jpg",
    description:
      "Bulk 80-pack (20 sheets of 4) of thick, weatherproof vinyl stickers. Slap them on laptops, studio gear, water bottles, and street poles everywhere.",
    longDescription: [
      'Spread the optimism IRL. Each $69 order includes 20 kiss-cut sticker sheets with 4 heavy-duty vinyl "NOT TODAY DOOMER" stickers per sheet (80 stickers total), featuring crisp bold collegiate lettering, twin four-point sparkles, and a precision contour cut.',
      "Laminated with a UV-resistant matte shield so they survive rain, dishwasher cycles, sunny skateboards, studio pelican cases, and conference swag tables without fading or peeling.",
    ],
    highlights: [
      "Full bulk pack of 80 stickers per $69 order (20 sheets × 4 stickers per sheet)",
      "Thick weatherproof & waterproof outdoor-grade vinyl",
      "UV-protective matte laminate resists scratches, rain, and sun fade",
      "Easy-peel backing — clean residue-free removal on laptops & glass",
      "Perfect for handing out at conferences, premieres, and studio drops",
    ],
    specs: [
      { label: "Quantity", value: "80 Stickers (20 Sheets × 4 Stickers)" },
      { label: "Material", value: "Thick Outdoor-Grade Weatherproof Vinyl" },
      { label: "Finish", value: "UV-Resistant Matte Laminate" },
      { label: "Format", value: "20 Kiss-Cut Sticker Sheets" },
      { label: "Adhesive", value: "High-tack permanent, clean-peel backing" },
      { label: "SKU", value: "NTD-STK-80" },
    ],
    shippingNote: "Ships flat in rigid mailer worldwide in 4–7 business days with tracking.",
    optionsLabel: "Pack",
    options: ["80 Pack (20 Sheets)"],
    recommendedIds: [
      "not-today-doomer-hat",
      "uc-vintage-tee",
      "ai-hollywood-crewneck-white",
    ],
  },
];

export function getProductById(id: string | null | undefined): Product | undefined {
  if (!id) return undefined;
  return PRODUCTS.find((p) => p.id === id);
}

export function getRecommendedProducts(product: Product): Product[] {
  const explicit = product.recommendedIds
    .map((id) => PRODUCTS.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p && p.id !== product.id));
  if (explicit.length >= 3) return explicit.slice(0, 3);
  const fallback = PRODUCTS.filter(
    (p) => p.id !== product.id && !explicit.some((e) => e.id === p.id),
  );
  return [...explicit, ...fallback].slice(0, 3);
}
