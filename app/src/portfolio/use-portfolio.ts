import { useQuery } from '@tanstack/react-query'
import { api } from '@/src/api/client'

// The connected wallet's portfolio from the Peek API. The server caches it for 60s, so refresh no faster.
export function usePortfolio(address: string | undefined) {
  return useQuery({
    queryKey: ['portfolio', address],
    queryFn: () => api.portfolio(address!),
    enabled: !!address,
    refetchInterval: 60_000,
  })
}
