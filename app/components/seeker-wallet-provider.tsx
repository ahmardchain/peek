import {
  DappIdentity,
  SeekerConnect,
  SeekerSignInPayload,
  SeekerSignInResult,
  StoredAuthorization,
} from '@solana-mobile/seeker-connect-react-native'
import {
  Address,
  appendTransactionMessageInstructions,
  compileTransaction,
  createTransactionMessage,
  getBase58Decoder,
  getTransactionEncoder,
  Instruction,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
} from '@solana/kit'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Client, createDefaultClient, SolanaCluster } from '@wallet-ui/react-native-kit'
import { createContext, PropsWithChildren, useContext, useEffect, useMemo } from 'react'
import { PeekEdge } from '@/modules/peek-edge'
import { forgetMwa, fromBase64, loadMwa, MwaAuthorization, toBase64, withMwa } from '@/src/wallet/mwa'

// Seeker Connect when the Seeker wallet is on the phone; standard Mobile Wallet Adapter otherwise
// (Phantom, Solflare and other MWA wallets on any Android phone). See src/wallet/mwa.ts.
type Authorization = StoredAuthorization | MwaAuthorization

export interface SeekerWalletAccount {
  address: Address
  label: string
}

export interface SeekerWalletContextValue {
  account?: SeekerWalletAccount
  chain: string
  client: Client
  connect: () => Promise<SeekerWalletAccount>
  disconnect: () => Promise<void>
  identity: DappIdentity
  sendTransactions: (instructions: Instruction[]) => Promise<string>
  // Passes already-built transaction bytes (e.g. from Jupiter) to the wallet unchanged: the wallet signs AND sends.
  signAndSendRaw: (transaction: Uint8Array) => Promise<string>
  signIn: (payload?: SeekerSignInPayload) => Promise<SeekerSignInResult>
  signMessages: (message: Uint8Array) => Promise<Uint8Array>
}

const SeekerWalletContext = createContext<SeekerWalletContextValue>({} as SeekerWalletContextValue)

export function useSeekerWallet() {
  return useContext(SeekerWalletContext)
}

export function SeekerWalletProvider({
  children,
  cluster,
  identity,
}: PropsWithChildren<{ cluster: SolanaCluster; identity: DappIdentity }>) {
  const chain = cluster.id
  const queryClient = useQueryClient()
  const queryKey = useMemo(() => ['seeker-authorization', chain], [chain])
  const { data: authorization } = useQuery({
    queryKey,
    queryFn: async () => {
      await SeekerConnect.configure({ chain, identity })
      const restored = await SeekerConnect.restore()
      if (restored?.chain === chain) return restored as Authorization
      return (await loadMwa(chain)) as Authorization | null
    },
  })
  const client = useMemo(() => createDefaultClient(cluster), [cluster])

  // Give the edge panel the connected wallet's public address for its portfolio section.
  // undefined means the stored authorization is still loading; wait rather than clear it.
  const connectedAddress = authorization === undefined ? undefined : (toAccount(authorization)?.address ?? null)
  useEffect(() => {
    if (connectedAddress !== undefined) PeekEdge.setWallet(connectedAddress)
  }, [connectedAddress])

  const value = useMemo<SeekerWalletContextValue>(() => {
    const account = toAccount(authorization)

    async function seeker() {
      await SeekerConnect.configure({ chain, identity })
      return SeekerConnect
    }

    const viaMwa = isMwa(authorization)

    // Use Seeker Connect only when it would reach the Seeker wallet.
    async function seekerAvailable() {
      return (await (await seeker()).walletAvailability()) === 'certified'
    }

    async function mwa<T>(fn: Parameters<typeof withMwa<T>>[2]) {
      const { result, auth } = await withMwa(chain, identity, fn)
      await setAuthorization(auth)
      return result
    }

    async function setAuthorization(next: Authorization | null) {
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData(queryKey, next)
    }

    function connected() {
      if (!account) throw new Error('Connect a wallet first')
      return account
    }

    return {
      account,
      chain,
      client,
      async connect() {
        if (!viaMwa && (await seekerAvailable())) {
          const next = await (await seeker()).connect()
          await setAuthorization(next)
          return toAccount(next)!
        }
        const auth = await mwa(async (_wallet, a) => a)
        return toAccount(auth)!
      },
      async disconnect() {
        // Forgets the authorization without launching the wallet.
        if (viaMwa) await forgetMwa()
        else await (await seeker()).disconnect()
        await setAuthorization(null)
      },
      identity,
      async sendTransactions(instructions) {
        const { address } = connected()
        const { value: latestBlockhash } = await client.rpc.getLatestBlockhash().send()
        const transaction = pipe(
          createTransactionMessage({ version: 0 }),
          (message) => setTransactionMessageFeePayer(address, message),
          (message) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, message),
          (message) => appendTransactionMessageInstructions(instructions, message),
          compileTransaction,
        )
        const payload = new Uint8Array(getTransactionEncoder().encode(transaction))
        return signAndSend(payload)
      },
      async signAndSendRaw(transaction) {
        connected()
        return signAndSend(transaction)
      },
      async signIn(payload) {
        if (viaMwa || !(await seekerAvailable())) throw new Error('Sign-In With Solana needs the Seeker wallet. Peek signs in with signMessages instead.')
        const client = await seeker()
        const result = await client.signIn(payload)
        await setAuthorization(await client.restore())
        return result
      },
      async signMessages(message) {
        const { address } = connected()
        if (viaMwa) {
          return mwa(async (wallet, auth) => {
            const account = auth.accounts.find((a) => a.address === address) ?? auth.accounts[0]
            const { signed_payloads } = await wallet.signMessages({ addresses: [account.addressBase64], payloads: [toBase64(message)] })
            return fromBase64(signed_payloads[0])
          })
        }
        const [signed] = await (await seeker()).signMessages([address], [message])
        return signed
      },
    }

    async function signAndSend(payload: Uint8Array): Promise<string> {
      if (viaMwa) {
        return mwa(async (wallet) => {
          const { signatures } = await wallet.signAndSendTransactions({ payloads: [toBase64(payload)] })
          return getBase58Decoder().decode(fromBase64(signatures[0]))
        })
      }
      const [signature] = await (await seeker()).signAndSendTransactions([payload])
      return getBase58Decoder().decode(signature)
    }
  }, [authorization, chain, client, identity, queryClient, queryKey])

  return <SeekerWalletContext.Provider value={value}>{children}</SeekerWalletContext.Provider>
}

function isMwa(authorization: Authorization | null | undefined): authorization is MwaAuthorization {
  return (authorization as MwaAuthorization | null | undefined)?.via === 'mwa'
}

function toAccount(authorization: Authorization | null | undefined): SeekerWalletAccount | undefined {
  const account = authorization?.accounts[0]
  return account ? { address: account.address as Address, label: account.label ?? account.address } : undefined
}
