import React, { useState, useEffect } from 'react';
import {
  INITIAL_DINER_PROFILE,
  INITIAL_VENUES,
  INITIAL_VISIT_LOGS,
  NEIGHBORHOODS,
} from './data/initialData';
import { DinerProfile, NeighborhoodOption, VenueQRCode, VisitLog } from './types/dining';
import { BottomNavBar, TabDestination } from './components/BottomNavBar';
import { LocationRadarMapView } from './components/LocationRadarMapView';
import { QRScannerView } from './components/QRScannerView';
import { QRVaultView } from './components/QRVaultView';
import { RecommendationsView } from './components/RecommendationsView';
import { TasteProfileView } from './components/TasteProfileView';
import { VisitLogbookView } from './components/VisitLogbookView';
import { TasteQuizModal } from './components/TasteQuizModal';
import { Camera, Sparkles, CheckCircle2, Bookmark, SlidersHorizontal, BookOpen } from 'lucide-react';

export default function App() {
  // LocalStorage state initialization
  const [venues, setVenues] = useState<VenueQRCode[]>(() => {
    try {
      const saved = localStorage.getItem('palatepass_venues');
      return saved ? JSON.parse(saved) : INITIAL_VENUES;
    } catch {
      return INITIAL_VENUES;
    }
  });

  const [userProfile, setUserProfile] = useState<DinerProfile>(() => {
    try {
      const saved = localStorage.getItem('palatepass_profile');
      return saved ? JSON.parse(saved) : INITIAL_DINER_PROFILE;
    } catch {
      return INITIAL_DINER_PROFILE;
    }
  });

  const [visitLogs, setVisitLogs] = useState<VisitLog[]>(() => {
    try {
      const saved = localStorage.getItem('palatepass_visit_logs');
      return saved ? JSON.parse(saved) : INITIAL_VISIT_LOGS;
    } catch {
      return INITIAL_VISIT_LOGS;
    }
  });

  const [currentNeighborhood, setCurrentNeighborhood] = useState<NeighborhoodOption>(() => {
    try {
      const saved = localStorage.getItem('palatepass_current_hood');
      return saved ? JSON.parse(saved) : NEIGHBORHOODS[0];
    } catch {
      return NEIGHBORHOODS[0];
    }
  });

  const [activeTab, setActiveTab] = useState<TabDestination>('radar');
  const [palateSubView, setPalateSubView] = useState<'profile' | 'logbook'>('profile');
  const [isQuizModalOpen, setIsQuizModalOpen] = useState(false);
  const [preselectedVenueForLog, setPreselectedVenueForLog] = useState<VenueQRCode | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem('palatepass_venues', JSON.stringify(venues));
  }, [venues]);

  useEffect(() => {
    localStorage.setItem('palatepass_profile', JSON.stringify(userProfile));
  }, [userProfile]);

  useEffect(() => {
    localStorage.setItem('palatepass_visit_logs', JSON.stringify(visitLogs));
  }, [visitLogs]);

  useEffect(() => {
    localStorage.setItem('palatepass_current_hood', JSON.stringify(currentNeighborhood));
  }, [currentNeighborhood]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  // Add newly collected QR code
  const handleCollectVenue = (newVenue: VenueQRCode) => {
    setVenues((prev) => {
      const existing = prev.find((v) => v.id === newVenue.id || v.qrPayload === newVenue.qrPayload);
      if (existing) {
        return prev;
      }
      return [newVenue, ...prev];
    });
    showToast(`"${newVenue.name}" added to your QR Vault!`);
  };

  // Log a new visit
  const handleAddVisitLog = (newLog: VisitLog) => {
    setVisitLogs((prev) => [newLog, ...prev]);

    // Mark venue as visited in venues list
    setVenues((prev) =>
      prev.map((v) =>
        v.id === newLog.venueId
          ? { ...v, isVisited: true, personalRating: newLog.rating }
          : v
      )
    );

    // Gently nudge flavor profile in direction of this venue if highly rated
    if (newLog.rating >= 4) {
      const matchedVenue = venues.find((v) => v.id === newLog.venueId);
      if (matchedVenue) {
        setUserProfile((prev) => ({
          ...prev,
          flavorVector: {
            umami: Math.round(prev.flavorVector.umami * 0.85 + matchedVenue.flavorProfile.umami * 0.15),
            spicy: Math.round(prev.flavorVector.spicy * 0.85 + matchedVenue.flavorProfile.spicy * 0.15),
            sweetAcid: Math.round(prev.flavorVector.sweetAcid * 0.85 + matchedVenue.flavorProfile.sweetAcid * 0.15),
            bitterHerbal: Math.round(prev.flavorVector.bitterHerbal * 0.85 + matchedVenue.flavorProfile.bitterHerbal * 0.15),
            richness: Math.round(prev.flavorVector.richness * 0.85 + matchedVenue.flavorProfile.richness * 0.15),
          },
        }));
      }
    }

    showToast(`Visit recorded for "${newLog.venueName}". AI Sommelier updated!`);
  };

  const handleLogVisitForVenue = (venue: VenueQRCode) => {
    setPreselectedVenueForLog(venue);
    setActiveTab('logbook');
    setPalateSubView('logbook');
  };

  return (
    <div className="min-h-screen bg-[#0b0f15] text-slate-100 flex flex-col font-sans selection:bg-amber-400 selection:text-slate-950">
      {/* Top Bar adhering to the Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-[#0d121c]/90 backdrop-blur-md border-b border-[#1e283b] px-5 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark (single text element) */}
          <button
            onClick={() => setActiveTab('radar')}
            className="text-lg font-bold tracking-tight text-slate-100 font-display flex items-center gap-2 whitespace-nowrap shrink-0 hover:text-amber-400 transition-colors"
          >
            <span className="w-7 h-7 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center font-extrabold text-sm shadow-[0_0_12px_rgba(245,158,11,0.5)]">
              P
            </span>
            <span>PalatePass</span>
          </button>

          {/* Zone 2: 4-5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-400">
            <button
              onClick={() => setActiveTab('radar')}
              className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'radar' ? 'text-amber-400 font-semibold' : ''
              }`}
            >
              Taste Radar
            </button>
            <button
              onClick={() => setActiveTab('vault')}
              className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'vault' ? 'text-amber-400 font-semibold' : ''
              }`}
            >
              QR Vault ({venues.length})
            </button>
            <button
              onClick={() => setActiveTab('sommelier')}
              className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'sommelier' ? 'text-amber-400 font-semibold' : ''
              }`}
            >
              AI Matches
            </button>
            <button
              onClick={() => {
                setActiveTab('palate');
                setPalateSubView('profile');
              }}
              className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'palate' ? 'text-amber-400 font-semibold' : ''
              }`}
            >
              Palate Profile
            </button>
            <button
              onClick={() => {
                setActiveTab('logbook');
                setPalateSubView('logbook');
              }}
              className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'logbook' ? 'text-amber-400 font-semibold' : ''
              }`}
            >
              Logbook ({visitLogs.length})
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setActiveTab('scan')}
              className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-all shadow-md shadow-amber-400/20 whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Scan QR</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-md md:max-w-xl mx-auto w-full pt-1">
        {/* Radar View */}
        {activeTab === 'radar' && (
          <LocationRadarMapView
            venues={venues}
            userProfile={userProfile}
            currentNeighborhood={currentNeighborhood}
            onSelectNeighborhood={setCurrentNeighborhood}
            onSelectVenueForDetails={handleLogVisitForVenue}
          />
        )}

        {/* QR Vault View */}
        {activeTab === 'vault' && (
          <QRVaultView
            venues={venues}
            userProfile={userProfile}
            onOpenScanner={() => setActiveTab('scan')}
            onLogVisitForVenue={handleLogVisitForVenue}
            userCoords={{ lat: currentNeighborhood.lat, lng: currentNeighborhood.lng }}
          />
        )}

        {/* Live Scanner View */}
        {activeTab === 'scan' && (
          <QRScannerView
            onCollectVenue={handleCollectVenue}
            onOpenVault={() => setActiveTab('vault')}
            allVenues={venues}
          />
        )}

        {/* AI Recommendations View */}
        {activeTab === 'sommelier' && (
          <RecommendationsView
            userProfile={userProfile}
            venues={venues}
            visitLogs={visitLogs}
            currentNeighborhood={currentNeighborhood}
            onLogVisitForVenue={handleLogVisitForVenue}
            onOpenTasteQuiz={() => setIsQuizModalOpen(true)}
          />
        )}

        {/* Palate Profile & Sub-views */}
        {(activeTab === 'palate' || activeTab === 'logbook') && (
          <div className="flex flex-col">
            {/* Sub-view toggle tabs */}
            <div className="px-5 pt-3">
              <div className="flex items-center gap-1 p-1 bg-[#121824] border border-[#202b3f] rounded-xl">
                <button
                  onClick={() => {
                    setPalateSubView('profile');
                    setActiveTab('palate');
                  }}
                  className={`flex-1 min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                    palateSubView === 'profile'
                      ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Flavor Profile
                </button>
                <button
                  onClick={() => {
                    setPalateSubView('logbook');
                    setActiveTab('logbook');
                  }}
                  className={`flex-1 min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                    palateSubView === 'logbook'
                      ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Tasting Logs ({visitLogs.length})
                </button>
              </div>
            </div>

            {palateSubView === 'profile' ? (
              <TasteProfileView
                userProfile={userProfile}
                onUpdateProfile={setUserProfile}
                onOpenTasteQuiz={() => setIsQuizModalOpen(true)}
                visitCount={visitLogs.length}
              />
            ) : (
              <VisitLogbookView
                visitLogs={visitLogs}
                venues={venues}
                onAddVisitLog={handleAddVisitLog}
                preselectedVenue={preselectedVenueForLog}
                onClearPreselectedVenue={() => setPreselectedVenueForLog(null)}
                userProfile={userProfile}
              />
            )}
          </div>
        )}
      </main>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-[#162132] border border-amber-400/40 text-slate-100 text-xs font-medium px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Taste Calibration Quiz Modal */}
      <TasteQuizModal
        isOpen={isQuizModalOpen}
        currentProfile={userProfile}
        onClose={() => setIsQuizModalOpen(false)}
        onSave={(updated) => {
          setUserProfile(updated);
          showToast(`Flavor profile updated to "${updated.personaTitle}"!`);
        }}
      />

      {/* Fixed Ergonomic Thumb Bottom Bar */}
      <BottomNavBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab === 'palate') setPalateSubView('profile');
          if (tab === 'logbook') setPalateSubView('logbook');
        }}
        vaultCount={venues.length}
      />
    </div>
  );
}
