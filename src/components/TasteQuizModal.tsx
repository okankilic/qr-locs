import React, { useState } from 'react';
import { DinerProfile, FlavorVector } from '../types/dining';
import { TasteRadar } from './TasteRadar';
import { Sparkles, ArrowRight, ArrowLeft, Check, RotateCcw, X } from 'lucide-react';

interface TasteQuizModalProps {
  currentProfile: DinerProfile;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedProfile: DinerProfile) => void;
}

interface QuizStep {
  title: string;
  subtitle: string;
  question: string;
  options: Array<{
    label: string;
    description: string;
    vectorMods: Partial<FlavorVector>;
    vibeTag?: string;
    drinkTag?: string;
  }>;
}

const QUIZ_STEPS: QuizStep[] = [
  {
    title: 'Sensory Depth',
    subtitle: 'Step 1 of 5',
    question: 'When you crave the ultimate comforting bite, where does your appetite lean?',
    options: [
      {
        label: 'Smoky, viscous 24-hr ramen broth with black garlic',
        description: 'Intense glutamates, bone marrow richness, deep savory weight',
        vectorMods: { umami: 95, richness: 90 },
      },
      {
        label: 'Aged parmesan crust, wood-fired mushrooms & truffle',
        description: 'Earthy, concentrated umami with refined dairy richness',
        vectorMods: { umami: 88, richness: 75 },
      },
      {
        label: 'Yellowtail kingfish crudo with yuzu kosho & sea salt',
        description: 'Clean, oceanic lightness with high precision salinity',
        vectorMods: { umami: 65, richness: 35 },
      },
      {
        label: 'Charred heirloom vegetables with walnut romesco',
        description: 'Smoky roasted plant sugars, nutty texture, moderate weight',
        vectorMods: { umami: 60, richness: 50 },
      },
    ],
  },
  {
    title: 'Capsaicin & Heat',
    subtitle: 'Step 2 of 5',
    question: 'How do you navigate chili heat and tingling spices?',
    options: [
      {
        label: 'Electric Mala Szechuan & Scotch Bonnet Fire',
        description: 'Numbing Sichuan peppercorns, sweating brow, maximum chili endorphins',
        vectorMods: { spicy: 96 },
      },
      {
        label: 'Crisp Rayu Chili Crunch & Charred Jalapeño',
        description: 'Noticeable fiery warmth that enhances flavor without overpowering',
        vectorMods: { spicy: 75 },
      },
      {
        label: 'Gentle cracked black peppercorn & ginger warmth',
        description: 'Subtle tingling spice, never burning or numbing',
        vectorMods: { spicy: 45 },
      },
      {
        label: 'Zero heat: preserve pure, delicate flavors',
        description: 'Absolute preference for mild, non-pungent dishes',
        vectorMods: { spicy: 15 },
      },
    ],
  },
  {
    title: 'Acidity & Ferment',
    subtitle: 'Step 3 of 5',
    question: 'What is your relationship with sourness, citrus, and fermentation?',
    options: [
      {
        label: 'High-voltage puckering acid & funky ferments',
        description: 'Natural unfiltered orange wine, pickled ramp tartness, Oaxacan aguachile',
        vectorMods: { sweetAcid: 94 },
        drinkTag: 'Skin-contact orange wine & sour lambics',
      },
      {
        label: 'Bright citrus cuts & balanced Meyer lemon acidity',
        description: 'Refreshing acidity that slices through rich fats cleanly',
        vectorMods: { sweetAcid: 72 },
        drinkTag: 'Dry Riesling & Palomas',
      },
      {
        label: 'Mellow, low-acid and balanced sweetness',
        description: 'Gentle balsamic reduction, honey glazes, mild fruitiness',
        vectorMods: { sweetAcid: 48 },
        drinkTag: 'Aged Bourbons & silky reds',
      },
      {
        label: 'Sweet-forward dessert cocktails and creamy finishes',
        description: 'Rich fruit purees, caramel accents, minimal sour bite',
        vectorMods: { sweetAcid: 28 },
        drinkTag: 'Espresso Martinis & Port',
      },
    ],
  },
  {
    title: 'Botanicals & Bitterness',
    subtitle: 'Step 4 of 5',
    question: 'How do you feel about herbal amari, charred grill crust, and botanical gins?',
    options: [
      {
        label: 'Devoted to bitter Alpine amari & smoky agave',
        description: 'Love Campari, Braulio, Fernet, bitter greens, and smoky mezcal',
        vectorMods: { bitterHerbal: 95 },
        drinkTag: 'Mezcal Negronis & Braulio highballs',
      },
      {
        label: 'Botanical freshness: piney rosemary, dry vermouth, IPAs',
        description: 'Appreciate herbal aromatic complexity without crushing bitterness',
        vectorMods: { bitterHerbal: 72 },
        drinkTag: 'Craft IPAs & Spanish Gin Tonics',
      },
      {
        label: 'Light aromatic herbs only: fresh Thai basil & mint',
        description: 'Prefer sweet, fragrant herbs over heavy medicinal bitter roots',
        vectorMods: { bitterHerbal: 42 },
        drinkTag: 'Japanese Highballs & crisp lagers',
      },
      {
        label: 'Avoid bitter entirely: smooth, sweet, and clean',
        description: 'Bitter tastes astringent or harsh to your palate',
        vectorMods: { bitterHerbal: 18 },
        drinkTag: 'Vodka sodas & fruit cordials',
      },
    ],
  },
  {
    title: 'Atmosphere & Vibe',
    subtitle: 'Step 5 of 5',
    question: 'What is your ideal night-out sanctuary for dining and drinks?',
    options: [
      {
        label: 'Dimly lit vinyl listening lounge or hidden basement den',
        description: 'Analog warm sound, candle glow, velvet banquettes, low whisper volume',
        vibeTag: 'Vinyl listening lounge & intimate speakeasy',
        vectorMods: { richness: 70, bitterHerbal: 85 },
      },
      {
        label: 'Kinetic izakaya or counter bar with sizzling open grill',
        description: 'High energy, chefs calling out orders, clinking glasses, smoke aromas',
        vibeTag: 'Bustling izakaya & chef counter',
        vectorMods: { umami: 90, spicy: 65 },
      },
      {
        label: 'Candlelit natural wine cellar with communal wood tables',
        description: 'Relaxed bohemian charm, chalkboard by-the-glass list, warm chatter',
        vibeTag: 'Candlelit natural wine cave',
        vectorMods: { sweetAcid: 85, umami: 75 },
      },
      {
        label: 'Lively rooftop or street-side patio under warm bistro lights',
        description: 'Golden hour spritzes, open air breeze, upbeat curated playlist',
        vibeTag: 'Open-air patio & lively cocktail terrace',
        vectorMods: { sweetAcid: 75, richness: 50 },
      },
    ],
  },
];

