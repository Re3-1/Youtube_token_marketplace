import React, { useEffect, useState } from 'react'
import { useWallet } from '@solana/wallet-adapter-react'

export default function ChannelDashboard(){
  const wallet = useWallet()
  const [channels, setChannels] = useState([])

  useEffect(() => {
    setChannels([])
  }, [])

  return (
    <div className="max-w-4xl mx-auto">
      <h2 className="text-xl font-semibold mb-4">Channel Dashboard</h2>
      <div className="bg-white p-4 rounded shadow">
        <p className="text-sm text-slate-600">This page will show the channels you own.</p>
        <div className="mt-4 space-y-4">
          {channels.length === 0 ? (
            <div className="p-4 border rounded text-sm text-slate-500">No channels found (demo).</div>
          ) : channels.map((c, i) => (
            <div key={i} className="p-3 border rounded">{JSON.stringify(c)}</div>
          ))}
        </div>
      </div>
    </div>
  )
}
