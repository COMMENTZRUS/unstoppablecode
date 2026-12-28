import {
  BASE_USDC_CONTRACT,
  ETHEREUM_USDC_CONTRACT,
  SOLANA_RPC_URL,
  SOLANA_USDC_MINT,
} from "./config";

const SPL_TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const SPL_ATA_PROGRAM_ID = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
const SOLANA_SYSTEM_PROGRAM_ID = "11111111111111111111111111111111";

const RPC_TIMEOUT_MS = 8_000;
const BASE_RPC_URLS = ["https://mainnet.base.org", "https://base-rpc.publicnode.com"];
const ETHEREUM_RPC_URLS = [
  "https://ethereum-rpc.publicnode.com",
  "https://eth.llamarpc.com",
];

export type EvmChainChoice = "base" | "ethereum";

export interface InjectedSolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
  publicKey?: { toString(): string };
  connect: () => Promise<{ publicKey?: { toString(): string } }>;
  disconnect?: () => Promise<void>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  off?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
  signAndSendTransaction?: (
    tx: unknown,
  ) => Promise<{ signature?: string } | string>;
  signTransaction?: (tx: unknown) => Promise<{ serialize: () => Uint8Array }>;
}

export interface InjectedEthereumProvider {
  isMetaMask?: boolean;
  isCoinbaseWallet?: boolean;
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function getSolanaProvider(): { provider: InjectedSolanaProvider; name: string } | null {
  const w = window as unknown as {
    phantom?: { solana?: InjectedSolanaProvider };
    solflare?: InjectedSolanaProvider;
    backpack?: InjectedSolanaProvider;
    solana?: InjectedSolanaProvider;
  };
  if (w.phantom?.solana) return { provider: w.phantom.solana, name: "Phantom" };
  if (w.solflare) return { provider: w.solflare, name: "Solflare" };
  if (w.backpack) return { provider: w.backpack, name: "Backpack" };
  if (w.solana) return { provider: w.solana, name: "Solana Wallet" };
  return null;
}

function getEthereumProvider(): { provider: InjectedEthereumProvider; name: string } | null {
  const w = window as unknown as { ethereum?: InjectedEthereumProvider };
  if (!w.ethereum) return null;
  const name = w.ethereum.isCoinbaseWallet
    ? "Coinbase Wallet"
    : w.ethereum.isMetaMask
      ? "MetaMask"
      : "Ethereum Wallet";
  return { provider: w.ethereum, name };
}

export async function connectSolanaWallet(): Promise<{ address: string; walletName: string }> {
  const found = getSolanaProvider();
  if (!found) {
    throw new Error(
      "No Solana wallet detected. Install Phantom or Solflare (or switch to Credit Card / Base).",
    );
  }
  const resp = await found.provider.connect();
  const address = resp?.publicKey?.toString() || found.provider.publicKey?.toString();
  if (!address) {
    throw new Error("Could not read Solana wallet address.");
  }
  return { address, walletName: found.name };
}

export async function disconnectSolanaWallet(): Promise<void> {
  try {
    const found = getSolanaProvider();
    await found?.provider.disconnect?.();
  } catch {
    // ignore wallet disconnect errors
  }
}

export async function connectEvmWallet(): Promise<{ address: string; walletName: string }> {
  const found = getEthereumProvider();
  if (!found) {
    throw new Error(
      "No EVM wallet detected. Install MetaMask or Coinbase Wallet (or switch to Credit Card / Solana).",
    );
  }
  const accounts = (await found.provider.request({
    method: "eth_requestAccounts",
  })) as string[];
  const address = accounts?.[0];
  if (!address) {
    throw new Error("No account authorized in wallet.");
  }
  return { address, walletName: found.name };
}

export function subscribeWalletEvents(handlers: {
  onEvmAccountsChanged: (accounts: string[]) => void;
  onEvmChainChanged: () => void;
  onSolanaAccountChanged: (pubkey: string | null) => void;
}): () => void {
  const cleanups: Array<() => void> = [];

  const evm = getEthereumProvider();
  if (evm?.provider.on) {
    const handleAcc = (accs: unknown) => {
      handlers.onEvmAccountsChanged(Array.isArray(accs) ? (accs as string[]) : []);
    };
    const handleChain = () => {
      handlers.onEvmChainChanged();
    };
    evm.provider.on("accountsChanged", handleAcc);
    evm.provider.on("chainChanged", handleChain);
    cleanups.push(() => {
      evm.provider.removeListener?.("accountsChanged", handleAcc);
      evm.provider.removeListener?.("chainChanged", handleChain);
    });
  }

  const sol = getSolanaProvider();
  if (sol?.provider.on) {
    const handleSolAcc = (pk: unknown) => {
      const addr =
        pk && typeof pk === "object" && "toString" in pk
          ? String((pk as { toString(): string }).toString())
          : null;
      handlers.onSolanaAccountChanged(addr);
    };
    sol.provider.on("accountChanged", handleSolAcc);
    cleanups.push(() => {
      sol.provider.off?.("accountChanged", handleSolAcc);
      sol.provider.removeListener?.("accountChanged", handleSolAcc);
    });
  }

  return () => {
    for (const fn of cleanups) {
      try {
        fn();
      } catch {
        // ignore listener cleanup errors
      }
    }
  };
}

export function encodeErc20Transfer(toAddress: string, amountMicro: bigint): string {
  const cleanAddr = String(toAddress || "").trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(cleanAddr)) {
    throw new Error("Invalid EVM treasury recipient address.");
  }
  if (amountMicro <= 0n) {
    throw new Error("Transfer amount must be greater than zero.");
  }
  const addrHex = cleanAddr.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const amtHex = amountMicro.toString(16).padStart(64, "0");
  return `0xa9059cbb${addrHex}${amtHex}`;
}

