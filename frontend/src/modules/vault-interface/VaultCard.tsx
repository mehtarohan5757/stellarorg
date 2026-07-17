'use client';

import React, { useEffect, useState } from 'react';
import { ArrowUpRight, ArrowDownLeft, Power, ShieldAlert, Sparkles } from 'lucide-react';
import { VaultInfo } from '../../core/handlers/stellar';

interface VaultCardProps {
  vault: VaultInfo;
  currentUserAddress: string;
  onWithdraw: (vaultId: number) => Promise<void>;
  onCancel: (vaultId: number) => Promise<void>;
  loadingWithdraw: boolean;
  loadingCancel: boolean;
}

export const VaultCard: React.FC<VaultCardProps> = ({
  vault,
  currentUserAddress,
  onWithdraw,
  onCancel,
  loadingWithdraw,
  loadingCancel,
}) => {
  const isDepositor = currentUserAddress.toLowerCase() === vault.depositor.toLowerCase();
  const isBeneficiary = currentUserAddress.toLowerCase() === vault.beneficiary.toLowerCase();

  const [liveMatured, setLiveMatured] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const updateTicker = () => {
      const now = Math.floor(Date.now() / 1000);
      const elapsed = Math.max(0, now - vault.startTime);
      
      let matured = 0;
      if (elapsed >= vault.duration) {
        matured = vault.principal;
      } else {
        matured = (vault.principal * elapsed) / vault.duration;
      }
      
      setLiveMatured(matured);
      setProgress(Math.min(100, (elapsed / vault.duration) * 100));
    };

    updateTicker();
    const interval = setInterval(updateTicker, 50); // High-frequency polling for smooth real-time increments

    return () => clearInterval(interval);
  }, [vault]);

  const withdrawable = Math.max(0, liveMatured - vault.withdrawnAmount);
  const isFullyVested = progress >= 100;
  const isCompleted = vault.withdrawnAmount >= vault.principal;

  return (
    <div className="bg-white border border-neutral-200/80 rounded-2xl shadow-[0_4px_12px_rgba(0,0,0,0.02)] hover:shadow-[0_8px_20px_rgba(0,0,0,0.04)] transition-all flex flex-col justify-between h-full overflow-hidden">
      {/* Card Header */}
      <div className="px-5 py-4 border-b border-neutral-100 bg-neutral-50/40 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 bg-neutral-900 text-white font-mono text-[9px] font-bold rounded-md uppercase tracking-wider">
            ID: #{vault.id}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
            {isDepositor ? 'Outgoing Stream' : isBeneficiary ? 'Incoming Stream' : 'Asset Vault'}
          </span>
        </div>
        <div>
          {isDepositor ? (
            <ArrowUpRight size={14} className="text-neutral-500" />
          ) : (
            <ArrowDownLeft size={14} className="text-emerald-500" />
          )}
        </div>
      </div>

      {/* Main Body */}
      <div className="p-5 space-y-5 flex-grow">
        {/* Addresses Box */}
        <div className="space-y-2 bg-neutral-50/50 p-3 border border-neutral-100 rounded-xl font-mono text-[10px] text-neutral-500 shadow-inner">
          <div className="flex justify-between items-center">
            <span className="font-semibold uppercase text-neutral-400">Depositor:</span>
            <span className="text-neutral-800 font-medium">
              {vault.depositor.slice(0, 6)}...{vault.depositor.slice(-6)}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="font-semibold uppercase text-neutral-400">Beneficiary:</span>
            <span className="text-neutral-800 font-medium">
              {vault.beneficiary.slice(0, 6)}...{vault.beneficiary.slice(-6)}
            </span>
          </div>
        </div>

        {/* Hero Vesting Ticker */}
        <div className="text-center py-2 relative overflow-hidden bg-gradient-to-b from-indigo-50/10 to-transparent rounded-xl border border-dashed border-indigo-100/40 p-4">
          <div className="absolute top-1.5 right-1.5 text-indigo-400/40 animate-pulse">
            <Sparkles size={12} />
          </div>
          <p className="text-[9px] font-bold uppercase tracking-widest text-neutral-400 mb-1">
            Matured Balance (Realtime)
          </p>
          <div className="flex items-baseline justify-center gap-1 font-mono">
            <span className="text-2xl font-bold tabular-nums text-neutral-900 tracking-tight">
              {liveMatured.toFixed(6)}
            </span>
            <span className="text-[10px] font-bold text-neutral-400">/ {vault.principal.toFixed(0)} SVT</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between font-mono text-[10px] font-semibold">
            <span className="text-neutral-400 uppercase tracking-wide">Progress</span>
            <span className="text-neutral-800 font-bold">{progress.toFixed(1)}%</span>
          </div>
          <div className="w-full h-1.5 bg-neutral-100 rounded-full overflow-hidden">
            <div 
              className="h-full bg-indigo-600 rounded-full transition-all duration-75 ease-out" 
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        </div>

        {/* Withdrawal details */}
        <div className="p-3 bg-indigo-50/30 border border-indigo-100/20 rounded-xl font-mono text-[11px] space-y-1.5 text-neutral-600">
          <div className="flex justify-between">
            <span className="text-neutral-400 font-medium">Claimed So Far:</span>
            <span className="font-bold text-neutral-800">{vault.withdrawnAmount.toFixed(2)} SVT</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-400 font-medium">Claimable Now:</span>
            <span className="font-bold text-indigo-600">{withdrawable.toFixed(4)} SVT</span>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="px-5 py-4 border-t border-neutral-100 bg-neutral-50/40 flex gap-3">
        {isBeneficiary ? (
          <button
            onClick={() => onWithdraw(vault.id)}
            disabled={loadingWithdraw || withdrawable <= 0 || isCompleted}
            className="flex-grow flex items-center justify-center gap-1.5 py-2 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-neutral-200 text-white font-semibold rounded-xl text-xs tracking-wide transition-all shadow-sm disabled:cursor-not-allowed"
          >
            {loadingWithdraw ? 'Claiming...' : isCompleted ? 'Completed' : `Claim ${withdrawable.toFixed(2)} SVT`}
          </button>
        ) : (
          <div className="flex-grow flex items-center justify-center gap-1.5 py-2 px-4 border border-dashed border-neutral-200 bg-neutral-50/50 font-mono text-[10px] text-neutral-400 font-bold uppercase rounded-xl">
            <ShieldAlert size={12} className="text-neutral-300" />
            Beneficiary Only
          </div>
        )}

        {isDepositor && !isFullyVested && !isCompleted && (
          <button
            onClick={() => onCancel(vault.id)}
            disabled={loadingCancel}
            title="Terminate Vault"
            className="p-2 border border-rose-100 bg-rose-50 hover:bg-rose-100 hover:text-rose-700 text-rose-600 rounded-xl transition-all shadow-sm"
          >
            <Power size={14} className="stroke-[2]" />
          </button>
        )}
      </div>
    </div>
  );
};
