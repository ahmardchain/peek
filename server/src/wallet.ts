import { getPrimarySkrDomain, getSkrDomains } from '@solana-mobile/skr-domain'
import { hasSeekerGenesisToken } from '@solana-mobile/skr-genesis-token'
import { address, createSolanaRpc } from '@solana/kit'
import type { Env } from './env'

export interface WalletProfile {
  address: string
  seekerGenesisToken: boolean | null
  skrName: string | null
  // true when the name is the user's chosen primary name; a name from getSkrDomains is not proof of identity.
  skrNameIsPrimary: boolean
}

export async function walletProfile(env: Env, wallet: string): Promise<WalletProfile> {
  const rpc = createSolanaRpc(env.SOLANA_RPC_URL)
  const owner = address(wallet)
  const [sgt, primary] = await Promise.allSettled([hasSeekerGenesisToken(rpc, owner), getPrimarySkrDomain(rpc, owner)])
  let skrName = primary.status === 'fulfilled' ? primary.value : null
  const skrNameIsPrimary = !!skrName
  if (!skrName) {
    try {
      skrName = (await getSkrDomains(rpc, owner))[0] ?? null
    } catch {
      skrName = null
    }
  }
  return {
    address: wallet,
    seekerGenesisToken: sgt.status === 'fulfilled' ? sgt.value : null,
    skrName,
    skrNameIsPrimary,
  }
}
