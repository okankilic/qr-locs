# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

QRLocs (formerly PalatePass) — a mobile app: a React 19 + Vite + Tailwind v4 SPA that ships as native iOS/Android apps via **Capacitor 8** (`android/`, `ios/`) and also runs as a plain web app. A single Express server (`server.ts`) proxies Gemini calls. Users scan/collect restaurant & bar QR codes, calibrate a 5-axis flavor profile via a quiz, log visits, and get location-aware recommendations. Scaffolded in Google AI Studio; the original design doc lives at `.aistudio/artifacts/brain/*/implementation_plan.md`.

## Commands

Both `package-lock.json` (npm, current) and `bun.lock` (from AI Studio, predates the Capacitor deps) exist; prefer npm.

- `npm run dev` — runs `tsx server.ts`: Express on `PORT` (default 3000) with Vite mounted as middleware (`middlewareMode`). There is no separate Vite dev server; the API and frontend share one origin.
- `npm run build` — `vite build` to `dist/`.
- `npm start` — same entry as dev; set `NODE_ENV=production` to serve `dist/` statically with SPA fallback instead of Vite middleware.
- `npm run lint` — type-check only (`tsc --noEmit`). No ESLint/Prettier configured.
- No test framework is set up.

Native (Capacitor):
- `npm run build:mobile` — `vite build && cap sync`; run after any web change before launching a native build (native apps bundle `dist/`, there is no live reload by default).
- `npm run cap:android` (`cap run android`) / `npm run cap:open:android` — needs Android Studio + Android SDK + JDK 21.
- `npm run cap:ios` (`cap open ios`) — **Mac only**. iOS uses **CocoaPods**, not SPM, because `@capacitor-mlkit/barcode-scanning` doesn't support SPM; `cap sync` runs `pod install` on a Mac. Podfile/Xcode deployment target is 15.5 (ML Kit minimum).
- iOS without a Mac: `.github/workflows/ios-testflight.yml` (manual `workflow_dispatch`) builds on a GitHub macOS runner and uploads to TestFlight with Xcode cloud-managed signing (App Store Connect API key, Admin role; `ios/ExportOptions.plist`). Needs repo secrets `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and optionally the variable `VITE_API_BASE_URL`. TestFlight rejects duplicate build numbers, so each upload needs a new commit (the version hook bumps the build). Alternative: `codemagic.yaml` (workflow `ios-testflight`, manual start only) with Codemagic-managed signing via an App Store Connect API key integration and the env group `qrlocs` holding the `VITE_*` vars; see its header for setup.
- Native permissions live in `android/app/src/main/AndroidManifest.xml` (camera, location, ML Kit `barcode_ui` meta-data) and `ios/App/App/Info.plist` (`NSCameraUsageDescription`, `NSLocationWhenInUseUsageDescription`). Adding a plugin that needs a permission means editing both.

Env: copy `.env.example` to `.env.local` for local dev (or `.env`) and set `GEMINI_API_KEY`. `server.ts` loads `.env.local` then `.env` via dotenv (first value wins, real env vars win over both) and Vite reads the same files with the same precedence for `VITE_*`; server-only keys are never exposed to the client. `VITE_API_BASE_URL` is baked into the client at build time: unset for web (same-origin `/api`), set to the hosted server (or a LAN IP for device testing) for native builds. `server.ts` allows CORS from the Capacitor origins (`capacitor://localhost`, `https://localhost`, `http://localhost`) plus `CORS_ORIGINS`. `DISABLE_HMR=true` turns off HMR and file watching (AI Studio sets this during agent edits — leave that `vite.config.ts` logic intact).

