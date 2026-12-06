/**
 * Base URL of the Express API (server.ts).
 * - Web/dev: unset → same-origin relative paths ("/api/...").
 * - Native builds: set VITE_API_BASE_URL at build time to the hosted server, e.g. https://palatepass-xyz.a.run.app
 */
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export const apiUrl = (path: string): string => `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
