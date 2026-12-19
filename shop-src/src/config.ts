export const PRIVY_APP_ID = "cmxu9w6nn00m10hl6a009w9zh";

export const ORDER_NOTIFICATION_EMAIL = "llccmnt@gmail.com";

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

export interface Product {
  id: string;
  name: string;
  badge: string;
  badgeColor: string;
  shadowColor: string;
  imageBg: string;
  priceUsd: number;
  image: string;
  description: string;
  optionsLabel: string;
  options: string[];
}

export const PRODUCTS: Product[] = [
  {
    id: "uc-vintage-tee",
    name: 'Unstoppable Code "Build With Us" Vintage Tee',
    badge: "HEAVYWEIGHT TEE",
    badgeColor: "#2563eb",
    shadowColor: "#38bdf8",
    imageBg: "#c9c9c5",
    priceUsd: 69,
    image: "/assets/shop/vintage-tee.jpg",
    description:
      "Washed charcoal heavyweight vintage tee featuring the full Unstoppable Code crew, holographic U cube, woven hem tag, and Crypto × AI Venture Studio back/front art.",
    optionsLabel: "Size",
    options: ["S", "M", "L", "XL", "XXL"],
  },
  {
    id: "ai-hollywood-crewneck-white",
    name: '"LONG LIVE AI HOLLYWOOD" Crewneck — White',
    badge: "CREWNECK • WHITE",
    badgeColor: "#7c3aed",
    shadowColor: "#a855f7",
    imageBg: "#ffffff",
    priceUsd: 69,
    image: "/assets/shop/long-live-ai-hollywood-white.jpg",
    description:
      "Ultra-soft heavyweight fleece crewneck in crisp off-white with bold retro black 'LONG LIVE AI HOLLYWOOD' chest typography.",
    optionsLabel: "Size",
    options: ["S", "M", "L", "XL", "XXL"],
  },
  {
    id: "ai-hollywood-crewneck-black",
    name: '"LONG LIVE AI HOLLYWOOD" Crewneck — Black',
    badge: "CREWNECK • BLACK",
    badgeColor: "#ec4899",
    shadowColor: "#f472b6",
    imageBg: "#ffffff",
    priceUsd: 69,
    image: "/assets/shop/long-live-ai-hollywood-black.jpg",
    description:
      "Heavyweight jet-black studio fleece crewneck with high-contrast white 'LONG LIVE AI HOLLYWOOD' vintage block lettering.",
    optionsLabel: "Size",
    options: ["S", "M", "L", "XL", "XXL"],
  },
  {
    id: "not-today-doomer-hat",
    name: '"NOT TODAY DOOMER" Washed Dad Hat',
    badge: "EMBROIDERED CAP",
    badgeColor: "#f97316",
    shadowColor: "#facc15",
    imageBg: "#d2d0ca",
    priceUsd: 69,
    image: "/assets/shop/not-today-doomer-hat.jpg?v=2",
    description:
      "Washed black unstructured cotton twill cap with raised white 'NOT TODAY DOOMER' embroidery, UNSTOPPABLE CODE back arch, and brass buckle.",
    optionsLabel: "Size",
    options: ["One Size (Adjustable)"],
  },
  {
    id: "not-today-doomer-stickers",
    name: '"NOT TODAY DOOMER" Die-Cut Stickers (100 Pack)',
    badge: "100 PACK",
    badgeColor: "#00c758",
    shadowColor: "#00c758",
    imageBg: "#c9c8c4",
    priceUsd: 69,
    image: "/assets/shop/not-today-doomer-stickers.jpg",
    description:
      "Bulk 100-pack of thick, weatherproof die-cut vinyl stickers. Slap them on laptops, studio gear, water bottles, and street poles everywhere.",
    optionsLabel: "Pack",
    options: ["100 Pack"],
  },
];
