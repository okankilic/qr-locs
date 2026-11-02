import { FlavorVector, VenueLocation, VenueQRCode, VisitLog } from '../types/dining';

// Calculate Great Circle distance between two lat/lng coordinates in km
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Format distance cleanly (e.g. "350 m" or "1.2 km")
export function formatDistance(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

// Format walking time
export function estimateWalkMinutes(distanceKm: number): string {
  const mins = Math.max(1, Math.round(distanceKm * 12.5));
  return `${mins} min walk`;
}

// Calculate compass bearing from user to venue (0-360 degrees, 0 = North, 90 = East)
export function calculateBearing(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const y = Math.sin(((lon2 - lon1) * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180);
  const x =
    Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
    Math.sin((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.cos(((lon2 - lon1) * Math.PI) / 180);
  const θ = Math.atan2(y, x);
  const brng = ((θ * 180) / Math.PI + 360) % 360;
  return brng;
}

// Calculate personalized taste compatibility match percentage (0-100%)
export function calculateTasteMatch(
  userVector: FlavorVector,
  venueVector: FlavorVector,
  visitHistory: VisitLog[] = []
): number {
  const keys: (keyof FlavorVector)[] = ['umami', 'spicy', 'sweetAcid', 'bitterHerbal', 'richness'];

  // Normalized Euclidean distance across 5 dimensions (0-100 scale)
  let sumSqDiff = 0;
  for (const k of keys) {
    const diff = (userVector[k] - venueVector[k]) / 100;
    sumSqDiff += diff * diff;
  }
  const maxPossible = Math.sqrt(5); // ~2.236
  const distance = Math.sqrt(sumSqDiff);
  const rawSimilarity = Math.max(0, 1 - distance / maxPossible); // 0 to 1

  // Map to friendly range 65% - 99%
  let score = Math.round(65 + rawSimilarity * 34);

  // Bonus points if user logged a high rating at a venue with similar flavor profile
  const highRatedSpots = visitHistory.filter((v) => v.rating >= 4);
  if (highRatedSpots.length > 0) {
    // Slight reinforcement bonus (+2% to +4%)
    score = Math.min(99, score + 3);
  }

  return score;
}

// Generate SVG points for a 5-axis Flavor Radar Polygon
export function getRadarCoordinates(
  vector: FlavorVector,
  cx: number,
  cy: number,
  radius: number
): { x: number; y: number }[] {
  const axes: (keyof FlavorVector)[] = ['umami', 'spicy', 'sweetAcid', 'bitterHerbal', 'richness'];
  const totalAxes = axes.length;

  return axes.map((axis, index) => {
    // Angle in radians, starting at top (-PI/2)
    const angle = (Math.PI * 2 * index) / totalAxes - Math.PI / 2;
    const value = Math.max(10, Math.min(100, vector[axis])) / 100;
    const r = radius * value;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  });
}

export function pointsToSvgPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  return `M ${points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')} Z`;
}
