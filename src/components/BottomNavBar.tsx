import React from 'react';
import { Crosshair, QrCode, Camera, Sparkles, SlidersHorizontal, BookOpen } from 'lucide-react';

export type TabDestination = 'radar' | 'vault' | 'scan' | 'sommelier' | 'palate' | 'logbook';

interface BottomNavBarProps {
  activeTab: TabDestination | null; // null when a screen outside the bar (e.g. account) is open
  onSelectTab: (tab: TabDestination) => void;
  vaultCount: number;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onSelectTab,
  vaultCount,
}) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#0d121c]/95 backdrop-blur-md border-t border-[#1e283b] pb-safe">
      <div className="max-w-md mx-auto grid grid-cols-5 items-center h-16 px-2">
        {/* Radar Map */}
        <button
          onClick={() => onSelectTab('radar')}
          className="min-h-[48px] flex flex-col items-center justify-center relative group"
          aria-label="Taste Radar"
        >
          <Crosshair
            className={`w-5 h-5 transition-colors ${
              activeTab === 'radar'
                ? 'text-amber-400 stroke-[2.5]'
                : 'text-slate-400 group-hover:text-slate-200'
            }`}
          />
          <span
            className={`text-[10px] font-medium tracking-tight mt-1 transition-colors ${
              activeTab === 'radar' ? 'text-amber-400 font-semibold' : 'text-slate-400'
            }`}
          >
            Radar
          </span>
          {activeTab === 'radar' && (
            <span className="absolute bottom-1 w-1 h-1 rounded-full bg-amber-400 shadow-[0_0_4px_#f59e0b]" />
          )}
        </button>

        {/* QR Vault */}
        <button
          onClick={() => onSelectTab('vault')}
          className="min-h-[48px] flex flex-col items-center justify-center relative group"
          aria-label="QR Vault"
        >
          <div className="relative">
            <QrCode
              className={`w-5 h-5 transition-colors ${
                activeTab === 'vault'
                  ? 'text-amber-400 stroke-[2.5]'
                  : 'text-slate-400 group-hover:text-slate-200'
              }`}
            />
            {vaultCount > 0 && (
              <span className="absolute -top-1 -right-2 bg-amber-400 text-slate-950 font-bold font-mono text-[9px] w-3.5 h-3.5 rounded-full flex items-center justify-center">
                {vaultCount}
              </span>
            )}
          </div>
          <span
            className={`text-[10px] font-medium tracking-tight mt-1 transition-colors ${
              activeTab === 'vault' ? 'text-amber-400 font-semibold' : 'text-slate-400'
            }`}
          >
            Vault
          </span>
          {activeTab === 'vault' && (
            <span className="absolute bottom-1 w-1 h-1 rounded-full bg-amber-400 shadow-[0_0_4px_#f59e0b]" />
          )}
        </button>

        {/* Elevated Scan QR CTA */}
        <button
          onClick={() => onSelectTab('scan')}
          className="min-h-[48px] flex flex-col items-center justify-center relative group"
          aria-label="Scan QR Code"
        >
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all -mt-3 shadow-lg ${
              activeTab === 'scan'
                ? 'bg-amber-400 text-slate-950 shadow-amber-400/30 scale-105'
                : 'bg-[#1b2537] border border-[#2b3952] text-amber-400 hover:border-amber-400'
            }`}
          >
            <Camera className="w-5 h-5 stroke-[2.2]" />
          </div>
          <span
            className={`text-[10px] font-medium tracking-tight mt-0.5 transition-colors ${
              activeTab === 'scan' ? 'text-amber-400 font-semibold' : 'text-slate-400'
            }`}
          >
            Scan
          </span>
        </button>

        {/* AI Sommelier */}
        <button
          onClick={() => onSelectTab('sommelier')}
          className="min-h-[48px] flex flex-col items-center justify-center relative group"
          aria-label="AI Sommelier"
        >
          <Sparkles
            className={`w-5 h-5 transition-colors ${
              activeTab === 'sommelier'
                ? 'text-amber-400 stroke-[2.5]'
                : 'text-slate-400 group-hover:text-slate-200'
            }`}
          />
          <span
            className={`text-[10px] font-medium tracking-tight mt-1 transition-colors ${
              activeTab === 'sommelier' ? 'text-amber-400 font-semibold' : 'text-slate-400'
            }`}
          >
            Matches
          </span>
          {activeTab === 'sommelier' && (
            <span className="absolute bottom-1 w-1 h-1 rounded-full bg-amber-400 shadow-[0_0_4px_#f59e0b]" />
          )}
        </button>

        {/* Palate Profile & Logs */}
        <button
          onClick={() => onSelectTab('palate')}
          className="min-h-[48px] flex flex-col items-center justify-center relative group"
          aria-label="Palate Profile"
        >
          <SlidersHorizontal
            className={`w-5 h-5 transition-colors ${
              activeTab === 'palate' || activeTab === 'logbook'
                ? 'text-amber-400 stroke-[2.5]'
                : 'text-slate-400 group-hover:text-slate-200'
            }`}
          />
          <span
            className={`text-[10px] font-medium tracking-tight mt-1 transition-colors ${
              activeTab === 'palate' || activeTab === 'logbook'
                ? 'text-amber-400 font-semibold'
                : 'text-slate-400'
            }`}
          >
            Palate
          </span>
          {(activeTab === 'palate' || activeTab === 'logbook') && (
            <span className="absolute bottom-1 w-1 h-1 rounded-full bg-amber-400 shadow-[0_0_4px_#f59e0b]" />
          )}
        </button>
      </div>
    </nav>
  );
};
