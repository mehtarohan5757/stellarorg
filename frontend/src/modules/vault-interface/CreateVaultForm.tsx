'use client';

import React, { useState } from 'react';
import { Send, Clock, DollarSign, User, RefreshCw } from 'lucide-react';
import { StrKey } from '@stellar/stellar-sdk';

interface CreateVaultFormProps {
  balance: number;
  onSubmit: (recipient: string, amount: number, duration: number) => Promise<void>;
  loading: boolean;
}

export const CreateVaultForm: React.FC<CreateVaultFormProps> = ({
  balance,
  onSubmit,
  loading,
}) => {
  const [beneficiary, setBeneficiary] = useState('');
  const [amount, setAmount] = useState('');
  const [duration, setDuration] = useState('120'); // Default 120 seconds for fast demo
  const [error, setError] = useState('');

  const ratePerSecond = 
    amount && duration && Number(duration) > 0 
      ? (Number(amount) / Number(duration)).toFixed(4)
      : '0.0000';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validations
    if (!beneficiary) {
      setError('Beneficiary address is required.');
      return;
    }
    
    // Validate Stellar public key format
    if (!StrKey.isValidEd25519PublicKey(beneficiary) && !beneficiary.startsWith('C')) {
      setError('Invalid beneficiary Stellar address (must start with G or C).');
      return;
    }

    const numAmount = Number(amount);
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      setError('Principal amount must be positive.');
      return;
    }

    if (numAmount > balance) {
      setError(`Insufficient SVT balance. You have ${balance} SVT.`);
      return;
    }

    const numDuration = Number(duration);
    if (!duration || isNaN(numDuration) || numDuration <= 0) {
      setError('Duration must be greater than 0.');
      return;
    }

    try {
      await onSubmit(beneficiary, numAmount, numDuration);
      setBeneficiary('');
      setAmount('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create vesting vault.');
    }
  };

  return (
    <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-6 pb-3 border-b border-neutral-100">
        <Send size={16} className="text-indigo-600" />
        <h2 className="text-sm font-bold text-neutral-900 uppercase tracking-wide">
          Initialize Vesting Vault
        </h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-rose-700 font-mono text-[11px] font-semibold leading-relaxed">
            ⚠️ {error}
          </div>
        )}

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
            Beneficiary Address
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
              <User size={14} />
            </div>
            <input
              type="text"
              placeholder="G... or C..."
              value={beneficiary}
              onChange={(e) => setBeneficiary(e.target.value)}
              disabled={loading}
              className="block w-full pl-9 pr-3 py-2 border border-neutral-200 hover:border-neutral-300 focus:border-indigo-500 bg-neutral-50/30 focus:bg-white text-neutral-900 rounded-xl font-mono text-xs outline-none transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
              Principal (SVT)
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                <DollarSign size={14} />
              </div>
              <input
                type="number"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={loading}
                className="block w-full pl-9 pr-3 py-2 border border-neutral-200 hover:border-neutral-300 focus:border-indigo-500 bg-neutral-50/30 focus:bg-white text-neutral-900 rounded-xl font-mono text-xs outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
              Duration (Seconds)
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                <Clock size={14} />
              </div>
              <input
                type="number"
                placeholder="120"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                disabled={loading}
                className="block w-full pl-9 pr-3 py-2 border border-neutral-200 hover:border-neutral-300 focus:border-indigo-500 bg-neutral-50/30 focus:bg-white text-neutral-900 rounded-xl font-mono text-xs outline-none transition-all"
              />
            </div>
          </div>
        </div>

        <div className="p-3 bg-neutral-50 border border-neutral-200/40 rounded-xl font-mono text-[11px] space-y-1.5 text-neutral-600">
          <div className="flex justify-between">
            <span className="text-neutral-400 uppercase tracking-wider">Vesting Rate:</span>
            <span className="font-semibold text-neutral-800">{ratePerSecond} SVT/sec</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-400 uppercase tracking-wider">Vesting Style:</span>
            <span className="font-semibold uppercase text-indigo-600">Continuous Linear</span>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-1.5 py-2.5 bg-neutral-900 hover:bg-neutral-800 disabled:bg-neutral-300 text-white font-semibold rounded-xl text-xs tracking-wide transition-all shadow-sm disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <RefreshCw size={12} className="animate-spin text-neutral-400" />
              Opening Vault...
            </>
          ) : (
            <>
              <Send size={12} className="text-indigo-400" />
              Open Vesting Vault
            </>
          )}
        </button>
      </form>
    </div>
  );
};
