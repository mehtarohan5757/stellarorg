'use client';

import React from 'react';
import { Wallet, LogOut, RefreshCw, PlusCircle, Coins } from 'lucide-react';

interface WalletConnectionProps {
  address: string;
  balance: number;
  connecting: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onRefreshBalance: () => void;
  onAddTokenToWallet: () => void;
  onMintTokens: () => void;
}

export const WalletConnection: React.FC<WalletConnectionProps> = ({
  address,
  balance,
  connecting,
  onConnect,
  onDisconnect,
  onRefreshBalance,
  onAddTokenToWallet,
  onMintTokens,
}) => {
  return (
    <header className="w-full bg-[#fcfcfc] border-b border-neutral-200/80 px-6 py-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Left Side: Brand Logo & Title */}
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-neutral-900 text-white rounded-xl shadow-sm">
            <Coins size={20} className="stroke-[1.5] text-indigo-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-neutral-900 leading-none">
              Stratos Vaults
            </h1>
            <p className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider mt-1">
              Stellar Soroban Asset Streams
            </p>
          </div>
        </div>

        {/* Right Side: Wallet Status & Operations */}
        <div className="flex flex-wrap items-center justify-center md:justify-end gap-3 w-full md:w-auto">
          {address ? (
            <>
              {/* Wallet Address Chip */}
              <div className="flex items-center gap-2 px-3 py-1.5 bg-neutral-50 border border-neutral-200/60 rounded-xl text-xs font-mono text-neutral-600 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="font-semibold text-neutral-800">
                  {address.slice(0, 6)}...{address.slice(-6)}
                </span>
              </div>

              {/* Balance Card */}
              <div className="flex items-center gap-2.5 px-3 py-1.5 bg-white border border-neutral-200/60 rounded-xl text-xs shadow-sm">
                <span className="text-neutral-400 font-medium">Balance:</span>
                <span className="text-neutral-900 font-bold text-sm tracking-tight">
                  {balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-indigo-600 font-bold text-[10px] tracking-wider uppercase">SVT</span>
                <button 
                  onClick={onRefreshBalance} 
                  className="p-1 text-neutral-400 hover:text-neutral-900 hover:bg-neutral-50 rounded-lg transition-colors"
                  title="Refresh balance"
                >
                  <RefreshCw size={12} className="stroke-[2]" />
                </button>
              </div>

              {/* Action Buttons */}
              <button
                onClick={onAddTokenToWallet}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-neutral-200 hover:border-neutral-300 bg-white text-neutral-700 hover:text-neutral-900 font-semibold rounded-xl text-xs transition-all shadow-sm hover:shadow"
              >
                <PlusCircle size={13} className="text-neutral-400" />
                Add SVT
              </button>

              <button
                onClick={onMintTokens}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100/80 text-indigo-700 font-semibold rounded-xl text-xs transition-all border border-indigo-100"
              >
                <Coins size={13} className="text-indigo-500" />
                Faucet
              </button>

              <button
                onClick={onDisconnect}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-neutral-200 hover:border-rose-200 bg-white text-neutral-500 hover:text-rose-600 hover:bg-rose-50 font-semibold rounded-xl text-xs transition-all shadow-sm"
              >
                <LogOut size={13} />
                Disconnect
              </button>
            </>
          ) : (
            <button
              onClick={onConnect}
              disabled={connecting}
              className="flex items-center gap-2 px-5 py-2.5 bg-neutral-900 hover:bg-neutral-800 disabled:bg-neutral-300 text-white font-semibold rounded-xl text-xs tracking-wide transition-all shadow-sm hover:shadow disabled:cursor-not-allowed"
            >
              {connecting ? (
                <>
                  <RefreshCw size={14} className="animate-spin text-neutral-400" />
                  Connecting Wallet...
                </>
              ) : (
                <>
                  <Wallet size={14} className="stroke-[2] text-indigo-400" />
                  Connect Wallet
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
