import React, { useState, useEffect } from 'react';
import { NeighborhoodOption, VenueQRCode, DinerProfile } from '../types/dining';
import { NEIGHBORHOODS } from '../data/initialData';
import {
  calculateDistanceKm,
  calculateBearing,
  calculateTasteMatch,
  formatDistance,
  estimateWalkMinutes,
} from '../utils/flavorMath';
import { Compass, MapPin, Navigation, Crosshair, ExternalLink, Sparkles, SlidersHorizontal, Layers, ChevronRight, X } from 'lucide-react';
import { TasteRadar } from './TasteRadar';

interface LocationRadarMapViewProps {
  venues: VenueQRCode[];
  userProfile: DinerProfile;
  currentNeighborhood: NeighborhoodOption;
  onSelectNeighborhood: (hood: NeighborhoodOption) => void;
  onSelectVenueForDetails: (venue: VenueQRCode) => void;
}

export const LocationRadarMapView: React.FC<LocationRadarMapViewProps> = ({
  venues,
  userProfile,
  currentNeighborhood,
  onSelectNeighborhood,
  onSelectVenueForDetails,
}) => {
  const [viewMode, setViewMode] = useState<'radar' | 'list'>('radar');
  const [maxRadiusKm, setMaxRadiusKm] = useState<number>(1.2); // 1.2 km radius
  const [selectedBlipVenue, setSelectedBlipVenue] = useState<VenueQRCode | null>(null);
  const [isGpsActive, setIsGpsActive] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number }>({
    lat: currentNeighborhood.lat,
    lng: currentNeighborhood.lng,
  });
  const [showTasteCompareModal, setShowTasteCompareModal] = useState<VenueQRCode | null>(null);

  // Sync coords when neighborhood changes
  useEffect(() => {
    setUserCoords({ lat: currentNeighborhood.lat, lng: currentNeighborhood.lng });
  }, [currentNeighborhood]);

  const requestDeviceGps = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setIsGpsActive(true);
      },
      (err) => {
        console.warn('GPS error:', err);
        alert('Could not acquire GPS position. Using default neighborhood coordinates.');
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Calculate distance, bearing, and taste match for all venues relative to user
  const venuesWithSpatialData = venues.map((venue) => {
    const distanceKm = calculateDistanceKm(
      userCoords.lat,
      userCoords.lng,
      venue.location.lat,
      venue.location.lng
    );
    const bearing = calculateBearing(
      userCoords.lat,
      userCoords.lng,
      venue.location.lat,
      venue.location.lng
    );
    const tasteScore = calculateTasteMatch(userProfile.flavorVector, venue.flavorProfile);

    return {
      ...venue,
      spatialDistanceKm: distanceKm,
      spatialBearing: bearing,
      spatialTasteScore: tasteScore,
    };
  });

  // Filter within radius
  const nearbyVenues = venuesWithSpatialData
    .filter((v) => v.spatialDistanceKm <= maxRadiusKm)
    .sort((a, b) => b.spatialTasteScore - a.spatialTasteScore);

  // Radar geometry
  const radarSize = 340;
  const radarRadius = radarSize / 2 - 24;
  const radarCenter = radarSize / 2;

  return (
    <div className="flex flex-col min-h-full pb-24 px-5 pt-4">
      {/* Top Header */}
      <div className="flex items-center justify-between pb-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100 font-display">
            Taste Radar & Map
          </h1>
          <div className="text-xs text-slate-400 mt-0.5">
            Real-time proximity & sensory compatibility
          </div>
        </div>

        {/* Radar / List Toggle */}
        <div className="flex items-center gap-1 p-1 bg-[#141b29] border border-[#202b3f] rounded-xl">
          <button
            onClick={() => setViewMode('radar')}
            className={`min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors flex items-center gap-1 ${
              viewMode === 'radar'
                ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            Sonar
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors flex items-center gap-1 ${
              viewMode === 'list'
                ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Grid
          </button>
        </div>
      </div>

      {/* Neighborhood & GPS Bar */}
      <div className="my-2 p-3 rounded-2xl bg-[#121824] border border-[#202b3f] space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
            <MapPin className="w-3.5 h-3.5 text-amber-400" />
            <span>Active Dining District</span>
          </div>

          <button
            onClick={requestDeviceGps}
            className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition-colors ${
              isGpsActive
                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                : 'border-slate-700 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Navigation className="w-3 h-3" />
            {isGpsActive ? 'Using Live GPS' : 'Use My GPS'}
          </button>
        </div>

        {/* Neighborhood Selector Pills (Clean horizontal scroller) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
          {NEIGHBORHOODS.map((hood) => {
            const isSelected = currentNeighborhood.id === hood.id && !isGpsActive;
            return (
              <button
                key={hood.id}
                onClick={() => {
                  setIsGpsActive(false);
                  onSelectNeighborhood(hood);
                }}
                className={`min-h-[36px] px-3 text-xs font-medium rounded-xl whitespace-nowrap transition-colors border ${
                  isSelected
                    ? 'bg-amber-400 border-amber-400 text-slate-950 font-bold'
                    : 'bg-[#182132] border-[#222e44] text-slate-300 hover:border-slate-600'
                }`}
              >
                {hood.city}: {hood.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Radius Range Bar */}
      <div className="flex items-center justify-between px-2 py-1.5 text-xs text-slate-400">
        <span>Sweep Radius: <strong className="text-amber-400 font-mono">{(maxRadiusKm * 1000).toFixed(0)}m</strong></span>
        <div className="flex items-center gap-1.5">
          {[0.6, 1.2, 2.5].map((rad) => (
            <button
              key={rad}
              onClick={() => setMaxRadiusKm(rad)}
              className={`min-h-[32px] px-2 text-[11px] rounded-lg transition-colors ${
                maxRadiusKm === rad
                  ? 'bg-amber-400/20 text-amber-300 font-bold border border-amber-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {rad < 1 ? `${rad * 1000}m` : `${rad}km`}
            </button>
          ))}
        </div>
      </div>

      {/* RADAR SONAR CANVAS VIEW */}
      {viewMode === 'radar' ? (
        <div className="relative my-3 flex flex-col items-center">
          {/* Radar Screen */}
          <div
            className="relative rounded-full overflow-hidden bg-[#090d13] border-2 border-[#1f2b3e] shadow-[0_0_30px_rgba(0,0,0,0.8)]"
            style={{ width: radarSize, height: radarSize }}
          >
            {/* Concentric Sonar Distance Rings */}
            {[0.33, 0.66, 1.0].map((scale, i) => (
              <div
                key={i}
                className="absolute inset-0 m-auto rounded-full border border-slate-700/30 pointer-events-none"
                style={{
                  width: `${scale * radarRadius * 2}px`,
                  height: `${scale * radarRadius * 2}px`,
                }}
              />
            ))}

            {/* Crosshairs */}
            <div className="absolute inset-x-0 top-1/2 h-[1px] bg-slate-800/60 pointer-events-none" />
            <div className="absolute inset-y-0 left-1/2 w-[1px] bg-slate-800/60 pointer-events-none" />

            {/* Radar Sweeping Beam (Cone gradient) */}
            <div
              className="absolute inset-0 rounded-full animate-radar-sweep pointer-events-none"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(245, 158, 11, 0.25) 0deg, rgba(245, 158, 11, 0.05) 45deg, transparent 60deg)',
              }}
            />

            {/* Center Blip (User Position) */}
            <div
              className="absolute z-20 transform -translate-x-1/2 -translate-y-1/2"
              style={{ left: radarCenter, top: radarCenter }}
            >
              <div className="w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-slate-950 shadow-[0_0_10px_#f59e0b] relative">
                <span className="absolute inset-0 rounded-full bg-amber-400 animate-ping-slow opacity-75" />
              </div>
            </div>

            {/* Surrounding Venue Blips */}
            {nearbyVenues.map((venue) => {
              // Convert bearing and normalized distance to cartesian coordinates
              const normDistance = Math.min(1, venue.spatialDistanceKm / maxRadiusKm);
              const r = normDistance * radarRadius;
              const angleRad = ((venue.spatialBearing - 90) * Math.PI) / 180;
              const blipX = radarCenter + r * Math.cos(angleRad);
              const blipY = radarCenter + r * Math.sin(angleRad);

              const isSelected = selectedBlipVenue?.id === venue.id;
              const isSuperMatch = venue.spatialTasteScore >= 88;

              return (
                <button
                  key={venue.id}
                  onClick={() => setSelectedBlipVenue(venue)}
                  className="absolute z-30 transform -translate-x-1/2 -translate-y-1/2 group transition-transform active:scale-125 focus:outline-none"
                  style={{ left: blipX, top: blipY }}
                  title={`${venue.name} (${venue.spatialTasteScore}% Match)`}
                >
                  <div
                    className={`relative rounded-full flex items-center justify-center transition-all ${
                      isSelected
                        ? 'w-7 h-7 bg-amber-400 border-2 border-white shadow-[0_0_16px_rgba(245,158,11,1)] scale-110'
                        : isSuperMatch
                        ? 'w-5 h-5 bg-amber-500 border border-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.7)]'
                        : 'w-4 h-4 bg-slate-400 border border-slate-300 opacity-80'
                    }`}
                  >
                    <span className="text-[9px] font-bold text-slate-950 font-mono">
                      {venue.type === 'bar' ? 'B' : 'R'}
                    </span>
                  </div>

                  {/* Tiny floating Match Tag above blip */}
                  <span
                    className={`absolute -top-4 left-1/2 -translate-x-1/2 px-1 rounded text-[8px] font-mono font-bold whitespace-nowrap pointer-events-none ${
                      isSelected
                        ? 'bg-amber-400 text-slate-950'
                        : isSuperMatch
                        ? 'bg-slate-900/90 text-amber-400 border border-amber-400/40'
                        : 'bg-slate-900/80 text-slate-400'
                    }`}
                  >
                    {venue.spatialTasteScore}%
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-4 text-[11px] text-slate-400 mt-3">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_6px_#f59e0b]" />
              <span>High Taste Match (&gt;88%)</span>
            </div>
            <span className="text-slate-600">·</span>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
              <span>Moderate Match</span>
            </div>
          </div>
        </div>
      ) : (
        /* GRID / CARD VIEW */
        <div className="space-y-3 my-3">
          {nearbyVenues.map((venue) => (
            <div
              key={venue.id}
              onClick={() => setSelectedBlipVenue(venue)}
              className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                selectedBlipVenue?.id === venue.id
                  ? 'bg-[#182132] border-amber-400 shadow-md'
                  : 'bg-[#121824] border-[#202b3f] hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-100 font-display">
                    {venue.name}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                    <span>{venue.cuisine}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-amber-400">
                      {formatDistance(venue.spatialDistanceKm)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{estimateWalkMinutes(venue.spatialDistanceKm)}</span>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                    Match
                  </div>
                  <div className="text-sm font-bold font-mono text-amber-400 tabular-nums">
                    {venue.spatialTasteScore}%
                  </div>
                </div>
              </div>

              <div className="mt-2 text-xs text-slate-300 italic">
                "{venue.vibe}"
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SELECTED VENUE BOTTOM SHEET PREVIEW */}
      {selectedBlipVenue && (
        <div className="p-4 rounded-2xl bg-[#121824] border border-[#242f42] shadow-2xl mt-2 animate-in fade-in slide-in-from-bottom-2 space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-100 font-display">
                  {selectedBlipVenue.name}
                </h3>
                <span className="text-xs font-mono font-semibold text-slate-400">
                  {selectedBlipVenue.priceTier}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                <span>{selectedBlipVenue.cuisine}</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400 font-mono">
                  {formatDistance(
                    calculateDistanceKm(
                      userCoords.lat,
                      userCoords.lng,
                      selectedBlipVenue.location.lat,
                      selectedBlipVenue.location.lng
                    )
                  )}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {estimateWalkMinutes(
                    calculateDistanceKm(
                      userCoords.lat,
                      userCoords.lng,
                      selectedBlipVenue.location.lat,
                      selectedBlipVenue.location.lng
                    )
                  )}
                </span>
              </div>
            </div>

            <button
              onClick={() => setSelectedBlipVenue(null)}
              className="text-slate-400 hover:text-slate-100 min-h-[36px] min-w-[36px] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-slate-300 bg-[#0b0f15] p-2.5 rounded-xl border border-[#1d273a]">
            "{selectedBlipVenue.vibe}"
          </p>

          <div className="flex items-center justify-between pt-1">
            <button
              onClick={() => setShowTasteCompareModal(selectedBlipVenue)}
              className="min-h-[40px] px-3 rounded-xl bg-[#1a2333] hover:bg-[#222e44] text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Compare Taste Radar
            </button>

            <a
              href={selectedBlipVenue.menuUrl}
              target="_blank"
              rel="noreferrer"
              className="min-h-[40px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-[0.98] transition-all"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Launch Menu
            </a>
          </div>
        </div>
      )}

      {/* TASTE RADAR COMPARISON MODAL */}
      {showTasteCompareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in">
          <div className="w-full max-w-sm bg-[#101622] border border-[#242f42] rounded-3xl p-6 shadow-2xl flex flex-col items-center text-center space-y-4">
            <div className="flex items-center justify-between w-full">
              <h3 className="text-base font-bold text-slate-100 font-display">
                Palate Compatibility
              </h3>
              <button
                onClick={() => setShowTasteCompareModal(null)}
                className="text-slate-400 hover:text-slate-100 min-h-[36px] min-w-[36px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <div className="text-sm font-semibold text-slate-200">
                You vs. {showTasteCompareModal.name}
              </div>
              <div className="text-xs font-mono text-amber-400 mt-0.5">
                {calculateTasteMatch(userProfile.flavorVector, showTasteCompareModal.flavorProfile)}% Taste Match
              </div>
            </div>

            {/* Dual Radar Chart */}
            <TasteRadar
              userVector={userProfile.flavorVector}
              comparisonVector={showTasteCompareModal.flavorProfile}
              comparisonLabel={showTasteCompareModal.name}
              size={260}
            />

            <button
              onClick={() => setShowTasteCompareModal(null)}
              className="w-full min-h-[44px] rounded-xl bg-[#1a2333] hover:bg-[#222e44] text-xs font-semibold text-slate-200"
            >
              Close Radar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
