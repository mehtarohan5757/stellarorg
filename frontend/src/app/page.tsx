'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { WalletConnection } from '../modules/vault-interface/WalletConnection';
import { CreateVaultForm } from '../modules/vault-interface/CreateVaultForm';
import { DashboardStats } from '../modules/vault-interface/DashboardStats';
import { ActivityLog, ActivityEvent } from '../modules/vault-interface/ActivityLog';
import {
  connectWallet,
  getTokenBalance,
  listVaultsFor,
  getVaultDetails,
  openVault,
  releaseFromVault,
  terminateVault,
  VaultInfo,
  registerAssetInWallet,
  mintAsset,
} from '../core/handlers/stellar';
import { ShieldCheck, Coins } from 'lucide-react';

export default function Home() {
  const [address, setAddress] = useState('');
  const [balance, setBalance] = useState(0);
  const [vaults, setVaults] = useState<VaultInfo[]>([]);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  
  const [connecting, setConnecting] = useState(false);
  const [creatingVault, setCreatingVault] = useState(false);
  const [loadingReleaseId, setLoadingReleaseId] = useState<number | null>(null);
  const [loadingTerminateId, setLoadingTerminateId] = useState<number | null>(null);
  
  const [errorNotice, setErrorNotice] = useState<{ message: string; type: 'error' | 'info' | 'warning' } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Parse error messages into user-friendly notices
  const parseError = (err: unknown) => {
    let msg = '';
    if (err instanceof Error) {
      msg = err.message;
    } else if (err && typeof err === 'object') {
      if ('message' in err && typeof (err as Record<string, unknown>).message === 'string') {
        msg = (err as Record<string, unknown>).message as string;
      } else {
        try {
          msg = JSON.stringify(err);
        } catch {
          msg = String(err);
        }
      }
    } else {
      msg = String(err);
    }

    if (!msg || msg === '{}' || msg === '[object Object]') {
      msg = 'An unknown wallet or network error occurred.';
    }

    console.error('Captured Error:', msg);

    if (msg.toLowerCase().includes('freighter') && msg.toLowerCase().includes('not found') || msg.toLowerCase().includes('wallet not found')) {
      return {
        message: 'Freighter extension not found. Please install Freighter from freighter.app to connect.',
        type: 'warning' as const,
      };
    }
    if (msg.toLowerCase().includes('user reject') || msg.toLowerCase().includes('cancel') || msg.toLowerCase().includes('declined') || msg.toLowerCase().includes('closed')) {
      return {
        message: 'Signature request cancelled. No changes were made.',
        type: 'info' as const,
      };
    }
    if (msg.toLowerCase().includes('insufficient') || msg.toLowerCase().includes('balance')) {
      return {
        message: 'Insufficient balance to complete the transaction.',
        type: 'error' as const,
      };
    }
    return {
      message: msg || 'Transaction failed. Please try again.',
      type: 'error' as const,
    };
  };

  const loadBlockchainData = useCallback(async (userAddress: string) => {
    if (!userAddress) return;
    setRefreshing(true);
    setErrorNotice(null);
    try {
      // Get balance
      const tokenBal = await getTokenBalance(userAddress);
      setBalance(tokenBal);

      // Get vaults list
      const vaultIds = await listVaultsFor(userAddress);
      
      const vaultList: VaultInfo[] = [];
      for (const id of vaultIds) {
        const details = await getVaultDetails(id);
        if (details) {
          vaultList.push(details);
        }
      }
      setVaults(vaultList);
    } catch (err) {
      setErrorNotice(parseError(err));
    } finally {
      setRefreshing(false);
    }
  }, []);

  const handleConnect = async () => {
    setConnecting(true);
    setErrorNotice(null);
    try {
      const walletAddr = await connectWallet();
      setAddress(walletAddr);
      await loadBlockchainData(walletAddr);
    } catch (err) {
      setErrorNotice(parseError(err));
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = () => {
    setAddress('');
    setBalance(0);
    setVaults([]);
    setErrorNotice({
      message: 'Wallet disconnected successfully.',
      type: 'info',
    });
  };

  const handleAddToken = async () => {
    setErrorNotice(null);
    try {
      setErrorNotice({
        message: 'Requesting to register SVT asset in Freighter...',
        type: 'info',
      });
      await registerAssetInWallet();
      setErrorNotice({
        message: 'SVT token successfully added/verified in your Freighter wallet!',
        type: 'info',
      });
    } catch (err) {
      setErrorNotice(parseError(err));
    }
  };

  const handleMintTokens = async () => {
    if (!address) return;
    setErrorNotice(null);
    try {
      setErrorNotice({
        message: 'Minting 1000 SVT from the faucet... Please wait.',
        type: 'info',
      });
      const txHash = await mintAsset(address, 1000);
      setErrorNotice({
        message: `Successfully minted 1000 SVT to your wallet! Hash: ${txHash.slice(0, 16)}...`,
        type: 'info',
      });
      await loadBlockchainData(address);
    } catch (err) {
      setErrorNotice(parseError(err));
    }
  };

  const handleCreateVault = async (recipient: string, amount: number, duration: number) => {
    setCreatingVault(true);
    setErrorNotice(null);
    try {
      const txHash = await openVault(address, recipient, amount, duration);
      
      const newEvent: ActivityEvent = {
        id: Math.random().toString(),
        type: 'created',
        vaultId: vaults.length + 1, // temporary mock ID calculation for feed
        amount,
        timestamp: Math.floor(Date.now() / 1000),
        txHash,
      };
      setEvents(prev => [newEvent, ...prev]);

      setErrorNotice({
        message: `Vesting vault of ${amount} SVT opened successfully! Hash: ${txHash.slice(0, 16)}...`,
        type: 'info',
      });

      await loadBlockchainData(address);
    } catch (err) {
      setErrorNotice(parseError(err));
    } finally {
      setCreatingVault(false);
    }
  };

  const handleWithdraw = async (vaultId: number) => {
    setLoadingReleaseId(vaultId);
    setErrorNotice(null);
    try {
      const txHash = await releaseFromVault(address, vaultId);

      const targetVault = vaults.find(v => v.id === vaultId);
      const amountReleased = targetVault ? (targetVault.principal - targetVault.withdrawnAmount) : 0; // estimation

      const newEvent: ActivityEvent = {
        id: Math.random().toString(),
        type: 'withdrawn',
        vaultId,
        amount: amountReleased,
        timestamp: Math.floor(Date.now() / 1000),
        txHash,
      };
      setEvents(prev => [newEvent, ...prev]);

      setErrorNotice({
        message: `Matured SVT tokens released successfully! Hash: ${txHash.slice(0, 16)}...`,
        type: 'info',
      });

      await loadBlockchainData(address);
    } catch (err) {
      setErrorNotice(parseError(err));
    } finally {
      setLoadingReleaseId(null);
    }
  };

  const handleCancel = async (vaultId: number) => {
    setLoadingTerminateId(vaultId);
    setErrorNotice(null);
    try {
      const txHash = await terminateVault(address, vaultId);

      const newEvent: ActivityEvent = {
        id: Math.random().toString(),
        type: 'cancelled',
        vaultId,
        amount: 0, // remainder returned
        timestamp: Math.floor(Date.now() / 1000),
        txHash,
      };
      setEvents(prev => [newEvent, ...prev]);

      setErrorNotice({
        message: `Vesting vault terminated successfully. Remaining unvested funds returned to depositor. Hash: ${txHash.slice(0, 16)}...`,
        type: 'info',
      });

      await loadBlockchainData(address);
    } catch (err) {
      setErrorNotice(parseError(err));
    } finally {
      setLoadingTerminateId(null);
    }
  };

  // Poll blockchain data every 8 seconds when connected
  useEffect(() => {
    if (!address) return;
    const interval = setInterval(() => {
      loadBlockchainData(address);
    }, 8000);
    return () => clearInterval(interval);
  }, [address, loadBlockchainData]);

  return (
    <main className="min-h-screen bg-[#fafafa] text-neutral-800 pb-16">
      {/* Top Banner Wallet Panel */}
      <WalletConnection
        address={address}
        balance={balance}
        connecting={connecting}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
        onRefreshBalance={() => loadBlockchainData(address)}
        onAddTokenToWallet={handleAddToken}
        onMintTokens={handleMintTokens}
      />

      {/* Main content grid */}
      <div className="max-w-7xl mx-auto px-6 mt-8 space-y-8">
        {/* User feedback / alerts panel */}
        {errorNotice && (
          <div 
            className={`p-4 border rounded-xl font-mono text-[11px] flex items-center justify-between shadow-[0_1px_2px_rgba(0,0,0,0.02)] ${
              errorNotice.type === 'error'
                ? 'bg-rose-50/50 border-rose-100 text-rose-800'
                : errorNotice.type === 'warning'
                  ? 'bg-amber-50/50 border-amber-200 text-amber-800'
                  : 'bg-emerald-50/50 border-emerald-150 text-emerald-800'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="font-bold">[{errorNotice.type.toUpperCase()}]</span>
              <span>{errorNotice.message}</span>
            </div>
            <button 
              onClick={() => setErrorNotice(null)} 
              className="font-bold hover:underline font-mono text-[10px] uppercase ml-4 text-neutral-600 hover:text-neutral-900 border border-neutral-200 rounded-lg px-2 py-1 bg-white shadow-sm"
            >
              Dismiss
            </button>
          </div>
        )}

        {address ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            {/* Left panels: forms & logs */}
            <div className="lg:col-span-1 space-y-8">
              <CreateVaultForm
                balance={balance}
                onSubmit={handleCreateVault}
                loading={creatingVault}
              />

              <ActivityLog events={events} />
            </div>

            {/* Right panel: Active vaults board */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between border-b border-neutral-200 pb-3 mb-4">
                <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900 flex items-center gap-2">
                  <ShieldCheck size={16} className="text-indigo-600" />
                  Active Vesting Vaults
                </h2>
                {refreshing && (
                  <span className="font-mono text-[9px] text-neutral-400 uppercase tracking-widest animate-pulse">
                    Syncing...
                  </span>
                )}
              </div>

              <DashboardStats
                vaults={vaults}
                currentUserAddress={address}
                onWithdraw={handleWithdraw}
                onCancel={handleCancel}
                loadingWithdrawId={loadingReleaseId}
                loadingCancelId={loadingTerminateId}
                refreshing={refreshing}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 border border-neutral-200 bg-white rounded-2xl max-w-xl mx-auto text-center p-8 shadow-sm">
            <div className="w-12 h-12 bg-indigo-50 text-indigo-600 flex items-center justify-center rounded-xl mb-6">
              <Coins size={24} className="stroke-[1.5]" />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-neutral-900 mb-2">
              Connect to Manage Vaults
            </h2>
            <p className="text-xs text-neutral-400 max-w-xs mb-8 leading-relaxed">
              Connect your Freighter wallet to initialize capital streams, monitor real-time vesting, and release matured tokens.
            </p>
            <button
              onClick={handleConnect}
              disabled={connecting}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-neutral-900 hover:bg-neutral-800 disabled:bg-neutral-300 text-white font-semibold rounded-xl text-xs tracking-wide transition-all shadow-sm hover:shadow disabled:cursor-not-allowed"
            >
              {connecting ? 'Initializing connection...' : 'Unlock Stratos Vaults'}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
