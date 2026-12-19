export interface FlavorVector {
  umami: number; // 0-100 (savory, dashi, truffle, aged cheese, roasted meats)
  spicy: number; // 0-100 (capsaicin, chili oil, wasabi, peppercorn)
  sweetAcid: number; // 0-100 (fermented, citrus, natural wine, pickled, bright acids)
  bitterHerbal: number; // 0-100 (amari, botanical gin, espresso, charred brassicas)
  richness: number; // 0-100 (butter, bone marrow, bone broth, fried crunch, cream)
}

export type VenueType = 'restaurant' | 'bar' | 'cafe' | 'bistro';

export interface VenueLocation {
  lat: number;
  lng: number;
  address: string;
  district: string;
  city: string;
}

export interface VenueQRCode {
  id: string;
  name: string;
  type: VenueType;
  cuisine: string;
  qrPayload: string;
  menuUrl: string;
  scannedAt: string;
  location: VenueLocation;
  priceTier: '$' | '$$' | '$$$' | '$$$$';
  flavorProfile: FlavorVector;
  vibe: string;
  signatureItems: string[];
  tableNumber?: string;
  notes?: string;
  heroImage?: string;
  isVisited?: boolean;
  personalRating?: number;
}

export interface VisitLog {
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

export interface DinerProfile {
  name: string;
  personaTitle: string;
  calibrated: boolean;
  flavorVector: FlavorVector;
  ambiancePreferences: string[];
  drinkPreferences: string[];
  dietaryRestrictions: string[];
}

export interface RecommendedVenueItem {
  venueId: string;
  matchScore: number;
  palateRationale: string;
  mustOrderFood: string;
  mustOrderDrink: string;
  idealTime?: string;
}

export interface RecommendationResponse {
  sommelierHighlight: string;
  rankedRecommendations: RecommendedVenueItem[];
  crawlSuggestion?: {
    title: string;
    description: string;
    stop1Name: string;
    stop2Name: string;
  };
}

export interface NeighborhoodOption {
  id: string;
  name: string;
  city: string;
  lat: number;
  lng: number;
  description: string;
}

/** Staff role; users without a `user_roles` row are plain `user`s. */
export type AppRole = 'admin' | 'moderator' | 'user';

export type VenueStatus = 'approved' | 'pending' | 'rejected';

/** A row of the shared `venues` catalog (supabase/migrations/0002_admin.sql). */
export interface CatalogVenueRow {
  id: string;
  match_key: string;
  qr_payload: string;
  name: string;
  type: VenueType;
  cuisine: string;
  menu_url: string;
  location: Partial<VenueLocation>;
  price_tier: VenueQRCode['priceTier'];
  flavor_profile: FlavorVector;
  vibe: string;
  signature_items: string[];
  hero_image: string | null;
  featured: boolean;
  status: VenueStatus;
  submitted_by: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  submission_count: number;
  created_at: string;
  updated_at: string;
}
