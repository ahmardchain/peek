import { describe, expect, it } from 'vitest'
import { ConfirmRpc, waitForConfirmation } from './confirm'

const fast = { intervalMs: 0, sleep: async () => {} }

function rpc(statuses: any[], height = 100): ConfirmRpc {
  let i = 0
  return {
    getSignatureStatuses: async () => [statuses[Math.min(i++, statuses.length - 1)]],
    getBlockHeight: async () => height,
  }
}

describe('waitForConfirmation', () => {
  it('confirms once the status reaches confirmed', async () => {
    const r = await waitForConfirmation(rpc([null, { confirmationStatus: 'processed' }, { confirmationStatus: 'confirmed' }]), 'sig', 200, fast)
    expect(r).toEqual({ status: 'confirmed' })
  })
  it('reports on-chain failure', async () => {
    const r = await waitForConfirmation(rpc([{ err: { InstructionError: [2, { Custom: 6001 }] } }]), 'sig', 200, fast)
    expect(r.status).toBe('failed')
  })
  it('gives up when the blockhash expires without a status', async () => {
    const r = await waitForConfirmation(rpc([null], 300), 'sig', 200, fast)
    expect(r).toEqual({ status: 'unconfirmed' })
  })
})
