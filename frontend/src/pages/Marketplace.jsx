import React, { useEffect, useState } from 'react'
import { useWallet } from '@solana/wallet-adapter-react'
import { getProgram } from '../solana/anchorClient'

export default function Marketplace(){
  const wallet = useWallet()
  const [listings, setListings] = useState([])

  useEffect(() => {
    setListings([])
  }, [])

  return (
    <div className="max-w-4xl mx-auto">
      <h2 className="text-xl font-semibold mb-4">Marketplace</h2>
      <div className="grid grid-cols-1 gap-4">
        {listings.length === 0 ? (
          <div className="p-6 bg-white rounded shadow">No listings found (demo).</div>
        ) : listings.map((l, i) => (
          <div key={i} className="p-4 bg-white rounded shadow">{JSON.stringify(l)}</div>
        ))}
      </div>
    </div>
  )
}
