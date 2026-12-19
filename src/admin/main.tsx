// Entry for the web-only admin panel (admin.html, served at /admin by server.ts).
// Shares the app's Supabase client, so a browser session signed in to the app carries over.
import { createRoot } from 'react-dom/client';
import { AuthProvider } from '../auth/AuthContext';
import AdminApp from './AdminApp';
import '../index.css';

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <AdminApp />
  </AuthProvider>
);
