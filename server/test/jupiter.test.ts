import { afterEach, describe, expect, it, vi } from 'vitest'
import { getBase64Encoder, getCompiledTransactionMessageDecoder, getTransactionDecoder } from '@solana/kit'
import { BuildResponse, swap } from '../src/jupiter'
import type { Env } from '../src/env'

const env: Env = { COINGECKO_API_KEY: 'x', JUPITER_API_KEY: 'jup_test', SOLANA_RPC_URL: 'https://rpc.example' }
const TAKER = 'GkwFnmMDvn3HGMpJpWBg8tgJxr3NxNvg3AXxvXVPbRGJ'
const SOL = 'So11111111111111111111111111111111111111112'
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const JUP_PROGRAM = 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4'
const COMPUTE_BUDGET = 'ComputeBudget111111111111111111111111111111'
const LUT = 'D9cnvzswDikQDf53k4HpQ3KJ9y1Fv3HGGDFYMXnK5T6c'
const POOL = '5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9'

// A synthetic /swap/v2/build response with the documented shape. Test fixture only.
const built: BuildResponse = {
  inputMint: SOL,
  outputMint: BONK,
  inAmount: '10000000',
  outAmount: '700000000',
  otherAmountThreshold: '693000000',
  slippageBps: 100,
  priceImpactPct: '0.0012',
  routePlan: [{ swapInfo: { label: 'Raydium CLMM' }, bps: 10000 }],
  computeBudgetInstructions: [{ programId: COMPUTE_BUDGET, accounts: [], data: 'A0BCDwAAAAAA' }],
  setupInstructions: [],
  swapInstruction: {
    programId: JUP_PROGRAM,
    accounts: [
      { pubkey: TAKER, isSigner: true, isWritable: true },
      { pubkey: POOL, isSigner: false, isWritable: true },
    ],
    data: 'AQID',
  },
  cleanupInstruction: null,
  otherInstructions: [],
  tipInstruction: null,
  addressesByLookupTableAddress: { [LUT]: [POOL] },
  blockhashWithMetadata: { blockhash: Array.from({ length: 32 }, (_, i) => i + 1), lastValidBlockHeight: 300_000_000 },
}

afterEach(() => vi.unstubAllGlobals())

function stub(simulation: object) {
  const calls: string[] = []
  vi.stubGlobal('fetch', async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url)
    calls.push(u)
    if (u.startsWith('https://api.jup.ag/swap/v2/build')) {
      expect((init?.headers as Record<string, string>)['x-api-key']).toBe('jup_test')
      return new Response(JSON.stringify(built))
    }
    const body = JSON.parse(String(init?.body))
    expect(body.method).toBe('simulateTransaction')
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { context: { slot: 1 }, value: simulation } }), {
      headers: { 'content-type': 'application/json' },
    })
  })
  return calls
}

describe('swap', () => {
  it('builds an unsigned v0 transaction the wallet can sign and send, with a simulated CU limit', async () => {
    const calls = stub({ err: null, logs: [], unitsConsumed: 100_000, accounts: null, returnData: null })
    const r = await swap(env, { inputMint: SOL, outputMint: BONK, amount: '10000000', slippageBps: 100, taker: TAKER })

    expect(calls[0]).toContain('/swap/v2/build?')
    expect(calls[0]).toContain(`taker=${TAKER}`)
    expect(r.simulationError).toBeNull()
    expect(r.quote).toEqual({
      inputMint: SOL,
      outputMint: BONK,
      inAmount: '10000000',
      outAmount: '700000000',
      minOutAmount: '693000000',
      slippageBps: 100,
      priceImpactPct: 0.12,
      route: ['Raydium CLMM'],
    })
    expect(r.transaction).toBeTypeOf('string')

    const tx = getTransactionDecoder().decode(getBase64Encoder().encode(r.transaction!))
    const msg = getCompiledTransactionMessageDecoder().decode(tx.messageBytes) as any
    expect(msg.version).toBe(0)
    expect(msg.staticAccounts[0]).toBe(TAKER) // fee payer
    expect(Object.values(tx.signatures).every((s) => s === null)).toBe(true) // unsigned
    expect(msg.addressTableLookups?.[0]?.lookupTableAddress).toBe(LUT)
    // Price instruction from Jupiter + the limit instruction Peek adds = 2 compute budget instructions.
    const cbIndex = msg.staticAccounts.indexOf(COMPUTE_BUDGET as any)
    const cb = msg.instructions.filter((ix: any) => ix.programAddressIndex === cbIndex)
    expect(cb).toHaveLength(2)
    const limitIx = cb.find((ix: any) => ix.data?.[0] === 2)!
    expect(new DataView(limitIx.data!.buffer, limitIx.data!.byteOffset).getUint32(1, true)).toBe(120_000)
  })

  it('returns the quote but no transaction when simulation fails (e.g. an unfunded wallet)', async () => {
    stub({ err: { InstructionError: [1, { Custom: 1 }] }, logs: [], unitsConsumed: 0, accounts: null, returnData: null })
    const r = await swap(env, { inputMint: SOL, outputMint: BONK, amount: '10000000', slippageBps: 100, taker: TAKER })
    expect(r.transaction).toBeNull()
    expect(r.simulationError).toBeTruthy()
    expect(r.quote.outAmount).toBe('700000000')
  })
})
