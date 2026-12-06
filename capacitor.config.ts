import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.palatepass.app',
  appName: 'PalatePass',
  webDir: 'dist',
  backgroundColor: '#0b0f15',
  plugins: {
    SystemBars: {
      // Edge-to-edge WebView; env(safe-area-inset-*) carries the real insets on Android too.
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'DARK',
    },
    SplashScreen: {
      launchAutoHide: false, // hidden from src/native/bootstrap.ts once React has mounted
      backgroundColor: '#0b0f15',
      showSpinner: false,
    },
  },
};

export default config;
