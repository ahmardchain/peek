export interface Env {
  COINGECKO_API_KEY: string
  // "pro" for Analyst plan and above (pro-api.coingecko.com), "demo" otherwise.
  COINGECKO_PLAN?: string
  JUPITER_API_KEY: string
  // Mainnet RPC used for simulation, the Genesis Token check, .skr names and the allow-listed /rpc proxy.
  SOLANA_RPC_URL: string
}

// Vercel exposes project environment variables on process.env.
export function envFromProcess(): Env {
  return {
    COINGECKO_API_KEY: process.env.COINGECKO_API_KEY ?? '',
    COINGECKO_PLAN: process.env.COINGECKO_PLAN ?? 'demo',
    JUPITER_API_KEY: process.env.JUPITER_API_KEY ?? '',
    SOLANA_RPC_URL: process.env.SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com',
  }
}
