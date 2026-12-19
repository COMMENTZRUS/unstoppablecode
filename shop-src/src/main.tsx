import React from "react";
import ReactDOM from "react-dom/client";
import { PrivyProvider, type PrivyClientConfig } from "@privy-io/react-auth";
import {
  defaultSolanaRpcsPlugin,
  toSolanaWalletConnectors,
} from "@privy-io/react-auth/solana";
import { createSolanaRpc, createSolanaRpcSubscriptions } from "@solana/kit";
import { PRIVY_APP_ID, SOLANA_RPC_URL } from "./config";
import App from "./App";
import "./shop.css";

const privyConfig: PrivyClientConfig = {
  appearance: {
    theme: "dark",
    accentColor: "#00c758",
    walletChainType: "ethereum-and-solana",
    showWalletLoginFirst: false,
    walletList: [
      "phantom",
      "solflare",
      "backpack",
      "metamask",
      "coinbase_wallet",
      "rainbow",
      "detected_solana_wallets",
      "detected_ethereum_wallets",
    ],
  },
  loginMethods: ["email", "wallet", "google"],
  plugins: [defaultSolanaRpcsPlugin()],
  solana: {
    rpcs: {
      "solana:mainnet": {
        rpc: createSolanaRpc(SOLANA_RPC_URL),
        rpcSubscriptions: createSolanaRpcSubscriptions("wss://api.mainnet-beta.solana.com"),
        blockExplorerUrl: "https://solscan.io",
      },
    },
  },
  externalWallets: {
    solana: {
      connectors: toSolanaWalletConnectors({ shouldAutoConnect: true }),
    },
  },
  embeddedWallets: {
    ethereum: {
      createOnLogin: "users-without-wallets",
    },
    solana: {
      createOnLogin: "users-without-wallets",
    },
  },
};

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <PrivyProvider appId={PRIVY_APP_ID} config={privyConfig}>
      <App />
    </PrivyProvider>
  </React.StrictMode>,
);
