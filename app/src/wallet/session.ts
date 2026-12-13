// Sign-in (one signMessages over MWA, verified on-device) and the wallet profile (Genesis Token, .skr name).
import { useQuery } from '@tanstack/react-query'
import { getPublicKeyFromAddress, signatureBytes, verifySignature, type Address } from '@solana/kit'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { api } from '@/src/api/client'

export function signInMessage(address: string, nonce: string, issuedAt: string): string {
  return [
    'Sign in to Peek',
    '',
    'This proves you control this wallet. It costs nothing and sends no transaction.',
    '',
    `Wallet: ${address}`,
    `Nonce: ${nonce}`,
    `Issued at: ${issuedAt}`,
  ].join('\n')
}

// MWA wallets return either the 64-byte signature or the message with the signature appended.
export function extractSignature(signed: Uint8Array, message: Uint8Array): Uint8Array {
  if (signed.length === 64) return signed
  if (signed.length === message.length + 64) return signed.slice(message.length)
  throw new Error(`Unexpected signed payload length ${signed.length}`)
}

export function useSignIn() {
  const wallet = useSeekerWallet()
  return async (): Promise<{ address: string; verified: boolean }> => {
    const account = wallet.account ?? (await wallet.connect())
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('')
    const message = new TextEncoder().encode(signInMessage(account.address, nonce, new Date().toISOString()))
    const signed = await wallet.signMessages(message)
    const signature = extractSignature(signed, message)
    let verified = false
    try {
      const key = await getPublicKeyFromAddress(account.address as Address)
      verified = await verifySignature(key, signatureBytes(signature), message)
    } catch {
      verified = false
    }
    if (!verified) throw new Error('The wallet signature did not verify.')
    return { address: account.address, verified }
  }
}

export function useWalletProfile(address?: string) {
  return useQuery({
    queryKey: ['wallet-profile', address],
    queryFn: () => api.wallet(address!),
    enabled: !!address,
    staleTime: 5 * 60_000,
    retry: 1,
  })
}
