import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PropsWithChildren } from 'react'
import { SeekerWalletProvider } from '@/components/seeker-wallet-provider'
import { AppConfig } from '@/constants/app-config'

const queryClient = new QueryClient()

// Peek is mainnet only: one cluster, no network picker.
export function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <SeekerWalletProvider cluster={AppConfig.networks[0]} identity={AppConfig.identity}>
        {children}
      </SeekerWalletProvider>
    </QueryClientProvider>
  )
}