export async function fetchEvmUsdcBalance(
  address: string,
  chain: EvmChainChoice,
): Promise<number | null> {
  if (!/^0x[0-9a-fA-F]{40}$/.test(String(address || "").trim())) {
    return null;
  }
  const contract = chain === "base" ? BASE_USDC_CONTRACT : ETHEREUM_USDC_CONTRACT;
  const rpcs = chain === "base" ? BASE_RPC_URLS : ETHEREUM_RPC_URLS;
  const paddedAddr = address.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const data = `0x70a08231${paddedAddr}`;

  for (const rpcUrl of rpcs) {
    try {
      const res = await fetch(rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "eth_call",
          params: [{ to: contract, data }, "latest"],
        }),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { result?: string };
      if (typeof json.result === "string" && json.result.startsWith("0x")) {
        const raw = BigInt(json.result === "0x" ? "0x0" : json.result);
        return Number(raw) / 1_000_000;
      }
    } catch {
      // try fallback RPC
    }
  }
  return null;
}

export async function fetchSolanaUsdcBalance(address: string): Promise<number | null> {
  try {
    const { PublicKey } = await import("@solana/web3.js");
    const ownerPk = new PublicKey(address);
    const tokenProgramId = new PublicKey(SPL_TOKEN_PROGRAM_ID);
    const mintPk = new PublicKey(SOLANA_USDC_MINT);
    const ataProgramId = new PublicKey(SPL_ATA_PROGRAM_ID);
    const [ataPk] = PublicKey.findProgramAddressSync(
      [ownerPk.toBuffer(), tokenProgramId.toBuffer(), mintPk.toBuffer()],
      ataProgramId,
    );
    const ataAddress = ataPk.toBase58();

    const res = await fetch(SOLANA_RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getTokenAccountBalance",
        params: [ataAddress, { commitment: "confirmed" }],
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      result?: {
        value?: {
          amount?: string;
          uiAmount?: number | null;
          uiAmountString?: string;
        };
      };
      error?: { code?: number; message?: string };
    };
    if (json.error) {
      const msg = String(json.error.message || "").toLowerCase();
      if (msg.includes("could not find account")) {
        return 0;
      }
      return null;
    }
    const val = json?.result?.value;
    if (!val) return null;
    if (val.amount && /^\d+$/.test(val.amount)) {
      return Number(BigInt(val.amount)) / 1_000_000;
    }
    if (typeof val.uiAmount === "number" && Number.isFinite(val.uiAmount)) {
      return val.uiAmount;
    }
    const parsed = Number(val.uiAmountString || "0");
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return null;
  }
}

async function waitForEvmConfirmation(
  txHash: string,
  chain: EvmChainChoice,
  timeoutMs = 30_000,
): Promise<void> {
  const rpcs = chain === "base" ? BASE_RPC_URLS : ETHEREUM_RPC_URLS;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    for (const rpcUrl of rpcs) {
      try {
        const res = await fetch(rpcUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(4_500),
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "eth_getTransactionReceipt",
            params: [txHash],
          }),
        });
        if (!res.ok) continue;
        const json = (await res.json()) as { result?: { status?: string } | null };
        if (json.result) {
          if (json.result.status !== "0x1") {
            throw new Error(`${chain.toUpperCase()} USDC transaction reverted on-chain.`);
          }
          return;
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes("reverted on-chain")) {
          throw err;
        }
      }
    }
    await sleep(2_000);
  }
}

async function waitForSolanaConfirmation(signature: string, timeoutMs = 22_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(SOLANA_RPC_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(5_000),
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "getSignatureStatuses",
          params: [[signature], { searchTransactionHistory: true }],
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          result?: {
            value?: Array<{
              err?: unknown;
              confirmationStatus?: string;
            } | null>;
          };
        };
        const status = json?.result?.value?.[0];
        if (status) {
          if (status.err) {
            throw new Error("Solana USDC transaction failed on-chain.");
          }
          if (
            status.confirmationStatus === "confirmed" ||
            status.confirmationStatus === "finalized"
          ) {
            return;
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes("failed on-chain")) {
        throw err;
      }
    }
    await sleep(1_500);
  }
}

