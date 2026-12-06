import React, { useState } from 'react';
import { VenueQRCode, DinerProfile } from '../types/dining';
import { Search, ExternalLink, QrCode, Plus, Utensils, Wine, Star, Check, Sparkles, X, Share2 } from 'lucide-react';
import { openMenu } from '../native/openUrl';
import { shareVenue } from '../native/share';
import { calculateTasteMatch, formatDistance } from '../utils/flavorMath';

interface QRVaultViewProps {
  venues: VenueQRCode[];
  userProfile: DinerProfile;
  onOpenScanner: () => void;
  onLogVisitForVenue: (venue: VenueQRCode) => void;
  userCoords: { lat: number; lng: number };
}

export const QRVaultView: React.FC<QRVaultViewProps> = ({
  venues,
  userProfile,
  onOpenScanner,
  onLogVisitForVenue,
  userCoords,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'restaurant' | 'bar' | 'visited'>('all');
  const [selectedQRToShare, setSelectedQRToShare] = useState<VenueQRCode | null>(null);
  const [activeMenuModal, setActiveMenuModal] = useState<VenueQRCode | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);

  const handleShare = async (venue: VenueQRCode) => {
    try {
      const outcome = await shareVenue(venue);
      if (outcome === 'copied') setShareNotice('Menu link copied to clipboard');
      else if (outcome === 'unavailable') setShareNotice('Sharing is not available on this device');
      else setShareNotice(null);
    } catch (err) {
      console.warn('Share failed:', err);
      setShareNotice('Could not open the share sheet');
    }
  };

  const filteredVenues = venues.filter((v) => {
    const matchesSearch =
      v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.cuisine.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.location.district.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.signatureItems.some((item) => item.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;

    if (filterType === 'restaurant') return v.type === 'restaurant' || v.type === 'bistro';
    if (filterType === 'bar') return v.type === 'bar';
    if (filterType === 'visited') return v.isVisited;
    return true;
  });

  const totalVisited = venues.filter((v) => v.isVisited).length;

  return (
    <div className="flex flex-col min-h-full pb-24 px-5 pt-4">
      {/* Header & Quick Add */}
      <div className="flex items-center justify-between pb-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100 font-display">
            Personal QR Vault
          </h1>
          <div className="text-xs text-slate-400 mt-0.5">
            {venues.length} saved restaurant & bar menus
          </div>
        </div>

        <button
          onClick={onOpenScanner}
          className="min-h-[44px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 shadow-md active:scale-[0.98] transition-all"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Scan QR
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-3 gap-2.5 my-3">
        <div className="p-3 rounded-2xl bg-[#121824] border border-[#202b3f]">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">Collected</div>
          <div className="text-xl font-bold font-mono text-slate-100 mt-0.5 tabular-nums">
            {venues.length}
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-[#121824] border border-[#202b3f]">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">Visited</div>
          <div className="text-xl font-bold font-mono text-amber-400 mt-0.5 tabular-nums">
            {totalVisited}
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-[#121824] border border-[#202b3f]">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">Table Codes</div>
          <div className="text-xl font-bold font-mono text-slate-100 mt-0.5 tabular-nums">
            {venues.filter((v) => v.tableNumber).length}
          </div>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative my-2">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by name, cuisine, dish, or district..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#121824] border border-[#202b3f] text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-400 transition-colors"
        />
      </div>

      {/* Segmented Filter Control */}
      <div className="flex items-center gap-1.5 p-1 bg-[#121824] border border-[#202b3f] rounded-xl my-2 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setFilterType('all')}
          className={`min-h-[36px] px-3 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
            filterType === 'all'
              ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          All Spots ({venues.length})
        </button>
        <button
          onClick={() => setFilterType('restaurant')}
          className={`min-h-[36px] px-3 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
            filterType === 'restaurant'
              ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Restaurants
        </button>
        <button
          onClick={() => setFilterType('bar')}
          className={`min-h-[36px] px-3 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
            filterType === 'bar'
              ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Bars
        </button>
        <button
          onClick={() => setFilterType('visited')}
          className={`min-h-[36px] px-3 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
            filterType === 'visited'
              ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Visited ({totalVisited})
        </button>
      </div>

      {/* Cards Feed */}
      <div className="space-y-3.5 mt-3">
        {filteredVenues.length === 0 ? (
          <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-[#242f42]">
            <QrCode className="w-8 h-8 text-slate-500 mx-auto mb-2" />
            <div className="text-sm font-semibold text-slate-300">No venues found</div>
            <p className="text-xs text-slate-500 mt-1">
              Try adjusting your search or scan a new restaurant QR code.
            </p>
          </div>
        ) : (
          filteredVenues.map((venue) => {
            const matchScore = calculateTasteMatch(userProfile.flavorVector, venue.flavorProfile);

            return (
              <div
                key={venue.id}
                className="p-4 rounded-2xl bg-[#121824] border border-[#202b3f] hover:border-slate-700 transition-all space-y-3"
              >
                {/* Top Card Row */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-100 font-display">
                      {venue.name}
                    </h3>
                    {/* Unboxed Metadata with · separator */}
                    <div className="flex items-center gap-2 text-xs text-slate-400 mt-1 flex-wrap">
                      <span>{venue.cuisine}</span>
                      <span aria-hidden="true">·</span>
                      <span>{venue.location.district}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-300">{venue.priceTier}</span>
                      {venue.tableNumber && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-400 font-medium">{venue.tableNumber}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Taste Match Score */}
                  <div className="text-right shrink-0">
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                      Taste Match
                    </div>
                    <div className="text-sm font-bold font-mono text-amber-400 tabular-nums">
                      {matchScore}%
                    </div>
                  </div>
                </div>

                {/* Vibe Quote */}
                <p className="text-xs text-slate-300 italic bg-[#0b0f15] p-2.5 rounded-xl border border-[#1a2333]">
                  "{venue.vibe}"
                </p>

                {/* Signature Items */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {venue.signatureItems.map((dish, i) => (
                    <span
                      key={i}
                      className="text-[11px] text-slate-400 bg-[#172030] px-2.5 py-1 rounded-md"
                    >
                      {dish}
                    </span>
                  ))}
                </div>

                {/* Card Actions Footer */}
                <div className="pt-2 border-t border-[#1f293d] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {/* Launch Menu */}
                    <button
                      onClick={() => setActiveMenuModal(venue)}
                      className="min-h-[40px] px-3 rounded-lg bg-[#1a2333] hover:bg-[#222e44] text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                      View Menu
                    </button>

                    {/* Show QR to Share */}
                    <button
                      onClick={() => setSelectedQRToShare(venue)}
                      className="min-h-[40px] px-3 rounded-lg bg-[#1a2333] hover:bg-[#222e44] text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors"
                      title="Show QR Code"
                    >
                      <QrCode className="w-3.5 h-3.5 text-slate-400" />
                      Share QR
                    </button>
                  </div>

                  {/* Log / Visited status */}
                  {venue.isVisited ? (
                    <button
                      onClick={() => onLogVisitForVenue(venue)}
                      className="min-h-[40px] px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs font-medium text-emerald-400 flex items-center gap-1.5 hover:bg-emerald-500/20 transition-colors"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Visited {venue.personalRating ? `(${venue.personalRating}★)` : ''}</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => onLogVisitForVenue(venue)}
                      className="min-h-[40px] px-3 rounded-lg bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/30 text-xs font-semibold text-amber-300 flex items-center gap-1.5 transition-colors"
                    >
                      Log Visit
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* SHARE QR CODE MODAL */}
      {selectedQRToShare && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-sm bg-[#121824] border border-[#202b3f] rounded-3xl p-6 text-center space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-100 font-display">
                Table QR Code
              </h3>
              <button
                onClick={() => {
                  setSelectedQRToShare(null);
                  setShareNotice(null);
                }}
                className="text-slate-400 hover:text-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <div className="text-lg font-bold text-amber-400">{selectedQRToShare.name}</div>
              <div className="text-xs text-slate-400 mt-0.5">
                {selectedQRToShare.tableNumber || 'Digital Menu Access'}
              </div>
            </div>

            {/* Simulated High-Res QR code box */}
            <div className="p-6 bg-white rounded-2xl mx-auto w-56 h-56 flex flex-col items-center justify-center shadow-xl">
              <div className="w-44 h-44 bg-slate-900 rounded-lg p-2 flex flex-col justify-between">
                <div className="flex justify-between">
                  <div className="w-10 h-10 border-4 border-white bg-slate-900 p-1 flex items-center justify-center">
                    <div className="w-4 h-4 bg-white" />
                  </div>
                  <div className="w-10 h-10 border-4 border-white bg-slate-900 p-1 flex items-center justify-center">
                    <div className="w-4 h-4 bg-white" />
                  </div>
                </div>
                <div className="text-center font-mono text-[9px] text-amber-400 font-bold uppercase tracking-wider">
                  PALATEPASS
                </div>
                <div className="flex justify-between">
                  <div className="w-10 h-10 border-4 border-white bg-slate-900 p-1 flex items-center justify-center">
                    <div className="w-4 h-4 bg-white" />
                  </div>
                  <div className="w-8 h-8 grid grid-cols-2 gap-1 p-0.5">
                    <div className="bg-white" />
                    <div className="bg-white" />
                    <div className="bg-white" />
                    <div className="bg-transparent" />
                  </div>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-400">
              Show this code to anyone at your table to share the direct digital menu.
            </p>

            <button
              onClick={() => void handleShare(selectedQRToShare)}
              className="w-full min-h-[46px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all"
            >
              <Share2 className="w-4 h-4" />
              Share Menu Link
            </button>
            {shareNotice && <div className="text-xs text-amber-300">{shareNotice}</div>}
          </div>
        </div>
      )}

      {/* DIGITAL MENU PREVIEW MODAL */}
      {activeMenuModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg bg-[#101622] border border-[#242f42] rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#1f293d]">
              <div>
                <h3 className="text-lg font-bold text-slate-100 font-display">
                  {activeMenuModal.name} Menu
                </h3>
                <div className="text-xs text-slate-400">
                  {activeMenuModal.tableNumber ? `${activeMenuModal.tableNumber} · ` : ''}
                  {activeMenuModal.cuisine}
                </div>
              </div>
              <button
                onClick={() => setActiveMenuModal(null)}
                className="text-slate-400 hover:text-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Featured Items */}
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Signature Dishes & Pairings
              </div>
              {activeMenuModal.signatureItems.map((dish, i) => (
                <div
                  key={i}
                  className="p-3 rounded-xl bg-[#141b29] border border-[#1f293d] flex items-center justify-between"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-200">{dish}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      House Crafted Specialty
                    </div>
                  </div>
                  <span className="text-xs font-mono font-medium text-amber-400">
                    {activeMenuModal.priceTier}
                  </span>
                </div>
              ))}
            </div>

            {/* Direct URL launcher */}
            <div className="pt-3">
              <button
                onClick={() => void openMenu(activeMenuModal.menuUrl)}
                className="w-full min-h-[46px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all"
              >
                <ExternalLink className="w-4 h-4" />
                Open Live Web Menu ({activeMenuModal.menuUrl.replace('https://', '')})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
