import React, { useState, useEffect } from 'react';
import { DinerProfile, NeighborhoodOption, RecommendationResponse, VenueQRCode, VisitLog } from '../types/dining';
import { Sparkles, Compass, Utensils, Wine, Clock, RefreshCw, Dice5, ExternalLink, ChevronRight, Check } from 'lucide-react';
import { calculateDistanceKm, formatDistance, estimateWalkMinutes, calculateTasteMatch } from '../utils/flavorMath';
import { apiUrl } from '../lib/api';
import { openMenu } from '../native/openUrl';

interface RecommendationsViewProps {
  userProfile: DinerProfile;
  venues: VenueQRCode[];
  visitLogs: VisitLog[];
  currentNeighborhood: NeighborhoodOption;
  onLogVisitForVenue: (venue: VenueQRCode) => void;
  onOpenTasteQuiz: () => void;
}

export const RecommendationsView: React.FC<RecommendationsViewProps> = ({
  userProfile,
  venues,
  visitLogs,
  currentNeighborhood,
  onLogVisitForVenue,
  onOpenTasteQuiz,
}) => {
  const [recommendationData, setRecommendationData] = useState<RecommendationResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [luckyPick, setLuckyPick] = useState<VenueQRCode | null>(null);

  const fetchRecommendations = async () => {
    setIsLoading(true);
    setErrorMsg(null);

    // Prepare candidate venues with distance relative to active neighborhood
    const candidates = venues.map((v) => ({
      id: v.id,
      name: v.name,
      type: v.type,
      cuisine: v.cuisine,
      priceTier: v.priceTier,
      vibe: v.vibe,
      signatureItems: v.signatureItems,
      flavorProfile: v.flavorProfile,
      distanceKm: calculateDistanceKm(
        currentNeighborhood.lat,
        currentNeighborhood.lng,
        v.location.lat,
        v.location.lng
      ),
    }));

    try {
      const response = await fetch(apiUrl('/api/recommendations'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          flavorProfile: userProfile.flavorVector,
          ambiancePreferences: userProfile.ambiancePreferences,
          visitHistory: visitLogs,
          userLocation: {
            neighborhoodName: `${currentNeighborhood.name}, ${currentNeighborhood.city}`,
            lat: currentNeighborhood.lat,
            lng: currentNeighborhood.lng,
          },
          candidateVenues: candidates,
        }),
      });

      if (!response.ok) {
        throw new Error('Sommelier recommendation query failed.');
      }

      const data: RecommendationResponse = await response.json();
      setRecommendationData(data);
    } catch (err: any) {
      console.warn('Using client-side fallback recommendations:', err);
      // Construct an intelligent client-side fallback
      const ranked = venues
        .map((v) => ({
          venueId: v.id,
          matchScore: calculateTasteMatch(userProfile.flavorVector, v.flavorProfile, visitLogs),
          palateRationale: `Tailored for your ${userProfile.personaTitle} palate with high compatibility in ${v.cuisine}.`,
          mustOrderFood: v.signatureItems[0] || 'Chef Tasting Plate',
          mustOrderDrink: v.signatureItems[1] || 'Signature House Cocktail',
          idealTime: v.type === 'bar' ? 'Late-night cocktail' : 'Evening dinner',
        }))
        .sort((a, b) => b.matchScore - a.matchScore)
        .slice(0, 4);

      setRecommendationData({
        sommelierHighlight: `Based on your ${userProfile.personaTitle} and ${visitLogs.length} logged tasting experiences, we have curated the top sensory alignments around ${currentNeighborhood.name}.`,
        rankedRecommendations: ranked,
        crawlSuggestion: {
          title: 'The Umami & Amaro Nocturne',
          description: 'Begin with savory small plates and finish with craft bitter digestifs.',
          stop1Name: ranked[0] ? venues.find((v) => v.id === ranked[0].venueId)?.name || 'Dinner' : 'Dinner',
          stop2Name: ranked[1] ? venues.find((v) => v.id === ranked[1].venueId)?.name || 'Cocktails' : 'Cocktails',
        },
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRecommendations();
  }, [currentNeighborhood.id, userProfile.flavorVector, visitLogs.length]);

  const spinPalateRoulette = () => {
    const randomVenue = venues[Math.floor(Math.random() * venues.length)];
    setLuckyPick(randomVenue);
  };

  return (
    <div className="flex flex-col min-h-full pb-24 px-5 pt-4">
      {/* Top Header */}
      <div className="flex items-center justify-between pb-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100 font-display flex items-center gap-2">
            AI Sommelier
            <Sparkles className="w-4 h-4 text-amber-400" />
          </h1>
          <div className="text-xs text-slate-400 mt-0.5">
            Personalized dining aligned with your palate & history
          </div>
        </div>

        <button
          onClick={fetchRecommendations}
          disabled={isLoading}
          className="min-h-[40px] px-3 rounded-xl border border-slate-700 bg-[#121824] hover:bg-slate-800 text-slate-300 text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-amber-400' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Palate Persona Banner */}
      <div className="my-2 p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-[#182132] to-[#121824] border border-amber-500/25 flex items-center justify-between">
        <div>
          <div className="text-[10px] text-amber-400 uppercase tracking-wider font-semibold">
            Calibrated Palate
          </div>
          <div className="text-sm font-bold text-slate-100 mt-0.5 font-display">
            {userProfile.personaTitle}
          </div>
          <div className="text-xs text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
            <span>Umami: {userProfile.flavorVector.umami}%</span>
            <span aria-hidden="true">·</span>
            <span>Spice: {userProfile.flavorVector.spicy}%</span>
            <span aria-hidden="true">·</span>
            <span>Botanical: {userProfile.flavorVector.bitterHerbal}%</span>
          </div>
        </div>

        <button
          onClick={onOpenTasteQuiz}
          className="min-h-[38px] px-3 rounded-xl bg-slate-900 border border-slate-700 hover:border-amber-400/50 text-xs text-slate-200 font-medium whitespace-nowrap transition-colors"
        >
          Edit Palate
        </button>
      </div>

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
          <div className="w-10 h-10 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
          <div className="text-sm font-semibold text-slate-200 font-display">
            Consulting Culinary Sommelier
          </div>
          <div className="text-xs text-slate-400 max-w-xs">
            Synthesizing sensory vectors, neighborhood proximity, and your past favorite bites...
          </div>
        </div>
      )}

      {/* Sommelier Highlight Prose */}
      {!isLoading && recommendationData && (
        <div className="my-3 space-y-4">
          {/* Sommelier Note Card */}
          <div className="p-4 rounded-2xl bg-[#121824] border border-[#202b3f] space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-400 uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Sommelier's Assessment</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed italic">
              "{recommendationData.sommelierHighlight}"
            </p>
          </div>

          {/* Evening Crawl Itinerary */}
          {recommendationData.crawlSuggestion && (
            <div className="p-4 rounded-2xl bg-[#0e141f] border border-[#222e44] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-100 font-display">
                  Recommended Evening Crawl
                </span>
                <span className="text-[10px] font-mono text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded">
                  2-STOP COMBO
                </span>
              </div>
              <div className="text-xs text-slate-300">
                {recommendationData.crawlSuggestion.description}
              </div>
              <div className="flex items-center gap-2 pt-1 text-xs">
                <div className="flex-1 p-2.5 rounded-xl bg-[#141b29] border border-[#1f293d]">
                  <div className="text-[10px] text-slate-500 uppercase">Stop 1 · Dinner</div>
                  <div className="font-semibold text-slate-200 mt-0.5 truncate">
                    {recommendationData.crawlSuggestion.stop1Name}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                <div className="flex-1 p-2.5 rounded-xl bg-[#141b29] border border-[#1f293d]">
                  <div className="text-[10px] text-slate-500 uppercase">Stop 2 · Nightcap</div>
                  <div className="font-semibold text-slate-200 mt-0.5 truncate">
                    {recommendationData.crawlSuggestion.stop2Name}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Ranked Venue Recommendations */}
          <div className="space-y-3 pt-1">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Top Sensory Matches Near {currentNeighborhood.name}
            </div>

            {recommendationData.rankedRecommendations.map((rec, idx) => {
              const venue = venues.find((v) => v.id === rec.venueId);
              if (!venue) return null;

              const distanceKm = calculateDistanceKm(
                currentNeighborhood.lat,
                currentNeighborhood.lng,
                venue.location.lat,
                venue.location.lng
              );

              return (
                <div
                  key={venue.id}
                  className="p-4 rounded-2xl bg-[#121824] border border-[#202b3f] hover:border-slate-700 transition-all space-y-3"
                >
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-amber-400/15 text-amber-400 text-[11px] font-bold font-mono flex items-center justify-center">
                          #{idx + 1}
                        </span>
                        <h3 className="text-base font-bold text-slate-100 font-display">
                          {venue.name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                        <span>{venue.cuisine}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-300">{venue.priceTier}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-amber-400">
                          {formatDistance(distanceKm)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{estimateWalkMinutes(distanceKm)}</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                        Palate Match
                      </div>
                      <div className="text-base font-bold font-mono text-amber-400 tabular-nums">
                        {rec.matchScore}%
                      </div>
                    </div>
                  </div>

                  {/* Sommelier Rationale */}
                  <div className="p-3 rounded-xl bg-[#0b0f15] border border-[#1a2333] text-xs text-slate-300 leading-relaxed">
                    <span className="text-amber-400 font-semibold mr-1.5">Why it fits:</span>
                    {rec.palateRationale}
                  </div>

                  {/* Must-Order Pairings */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-[#161f2e] border border-[#1f2b3e]">
                      <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase font-semibold">
                        <Utensils className="w-3 h-3 text-amber-400" />
                        <span>Must-Order Dish</span>
                      </div>
                      <div className="font-medium text-slate-200 mt-1 truncate">
                        {rec.mustOrderFood}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#161f2e] border border-[#1f2b3e]">
                      <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase font-semibold">
                        <Wine className="w-3 h-3 text-cyan-400" />
                        <span>Curated Drink</span>
                      </div>
                      <div className="font-medium text-slate-200 mt-1 truncate">
                        {rec.mustOrderDrink}
                      </div>
                    </div>
                  </div>

                  {/* Action row */}
                  <div className="pt-2 border-t border-[#1f293d] flex items-center justify-between">
                    <button
                      onClick={() => void openMenu(venue.menuUrl)}
                      className="min-h-[38px] px-3 rounded-lg bg-[#1a2333] hover:bg-[#222e44] text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-3 h-3 text-amber-400" />
                      View Menu
                    </button>

                    <button
                      onClick={() => onLogVisitForVenue(venue)}
                      className="min-h-[38px] px-3.5 rounded-lg bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/30 text-xs font-semibold text-amber-300 transition-colors"
                    >
                      Log Tasting Visit
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Palate Roulette Button */}
          <div className="pt-3">
            <button
              onClick={spinPalateRoulette}
              className="w-full min-h-[46px] rounded-2xl bg-[#141c2b] hover:bg-[#1a2438] border border-[#232f44] text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all"
            >
              <Dice5 className="w-4 h-4 text-amber-400" />
              Indecisive? Spin Tonight's Palate Roulette
            </button>
          </div>

          {/* Lucky Pick Reveal */}
          {luckyPick && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 to-[#121824] border border-amber-400/40 space-y-2 animate-in fade-in">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-300 font-display">
                  Tonight's Roulette Match
                </span>
                <span className="text-xs font-mono text-slate-400">{luckyPick.cuisine}</span>
              </div>
              <div className="text-base font-bold text-slate-100">{luckyPick.name}</div>
              <div className="text-xs text-slate-300">
                Recommended move: Head over for {luckyPick.signatureItems[0]} with a cold {luckyPick.signatureItems[1]}!
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
