import {
  BASE_USDC_CONTRACT,
  ETHEREUM_USDC_CONTRACT,
  SOLANA_RPC_URL,
  SOLANA_USDC_MINT,
} from "./config";

const SPL_TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const SPL_ATA_PROGRAM_ID = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
const SOLANA_SYSTEM_PROGRAM_ID = "11111111111111111111111111111111";

const BASE_RPC_URLS = ["https://mainnet.base.org", "https://base-rpc.publicnode.com"];
const ETHEREUM_RPC_URLS = [
  "https://ethereum-rpc.publicnode.com",
  "https://cloudflare-eth.com",
];
const SOLANA_RPC_URLS = [SOLANA_RPC_URL, "https://solana-rpc.publicnode.com"];

export type EvmChainChoice = "base" | "ethereum";

export interface InjectedSolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
  publicKey?: { toString(): string };
  connect: () => Promise<{ publicKey?: { toString(): string } }>;
  disconnect?: () => Promise<void>;
  signAndSendTransaction: (
    tx: unknown,
  ) => Promise<{ signature?: string } | string>;
}

export interface InjectedEthereumProvider {
  isMetaMask?: boolean;
  isCoinbaseWallet?: boolean;
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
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

export function encodeErc20Transfer(toAddress: string, amountMicro: bigint): string {
  const addrHex = toAddress.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const amtHex = amountMicro.toString(16).padStart(64, "0");
  return `0xa9059cbb${addrHex}${amtHex}`;
}

export async function fetchEvmUsdcBalance(
  address: string,
  chain: EvmChainChoice,
): Promise<number | null> {
  const contract = chain === "base" ? BASE_USDC_CONTRACT : ETHEREUM_USDC_CONTRACT;
  const rpcs = chain === "base" ? BASE_RPC_URLS : ETHEREUM_RPC_URLS;
  const paddedAddr = address.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const data = `0x70a08231${paddedAddr}`;

  for (const rpcUrl of rpcs) {
    try {
      const res = await fetch(rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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

  for (const rpcUrl of SOLANA_RPC_URLS) {
    try {
      const res = await fetch(rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "getTokenAccountBalance",
          params: [ataAddress, { commitment: "confirmed" }],
        }),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        result?: {
          value?: {
            uiAmount?: number | null;
            uiAmountString?: string;
          };
        };
        error?: { code?: number; message?: string };
      };
      if (json.error) {
        const msg = String(json.error.message || "").toLowerCase();
        if (msg.includes("could not find account") || msg.includes("invalid param")) {
          return 0;
        }
        continue;
      }
      const val = json?.result?.value;
      if (!val) continue;
      if (typeof val.uiAmount === "number" && Number.isFinite(val.uiAmount)) {
        return val.uiAmount;
      }
      const parsed = Number(val.uiAmountString || "0");
      return Number.isFinite(parsed) ? parsed : 0;
    } catch {
      // try fallback RPC
    }
  }
  return null;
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
    const code = (err as { code?: number })?.code;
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

  const sent = await found.provider.signAndSendTransaction(tx);
  const sig = typeof sent === "string" ? sent : sent?.signature;
  if (!sig) {
    throw new Error("Solana wallet did not return a transaction signature.");
  }
  return sig;
}
