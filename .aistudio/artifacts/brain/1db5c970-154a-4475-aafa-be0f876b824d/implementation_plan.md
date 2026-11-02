# PalatePass: QR Vault & Personalized Dining Sommelier

A touch-first mobile web application that allows diners to scan, collect, and organize restaurant and bar QR codes, calibrate a multi-dimensional flavor profile through an interactive taste quiz, and receive real-time location-aware dining recommendations scored by taste compatibility and visit history.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> The following user preferences were confirmed during clarification and anchor the system architecture:
> - **QR Capture Method**: Interactive camera scanner with realistic sample presets and manual entry/paste fallback.
> - **Flavor Profile Calibration**: Interactive taste quiz generating a dynamic multi-axis flavor radar and ambiance/drink vibe matrix.
> - **Recommendation Experience**: Interactive radar map with distance calculation, live taste-match percentage scoring, and AI-reasoned culinary pairings.

---

### 1. Overview & Core Concept

- **What It Does**: PalatePass turns ephemeral QR code menus and table codes into a permanent culinary memory vault. Diners scan or log venue codes, track visited restaurants and cocktail bars, and tap into an intelligent recommendation engine that analyzes their personal flavor profile (umami, spice, acidity, smokiness, sweetness, botanical bitterness) against local venues to deliver high-confidence matches.
- **Target Audience**: Foodies, cocktail enthusiasts, frequent travelers, and diners who hate losing track of hidden gem spots or struggling to decide where to eat next.
- **Key Value**: Replaces lost photos of QR menus with an interactive digital collection, and eliminates dining decision fatigue through hyper-personalized, location-grounded recommendations.

---

### 2. User Experience & Visual Design

#### Key User Flows
1. **Onboarding / Taste Quiz**: 
   - User answers 5 tactile taste & vibe questions (e.g. heat tolerance, umami cravings, natural wine vs craft cocktails, cozy speakeasy vs vibrant patio).
   - Generates an instant interactive SVG **Flavor Radar Chart** and assigned culinary persona (e.g. *"Umami Seeker & Smoky Botanical Explorer"*).
2. **Scan & Collect QR Codes**:
   - Active viewfinder with camera permissions or one-tap preset menu cards (e.g., *Izakaya Ginza, Bar Botanica, Osteria Del Sole, Taqueria La Calavera*).
   - Instantly extracts venue name, cuisine, menu URL, table tags, and sample hero dishes.
   - Saves to personal **QR Vault** with quick launch to digital menus.
3. **Log Visits & Palate Evolution**:
   - Tap any saved venue or log a new visit with ordered dishes, flavor notes, rating, and return verdict.
   - Automatically recalibrates the user's taste profile based on liked/disliked flavors.
4. **Radar Map & Recommendations**:
   - Interactive radar view with current location (browser GPS or switchable food capital neighborhoods: NYC Lower East Side, Tokyo Shibuya, London Soho, SF Mission).
   - Venues plotted on a custom radar canvas showing distance (walking mins) and **Palate Match Score (e.g., 97% Match)**.
   - Full-stack AI Sommelier powered by `gemini-3.8-flash` that explains *why* each spot fits your taste profile and past visit patterns.

#### Visual Identity & Theme
- **Aesthetic Direction**: Contemporary nocturnal culinary editorial. Deep charcoal slate canvas (`#0d1117`) paired with warm amber accents (`#f59e0b`), brushed copper, and crisp alabaster typography.
- **Typography & Scale**: 
  - Display / Headings: `Plus Jakarta Sans` (bold, tight tracking).
  - Body & UI: `DM Sans` (balanced, highly legible for mobile menus).
  - Data & Metrics: `JetBrains Mono` / tabular numbers for distances, percentages, and prices.
- **Zero-Pill Compliance**: Metadata (cuisines, walking times, price tiers, and dates) rendered with subtle typographic separators (`·` or `/`) rather than bordered capsule badges.
- **Mobile Touch Ergonomics**:
  - Thumb-zone fixed bottom tab bar (Radar Map, QR Vault, Scanner, Taste Profile, Visit Log).
  - Minimum touch hitboxes of $44 \times 44\text{px}$.
  - Fluid bottom sheets for venue details and quick-logging.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: Dual Scanner Mode (Live Camera + High-Fidelity Simulation Presets)**
  - *Chosen Approach*: Support both native browser `navigator.mediaDevices` camera stream for real physical QR codes, plus instant pre-built sample QR codes for immediate exploration without requiring a physical restaurant menu in hand.
  - *Why*: Guarantees instant utility in any browser sandbox environment while delivering a full native camera experience on mobile devices.