Accounts (Supabase, **sign-in is required**): set `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (public, baked into the client; without them the app only shows a setup notice) and server-only `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` (used by `DELETE /api/account`; never prefix with `VITE_`). Run `supabase/migrations/0001_accounts.sql` in the project's SQL editor. Auth emails (confirm signup, reset password, change email) use **`{{ .ConfirmationURL }}` links** with the **PKCE** flow: Supabase redirects to `authRedirectUrl()` (`src/native/deepLinks.ts`) with a one-time `?code=` (+ `sb_flow_id`), and `AuthContext` redeems it with `exchangeCodeForSession` using the verifier stored on this device (`detectSessionInUrl: false`, same path on both platforms). Never call `setSession` with tokens taken from a URL (login CSRF / scheme hijacking). Consequence: a link only completes on the device that requested it; signup confirmation still takes effect elsewhere, so the user can just sign in with their password. Web lands on `window.location.origin`; native uses the custom scheme `com.okankilic.qrlocs://auth-callback`, registered in `AndroidManifest.xml` (intent-filter) and `Info.plist` (`CFBundleURLTypes`). In the dashboard, Authentication → URL Configuration → Redirect URLs must include `http://localhost:3000/**`, `com.okankilic.qrlocs://auth-callback` and the production web origin, or Supabase falls back to the Site URL. A recovery exchange emits `PASSWORD_RECOVERY`, which sets `recoveryPending`, and the gate shows `SetPasswordScreen` before the app.

Versioning: a post-commit hook (`.githooks/post-commit` → `scripts/bump-version.mjs`, enabled by `npm install` via the `prepare` script setting `core.hooksPath`) bumps the version on **every commit** from its conventional-commit prefix (`type!:` or a `BREAKING CHANGE:` footer → major, `feat:` → minor, anything else → patch), increments the build number, and amends both into the same commit. It keeps `package.json`, `package-lock.json`, Android `versionName`/`versionCode` and iOS `MARKETING_VERSION`/`CURRENT_PROJECT_VERSION` in sync, so never edit those by hand, and write commit messages with a conventional prefix. It skips amends, merges, rebases and cherry-picks; opt out for one commit with `SKIP_VERSION_BUMP=1`. Parallel branches each bump, so merges can conflict on the version lines: keep the higher build number.

## Architecture

**Server (`server.ts`)** — `DELETE /api/account` (verifies the bearer JWT with a lazily created service-role Supabase client, then `auth.admin.deleteUser`; 503 if unconfigured) plus two Gemini JSON endpoints, both using `@google/genai` with `responseMimeType: 'application/json'` and a `responseSchema`; the model ID is hardcoded in each call:
- `POST /api/recommendations` — builds a sommelier prompt from flavor profile, visit history, location, and `candidateVenues`. On any Gemini failure it returns a locally computed Euclidean-distance ranking with `fallbackUsed: true` (still HTTP 200).
- `POST /api/analyze-qr` — infers venue metadata + flavor profile from a QR payload/URL. Returns 500 on failure.

If you change a response shape, update the `responseSchema` in `server.ts`, the types in `src/types/dining.ts`, and the client-side fallbacks together.

**Native adapter layer (`src/native/`)** — the rule: components never call `navigator.*` device APIs or Capacitor plugins directly; they go through these modules, which use the plugin when `isNative()` and the browser API otherwise, so the web build keeps working:
- `scanner.ts` — ML Kit `startScan`. The camera renders *behind* the WebView, so it toggles `native-scanning` on `<html>`/`<body>`; CSS in `index.css` hides everything except `.native-scan-overlay` (rendered by `QRScannerView`). Web still uses `getUserMedia` + `jsqr`.
- `secureStorage.ts` (auth session in Keychain/Keystore), `deepLinks.ts` (auth email-link redirect URL + `appUrlOpen`/launch-URL handling), `location.ts` (GPS), `haptics.ts`, `share.ts` (native sheet → Web Share → clipboard), `openUrl.ts` (in-app browser for menu links — use `openMenu`, not `<a target=_blank>`).
- `bootstrap.ts` — called from `main.tsx`: system-bar style, splash hide (`launchAutoHide: false` in `capacitor.config.ts`), Android back button. Since navigation is tab state, `AppShell.tsx` registers `setBackHandler` (close quiz → go to radar tab → exit).
- API calls use `apiUrl()` from `src/lib/api.ts`.
- Safe areas: WebView is edge-to-edge on both platforms (`viewport-fit=cover`); the header and `BottomNavBar` pad with `env(safe-area-inset-*)`. New fixed/sticky edge UI must do the same.

