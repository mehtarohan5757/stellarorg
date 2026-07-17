'use client';

import React from 'react';
import { History, CheckCircle2, StopCircle, PlayCircle } from 'lucide-react';

export interface ActivityEvent {
  id: string;
  type: 'created' | 'withdrawn' | 'cancelled';
  vaultId: number;
  amount: number;
  timestamp: number;
  txHash: string;
}

interface ActivityLogProps {
  events: ActivityEvent[];
}

export const ActivityLog: React.FC<ActivityLogProps> = ({ events }) => {
  return (
    <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-6 pb-3 border-b border-neutral-100">
        <History size={16} className="text-indigo-600" />
        <h2 className="text-sm font-bold text-neutral-900 uppercase tracking-wide">
          Activity Log
        </h2>
      </div>

      {events.length === 0 ? (
        <div className="py-8 text-center text-neutral-400 font-mono text-xs uppercase tracking-wider">
          No recent activity
        </div>
      ) : (
        <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
          {events.map((event) => {
            const dateStr = new Date(event.timestamp * 1000).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            });

            return (
              <div 
                key={event.id} 
                className="flex items-start gap-3 p-3 border border-neutral-100 hover:border-neutral-200 bg-[#fbfbfb] hover:bg-white rounded-xl transition-all shadow-[0_1px_2px_rgba(0,0,0,0.01)]"
              >
                <div className="mt-0.5">
                  {event.type === 'created' && (
                    <div className="p-1 bg-indigo-50 text-indigo-600 rounded-lg border border-indigo-100/50">
                      <PlayCircle size={14} className="stroke-[2]" />
                    </div>
                  )}
                  {event.type === 'withdrawn' && (
                    <div className="p-1 bg-emerald-50 text-emerald-600 rounded-lg border border-emerald-100/50">
                      <CheckCircle2 size={14} className="stroke-[2]" />
                    </div>
                  )}
                  {event.type === 'cancelled' && (
                    <div className="p-1 bg-rose-50 text-rose-600 rounded-lg border border-rose-100/50">
                      <StopCircle size={14} className="stroke-[2]" />
                    </div>
                  )}
                </div>

                <div className="flex-grow space-y-1">
                  <div className="flex justify-between items-baseline">
                    <span className="font-mono text-[9px] font-bold text-neutral-400 uppercase tracking-wider">
                      Vault #{event.vaultId}
                    </span>
                    <span className="font-mono text-[9px] text-neutral-400">
                      {dateStr}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-800 font-semibold font-mono">
                    {event.type === 'created' && `Vault opened with ${event.amount} SVT`}
                    {event.type === 'withdrawn' && `Claimed ${event.amount.toFixed(2)} SVT`}
                    {event.type === 'cancelled' && `Vault terminated (${event.amount.toFixed(2)} SVT returned)`}
                  </p>
                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${event.txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block font-mono text-[9px] text-indigo-600 hover:text-indigo-700 hover:underline font-bold"
                  >
                    View Tx ({event.txHash.slice(0, 8)}...)
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
