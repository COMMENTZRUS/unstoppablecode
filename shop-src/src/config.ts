export const SUPPORT_EMAIL = "unstoppablecodeventurestudio@gmail.com";
export const FORMSUBMIT_ENDPOINT = "https://formsubmit.co/ajax/d3570ff12ff620571ce103051404893a";

/**
 * Serverless Printful API bridge (Printful API token is stored securely in Vercel env secrets).
 */
export const PRINTFUL_API_BASE = "https://unstoppablecode-printful-api.vercel.app";
export const SHIPPING_US_USD = 10;
export const SHIPPING_INTL_USD = 16;

export interface PromoCodeConfig {
  code: string;
  amountOffUsd: number;
  label: string;
}

export const PROMO_CODES: Record<string, PromoCodeConfig> = {
  USC100: {
    code: "USC100",
    amountOffUsd: 100,
    label: "$100 Off Store Promo",
  },
};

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
 * Optional public USDC receiving wallet addresses (Solana and/or EVM Base/Ethereum).
 * Once populated, guest wallet checkout executes a direct on-chain $69 USDC transfer
 * from Phantom/Solflare or MetaMask/Coinbase Wallet with zero login required.
 */
export const TREASURY_WALLET_SOLANA = "4s35d4zUFAv1kkRtP1rCE2cvoGW2Aca9W9aM4atRbBpU";
export const TREASURY_WALLET_EVM = "0xf42691Ba2056ECc7aB73C891b490DF2D3D7537Bb";

