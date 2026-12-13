// Jupiter Swap API V2, Router path (/swap/v2/build).
// Jupiter documents /build as the path for transactions you send yourself. Peek needs that because the
// wallet must sign AND send (Mobile Wallet Adapter signAndSendTransactions). /order transactions are
// landed by Jupiter's /execute, which would need sign-only, so Peek does not use /order.
import {
  AccountRole,
  address,
  Address,
  appendTransactionMessageInstructions,
  Blockhash,
  compileTransaction,
  compressTransactionMessageUsingAddressLookupTables,
  createSolanaRpc,
  createTransactionMessage,
  getBase58Decoder,
  getBase64EncodedWireTransaction,
  getBase64Encoder,
  Instruction,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
} from '@solana/kit'
import {
  estimateComputeUnitLimitFactory,
  updateOrAppendSetComputeUnitLimitInstruction,
} from '@solana-program/compute-budget'
import type { Env } from './env'

const JUP = 'https://api.jup.ag/swap/v2'

export interface JupInstruction {
  programId: string
  accounts: { pubkey: string; isWritable: boolean; isSigner: boolean }[]
  data: string
}

export interface BuildResponse {
  inputMint: string
  outputMint: string
  inAmount: string
  outAmount: string
  otherAmountThreshold: string
  slippageBps: number
  priceImpactPct: string
  routePlan: { swapInfo: { label: string }; bps?: number }[]
  computeBudgetInstructions: JupInstruction[]
  setupInstructions: JupInstruction[]
  swapInstruction: JupInstruction
  cleanupInstruction: JupInstruction | null
  otherInstructions: JupInstruction[]
  tipInstruction: JupInstruction | null
  addressesByLookupTableAddress: Record<string, string[]> | null
  blockhashWithMetadata: { blockhash: number[]; lastValidBlockHeight: number }
}

export interface SwapRequest {
  inputMint: string
  outputMint: string
  amount: string
  slippageBps: number
  taker: string
}

export interface SwapResult {
  quote: {
    inputMint: string
    outputMint: string
    inAmount: string
    outAmount: string
    minOutAmount: string
    slippageBps: number
    priceImpactPct: number
    route: string[]
  }
  // base64 unsigned v0 transaction, or null when it cannot be built (e.g. the wallet lacks funds).
  transaction: string | null
  lastValidBlockHeight: number
  simulationError: string | null
  quotedAt: number
}

export function toInstruction(ix: JupInstruction): Instruction {
  const b64 = getBase64Encoder()
  return {
    programAddress: address(ix.programId),
    accounts: ix.accounts.map((a) => ({
      address: address(a.pubkey),
      role: a.isSigner
        ? a.isWritable
          ? AccountRole.WRITABLE_SIGNER
          : AccountRole.READONLY_SIGNER
        : a.isWritable
          ? AccountRole.WRITABLE
          : AccountRole.READONLY,
    })),
    data: new Uint8Array(b64.encode(ix.data)),
  }
}

export function orderedInstructions(b: BuildResponse): Instruction[] {
  return [
    ...b.computeBudgetInstructions,
    ...b.setupInstructions,
    b.swapInstruction,
    ...(b.cleanupInstruction ? [b.cleanupInstruction] : []),
    ...b.otherInstructions,
    ...(b.tipInstruction ? [b.tipInstruction] : []),
  ].map(toInstruction)
}

export function buildMessage(b: BuildResponse, taker: string) {
  const blockhash = getBase58Decoder().decode(new Uint8Array(b.blockhashWithMetadata.blockhash)) as Blockhash
  const luts: Record<Address, Address[]> = {}
  for (const [lut, addrs] of Object.entries(b.addressesByLookupTableAddress ?? {})) {
    luts[address(lut)] = addrs.map((a) => address(a))
  }
  return pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(address(taker), m),
    (m) =>
      setTransactionMessageLifetimeUsingBlockhash(
        { blockhash, lastValidBlockHeight: BigInt(b.blockhashWithMetadata.lastValidBlockHeight) },
        m,
      ),
    (m) => appendTransactionMessageInstructions(orderedInstructions(b), m),
    (m) => compressTransactionMessageUsingAddressLookupTables(m, luts),
  )
}

export async function jupBuild(env: Env, req: SwapRequest, fetcher: typeof fetch = fetch): Promise<BuildResponse> {
  const qs = new URLSearchParams({
    inputMint: req.inputMint,
    outputMint: req.outputMint,
    amount: req.amount,
    taker: req.taker,
    slippageBps: String(req.slippageBps),
  })
  const res = await fetcher(`${JUP}/build?${qs}`, { headers: { 'x-api-key': env.JUPITER_API_KEY } })
  if (!res.ok) {
    let detail = ''
    try {
      detail = String(((await res.json()) as any)?.error ?? '')
    } catch {}
    throw new Error(`Jupiter ${res.status}${detail ? `: ${detail}` : ''}`)
  }
  return (await res.json()) as BuildResponse
}

export async function swap(env: Env, req: SwapRequest, fetcher: typeof fetch = fetch): Promise<SwapResult> {
  const built = await jupBuild(env, req, fetcher)
  const quote = {
    inputMint: built.inputMint,
    outputMint: built.outputMint,
    inAmount: built.inAmount,
    outAmount: built.outAmount,
    minOutAmount: built.otherAmountThreshold,
    slippageBps: built.slippageBps,
    priceImpactPct: Number(built.priceImpactPct) * 100,
    route: built.routePlan.map((s) => s.swapInfo.label),
  }
  const quotedAt = Date.now()
  let message = buildMessage(built, req.taker)
  let simulationError: string | null = null
  try {
    // Jupiter's /build does not include a compute unit limit: simulate, then set it with headroom.
    const rpc = createSolanaRpc(env.SOLANA_RPC_URL)
    const estimate = estimateComputeUnitLimitFactory({ rpc })
    const units = await estimate(message)
    message = updateOrAppendSetComputeUnitLimitInstruction(Math.ceil(units * 1.2), message)
  } catch (e) {
    simulationError = e instanceof Error ? e.message : String(e)
  }
  return {
    quote,
    transaction: simulationError ? null : getBase64EncodedWireTransaction(compileTransaction(message)),
    lastValidBlockHeight: built.blockhashWithMetadata.lastValidBlockHeight,
    simulationError,
    quotedAt,
  }
}
