import React, { useMemo } from 'react'
import { Connection } from '@solana/web3.js'
import {
  WalletProvider as AdapterProvider,
  ConnectionProvider,
} from '@solana/wallet-adapter-react'
import { PhantomWalletAdapter } from '@solana/wallet-adapter-wallets'
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui'

// Default styles for wallet-adapter UI
require('@solana/wallet-adapter-react-ui/styles.css')

const ENDPOINT = 'https://api.devnet.solana.com'

export const connection = new Connection(ENDPOINT, 'confirmed')

export default function WalletProvider({ children }) {
  const wallets = useMemo(() => [new PhantomWalletAdapter()], [])
  return (
    <ConnectionProvider endpoint={ENDPOINT}>
      <AdapterProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </AdapterProvider>
    </ConnectionProvider>
  )
}
