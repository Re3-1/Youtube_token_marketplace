import React from 'react'
import { Routes, Route, Link } from 'react-router-dom'
import WalletProvider from './solana/WalletProvider'
import Home from './pages/Home'
import Marketplace from './pages/Marketplace'
import ChannelDashboard from './pages/ChannelDashboard'

export default function App(){
  return (
    <WalletProvider>
      <div className="min-h-screen bg-slate-50">
        <header className="bg-white border-b p-4 flex justify-between items-center">
          <Link to="/" className="font-bold text-xl">Channel Token Marketplace</Link>
          <nav className="flex gap-4">
            <Link to="/marketplace" className="text-sm">Marketplace</Link>
            <Link to="/dashboard" className="text-sm">My Channel</Link>
          </nav>
        </header>

        <main className="p-6">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route path="/dashboard" element={<ChannelDashboard />} />
          </Routes>
        </main>
      </div>
    </WalletProvider>
  )
}
