import React from 'react';
import { DinerProfile, FlavorVector } from '../types/dining';
import { TasteRadar } from './TasteRadar';
import { Sparkles, Sliders, RotateCcw, Heart, Wine, Coffee, Flame } from 'lucide-react';

interface TasteProfileViewProps {
  userProfile: DinerProfile;
  onUpdateProfile: (updated: DinerProfile) => void;
  onOpenTasteQuiz: () => void;
  visitCount: number;
}

export const TasteProfileView: React.FC<TasteProfileViewProps> = ({
  userProfile,
  onUpdateProfile,
  onOpenTasteQuiz,
  visitCount,
}) => {
  const handleSliderChange = (dimension: keyof FlavorVector, val: number) => {
    const updated: DinerProfile = {
      ...userProfile,
      flavorVector: {
        ...userProfile.flavorVector,
        [dimension]: val,
      },
    };
    onUpdateProfile(updated);
  };

  return (
    <div className="flex flex-col min-h-full pb-24 px-5 pt-4">
      {/* Top Header */}
      <div className="flex items-center justify-between pb-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100 font-display">
            Flavor Fingerprint
          </h1>
          <div className="text-xs text-slate-400 mt-0.5">
            Your unique culinary palate & sensory weights
          </div>
        </div>

        <button
          onClick={onOpenTasteQuiz}
          className="min-h-[44px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 shadow-md active:scale-[0.98] transition-all"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Retake Quiz
        </button>
      </div>

      {/* Persona Hero Card */}
      <div className="my-2 p-5 rounded-3xl bg-gradient-to-br from-[#182234] via-[#121824] to-[#0b0f15] border border-[#232f44] shadow-xl flex flex-col items-center text-center">
        <span className="text-[10px] font-mono text-amber-400 font-bold uppercase tracking-widest bg-amber-400/10 px-2.5 py-1 rounded-full border border-amber-400/20 mb-2">
          CULINARY ARCHETYPE
        </span>
        <h2 className="text-xl font-bold text-slate-100 font-display">
          {userProfile.personaTitle}
        </h2>
        <p className="text-xs text-slate-400 mt-1 max-w-xs">
          Calibrated through sensory benchmarks and continuously refined by your {visitCount} verified dining logs.
        </p>

        {/* Central Radar Visualizer */}
        <div className="py-4">
          <TasteRadar userVector={userProfile.flavorVector} size={290} />
        </div>
      </div>

      {/* Flavor Dimension Sliders */}
      <div className="my-3 space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-400 px-1">
          <span className="font-semibold uppercase tracking-wider">Fine-Tune Sensory Dimensions</span>
          <span className="text-amber-400">Live Adjustment</span>
        </div>

        <div className="p-4 rounded-2xl bg-[#121824] border border-[#202b3f] space-y-4">
          {/* Umami */}
          <div>
            <div className="flex justify-between items-center text-xs mb-1">
              <span className="font-medium text-slate-200">Umami & Savory Depth</span>
              <span className="font-mono text-amber-400 font-bold">{userProfile.flavorVector.umami}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              value={userProfile.flavorVector.umami}
              onChange={(e) => handleSliderChange('umami', Number(e.target.value))}
              className="w-full accent-amber-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
            <div className="text-[10px] text-slate-500 mt-0.5">
              Dashi, roasted bone marrow, aged cheeses, truffles, rich stocks
            </div>
          </div>

          {/* Spicy */}
          <div>
            <div className="flex justify-between items-center text-xs mb-1">
              <span className="font-medium text-slate-200">Spice & Heat Tolerance</span>
              <span className="font-mono text-amber-400 font-bold">{userProfile.flavorVector.spicy}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              value={userProfile.flavorVector.spicy}
              onChange={(e) => handleSliderChange('spicy', Number(e.target.value))}
              className="w-full accent-amber-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
            <div className="text-[10px] text-slate-500 mt-0.5">
              Szechuan mala peppercorns, smoked chili crunch, habanero heat
            </div>
          </div>

          {/* Acid & Sweet */}
          <div>
            <div className="flex justify-between items-center text-xs mb-1">
              <span className="font-medium text-slate-200">Acid, Ferment & Sweet Balance</span>
              <span className="font-mono text-amber-400 font-bold">{userProfile.flavorVector.sweetAcid}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              value={userProfile.flavorVector.sweetAcid}
              onChange={(e) => handleSliderChange('sweetAcid', Number(e.target.value))}
              className="w-full accent-amber-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
            <div className="text-[10px] text-slate-500 mt-0.5">
              Natural orange wines, pickling, yuzu, fermented glazes
            </div>
          </div>

          {/* Botanical / Bitter */}
          <div>
            <div className="flex justify-between items-center text-xs mb-1">
              <span className="font-medium text-slate-200">Botanical, Amaro & Char</span>
              <span className="font-mono text-amber-400 font-bold">{userProfile.flavorVector.bitterHerbal}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              value={userProfile.flavorVector.bitterHerbal}
              onChange={(e) => handleSliderChange('bitterHerbal', Number(e.target.value))}
              className="w-full accent-amber-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
            <div className="text-[10px] text-slate-500 mt-0.5">
              Alpine amari, smoky mezcal, rosemary smoke, grilled endive
            </div>
          </div>

          {/* Richness */}
          <div>
            <div className="flex justify-between items-center text-xs mb-1">
              <span className="font-medium text-slate-200">Richness, Fat & Texture</span>
              <span className="font-mono text-amber-400 font-bold">{userProfile.flavorVector.richness}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              value={userProfile.flavorVector.richness}
              onChange={(e) => handleSliderChange('richness', Number(e.target.value))}
              className="w-full accent-amber-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
            <div className="text-[10px] text-slate-500 mt-0.5">
              Cultured butter, collagen-rich broths, crispy frying, emulsified sauces
            </div>
          </div>
        </div>
      </div>

      {/* Ambiance & Drink Inclinations */}
      <div className="my-2 p-4 rounded-2xl bg-[#121824] border border-[#202b3f] space-y-3">
        <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
          Dining Atmosphere Affinities
        </div>
        <div className="flex flex-wrap gap-1.5">
          {userProfile.ambiancePreferences.map((vibe, idx) => (
            <span
              key={idx}
              className="text-xs text-slate-300 bg-[#192334] px-3 py-1.5 rounded-xl border border-[#222e44]"
            >
              {vibe}
            </span>
          ))}
        </div>

        <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider pt-2">
          Preferred Beverage Styles
        </div>
        <div className="flex flex-wrap gap-1.5">
          {userProfile.drinkPreferences.map((drink, idx) => (
            <span
              key={idx}
              className="text-xs text-amber-300 bg-amber-400/10 px-3 py-1.5 rounded-xl border border-amber-400/20"
            >
              {drink}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