**Auth (`src/auth/AuthContext.tsx`, `src/lib/supabase.ts`)** — `AuthProvider` (in `main.tsx`) exposes `useAuth()`. `App.tsx` is only a gate: setup notice → loading → `AuthScreen` → `SetPasswordScreen` (after a reset link) → `<AppShell key={user.id}>`. On native the Supabase session (including the PKCE verifier) is stored in the iOS Keychain / Android Keystore via `src/native/secureStorage.ts` (`@aparajita/capacitor-secure-storage`, device-only items; sessions from older builds are migrated out of `@capacitor/preferences` on first read). `android:allowBackup` is false. Callback URL text is never displayed: error codes map to fixed messages in `AuthContext`. `onBeforeSignOut` lets data layers flush/clear before sign-out or account deletion. Account settings live in `AccountView`, reached from the header icon (`activeTab === 'account'`, not in `BottomNavBar`).

**Client state** — no router or state library. `src/AppShell.tsx` owns all app state (`venues`, `userProfile`, `visitLogs`, `currentNeighborhood`) via `useUserData(userId)` (`src/lib/useUserData.ts`): one `user_data` row per user (jsonb columns, RLS `auth.uid() = user_id`), debounce-upserted ~800ms after changes and on backgrounding, last-write-wins across devices. A per-user cache (`qrlocs_<userId>_data` in localStorage) gives instant/offline start and is cleared on sign-out. On a user's first login the row is created from pre-account `palatepass_*` localStorage keys (old name kept on purpose) if present (then those keys are removed), else from `src/data/initialData.ts`. Data is passed down as props. Navigation is an `activeTab` switch (`radar | vault | scan | sommelier | palate | logbook | account`) driven by both the header nav and `BottomNavBar`; `palate` and `logbook` share one container with a sub-view toggle. Changing `initialData.ts` only affects accounts created afterwards.

Notable cross-cutting behavior in `AppShell.tsx`: logging a visit with rating ≥ 4 nudges the user's flavor vector 15% toward that venue's profile, and marks the venue `isVisited`.

**Graceful degradation everywhere** — every Gemini call has a client-side fallback so the app works without a Gemini key (Supabase, however, is required):
- `QRScannerView` first matches payloads against known/preset venues locally, only calling `/api/analyze-qr` for unknown codes, and synthesizes a fallback venue on error. Live scanning uses `jsqr` on camera frames drawn to a canvas.
- `RecommendationsView` falls back to `calculateTasteMatch` if `/api/recommendations` fails.

**Flavor model** — `FlavorVector` (`umami`, `spicy`, `sweetAcid`, `bitterHerbal`, `richness`, each 0–100) is the core data type. Its axis order/keys are repeated in `src/utils/flavorMath.ts` (match scoring, radar SVG geometry), the Gemini prompts/schemas in `server.ts`, and the quiz. Distance/bearing helpers in `flavorMath.ts` drive the radar map placement.

## Conventions

- Dark "nocturnal editorial" theme: Tailwind v4 with tokens in `@theme` in `src/index.css` (fonts DM Sans / Plus Jakarta Sans / JetBrains Mono, amber accent). Components mostly use inline arbitrary hex classes (e.g. `bg-[#121824]`) — match the surrounding palette.
- Design rules from the plan: metadata separated by `·` or `/` rather than pill/capsule badges; touch targets ≥ 44px; thumb-zone bottom nav.
- Icons from `lucide-react`; animation via `motion`.
- `@/*` path alias resolves to the repo root (not `src/`).
