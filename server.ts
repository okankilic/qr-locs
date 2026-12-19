import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { registerAdminRoutes } from './server/admin';

// .env.local (personal, git-ignored) wins over .env; dotenv never overrides already-set vars,
// so real environment variables (e.g. on the host) still take precedence over both.
dotenv.config({ path: ['.env.local', '.env'], quiet: true });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));

// CORS for the native apps: Capacitor serves the bundled UI from these origins
// (iOS: capacitor://localhost, Android: https://localhost). Extra origins via CORS_ORIGINS (comma-separated).
const allowedOrigins = new Set([
  'capacitor://localhost',
  'https://localhost',
  'http://localhost',
  ...(process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
]);

app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

// Server-side Google GenAI initialization
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Personalized AI Dining Sommelier recommendations endpoint
app.post('/api/recommendations', async (req, res) => {
  // Declared outside the try so the fallback in the catch block can use them.
  const { flavorProfile, ambiancePreferences, visitHistory, userLocation, candidateVenues } = req.body ?? {};
  try {

    if (!candidateVenues || !Array.isArray(candidateVenues)) {
      return res.status(400).json({ error: 'candidateVenues array is required' });
    }

    const prompt = `You are an elite, Michelin-trained sommelier and hyper-local dining concierge. 
Analyze this diner's sensory profile and visit history against the nearby restaurant and bar candidates.

DINER SENSORY PROFILE:
- Umami / Savory affinity: ${flavorProfile?.umami ?? 50}/100
- Spice / Capsaicin heat tolerance: ${flavorProfile?.spicy ?? 50}/100
- Sweet & Acidic / Citrus balance: ${flavorProfile?.sweetAcid ?? 50}/100
- Bitter & Botanical / Herbal depth: ${flavorProfile?.bitterHerbal ?? 50}/100
- Richness / Butter / Fat preference: ${flavorProfile?.richness ?? 50}/100
- Preferred dining ambiance: ${(ambiancePreferences || []).join(', ') || 'Eclectic neighborhood spots'}

DINER PAST VISIT HISTORY & LOGS:
${
  visitHistory && visitHistory.length > 0
    ? visitHistory
        .map(
          (v: any) =>
            `- "${v.venueName}" (${v.rating}★, would return: ${v.wouldReturn ? 'Yes' : 'No'}): Ordered [${(v.dishesOrdered || []).join(', ')}, ${(v.drinksOrdered || []).join(', ')}]. Highlights: "${v.flavorHighlights?.join(', ') || ''}". User notes: "${v.notes || ''}"`
        )
        .join('\n')
    : 'No logged past visits yet. Base recommendations purely on calibrated flavor vector and location.'
}

CURRENT DINER LOCATION:
${userLocation?.neighborhoodName || 'Downtown Dining Hub'} (Coordinates: ${userLocation?.lat?.toFixed(4)}, ${userLocation?.lng?.toFixed(4)})

NEARBY CANDIDATE VENUES:
${candidateVenues
  .map(
    (v: any) =>
      `ID: ${v.id} | Name: "${v.name}" (${v.type}, ${v.cuisine}, Price: ${v.priceTier}, Distance: ${v.distanceKm ? (v.distanceKm * 1000).toFixed(0) + 'm' : 'Walking distance'}) | Vibe: ${v.vibe} | Flavor metrics: Umami=${v.flavorProfile?.umami}, Spice=${v.flavorProfile?.spicy}, SweetAcid=${v.flavorProfile?.sweetAcid}, BitterHerbal=${v.flavorProfile?.bitterHerbal}, Richness=${v.flavorProfile?.richness} | Signature Items: ${(v.signatureItems || []).join(', ')}`
  )
  .join('\n')}

Generate a tailored dining guide in JSON format:
1. "sommelierHighlight": A warm, evocative 2-3 sentence introductory overview celebrating the diner's specific palate quirks (referencing concrete flavor notes or past spots).
2. "rankedRecommendations": A ranked list of the top matching candidate venues (up to 4 spots). For each venue, include:
   - "venueId": exact ID from candidate list
   - "matchScore": integer percentage (70 to 99) based on flavor profile alignment and visit history sentiment
   - "palateRationale": 1-2 sharp sentences explaining specifically why their palate (e.g., umami affinity or favorite dish from past visit) will adore this venue
   - "mustOrderFood": Recommended dish that matches their taste vector
   - "mustOrderDrink": Recommended cocktail/wine/drink pairing
   - "idealTime": e.g. "Golden hour cocktail", "Late night supper", "Cozy intimate dinner"
3. "crawlSuggestion": A recommended 2-stop night itinerary (e.g., Dinner spot followed by a nearby cocktail bar or dessert) with transit/walk tip.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            sommelierHighlight: { type: Type.STRING },
            rankedRecommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  venueId: { type: Type.STRING },
                  matchScore: { type: Type.INTEGER },
                  palateRationale: { type: Type.STRING },
                  mustOrderFood: { type: Type.STRING },
                  mustOrderDrink: { type: Type.STRING },
                  idealTime: { type: Type.STRING },
                },
                required: ['venueId', 'matchScore', 'palateRationale', 'mustOrderFood', 'mustOrderDrink'],
              },
            },
            crawlSuggestion: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                stop1Name: { type: Type.STRING },
                stop2Name: { type: Type.STRING },
              },
              required: ['title', 'description', 'stop1Name', 'stop2Name'],
            },
          },
          required: ['sommelierHighlight', 'rankedRecommendations', 'crawlSuggestion'],
        },
      },
    });

    const outputText = response.text;
    if (!outputText) {
      throw new Error('Empty response received from Gemini API');
    }

    const data = JSON.parse(outputText);
    return res.json(data);
  } catch (error: any) {
    console.error('Error generating dining recommendations:', error);
    // Robust fallback synthesizing recommendations directly from candidates and flavor vectors
    const rankedRecommendations = (candidateVenues || [])
      .map((v: any) => {
        const u = flavorProfile || { umami: 75, spicy: 50, sweetAcid: 60, bitterHerbal: 65, richness: 60 };
        const f = v.flavorProfile || { umami: 50, spicy: 50, sweetAcid: 50, bitterHerbal: 50, richness: 50 };
        const diff = Math.sqrt(
          Math.pow((u.umami - f.umami)/100, 2) +
          Math.pow((u.spicy - f.spicy)/100, 2) +
          Math.pow((u.sweetAcid - f.sweetAcid)/100, 2) +
          Math.pow((u.bitterHerbal - f.bitterHerbal)/100, 2) +
          Math.pow((u.richness - f.richness)/100, 2)
        );
        const score = Math.min(99, Math.max(70, Math.round(99 - diff * 20)));
        return {
          venueId: v.id,
          matchScore: score,
          palateRationale: `Exceptional harmony with your preference for ${v.cuisine} and ${v.flavorProfile?.umami > 70 ? 'high umami depths' : 'refined botanical balance'}.`,
          mustOrderFood: (v.signatureItems && v.signatureItems[0]) || 'Signature House Specialty',
          mustOrderDrink: (v.signatureItems && v.signatureItems[1]) || 'Curated Cocktail Pairing',
          idealTime: v.type === 'bar' ? 'Late-night cocktail' : 'Evening tasting dinner',
        };
      })
      .sort((a: any, b: any) => b.matchScore - a.matchScore)
      .slice(0, 4);

    return res.json({
      sommelierHighlight: `Curated for your palate vector with targeted compatibility in savory umami and night-out atmosphere in ${userLocation?.neighborhoodName || 'Downtown'}.`,
      rankedRecommendations,
      crawlSuggestion: {
        title: 'The Neighborhood Night Out',
        description: 'Start with small plates followed by an intimate digestif.',
        stop1Name: rankedRecommendations[0] ? (candidateVenues.find((v: any) => v.id === rankedRecommendations[0].venueId)?.name || 'Dinner') : 'Dinner',
        stop2Name: rankedRecommendations[1] ? (candidateVenues.find((v: any) => v.id === rankedRecommendations[1].venueId)?.name || 'Cocktail Lounge') : 'Cocktail Lounge',
      },
      fallbackUsed: true,
    });
  }
});

// QR Code Menu Extraction & Flavor Intelligence Analysis
app.post('/api/analyze-qr', async (req, res) => {
  try {
    const { qrPayload, rawText } = req.body;

    const prompt = `Analyze this restaurant/bar QR code payload or menu URL:
"${qrPayload || rawText}"

Infer or extrapolate:
1. Venue Name (clean title)
2. Venue Type: ("restaurant", "bar", "cafe", or "bistro")
3. Cuisine style (e.g. "Japanese Izakaya", "Oaxacan Mezcaleria", "Natural Wine & Small Plates")
4. Flavor profile estimates on 0-100 scale: umami, spicy, sweetAcid, bitterHerbal, richness
5. Likely price tier: "$", "$$", "$$$", or "$$$$"
6. 3-4 likely signature dishes or drink specialties
7. Atmosphere vibe summary (1 sentence)`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            type: { type: Type.STRING },
            cuisine: { type: Type.STRING },
            priceTier: { type: Type.STRING },
            vibe: { type: Type.STRING },
            signatureItems: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            flavorProfile: {
              type: Type.OBJECT,
              properties: {
                umami: { type: Type.INTEGER },
                spicy: { type: Type.INTEGER },
                sweetAcid: { type: Type.INTEGER },
                bitterHerbal: { type: Type.INTEGER },
                richness: { type: Type.INTEGER },
              },
              required: ['umami', 'spicy', 'sweetAcid', 'bitterHerbal', 'richness'],
            },
          },
          required: ['name', 'type', 'cuisine', 'priceTier', 'vibe', 'signatureItems', 'flavorProfile'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    return res.json(parsed);
  } catch (error: any) {
    console.error('Error parsing QR payload:', error);
    return res.status(500).json({ error: 'Failed to analyze QR code payload' });
  }
});

// Supabase admin client (service role) — used for account deletion and the admin API.
// Created lazily so the Gemini endpoints keep working without Supabase config.
let supabaseAdmin: SupabaseClient | null = null;
function getSupabaseAdmin(): SupabaseClient | null {
  if (supabaseAdmin) return supabaseAdmin;
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  supabaseAdmin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return supabaseAdmin;
}

// Delete the caller's account. Their user_data row is removed by ON DELETE CASCADE.
app.delete('/api/account', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return res.status(503).json({ error: 'Account deletion is not configured on the server' });
  }

  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Missing bearer token' });
  }

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(data.user.id);
  if (deleteError) {
    console.error('Error deleting account:', deleteError);
    return res.status(500).json({ error: 'Failed to delete account' });
  }
  return res.sendStatus(204);
});

// Staff-only admin API (/api/admin/*): roles, venue catalog, review queue, users, audit log.
registerAdminRoutes(app, getSupabaseAdmin);

// The admin panel is a second Vite entry (admin.html); serve it for /admin and /admin/*.
app.use((req, _res, next) => {
  if (req.path === '/admin' || req.path.startsWith('/admin/')) req.url = '/admin.html';
  next();
});

// Setup Vite development server or production static serving
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`QRLocs server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
