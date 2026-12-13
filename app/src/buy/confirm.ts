// Waits for a sent transaction with getSignatureStatuses until it is confirmed, fails, or its blockhash expires.

export type ConfirmOutcome = { status: 'confirmed' } | { status: 'failed'; error: string } | { status: 'unconfirmed' }

export interface ConfirmRpc {
  getSignatureStatuses(signatures: string[]): Promise<({ confirmationStatus?: string | null; err?: unknown } | null)[]>
  getBlockHeight(): Promise<number>
}

export async function waitForConfirmation(
  rpc: ConfirmRpc,
  signature: string,
  lastValidBlockHeight: number,
  { intervalMs = 1500, timeoutMs = 90_000, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms)) } = {},
): Promise<ConfirmOutcome> {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    try {
      const [status] = await rpc.getSignatureStatuses([signature])
      if (status?.err) return { status: 'failed', error: JSON.stringify(status.err) }
      if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return { status: 'confirmed' }
      if (!status && (await rpc.getBlockHeight()) > lastValidBlockHeight) return { status: 'unconfirmed' }
    } catch {
      // Transient RPC errors: keep polling until the timeout.
    }
    await sleep(intervalMs)
  }
  return { status: 'unconfirmed' }
}