export const SOLANA_RPC_URL = `${PRINTFUL_API_BASE}/api/solana-rpc`;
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
  externalUrl?: string;
  externalCtaLabel?: string;
  isDigital?: boolean;
  isFreeDownload?: boolean;
  freeDownloadUrl?: string;
  freeViewUrl?: string;
  freeDownloadFilename?: string;
  isBook?: boolean;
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
    category: "Apparel • Champion Heavyweight Fleece",
    edition: "AI Hollywood Capsule • Drop #01",
    name: '"LONG LIVE AI HOLLYWOOD" Crewneck — Black',
    tagline: "Jet-black Champion heavyweight studio fleece with high-contrast white 'LONG LIVE AI HOLLYWOOD' vintage block lettering.",
    badge: "CREWNECK • BLACK",
    badgeColor: "#be185d",
    shadowColor: "#f472b6",
    priceUsd: 69,
    image: "/assets/shop/long-live-ai-hollywood-black.jpg",
    description:
      "Heavyweight jet-black Champion studio fleece crewneck with high-contrast white 'LONG LIVE AI HOLLYWOOD' vintage block lettering.",
    longDescription: [
      'The dark-mode uniform for the AI Hollywood stack. Printed on an authentic jet-black Champion S149 heavyweight fleece crewneck with punchy optic-white chest lettering that pops on camera and on the street.',
      "Engineered with double-needle stitched seams, heavy ribbed trims, and a structured athletic drape so it layers effortlessly over a tee or stands on its own.",
    ],
    highlights: [
      "Authentic Champion S149 heavyweight black crewneck fleece — warm, structured, and durable",
      "Deep jet-black dye paired with crisp optic-white vintage block print",
      "Reinforced double-needle stitching at shoulders, armholes, neck, and hem",
      "Classic athletic silhouette made for everyday studio rotation",
      "Available in unisex sizes S through XXL",
    ],
    specs: [
      { label: "Blank", value: "Champion S149 Heavyweight Crewneck" },
      { label: "Material", value: "82% Cotton / 18% Polyester Heavyweight Fleece" },
      { label: "Colorway", value: "Jet Black / Optic White Ink" },
      { label: "Fit", value: "Classic Athletic Crewneck Fit" },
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
      "not-today-doomer-crewneck",
      "uc-vintage-tee",
    ],
  },
  {
    id: "not-today-doomer-crewneck",
    sku: "NTD-CRW-BLK",
    category: "Apparel • Champion Heavyweight Fleece",
    edition: "Anti-Doomer Collection • Drop #01",
    name: '"NOT TODAY DOOMER" Champion Sweatshirt',
    tagline: "Authentic black Champion crewneck sweatshirt with arched optic-white 'NOT TODAY DOOMER' chest graphic and iconic sleeve patch.",
    badge: "CREWNECK • DOOMER",
    badgeColor: "#0d9488",
    shadowColor: "#2dd4bf",
    priceUsd: 69,
    image: "/assets/shop/not-today-doomer-crewneck.png",
    description:
      "Heavyweight black Champion crewneck sweatshirt featuring bold arched white 'NOT TODAY DOOMER' chest typography with sparkle accents and the embroidered Champion 'C' sleeve patch.",
    longDescription: [
      'Built for builders who refuse to sit on the sidelines. The "NOT TODAY DOOMER" Sweatshirt is printed on an authentic heavyweight black Champion crewneck with signature Reverse Weave-inspired athletic construction and the classic embroidered Champion "C" logo on the left wrist.',
      "Featuring high-contrast arched collegiate lettering with sparkle accents across the chest, ribbed side gussets, and a plush brushed fleece interior — it pairs effortlessly with the matching Washed Dad Hat and Die-Cut Sticker Pack.",
    ],
    highlights: [
      "Authentic Champion S149 heavyweight black crewneck sweatshirt",
      "Crisp optic-white arched 'NOT TODAY DOOMER' chest print with sparkle accents",
      "Iconic embroidered Champion 'C' logo patch on the left sleeve cuff",
      "Heavy ribbed collar, cuffs, waistband, and side panels built to hold shape",
      "Available in unisex sizes S through XXL",
    ],
    specs: [
      { label: "Blank", value: "Champion S149 Heavyweight Crewneck" },
      { label: "Material", value: "82% Cotton / 18% Polyester Heavyweight Fleece" },
      { label: "Colorway", value: "Jet Black / Optic White Print" },
      { label: "Fit", value: "Classic Athletic Crewneck Fit" },
      { label: "Care", value: "Machine wash cold inside-out; tumble dry low" },
      { label: "SKU", value: "NTD-CRW-BLK" },
    ],
    sizeGuide: CREWNECK_SIZE_GUIDE,
    shippingNote: "Ships worldwide in 5–8 business days with tracking emailed directly after checkout.",
    optionsLabel: "Size",
    options: ["S", "M", "L", "XL", "XXL"],
    recommendedIds: [
      "not-today-doomer-hat",
      "not-today-doomer-stickers",
      "ai-hollywood-crewneck-black",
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
    badgeColor: "#c2410c",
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
      "ai-hollywood-trucker-hat",
      "uc-vintage-tee",
      "ai-hollywood-crewneck-black",
    ],
  },
  {
    id: "ai-hollywood-trucker-hat",
    sku: "AIH-TRK-001",
    category: "Headwear • Foam Trucker Hat",
    edition: "AI Hollywood Capsule • Drop #01",
    name: '"LONG LIVE AI HOLLYWOOD" Trucker Hat',
    tagline: "Classic black-and-white Otto Cap 39-165 foam trucker hat with bold retro 'LONG LIVE AI HOLLYWOOD' front crown artwork.",
    badge: "TRUCKER HAT",
    badgeColor: "#0369a1",
    shadowColor: "#38bdf8",
    priceUsd: 69,
    image: "/assets/shop/ai-hollywood-trucker-hat.png",
    description:
      "Classic high-crown foam trucker cap in crisp white & jet black with breathable mesh back, snapback closure, and bold 'LONG LIVE AI HOLLYWOOD' front lettering.",
    longDescription: [
      'Classic Hollywood energy meets the generative era. Built on the iconic Otto Cap 39-165 5-panel foam trucker silhouette, the "LONG LIVE AI HOLLYWOOD" Trucker Hat pairs a crisp white structured foam front panel with a jet-black pre-curved brim and breathable black mesh back.',
      "Finished with bold vintage black chest-style typography right on the crown and a matching snapback closure — lightweight, structured, and made for studio runs, film festivals, and late-night builds.",
    ],
    highlights: [
      "Authentic Otto Cap 39-165 structured 5-panel high-crown foam trucker hat",
      "Crisp white front foam panel with bold black 'LONG LIVE AI HOLLYWOOD' artwork",
      "Breathable jet-black mesh back panels & matching curved visor",
      "Adjustable plastic snapback closure — one size fits most comfortably",
      "Cushioned sweatband & matching braid detailing along the bill",
    ],
    specs: [
      { label: "Model", value: "Otto Cap 39-165 Foam Trucker Hat" },
      { label: "Colorway", value: "Black / White / Black" },
      { label: "Crown", value: "Structured 5-Panel High-Profile Foam Front" },
      { label: "Back Panels", value: "Breathable Nylon Mesh" },
      { label: "Closure", value: "Adjustable Snapback (One Size Fits Most)" },
      { label: "SKU", value: "AIH-TRK-001" },
    ],
    shippingNote: "Ships in a protective box worldwide in 5–8 business days with tracking.",
    optionsLabel: "Size",
    options: ["One Size (Adjustable)"],
    recommendedIds: [
      "ai-hollywood-crewneck-white",
      "ai-hollywood-crewneck-black",
      "not-today-doomer-hat",
    ],
  },
  {
    id: "not-today-doomer-stickers",
    sku: "NTD-STK-20",
    category: "Accessories • 20-Pack Die-Cut Stickers",
    edition: "Builder Pack • 20 Die-Cut Stickers",
    name: '"NOT TODAY DOOMER" Die-Cut Stickers (20 Pack)',
    tagline: "20 thick weatherproof 4\"×4\" die-cut vinyl stickers — enough for your laptop, crew, studio gear, and street drops.",
    badge: "20 PACK",
    badgeColor: "#047857",
    shadowColor: "#00c758",
    priceUsd: 69,
    image: "/assets/shop/not-today-doomer-stickers.jpg",
    description:
      "20-pack of thick, weatherproof 4\"×4\" die-cut vinyl stickers. Slap them on laptops, studio gear, water bottles, and street poles everywhere.",
    longDescription: [
      'Spread the optimism IRL. Each $69 order includes 20 heavy-duty 4"×4" die-cut vinyl "NOT TODAY DOOMER" stickers featuring crisp bold collegiate lettering, twin four-point sparkles, and a precision contour cut.',
      "Finished with a weatherproof satin/matte vinyl shield so they survive rain, dishwasher cycles, sunny skateboards, studio pelican cases, and conference swag tables without fading or peeling.",
    ],
    highlights: [
      "Full 20-pack of identical 4\"×4\" die-cut vinyl stickers per $69 order",
      "Thick weatherproof & waterproof outdoor-grade vinyl",
      "UV-resistant matte/satin finish resists scratches, rain, and sun fade",
      "Easy-peel backing — clean residue-free removal on laptops & glass",
      "Perfect for handing out at conferences, premieres, and studio drops",
    ],
    specs: [
      { label: "Quantity", value: "20 Die-Cut Stickers per Pack" },
      { label: "Material", value: "Thick Outdoor-Grade Weatherproof Vinyl" },
      { label: "Finish", value: "UV-Resistant Satin / Matte Laminate" },
      { label: "Dimensions", value: '4" × 4" (10.2 cm × 10.2 cm) Die-Cut' },
      { label: "Adhesive", value: "High-tack permanent, easy-peel backing" },
      { label: "SKU", value: "NTD-STK-20" },
    ],
    shippingNote: "Ships flat in rigid mailer worldwide in 4–7 business days with tracking.",
    optionsLabel: "Pack",
    options: ["20 Pack"],
    recommendedIds: [
      "ai-hollywood-stickers",
      "not-today-doomer-hat",
      "uc-vintage-tee",
    ],
  },
  {
    id: "ai-hollywood-stickers",
    sku: "AIH-STK-20",
    category: "Accessories • 20-Pack Die-Cut Stickers",
    edition: "AI Hollywood Capsule • 20 Die-Cut Stickers",
    name: '"LONG LIVE AI HOLLYWOOD" Die-Cut Stickers (20 Pack)',
    tagline: '20 thick weatherproof 5"×5" satin die-cut vinyl stickers — bold retro white-on-black AI Hollywood typography.',
    badge: "20 PACK",
    badgeColor: "#6d28d9",
    shadowColor: "#a855f7",
    priceUsd: 69,
    image: "/assets/shop/ai-hollywood-stickers.png",
    description:
      '20-pack of oversized 5"×5" weatherproof satin die-cut vinyl stickers featuring bold outlined \'LONG LIVE AI HOLLYWOOD\' lettering.',
    longDescription: [
      'Tag every studio laptop, camera case, water bottle, and conference table with the AI Hollywood manifesto. Each $69 order includes 20 oversized 5"×5" die-cut vinyl stickers with heavy black-outlined retro white lettering and a crisp contour border.',
      "Printed on thick outdoor-grade satin vinyl that shrugs off rain, sun, scratches, and studio travel while peeling cleanly off glass and laptops.",
    ],
    highlights: [
      'Full 20-pack of oversized 5"×5" satin die-cut vinyl stickers per $69 order',
      "Bold black-outlined white 'LONG LIVE AI HOLLYWOOD' retro typography",
      "Thick waterproof & weatherproof outdoor-grade vinyl",
      "UV-resistant satin laminate built to last 5+ years without fading",
      "Easy-peel backing for studio gear, laptops, pelican cases, and street drops",
    ],
    specs: [
      { label: "Quantity", value: "20 Die-Cut Stickers per Pack" },
      { label: "Material", value: "Thick Outdoor-Grade Weatherproof Vinyl" },
      { label: "Finish", value: "UV-Resistant Satin Laminate" },
      { label: "Dimensions", value: '5" × 5" (12.7 cm × 12.7 cm) Die-Cut' },
      { label: "Adhesive", value: "High-tack permanent, easy-peel backing" },
      { label: "SKU", value: "AIH-STK-20" },
    ],
    shippingNote: "Ships flat in rigid mailer worldwide in 4–7 business days with tracking.",
    optionsLabel: "Pack",
    options: ["20 Pack"],
    recommendedIds: [
      "not-today-doomer-stickers",
      "ai-hollywood-trucker-hat",
      "ai-hollywood-crewneck-black",
    ],
  },
  {
    id: "crooked-boomers-book",
    sku: "B0DJ3GCBNG",
    category: "Book • Amazon Kindle Edition",
    edition: "By UNSTOPPABLE CODE • Instant Kindle Delivery",
    name: "CROOKED BOOMERS & VULTURE CAPITAL",
    tagline:
      "The Crypto Kid's Guide to Battling Debt Slavery and Centralized Control — by UNSTOPPABLE CODE.",
    badge: "AMAZON KINDLE",
    badgeColor: "#b45309",
    shadowColor: "#38bdf8",
    priceUsd: 100,
    image: "/assets/shop/crooked-boomers.jpg",
    isBook: true,
    description:
      "A bold, unapologetic manifesto for the Crypto generation exposing rent-seeking TradFi tactics, debt slavery, and boomer-controlled centralization — and how Web 3 & DAOs fight back.",
    longDescription: [
      '"Crooked Boomers and Vulture Capital: The Crypto Kid\'s Guide to Battling Debt Slavery and Centralized Control" is a bold, unapologetic manifesto for the Crypto generation, exposing the exploitative mindset of the old-guard establishment that has dominated finance, real estate, media, and education for decades.',
      "From debt-based investment models, convertible notes, and vulture-capitalist slumlords trying to hijack Web 3, to a scathing case study of Curt Schilling's 38 Studios and the rise of DAOs and sovereign decentralized governance — this book equips builders with the sharp humor and clarity to reject debt slavery and build an open future.",
    ],
    highlights: [
      "Written & published by UNSTOPPABLE CODE — official studio release",
      "Instant Kindle Edition delivery worldwide via Amazon",
      "Deep dive into TradFi debt-slavery tactics vs. decentralized Web 3 ownership",
      "Includes the 38 Studios case study & blueprint for sovereign DAO governance",
      "Available immediately on Kindle apps and devices everywhere",
    ],
    specs: [
      { label: "Author", value: "UNSTOPPABLE CODE" },
      { label: "Format", value: "Kindle Edition (Instant Digital Delivery)" },
      { label: "Amazon ASIN", value: "B0DJ3GCBNG" },
      { label: "Price", value: "$100.00 on Amazon" },
      { label: "Fulfillment", value: "Sold & delivered directly by Amazon.com" },
      { label: "SKU", value: "B0DJ3GCBNG" },
    ],
    shippingNote: "Delivered instantly to your Kindle library or Kindle app upon purchase on Amazon.com.",
    optionsLabel: "Format",
    options: ["Kindle Edition"],
    recommendedIds: [
      "crooked-lawyers-book",
      "uc-vintage-tee",
      "not-today-doomer-hat",
    ],
    externalUrl: "https://www.amazon.com/dp/B0DJ3GCBNG",
    externalCtaLabel: "Buy on Amazon — $100",
  },
  {
    id: "crooked-lawyers-book",
    sku: "B0DK5FMQWF",
    category: "Book • Amazon Kindle Edition",
    edition: "By UNSTOPPABLE CODE • Instant Kindle Delivery",
    name: "CROOKED LAWYERS & CLICKBAIT JUSTICE",
    tagline:
      "How Boomers, Bureaucrats, and Bottom-Feeders Are Waging War on Crypto Innovators — by UNSTOPPABLE CODE.",
    badge: "AMAZON KINDLE",
    badgeColor: "#dc2626",
    shadowColor: "#ef4444",
    priceUsd: 99,
    image: "/assets/shop/crooked-lawyers.jpg",
    isBook: true,
    description:
      "An unfiltered expose of crony capitalism, corrupt backroom deals, headline-chasing bureaucrats, and the war against crypto founders — packed with real-world cases and sharp wit.",
    longDescription: [
      'Welcome to the Circus. "Crooked Lawyers & Clickbait Justice: How Boomers, Bureaucrats, and Bottom-Feeders Are Waging War on Crypto Innovators" pulls back the curtain on a Kafkaesque system where open-source builders are treated like criminals by regulators who can barely spell blockchain.',
      "Packed with real-world examples of crypto founders thrown under the bus for daring to innovate, backroom legal rackets, and clickbait media hacks — this follow-up from UNSTOPPABLE CODE arms readers with the facts to see through the spin, push back, and have a little fun along the way.",
    ],
    highlights: [
      "Written & published by UNSTOPPABLE CODE — companion release to Crooked Boomers",
      "Instant Kindle Edition delivery worldwide via Amazon",
      "Real-world breakdown of regulatory overreach and clickbait media spin",
      "Unfiltered look at how decentralized tech threatens entrenched middlemen",
      "Available immediately on Kindle apps and devices everywhere",
    ],
    specs: [
      { label: "Author", value: "UNSTOPPABLE CODE" },
      { label: "Format", value: "Kindle Edition (Instant Digital Delivery)" },
      { label: "Amazon ASIN", value: "B0DK5FMQWF" },
      { label: "Price", value: "$99.00 on Amazon" },
      { label: "Fulfillment", value: "Sold & delivered directly by Amazon.com" },
      { label: "SKU", value: "B0DK5FMQWF" },
    ],
    shippingNote: "Delivered instantly to your Kindle library or Kindle app upon purchase on Amazon.com.",
    optionsLabel: "Format",
    options: ["Kindle Edition"],
    recommendedIds: [
      "infinite-greed-ebook",
      "crooked-boomers-book",
      "not-today-doomer-hat",
    ],
    externalUrl: "https://www.amazon.com/dp/B0DK5FMQWF",
    externalCtaLabel: "Buy on Amazon — $99",
  },
  {
    id: "infinite-greed-ebook",
    sku: "IG-PDF-001",
    category: "Book • Free Direct PDF Ebook",
    edition: "2026 Ebook Edition • Free Direct PDF",
    name: "INFINITE GREED — Ebook Edition",
    tagline:
      "How Boundless Boomer Greed and a Rigged Legal System Led to the FTX Collapse — free 111-page DRM-free PDF download.",
    badge: "FREE PDF",
    badgeColor: "#047857",
    shadowColor: "#facc15",
    priceUsd: 0,
    image: "/assets/shop/infinite-greed-ebook.jpg",
    isDigital: true,
    isFreeDownload: true,
    freeDownloadUrl: `${PRINTFUL_API_BASE}/api/download?product=infinite-greed-ebook`,
    freeViewUrl: `${PRINTFUL_API_BASE}/api/download?product=infinite-greed-ebook&inline=1`,
    freeDownloadFilename: "Infinite-Greed-Ebook-Edition.pdf",
    isBook: true,
    description:
      "Free 111-page PDF ebook dissecting Boomer financial monopolies, regulatory weaponization, the takedown of FTX, selective justice, and the Cypherpunk roadmap for DeFi. Instant download — no card or email required.",
    longDescription: [
      '"Infinite Greed: How Boundless Boomer Greed and a Rigged Legal System Led to the FTX Collapse" (2026 Ebook Edition) pulls back the curtain on decades of financialization, bank bailouts, media spin, and selective prosecution — contrasting how Wall Street insiders walk away with fines while crypto innovators face the full weight of the state.',
      "Spanning 4 parts, 13 chapters, an in-depth Afterword comparing the 2024 TD Bank scandal with Ryan Salame's prosecution, and 3 reference appendices (FTX Timeline, Cypherpunk & DeFi Principles, and a DeFi Glossary), this edition is completely free to download directly from Unstoppable Code — no credit card, no email, and no login required.",
    ],
    highlights: [
      "100% Free direct PDF download — no credit card, email, or account required",
      "Full 111-page 2026 Ebook Edition — 4 parts, 13 chapters, Preface & Afterword",
      "Deep-dive chapters on regulatory capture, media spin, selective justice, and DeFi",
      "Includes 3 appendices: FTX Timeline, Cypherpunk Principles & DeFi Glossary",
      "DRM-free PDF — read on any laptop, tablet, phone, or e-reader forever",
    ],
    specs: [
      { label: "Title", value: "Infinite Greed — Ebook Edition (2026)" },
      { label: "Format", value: "DRM-Free PDF (111 Pages • 1.9 MB)" },
      { label: "Price", value: "FREE ($0 — Direct Download)" },
      { label: "Requirements", value: "None — No Credit Card, Email, or Login" },
      { label: "Delivery", value: "Instant One-Click PDF Download" },
      { label: "SKU", value: "IG-PDF-001" },
    ],
    shippingNote:
      "Free instant PDF download — click Download Free PDF to save it immediately with zero credit card, email, or signup required.",
    optionsLabel: "Format",
    options: ["Free PDF (Instant Download)"],
    recommendedIds: [
      "crooked-boomers-book",
      "crooked-lawyers-book",
      "not-today-doomer-crewneck",
    ],
  },
];

export const MERCH_PRODUCTS: Product[] = PRODUCTS.filter((p) => !p.isBook);
export const EBOOK_PRODUCTS: Product[] = PRODUCTS.filter((p) => Boolean(p.isBook));

export function getProductById(id: string | null | undefined): Product | undefined {
  if (!id) return undefined;
  return PRODUCTS.find((p) => p.id === id);
}

export function getRecommendedProducts(product: Product): Product[] {
  const pool = product.isBook ? EBOOK_PRODUCTS : MERCH_PRODUCTS;
  const explicit = product.recommendedIds
    .map((id) => pool.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p && p.id !== product.id));
  if (explicit.length >= 3) return explicit.slice(0, 3);
  const fallback = pool.filter(
    (p) => p.id !== product.id && !explicit.some((e) => e.id === p.id),
  );
  return [...explicit, ...fallback].slice(0, 3);
}
