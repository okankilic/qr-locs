import React, { useState } from 'react';
import { VenueQRCode, VisitLog, DinerProfile } from '../types/dining';
import { Star, Plus, Utensils, Wine, Check, Calendar, ThumbsUp, ThumbsDown, X, MessageSquareQuote } from 'lucide-react';

interface VisitLogbookViewProps {
  visitLogs: VisitLog[];
  venues: VenueQRCode[];
  onAddVisitLog: (newLog: VisitLog) => void;
  preselectedVenue?: VenueQRCode | null;
  onClearPreselectedVenue?: () => void;
  userProfile: DinerProfile;
}

export const VisitLogbookView: React.FC<VisitLogbookViewProps> = ({
  visitLogs,
  venues,
  onAddVisitLog,
  preselectedVenue,
  onClearPreselectedVenue,
}) => {
  const [isLogModalOpen, setIsLogModalOpen] = useState(Boolean(preselectedVenue));
  const [selectedVenueId, setSelectedVenueId] = useState<string>(preselectedVenue?.id || (venues[0]?.id ?? ''));
  const [customVenueName, setCustomVenueName] = useState('');
  const [visitDate, setVisitDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [rating, setRating] = useState<number>(5);
  const [dishesInput, setDishesInput] = useState<string>('');
  const [drinksInput, setDrinksInput] = useState<string>('');
  const [selectedFlavorTags, setSelectedFlavorTags] = useState<string[]>([]);
  const [wouldReturn, setWouldReturn] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>('');

  const COMMON_FLAVOR_TAGS = [
    'Deep Umami',
    'Smoky Char',
    'Tingling Spice',
    'Tart Citrus Acid',
    'Funky Fermentation',
    'Herbal Bitterness',
    'Silky Butter Richness',
    'Crisp & Oceanic',
  ];

  const handleOpenModal = (venue?: VenueQRCode) => {
    if (venue) {
      setSelectedVenueId(venue.id);
      if (venue.signatureItems.length > 0) {
        setDishesInput(venue.signatureItems[0]);
        if (venue.signatureItems[1]) {
          setDrinksInput(venue.signatureItems[1]);
        }
      }
    }
    setIsLogModalOpen(true);
  };

  const handleToggleTag = (tag: string) => {
    setSelectedFlavorTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const venue = venues.find((v) => v.id === selectedVenueId);
    const resolvedName = venue ? venue.name : customVenueName.trim() || 'Neighborhood Dining Spot';

    const newLog: VisitLog = {
      id: `log-${Date.now()}`,
      venueId: venue ? venue.id : `custom-${Date.now()}`,
      venueName: resolvedName,
      visitDate: visitDate,
      dishesOrdered: dishesInput.split(',').map((s) => s.trim()).filter(Boolean),
      drinksOrdered: drinksInput.split(',').map((s) => s.trim()).filter(Boolean),
      rating: rating,
      flavorHighlights: selectedFlavorTags,
      wouldReturn: wouldReturn,
      notes: notes.trim(),
    };

    onAddVisitLog(newLog);
    setIsLogModalOpen(false);
    if (onClearPreselectedVenue) onClearPreselectedVenue();

    // Reset fields
    setDishesInput('');
    setDrinksInput('');
    setSelectedFlavorTags([]);
    setNotes('');
  };

  return (
    <div className="flex flex-col min-h-full pb-24 px-5 pt-4">
      {/* Top Header */}
      <div className="flex items-center justify-between pb-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100 font-display">
            Tasting Logbook
          </h1>
          <div className="text-xs text-slate-400 mt-0.5">
            {visitLogs.length} verified dining & cocktail experiences
          </div>
        </div>

        <button
          onClick={() => handleOpenModal()}
          className="min-h-[44px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 shadow-md active:scale-[0.98] transition-all"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Log Visit
        </button>
      </div>

      {/* Timeline Feed */}
      <div className="space-y-4 my-2">
        {visitLogs.map((log) => {
          const matchedVenue = venues.find((v) => v.id === log.venueId);

          return (
            <div
              key={log.id}
              className="p-4 rounded-2xl bg-[#121824] border border-[#202b3f] space-y-3"
            >
              {/* Header row */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-100 font-display">
                    {log.venueName}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    <span>{log.visitDate}</span>
                    {matchedVenue && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{matchedVenue.cuisine}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Rating stars */}
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-3.5 h-3.5 ${
                        star <= log.rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Dishes & Drinks */}
              <div className="space-y-1.5 text-xs">
                {log.dishesOrdered.length > 0 && (
                  <div className="flex items-start gap-2 text-slate-300">
                    <Utensils className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{log.dishesOrdered.join(' · ')}</span>
                  </div>
                )}
                {log.drinksOrdered.length > 0 && (
                  <div className="flex items-start gap-2 text-slate-300">
                    <Wine className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                    <span>{log.drinksOrdered.join(' · ')}</span>
                  </div>
                )}
              </div>

              {/* Flavor highlights unboxed */}
              {log.flavorHighlights.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {log.flavorHighlights.map((tag, idx) => (
                    <span
                      key={idx}
                      className="text-[11px] text-amber-300/90 bg-amber-400/10 border border-amber-400/20 px-2 py-0.5 rounded-md"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Tasting Notes */}
              {log.notes && (
                <p className="text-xs text-slate-300 italic bg-[#0b0f15] p-3 rounded-xl border border-[#1d273a] leading-relaxed">
                  "{log.notes}"
                </p>
              )}

              {/* Return verdict indicator */}
              <div className="pt-2 border-t border-[#1f293d] flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1.5">
                  {log.wouldReturn ? (
                    <>
                      <ThumbsUp className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400 font-medium">Would happily return</span>
                    </>
                  ) : (
                    <>
                      <ThumbsDown className="w-3.5 h-3.5 text-rose-400" />
                      <span className="text-rose-400 font-medium">One-time visit</span>
                    </>
                  )}
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  Logs enrich Sommelier AI
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* LOG VISIT MODAL */}
      {isLogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in">
          <div className="w-full max-w-lg bg-[#101622] border border-[#242f42] rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#1f293d]">
              <h2 className="text-lg font-bold text-slate-100 font-display">
                Record Tasting Experience
              </h2>
              <button
                onClick={() => {
                  setIsLogModalOpen(false);
                  if (onClearPreselectedVenue) onClearPreselectedVenue();
                }}
                className="text-slate-400 hover:text-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {/* Venue Selector */}
              <div>
                <label className="font-semibold text-slate-300 block mb-1">
                  Select Visited Venue
                </label>
                <select
                  value={selectedVenueId}
                  onChange={(e) => setSelectedVenueId(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#0b0f15] border border-[#242f42] text-sm text-slate-100 focus:outline-none focus:border-amber-400"
                >
                  {venues.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.cuisine})
                    </option>
                  ))}
                  <option value="custom">-- Custom Venue / Other --</option>
                </select>
              </div>

              {selectedVenueId === 'custom' && (
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">
                    Custom Restaurant / Bar Name
                  </label>
                  <input
                    type="text"
                    value={customVenueName}
                    onChange={(e) => setCustomVenueName(e.target.value)}
                    placeholder="e.g. Hidden Ramen Spot"
                    className="w-full p-3 rounded-xl bg-[#0b0f15] border border-[#242f42] text-sm text-slate-100"
                  />
                </div>
              )}

              {/* Date & Rating Row */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Visit Date</label>
                  <input
                    type="date"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-[#0b0f15] border border-[#242f42] text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Rating</label>
                  <div className="flex items-center gap-1 pt-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setRating(star)}
                        className="p-1 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:text-amber-400"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-700'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Dishes Ordered */}
              <div>
                <label className="font-semibold text-slate-300 block mb-1">
                  Dishes Ordered (comma separated)
                </label>
                <input
                  type="text"
                  value={dishesInput}
                  onChange={(e) => setDishesInput(e.target.value)}
                  placeholder="e.g. Tonkotsu Ramen, Wagyu Gyoza"
                  className="w-full p-3 rounded-xl bg-[#0b0f15] border border-[#242f42] text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                />
              </div>

              {/* Drinks Ordered */}
              <div>
                <label className="font-semibold text-slate-300 block mb-1">
                  Drinks & Pairings (comma separated)
                </label>
                <input
                  type="text"
                  value={drinksInput}
                  onChange={(e) => setDrinksInput(e.target.value)}
                  placeholder="e.g. Rosemary Negroni, Pét-Nat wine"
                  className="w-full p-3 rounded-xl bg-[#0b0f15] border border-[#242f42] text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                />
              </div>

              {/* Flavor highlights */}
              <div>
                <label className="font-semibold text-slate-300 block mb-1.5">
                  Sensory & Flavor Notes
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_FLAVOR_TAGS.map((tag) => {
                    const isSelected = selectedFlavorTags.includes(tag);
                    return (
                      <button
                        type="button"
                        key={tag}
                        onClick={() => handleToggleTag(tag)}
                        className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium transition-colors ${
                          isSelected
                            ? 'bg-amber-400 border-amber-400 text-slate-950 font-bold'
                            : 'bg-[#141b29] border-[#222e44] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tasting Notes */}
              <div>
                <label className="font-semibold text-slate-300 block mb-1">
                  Personal Tasting Notes & Memory
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="What stood out? Broth viscosity, cocktail balance, patio vibe..."
                  className="w-full p-3 rounded-xl bg-[#0b0f15] border border-[#242f42] text-xs text-slate-100 focus:outline-none focus:border-amber-400 resize-none"
                />
              </div>

              {/* Return verdict toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-[#0b0f15] border border-[#202b3f]">
                <span className="font-medium text-slate-200">Would you return again?</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWouldReturn(true)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                      wouldReturn
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'text-slate-400'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setWouldReturn(false)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                      !wouldReturn
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'text-slate-400'
                    }`}
                  >
                    <ThumbsDown className="w-3.5 h-3.5" />
                    No
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-amber-400/20 active:scale-[0.98] transition-all"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                Save to Logbook & Update Taste AI
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