- **Decision 2: Hybrid Client-Server Recommendation Pipeline**
  - *Chosen Approach*: Instant client-side cosine distance match between user flavor vector and venue vectors for zero-latency sorting, coupled with server-side `@google/genai` (`gemini-3.8-flash`) for deep, context-rich sommelier explanations.
  - *Why*: Ensures instantaneous radar map interactions while providing nuanced AI-generated reasoning tailored to exact visit notes.
- **Decision 3: Zero-Friction LocalStorage Persistence**
  - *Chosen Approach*: Comprehensive local store for vaults, logs, and custom coordinates with export/import capabilities.
  - *Why*: Private, fast, offline-capable, and requires no user registration hurdle to immediately start scanning.

---

### 4. Technical Architecture & Data Strategy

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                             PALATEPASS CLIENT                                │
│                                                                             │
│  ┌───────────────────────┐  ┌───────────────────────┐  ┌──────────────────┐ │
│  │   Mobile Viewport     │  │   Camera Scanner /    │  │  Interactive SVG │ │
│  │   Bottom Navigation   │  │   Preset QR Vault     │  │  Flavor Radar    │ │
│  └───────────┬───────────┘  └───────────┬───────────┘  └────────┬─────────┘ │
│              │                          │                       │           │
│              ▼                          ▼                       ▼           │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                App State Manager (LocalStorage Store)                  │ │
│  │   - User Profile & Flavor Vector (Savory, Spice, Sweet, Acid, Bitter)  │ │
│  │   - Collected QR Vault (URLs, Menus, Notes, Table Tags)                │ │
│  │   - Visit History Logbook (Ratings, Dishes Ordered, Return Verdict)    │ │
│  │   - User Geolocation (GPS coords + Selected Food Districts)           │ │
│  └───────────────────────────────────┬────────────────────────────────────┘ │
└──────────────────────────────────────┼──────────────────────────────────────┘
                                       │ POST /api/recommendations
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          EXPRESS API SERVER                                 │
│                                                                             │
│  ┌───────────────────────────┐         ┌──────────────────────────────────┐ │
│  │  Recommendation Proxy     │ ──────> │  @google/genai (gemini-3.8-flash)│ │
│  │  - Normalizes taste data  │         │  - Reasoned Sommelier Insights   │ │
│  │  - Contextualizes history │         │  - Pairing Suggestions           │ │
│  └───────────────────────────┘         └──────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
```

#### Core Data Entities
```ts
interface FlavorVector {
  umami: number;      // 0-100 (savory, dashi, truffle, aged cheese)
  spicy: number;      // 0-100 (capsaicin, peppercorn, wasabi)
  sweetAcid: number;  // 0-100 (ferments, citrus, balsamic, stone fruit)
  bitterHerbal: number; // 0-100 (amaro, botanicals, matcha, char)
  richness: number;   // 0-100 (butter, bone marrow, cream, frying)
}

interface VenueQRCode {
  id: string;
  name: string;
  type: 'restaurant' | 'bar' | 'cafe' | 'bistro';
  cuisine: string;
  qrPayload: string;
  menuUrl: string;
  scannedAt: string;
  location: { lat: number; lng: number; address: string; district: string };
  priceTier: '$' | '$$' | '$$$' | '$$$$';
  flavorProfile: FlavorVector;
  vibe: string;
  signatureItems: string[];
}

interface VisitLog {
  id: string;
  venueId: string;
  venueName: string;
  visitDate: string;
  dishesOrdered: string[];
  drinksOrdered: string[];
  rating: number; // 1-5
  flavorHighlights: string[];
  wouldReturn: boolean;
  notes: string;
}
```

---

### Implementation Plan Milestones

1. **Full-Stack Foundation & Express API Setup**:
   - Configure Express server with `@google/genai` integration (`gemini-3.8-flash`) under `/api/recommendations`.
   - Update `metadata.json` with `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` and project branding.
2. **Interactive Taste Quiz & Flavor Radar Component**:
   - 5-step tactile quiz calculating 5-dimension flavor vector and ambiance preference.
   - Responsive multi-polygon SVG Flavor Radar with dynamic comparison toggles.
3. **QR Scanner & Menu Vault**:
   - Real-time video canvas QR code scanner + rich interactive sample library with instant scan feedback.
   - Comprehensive QR Vault with direct menu launch, notes, tags, and quick-log buttons.
4. **Interactive Location Radar & Map View**:
   - Interactive radar sweep canvas displaying real-world or simulated venue nodes around the user.
   - Live distance metrics (walking/transit) and real-time Taste Match percentage calculation.
5. **AI Sommelier & Visit Logbook**:
   - Rich visit logger with dish tags and palate feedback.
   - Gemini-powered dining recommendations providing personalized justifications based on past favorites.
6. **Mobile Ergonomics, Polish & Compilation Verification**:
   - Ergonomic thumb navigation, pull-up bottom sheets, zero-pill styling, and verified build output.
