import React, { useState, useRef, useEffect } from 'react';
import jsQR from 'jsqr';
import { Camera, RefreshCw, Upload, CheckCircle2, Sparkles, AlertCircle, ExternalLink, QrCode } from 'lucide-react';
import { PRESET_SAMPLE_QRS } from '../data/initialData';
import { VenueQRCode } from '../types/dining';
import { isNative } from '../native/platform';
import { startNativeScan, stopNativeScan } from '../native/scanner';
import { tapSuccess } from '../native/haptics';
import { apiUrl } from '../lib/api';
import { safeHttpUrl } from '../native/openUrl';
import { fetchFeaturedVenues, findCatalogVenue, submitPendingVenue } from '../lib/catalog';
import { tableFromPayload } from '../lib/qrMatch';

interface ScanPreset {
  id: string;
  name: string;
  table: string;
  cuisine: string;
  payload: string;
  preview: string;
}

const FALLBACK_PRESETS: ScanPreset[] = PRESET_SAMPLE_QRS;

interface QRScannerViewProps {
  onCollectVenue: (newVenue: VenueQRCode) => void;
  onOpenVault: () => void;
  allVenues: VenueQRCode[];
}

export const QRScannerView: React.FC<QRScannerViewProps> = ({
  onCollectVenue,
  onOpenVault,
  allVenues,
}) => {
  const [activeTab, setActiveTab] = useState<'camera' | 'presets' | 'manual'>('camera');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [scannedResult, setScannedResult] = useState<VenueQRCode | null>(null);
  const [lastScannedPayload, setLastScannedPayload] = useState<string | null>(null);
  // Native ML Kit scanner is running (camera rendered behind the WebView, full-screen overlay shown)
  const [nativeScanning, setNativeScanning] = useState(false);
  // Scan presets: featured catalog venues, or the bundled samples when the catalog is empty/unreachable
  const [presets, setPresets] = useState<ScanPreset[]>(FALLBACK_PRESETS);

  useEffect(() => {
    let active = true;
    fetchFeaturedVenues().then((rows) => {
      if (!active || rows.length === 0) return;
      setPresets(
        rows.map((r) => ({
          id: r.id,
          name: r.name,
          table: tableFromPayload(r.qr_payload) ?? r.type,
          cuisine: r.cuisine,
          payload: r.qr_payload,
          preview: r.signature_items.slice(0, 3).join(' · '),
        }))
      );
    });
    return () => {
      active = false;
    };
  }, []);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Start live video stream
  const startCamera = async () => {
    setCameraError(null);
    try {
      if (isNative()) {
        setNativeScanning(true);
        await startNativeScan((payload) => {
          setNativeScanning(false);
          tapSuccess();
          setLastScannedPayload(payload);
          processScannedPayload(payload);
        });
        setCameraActive(true);
        return;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera access is not supported by your browser environment.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play();
        setCameraActive(true);
        requestAnimationFrame(tickScan);
      }
    } catch (err: any) {
      console.warn('Camera failed to start:', err);
      setNativeScanning(false);
      setCameraError(
        err.name === 'NotAllowedError'
          ? 'Camera permission was denied. You can still scan using preset table samples below or paste a menu URL.'
          : isNative()
            ? 'The camera scanner could not start on this device. Try again, or use a preset sample or paste a menu URL.'
            : 'Camera stream unavailable in this browser sandbox. Switch to "Preset Samples" below to test instantaneous scanning!'
      );
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (isNative()) {
      void stopNativeScan();
      setNativeScanning(false);
    }
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (activeTab === 'camera') {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [activeTab]);

  // Video frame scanning loop
  const tickScan = () => {
    if (!videoRef.current || videoRef.current.readyState !== videoRef.current.HAVE_ENOUGH_DATA) {
      animationFrameRef.current = requestAnimationFrame(tickScan);
      return;
    }

    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        canvas.width = videoRef.current.videoWidth;
        canvas.height = videoRef.current.videoHeight;
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });

        if (code && code.data && code.data !== lastScannedPayload) {
          tapSuccess();
          setLastScannedPayload(code.data);
          processScannedPayload(code.data);
          return;
        }
      }
    }
    animationFrameRef.current = requestAnimationFrame(tickScan);
  };

  // Process raw payload (from camera, preset, or manual entry)
  const processScannedPayload = async (payload: string, presetName?: string) => {
    setIsAnalyzing(true);
    setCameraActive(false);
    stopCamera();

    // Check if payload corresponds to one of our catalog venues
    const matched = allVenues.find(
      (v) => v.qrPayload.toLowerCase() === payload.toLowerCase() || (presetName && v.name.toLowerCase() === presetName.toLowerCase())
    );

    if (matched) {
      // Realistic brief parsing delay for sensory satisfaction
      setTimeout(() => {
        setScannedResult(matched);
        setIsAnalyzing(false);
      }, 600);
      return;
    }

    // Then the shared catalog curated in the admin panel
    const catalogVenue = await findCatalogVenue(payload);
    if (catalogVenue) {
      setScannedResult(catalogVenue);
      setIsAnalyzing(false);
      return;
    }

    // Otherwise invoke server-side Gemini QR intelligence extractor
    try {
      const res = await fetch(apiUrl('/api/analyze-qr'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrPayload: payload, rawText: payload }),
      });
      if (!res.ok) throw new Error('Failed to analyze QR code payload');
      const data = await res.json();

      const newVenue: VenueQRCode = {
        id: `venue-${Date.now()}`,
        name: data.name || 'New Culinary Discovery',
        type: (data.type as any) || 'restaurant',
        cuisine: data.cuisine || 'Modern Contemporary',
        qrPayload: payload,
        menuUrl: safeHttpUrl(payload) ?? 'https://qrlocs.menu/venues/' + encodeURIComponent(data.name || 'menu'),
        scannedAt: new Date().toISOString(),
        tableNumber: payload.includes('table=') ? `Table ${payload.split('table=')[1].split('&')[0]}` : undefined,
        location: {
          lat: 40.7195 + (Math.random() - 0.5) * 0.008,
          lng: -73.9890 + (Math.random() - 0.5) * 0.008,
          address: 'Downtown Neighborhood Hub',
          district: 'Culinary Quarter',
          city: 'New York',
        },
        priceTier: (data.priceTier as any) || '$$',
        flavorProfile: data.flavorProfile || {
          umami: 75,
          spicy: 60,
          sweetAcid: 70,
          bitterHerbal: 65,
          richness: 70,
        },
        vibe: data.vibe || 'Intimate spot with distinct regional flavor notes',
        signatureItems: data.signatureItems || ['Chef Specialty Plate', 'House Infused Cocktail'],
        isVisited: false,
      };

      setScannedResult(newVenue);
      // Unknown venue: queue it for staff review so it can join the catalog
      submitPendingVenue(newVenue);
    } catch (err) {
      console.error(err);
      // Fallback venue
      const fallbackVenue: VenueQRCode = {
        id: `venue-${Date.now()}`,
        name: 'Artisan Counter & Tap',
        type: 'restaurant',
        cuisine: 'Seasonal Craft Dining',
        qrPayload: payload,
        menuUrl: safeHttpUrl(payload) ?? 'https://qrlocs.menu/scanned',
        scannedAt: new Date().toISOString(),
        location: {
          lat: 40.7195,
          lng: -73.9890,
          address: 'Local Culinary District',
          district: 'Downtown',
          city: 'New York',
        },
        priceTier: '$$',
        flavorProfile: {
          umami: 80,
          spicy: 60,
          sweetAcid: 70,
          bitterHerbal: 75,
          richness: 65,
        },
        vibe: 'Warm atmosphere with distinctive house-made specialties',
        signatureItems: ['Smoked Salt Focaccia', 'Dry Vermouth Spritz'],
        isVisited: false,
      };
      setScannedResult(fallbackVenue);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveToVault = () => {
    if (scannedResult) {
      onCollectVenue(scannedResult);
      setScannedResult(null);
      setLastScannedPayload(null);
      onOpenVault();
    }
  };

  const handleScanAnother = () => {
    setScannedResult(null);
    setLastScannedPayload(null);
    if (activeTab === 'camera') {
      startCamera();
    }
  };

  return (
    <div className="flex flex-col min-h-full pb-24">
      {/* Viewfinder Header */}
      <div className="px-5 pt-4 pb-3 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100 font-display">
            Scan & Collect QR
          </h1>
          <div className="text-xs text-slate-400 mt-0.5">
            Capture menu & table codes into your permanent dining vault
          </div>
        </div>

        {/* Segmented Mode Selector */}
        <div className="flex items-center gap-1 p-1 bg-[#141b29] border border-[#202b3f] rounded-xl">
          <button
            onClick={() => setActiveTab('camera')}
            className={`min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors ${
              activeTab === 'camera'
                ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Camera
          </button>
          <button
            onClick={() => setActiveTab('presets')}
            className={`min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors ${
              activeTab === 'presets'
                ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Presets
          </button>
          <button
            onClick={() => setActiveTab('manual')}
            className={`min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors ${
              activeTab === 'manual'
                ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            URL
          </button>
        </div>
      </div>

      {/* Main View Area */}
      <div className="px-5 mt-2 flex-1 flex flex-col items-center">
        {/* CAMERA MODE */}
        {activeTab === 'camera' && (
          <div className="w-full flex flex-col items-center">
            {/* Viewfinder Frame */}
            <div className="relative w-full aspect-[4/5] max-w-sm rounded-3xl overflow-hidden bg-black border border-[#242f42] shadow-2xl flex items-center justify-center">
              <video
                ref={videoRef}
                className="absolute inset-0 w-full h-full object-cover"
                playsInline
                muted
              />
              <canvas ref={canvasRef} className="hidden" />

              {/* Viewfinder Target Overlays */}
              <div className="relative z-10 w-64 h-64 border-2 border-amber-400/70 rounded-2xl flex flex-col justify-between p-2 shadow-[0_0_20px_rgba(245,158,11,0.2)]">
                {/* Corner markers */}
                <div className="flex justify-between">
                  <div className="w-4 h-4 border-t-2 border-l-2 border-amber-400" />
                  <div className="w-4 h-4 border-t-2 border-r-2 border-amber-400" />
                </div>

                {/* Animated Horizontal Laser Scan Line */}
                <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_8px_#f59e0b] animate-pulse" />

                <div className="flex justify-between">
                  <div className="w-4 h-4 border-b-2 border-l-2 border-amber-400" />
                  <div className="w-4 h-4 border-b-2 border-r-2 border-amber-400" />
                </div>
              </div>

              {/* Native: scanner idle (e.g. after cancel) — offer to reopen */}
              {isNative() && !nativeScanning && !cameraError && !isAnalyzing && !scannedResult && (
                <button
                  onClick={startCamera}
                  className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-slate-950/70 text-slate-100"
                >
                  <Camera className="w-8 h-8 text-amber-400" />
                  <span className="text-sm font-semibold">Tap to scan</span>
                </button>
              )}

              {/* Fallback Camera message if permission denied or error */}
              {cameraError && (
                <div className="absolute inset-0 z-20 bg-slate-950/90 p-6 flex flex-col items-center justify-center text-center">
                  <div className="p-3 rounded-full bg-amber-500/10 text-amber-400 mb-3">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-semibold text-slate-100">Live Camera Fallback</div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed max-w-xs">
                    {cameraError}
                  </p>
                  <button
                    onClick={() => setActiveTab('presets')}
                    className="mt-4 min-h-[44px] px-5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-md active:scale-[0.98] transition-all"
                  >
                    <QrCode className="w-4 h-4" />
                    Open Sample Menu Presets
                  </button>
                </div>
              )}
            </div>

            <div className="mt-4 text-center">
              <span className="text-xs text-slate-400">
                Point camera at restaurant QR code menu or table stand
              </span>
            </div>
          </div>
        )}

        {/* PRESET SAMPLES MODE */}
        {activeTab === 'presets' && (
          <div className="w-full max-w-md space-y-3">
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0 text-amber-400" />
              <span>Tap any sample QR card below to simulate an instantaneous table scan.</span>
            </div>

            <div className="space-y-2.5">
              {presets.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => processScannedPayload(preset.payload, preset.name)}
                  className="w-full p-4 rounded-2xl bg-[#121824] border border-[#202b3f] hover:border-amber-400/50 hover:bg-[#161e2e] transition-all flex items-center justify-between text-left group active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[#0b0f15] border border-slate-700/60 flex items-center justify-center text-amber-400 group-hover:border-amber-400 transition-colors">
                      <QrCode className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-100 group-hover:text-amber-300 transition-colors">
                        {preset.name}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {preset.cuisine} · {preset.table}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        {preset.preview}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-amber-400 bg-amber-400/10 px-2.5 py-1.5 rounded-lg border border-amber-400/20 group-hover:bg-amber-400 group-hover:text-slate-950 transition-all shrink-0">
                    Scan Now
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* MANUAL URL / PAYLOAD MODE */}
        {activeTab === 'manual' && (
          <div className="w-full max-w-md space-y-4 pt-2">
            <div className="p-4 rounded-2xl bg-[#121824] border border-[#202b3f] space-y-3">
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block">
                Paste Restaurant Menu URL or QR Text
              </label>
              <textarea
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="e.g. https://restaurant-menu.com/table/12 or https://order.bar-botanica.co"
                rows={3}
                className="w-full p-3 rounded-xl bg-[#0b0f15] border border-[#242f42] text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-400 transition-colors resize-none"
              />
              <button
                onClick={() => manualInput.trim() && processScannedPayload(manualInput.trim())}
                disabled={!manualInput.trim()}
                className="w-full min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-[0.98] transition-all"
              >
                <Sparkles className="w-4 h-4" />
                Analyze & Collect QR
              </button>
            </div>
          </div>
        )}
      </div>

      {/* NATIVE FULL-SCREEN SCAN OVERLAY — the only visible DOM while body.native-scanning is set */}
      {nativeScanning && (
        <div className="native-scan-overlay fixed inset-0 z-[60] flex flex-col items-center justify-between pt-[calc(env(safe-area-inset-top,0px)+2rem)] pb-[calc(env(safe-area-inset-bottom,0px)+2rem)] px-6">
          <div className="text-center">
            <div className="text-base font-bold text-white font-display drop-shadow">Scan a menu or table QR</div>
            <div className="text-xs text-slate-200 mt-1 drop-shadow">Hold steady — it captures automatically</div>
          </div>
          <div className="w-64 h-64 border-2 border-amber-400 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
          <button
            onClick={stopCamera}
            className="min-h-[48px] px-8 rounded-2xl bg-slate-950/80 border border-slate-600 text-sm font-semibold text-slate-100 active:scale-[0.98]"
          >
            Cancel
          </button>
        </div>
      )}

      {/* ANALYSIS LOADING OVERLAY */}
      {isAnalyzing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="p-6 rounded-3xl bg-[#121824] border border-[#202b3f] flex flex-col items-center text-center max-w-xs shadow-2xl">
            <div className="w-12 h-12 rounded-full border-2 border-amber-400 border-t-transparent animate-spin mb-4" />
            <div className="text-sm font-semibold text-slate-100 font-display">
              Decoding Culinary DNA
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Extracting menu links, flavor vectors, and table coordinates...
            </div>
          </div>
        </div>
      )}

      {/* SCANNED SUCCESS MODAL / BOTTOM SHEET */}
      {scannedResult && !isAnalyzing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-[#101622] border border-[#242f42] rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            {/* Top Badge */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                <span>QR Successfully Collected</span>
              </div>
              <span className="text-xs font-mono text-slate-400">
                {scannedResult.priceTier} · {scannedResult.type.toUpperCase()}
              </span>
            </div>

            {/* Venue Profile Summary */}
            <div>
              <h2 className="text-xl font-bold text-slate-100 font-display">
                {scannedResult.name}
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                <span>{scannedResult.cuisine}</span>
                <span aria-hidden="true">·</span>
                <span>{scannedResult.location.district}</span>
                {scannedResult.tableNumber && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-400 font-medium">
                      {scannedResult.tableNumber}
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-2.5 leading-relaxed bg-[#0b0f15] p-3 rounded-xl border border-[#1d273a]">
                "{scannedResult.vibe}"
              </p>
            </div>

            {/* Signature Items */}
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Signature House Specialties
              </div>
              <div className="space-y-1.5">
                {scannedResult.signatureItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="text-xs text-slate-200 flex items-center gap-2"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Detected Flavor Metrics */}
            <div className="p-3.5 rounded-xl bg-[#0b0f15] border border-[#1d273a]">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Flavor Vector Breakdown
              </div>
              <div className="grid grid-cols-5 gap-1.5 text-center text-xs">
                <div className="bg-[#141b29] p-2 rounded-lg">
                  <div className="text-[10px] text-slate-400">Umami</div>
                  <div className="font-mono text-amber-400 font-bold">
                    {scannedResult.flavorProfile.umami}%
                  </div>
                </div>
                <div className="bg-[#141b29] p-2 rounded-lg">
                  <div className="text-[10px] text-slate-400">Spice</div>
                  <div className="font-mono text-amber-400 font-bold">
                    {scannedResult.flavorProfile.spicy}%
                  </div>
                </div>
                <div className="bg-[#141b29] p-2 rounded-lg">
                  <div className="text-[10px] text-slate-400">Acid</div>
                  <div className="font-mono text-amber-400 font-bold">
                    {scannedResult.flavorProfile.sweetAcid}%
                  </div>
                </div>
                <div className="bg-[#141b29] p-2 rounded-lg">
                  <div className="text-[10px] text-slate-400">Botanical</div>
                  <div className="font-mono text-amber-400 font-bold">
                    {scannedResult.flavorProfile.bitterHerbal}%
                  </div>
                </div>
                <div className="bg-[#141b29] p-2 rounded-lg">
                  <div className="text-[10px] text-slate-400">Rich</div>
                  <div className="font-mono text-amber-400 font-bold">
                    {scannedResult.flavorProfile.richness}%
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
              <button
                onClick={handleSaveToVault}
                className="w-full min-h-[48px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-400/20 active:scale-[0.98] transition-all"
              >
                <CheckCircle2 className="w-4 h-4" />
                Save to My QR Vault
              </button>
              <button
                onClick={handleScanAnother}
                className="w-full sm:w-auto min-h-[44px] px-4 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-medium transition-colors"
              >
                Scan Another
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
