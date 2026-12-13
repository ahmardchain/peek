// Plain-language wallet errors. Seeker Connect and the MWA fallback (src/wallet/mwa.ts) share these codes.
export function walletError(e: unknown): string {
  const code = (e as { code?: string })?.code
  if (code === 'request-declined' || code === 'authorization-declined' || code === 'cancelled') return 'You declined in the wallet. Nothing was sent.'
  if (code === 'no-wallet-found') return 'No Solana wallet found. Install one that supports Mobile Wallet Adapter, such as Phantom or Solflare.'
  return e instanceof Error ? e.message : 'The wallet returned an error.'
}
