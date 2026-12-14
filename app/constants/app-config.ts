import { DappIdentity } from '@solana-mobile/seeker-connect-react-native'
import { createSolanaMainnet, SolanaCluster } from '@wallet-ui/react-native-kit'

const API_URL = (process.env.EXPO_PUBLIC_PEEK_API_URL ?? '').replace(/\/$/, '')

export class AppConfig {
  static apiUrl = API_URL
  // Wallets show this site and its icon on the consent screen. The icon path is relative to the URI.
  static identity: DappIdentity = {
    name: 'Peek',
    uri: process.env.EXPO_PUBLIC_DAPP_URI ?? 'https://trypeek.site',
    icon: 'assets/icon.png',
  }
  // Mainnet only. RPC goes through the Peek API's allow-listed /rpc route, so no RPC key ships in the app.
  static networks: SolanaCluster[] = [createSolanaMainnet({ url: `${API_URL}/rpc` })]
}

// Verified 2026-12-13 against docs.solanamobile.com/solana-mobile-stack/skr and CoinGecko /coins/seeker.
export const SKR_MINT = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
export const SOL_MINT = 'So11111111111111111111111111111111111111112'
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