function derivePersonaTitle(vector: FlavorVector): string {
  if (vector.umami > 80 && vector.spicy > 75) {
    return 'Fire & Umami Connoisseur';
  }
  if (vector.bitterHerbal > 80 && vector.umami > 70) {
    return 'Botanical & Amaro Devotee';
  }
  if (vector.sweetAcid > 80 && vector.bitterHerbal > 65) {
    return 'Ferment & Natural Wine Purist';
  }
  if (vector.richness > 80 && vector.umami > 80) {
    return 'Nocturnal Glutton & Broth Aficionado';
  }
  return 'Curious Palate & Culinary Explorer';
}

export const TasteQuizModal: React.FC<TasteQuizModalProps> = ({
  currentProfile,
  isOpen,
  onClose,
  onSave,
}) => {
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [workingVector, setWorkingVector] = useState<FlavorVector>({ ...currentProfile.flavorVector });
  const [selectedVibeTags, setSelectedVibeTags] = useState<string[]>([...currentProfile.ambiancePreferences]);
  const [selectedDrinkTags, setSelectedDrinkTags] = useState<string[]>([...currentProfile.drinkPreferences]);
  const [choiceIndices, setChoiceIndices] = useState<number[]>([0, 1, 0, 0, 0]);

  if (!isOpen) return null;

  const currentStep = QUIZ_STEPS[currentStepIdx];
  const isFinalStep = currentStepIdx === QUIZ_STEPS.length - 1;

  const handleSelectOption = (optionIdx: number) => {
    const newIndices = [...choiceIndices];
    newIndices[currentStepIdx] = optionIdx;
    setChoiceIndices(newIndices);

    const option = currentStep.options[optionIdx];
    const updatedVector = { ...workingVector, ...option.vectorMods };
    setWorkingVector(updatedVector);

    if (option.vibeTag && !selectedVibeTags.includes(option.vibeTag)) {
      setSelectedVibeTags((prev) => [option.vibeTag!, ...prev.slice(0, 2)]);
    }
    if (option.drinkTag && !selectedDrinkTags.includes(option.drinkTag)) {
      setSelectedDrinkTags((prev) => [option.drinkTag!, ...prev.slice(0, 2)]);
    }
  };

  const handleSliderChange = (key: keyof FlavorVector, val: number) => {
    setWorkingVector((prev) => ({ ...prev, [key]: val }));
  };

  const handleFinish = () => {
    const updated: DinerProfile = {
      ...currentProfile,
      calibrated: true,
      personaTitle: derivePersonaTitle(workingVector),
      flavorVector: workingVector,
      ambiancePreferences: selectedVibeTags.length > 0 ? selectedVibeTags : currentProfile.ambiancePreferences,
      drinkPreferences: selectedDrinkTags.length > 0 ? selectedDrinkTags : currentProfile.drinkPreferences,
    };
    onSave(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-xl max-h-[92vh] sm:max-h-[85vh] flex flex-col bg-[#101622] border border-[#242f42] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in fade-in duration-200">
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1f293d] shrink-0">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-100 font-display">
                Calibrate Your Flavor Profile
              </h2>
              <div className="text-xs text-slate-400">
                {currentStep.title} · {currentStep.subtitle}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-slate-400 hover:text-slate-100 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Progress bar */}
          <div className="w-full bg-[#1a2333] h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-amber-400 h-full transition-all duration-300"
              style={{ width: `${((currentStepIdx + 1) / QUIZ_STEPS.length) * 100}%` }}
            />
          </div>

          {/* Question Text */}
          <div>
            <h3 className="text-lg font-medium text-slate-100 leading-snug">
              {currentStep.question}
            </h3>
          </div>

          {/* Interactive Multiple Choice Options */}
          <div className="space-y-2.5">
            {currentStep.options.map((opt, idx) => {
              const isSelected = choiceIndices[currentStepIdx] === idx;
              return (
                <button
                  key={idx}
                  onClick={() => handleSelectOption(idx)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 min-h-[56px] ${
                    isSelected
                      ? 'bg-amber-500/10 border-amber-500/50 text-amber-100 shadow-[0_0_12px_rgba(245,158,11,0.15)]'
                      : 'bg-[#141b29] border-[#202b3f] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div
                    className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                      isSelected
                        ? 'bg-amber-400 border-amber-400 text-slate-950 font-bold'
                        : 'border-slate-600 bg-transparent'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-medium text-slate-100 leading-snug">
                      {opt.label}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                      {opt.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Dynamic Radar Preview & Persona */}
          <div className="p-4 rounded-2xl bg-[#0b0f15] border border-[#1d273a] flex flex-col items-center">
            <div className="flex items-center justify-between w-full mb-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Live Palate Fingerprint
              </span>
              <span className="text-xs text-amber-400 font-medium">
                {derivePersonaTitle(workingVector)}
              </span>
            </div>
            <TasteRadar userVector={workingVector} size={260} />

            {/* Fine-Tuning Slider Drawer */}
            <div className="w-full mt-4 pt-3 border-t border-[#1d273a] grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Umami</span>
                  <span className="font-mono text-amber-400">{workingVector.umami}%</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="100"
                  value={workingVector.umami}
                  onChange={(e) => handleSliderChange('umami', Number(e.target.value))}
                  className="w-full accent-amber-400 h-1 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Spice</span>
                  <span className="font-mono text-amber-400">{workingVector.spicy}%</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="100"
                  value={workingVector.spicy}
                  onChange={(e) => handleSliderChange('spicy', Number(e.target.value))}
                  className="w-full accent-amber-400 h-1 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Acid & Sweet</span>
                  <span className="font-mono text-amber-400">{workingVector.sweetAcid}%</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="100"
                  value={workingVector.sweetAcid}
                  onChange={(e) => handleSliderChange('sweetAcid', Number(e.target.value))}
                  className="w-full accent-amber-400 h-1 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Botanical / Bitter</span>
                  <span className="font-mono text-amber-400">{workingVector.bitterHerbal}%</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="100"
                  value={workingVector.bitterHerbal}
                  onChange={(e) => handleSliderChange('bitterHerbal', Number(e.target.value))}
                  className="w-full accent-amber-400 h-1 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Fixed Bottom Action Drawer */}
        <div className="p-4 bg-[#141b29] border-t border-[#1f293d] flex items-center justify-between gap-3 shrink-0">
          <button
            onClick={() => setCurrentStepIdx((prev) => Math.max(0, prev - 1))}
            disabled={currentStepIdx === 0}
            className={`min-h-[44px] px-4 rounded-xl border border-slate-700 text-xs font-medium flex items-center gap-1.5 transition-colors ${
              currentStepIdx === 0
                ? 'opacity-30 cursor-not-allowed text-slate-500'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Previous
          </button>

          {isFinalStep ? (
            <button
              onClick={handleFinish}
              className="min-h-[44px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 shadow-lg shadow-amber-400/20 active:scale-[0.98] transition-all"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              Lock In Palate Profile
            </button>
          ) : (
            <button
              onClick={() => setCurrentStepIdx((prev) => Math.min(QUIZ_STEPS.length - 1, prev + 1))}
              className="min-h-[44px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 shadow-lg shadow-amber-400/20 active:scale-[0.98] transition-all"
            >
              Next Step
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
