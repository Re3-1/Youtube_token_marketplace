import React, { useCallback, useState } from 'react'
import { useWallet } from '@solana/wallet-adapter-react'
import { Keypair } from '@solana/web3.js'
import { getProgram } from '../solana/anchorClient'
import * as anchor from '@project-serum/anchor'

export default function Home(){
  const wallet = useWallet()
  const [status, setStatus] = useState(null)

  const handleCreateChannel = useCallback(async () => {
    if (!wallet.publicKey || !wallet.signTransaction) return setStatus('Connect wallet first')
    setStatus('Creating channel...')
    try{
      const program = getProgram(wallet)
      const channelKeypair = Keypair.generate()
      const mintKeypair = Keypair.generate()

      await program.methods.createChannel('UC_WEB_CLIENT', 250, 0, new anchor.BN(1000))
        .accounts({
          channel: channelKeypair.publicKey,
          mint: mintKeypair.publicKey,
          mintAuthority: wallet.publicKey,
          authority: wallet.publicKey,
          systemProgram: anchor.web3.SystemProgram.programId,
          tokenProgram: anchor.web3.TOKEN_PROGRAM_ID,
          rent: anchor.web3.SYSVAR_RENT_PUBKEY,
        })
        .signers([channelKeypair, mintKeypair])
        .rpc()

      setStatus('Channel created — please refresh')
    }catch(e){
      setStatus('Error: ' + (e.message ?? e.toString()))
    }
  }, [wallet])

  return (
    <div className="max-w-3xl mx-auto">
      <div className="card p-6 bg-white rounded shadow">
        <h2 className="text-xl font-semibold mb-2">Create Channel (demo)</h2>
        <p className="text-sm text-slate-600 mb-4">Creates a channel on-chain and a dedicated SPL token mint.</p>
        <div className="flex gap-2">
          <button className="px-4 py-2 bg-blue-600 text-white rounded" onClick={handleCreateChannel}>Create Channel</button>
          <div className="flex-1 text-sm text-gray-600">{status}</div>
        </div>
      </div>
    </div>
  )
}
