import * as anchor from '@project-serum/anchor'
import { PublicKey } from '@solana/web3.js'
import idl from '../idl/channel.json' // copy generated IDL here

// Replace with your deployed program id (from Anchor.toml after deploy)
export const PROGRAM_ID = new PublicKey('CHANNEL1111111111111111111111111111111111111')

export function getProvider(wallet) {
  const connection = new anchor.web3.Connection('https://api.devnet.solana.com')
  const provider = new anchor.AnchorProvider(connection, wallet, anchor.AnchorProvider.defaultOptions())
  return provider
}

export function getProgram(wallet) {
  const provider = getProvider(wallet)
  return new anchor.Program(idl, PROGRAM_ID, provider)
}