export async function payEvmUsdc(params: {
  fromAddress: string;
  recipient: string;
  amountUsd: number;
  chain: EvmChainChoice;
}): Promise<string> {
  const found = getEthereumProvider();
  if (!found) {
    throw new Error("No EVM wallet found in browser.");
  }

  const targetChainHex = params.chain === "base" ? "0x2105" : "0x1";
  const contract = params.chain === "base" ? BASE_USDC_CONTRACT : ETHEREUM_USDC_CONTRACT;

  try {
    await found.provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: targetChainHex }],
    });
  } catch (err: unknown) {
    const e = err as { code?: number; data?: { originalError?: { code?: number } } };
    const code = e?.code ?? e?.data?.originalError?.code;
    if (code === 4902 && params.chain === "base") {
      await found.provider.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: "0x2105",
            chainName: "Base",
            nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
            rpcUrls: ["https://mainnet.base.org"],
            blockExplorerUrls: ["https://basescan.org"],
          },
        ],
      });
    } else {
      throw err;
    }
  }

  const currentChain = String(
    (await found.provider.request({ method: "eth_chainId" })) || "",
  ).toLowerCase();
  if (currentChain !== targetChainHex.toLowerCase()) {
    throw new Error(
      `Please switch your wallet network to ${params.chain === "base" ? "Base" : "Ethereum Mainnet"} and try again.`,
    );
  }

  const amountMicro = BigInt(Math.round(params.amountUsd * 1_000_000));
  const data = encodeErc20Transfer(params.recipient, amountMicro);

  const txHash = (await found.provider.request({
    method: "eth_sendTransaction",
    params: [
      {
        from: params.fromAddress,
        to: contract,
        data,
        value: "0x0",
      },
    ],
  })) as string;

  if (!txHash || !/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
    throw new Error("Wallet did not return a valid transaction hash.");
  }

  await waitForEvmConfirmation(txHash, params.chain);
  return txHash;
}

function encodeSplTransferData(amountMicro: bigint): Uint8Array {
  const buf = new Uint8Array(9);
  buf[0] = 3; // SPL Token Transfer instruction
  let rem = amountMicro;
  for (let i = 0; i < 8; i++) {
    buf[1 + i] = Number(rem & 0xffn);
    rem >>= 8n;
  }
  return buf;
}

export async function paySolanaUsdc(params: {
  fromAddress: string;
  recipient: string;
  amountUsd: number;
}): Promise<string> {
  const found = getSolanaProvider();
  if (!found) {
    throw new Error("No Solana wallet found in browser.");
  }

  const { Connection, PublicKey, Transaction, TransactionInstruction } = await import(
    "@solana/web3.js"
  );

  const connection = new Connection(SOLANA_RPC_URL, "confirmed");
  const fromPk = new PublicKey(params.fromAddress);
  const toPk = new PublicKey(params.recipient);
  const mintPk = new PublicKey(SOLANA_USDC_MINT);
  const tokenProgramId = new PublicKey(SPL_TOKEN_PROGRAM_ID);
  const ataProgramId = new PublicKey(SPL_ATA_PROGRAM_ID);
  const systemProgramId = new PublicKey(SOLANA_SYSTEM_PROGRAM_ID);

  const findAta = (owner: InstanceType<typeof PublicKey>) =>
    PublicKey.findProgramAddressSync(
      [owner.toBuffer(), tokenProgramId.toBuffer(), mintPk.toBuffer()],
      ataProgramId,
    )[0];

  const fromAta = findAta(fromPk);
  const toAta = findAta(toPk);

  const createDestAtaIx = new TransactionInstruction({
    programId: ataProgramId,
    keys: [
      { pubkey: fromPk, isSigner: true, isWritable: true },
      { pubkey: toAta, isSigner: false, isWritable: true },
      { pubkey: toPk, isSigner: false, isWritable: false },
      { pubkey: mintPk, isSigner: false, isWritable: false },
      { pubkey: systemProgramId, isSigner: false, isWritable: false },
      { pubkey: tokenProgramId, isSigner: false, isWritable: false },
    ],
    data: Buffer.from([1]), // CreateIdempotent
  });

  const amountMicro = BigInt(Math.round(params.amountUsd * 1_000_000));
  const transferIx = new TransactionInstruction({
    programId: tokenProgramId,
    keys: [
      { pubkey: fromAta, isSigner: false, isWritable: true },
      { pubkey: toAta, isSigner: false, isWritable: true },
      { pubkey: fromPk, isSigner: true, isWritable: false },
    ],
    data: Buffer.from(encodeSplTransferData(amountMicro)),
  });

  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  const tx = new Transaction({ recentBlockhash: blockhash, feePayer: fromPk });
  tx.add(createDestAtaIx, transferIx);

  let sig: string | undefined;
  if (typeof found.provider.signAndSendTransaction === "function") {
    const sent = await found.provider.signAndSendTransaction(tx);
    sig = typeof sent === "string" ? sent : sent?.signature;
  } else if (typeof found.provider.signTransaction === "function") {
    const signed = await found.provider.signTransaction(tx);
    sig = await connection.sendRawTransaction(signed.serialize(), {
      skipPreflight: false,
      preflightCommitment: "confirmed",
    });
  } else {
    throw new Error("Connected Solana wallet does not support signing transactions.");
  }

  if (!sig) {
    throw new Error("Solana wallet did not return a transaction signature.");
  }

  await waitForSolanaConfirmation(sig);
  return sig;
}
