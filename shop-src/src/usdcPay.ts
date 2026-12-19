import {
  BASE_USDC_CONTRACT,
  ETHEREUM_USDC_CONTRACT,
  SOLANA_RPC_URL,
  SOLANA_USDC_MINT,
} from "./config";

const SPL_TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const SPL_ATA_PROGRAM_ID = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
const SOLANA_SYSTEM_PROGRAM_ID = "11111111111111111111111111111111";

export type EvmChainChoice = "base" | "ethereum";

export function encodeErc20Transfer(toAddress: string, amountMicro: bigint): string {
  const addrHex = toAddress.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const amtHex = amountMicro.toString(16).padStart(64, "0");
  return `0xa9059cbb${addrHex}${amtHex}`;
}

export async function payEvmUsdc(params: {
  wallet: {
    address: string;
    switchChain?: (chainId: number) => Promise<void>;
    getEthereumProvider: () => Promise<{
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
    }>;
  };
  recipient: string;
  amountUsd: number;
  chain: EvmChainChoice;
}): Promise<string> {
  const chainId = params.chain === "base" ? 8453 : 1;
  const contract = params.chain === "base" ? BASE_USDC_CONTRACT : ETHEREUM_USDC_CONTRACT;

  if (params.wallet.switchChain) {
    await params.wallet.switchChain(chainId);
  }

  const provider = await params.wallet.getEthereumProvider();
  const amountMicro = BigInt(Math.round(params.amountUsd * 1_000_000));
  const data = encodeErc20Transfer(params.recipient, amountMicro);

  const txHash = (await provider.request({
    method: "eth_sendTransaction",
    params: [
      {
        from: params.wallet.address,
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
  signAndSend: (serializedTx: Uint8Array) => Promise<string>;
}): Promise<string> {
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

  const serialized = tx.serialize({ requireAllSignatures: false, verifySignatures: false });
  return params.signAndSend(serialized);
}
