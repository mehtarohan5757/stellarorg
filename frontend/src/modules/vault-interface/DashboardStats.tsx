'use client';

import React, { useState } from 'react';
import { VaultInfo } from '../../core/handlers/stellar';
import { VaultCard } from './VaultCard';
import { Columns, ArrowUpRight, ArrowDownLeft, RefreshCw } from 'lucide-react';

interface DashboardStatsProps {
  vaults: VaultInfo[];
  currentUserAddress: string;
  onWithdraw: (vaultId: number) => Promise<void>;
  onCancel: (vaultId: number) => Promise<void>;
  loadingWithdrawId: number | null;
  loadingCancelId: number | null;
  refreshing: boolean;
}

export const DashboardStats: React.FC<DashboardStatsProps> = ({
  vaults,
  currentUserAddress,
  onWithdraw,
  onCancel,
  loadingWithdrawId,
  loadingCancelId,
  refreshing,
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'sent' | 'received'>('all');

  const sentVaults = vaults.filter(v => v.depositor.toLowerCase() === currentUserAddress.toLowerCase());
  const receivedVaults = vaults.filter(v => v.beneficiary.toLowerCase() === currentUserAddress.toLowerCase());

  const filteredVaults = 
    activeTab === 'sent' 
      ? sentVaults 
      : activeTab === 'received' 
        ? receivedVaults 
        : vaults;

  return (
    <div className="space-y-6">
      {/* Tabs / Filtering */}
      <div className="flex bg-neutral-100 p-1 rounded-2xl max-w-md border border-neutral-200/40">
        <button
          onClick={() => setActiveTab('all')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 font-semibold rounded-xl text-xs tracking-wide transition-all ${
            activeTab === 'all' 
              ? 'bg-white text-neutral-900 shadow-sm' 
              : 'hover:text-neutral-900 text-neutral-500'
          }`}
        >
          <Columns size={12} />
          All ({vaults.length})
        </button>
        <button
          onClick={() => setActiveTab('sent')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 font-semibold rounded-xl text-xs tracking-wide transition-all ${
            activeTab === 'sent' 
              ? 'bg-white text-neutral-900 shadow-sm' 
              : 'hover:text-neutral-900 text-neutral-500'
          }`}
        >
          <ArrowUpRight size={12} />
          Sent ({sentVaults.length})
        </button>
        <button
          onClick={() => setActiveTab('received')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 font-semibold rounded-xl text-xs tracking-wide transition-all ${
            activeTab === 'received' 
              ? 'bg-white text-neutral-900 shadow-sm' 
              : 'hover:text-neutral-900 text-neutral-500'
          }`}
        >
          <ArrowDownLeft size={12} />
          Received ({receivedVaults.length})
        </button>
      </div>

      {/* Grid of Vaults */}
      {refreshing && vaults.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-neutral-200/80 rounded-2xl">
          <RefreshCw size={24} className="animate-spin text-neutral-300 mb-3" />
          <p className="text-xs uppercase tracking-widest text-neutral-400 font-semibold">
            Syncing vault state...
          </p>
        </div>
      ) : filteredVaults.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-neutral-200/85 rounded-2xl p-6 text-center shadow-sm">
          <p className="text-sm text-neutral-900 font-bold mb-1">
            No active vaults
          </p>
          <p className="text-xs text-neutral-400 max-w-xs leading-relaxed">
            {activeTab === 'all' 
              ? "You don't have any active vesting vaults. Initialize one above to get started!"
              : activeTab === 'sent'
                ? "You haven't initialized any vesting vaults yet."
                : "You aren't the beneficiary of any active vesting vaults yet."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredVaults.map((vault) => (
            <VaultCard
              key={vault.id}
              vault={vault}
              currentUserAddress={currentUserAddress}
              onWithdraw={onWithdraw}
              onCancel={onCancel}
              loadingWithdraw={loadingWithdrawId === vault.id}
              loadingCancel={loadingCancelId === vault.id}
            />
          ))}
        </div>
      )}
    </div>
  );
};
