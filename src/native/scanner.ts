import { BarcodeFormat, BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import type { PluginListenerHandle } from '@capacitor/core';

/**
 * Native ML Kit QR scanning. The camera preview is rendered *behind* the WebView,
 * so while scanning we add `native-scanning` to <html> and <body>, which (see index.css) hides
 * the whole DOM except elements marked `.native-scan-overlay`.
 */

const ACTIVE_CLASS = 'native-scanning';
let listener: PluginListenerHandle | null = null;
// Incremented on every start/stop so stale callbacks and in-flight starts are ignored.
let session = 0;

export class CameraPermissionError extends Error {
  constructor() {
    super('Camera permission was denied.');
    this.name = 'NotAllowedError';
  }
}

async function ensureCameraPermission(): Promise<void> {
  let { camera } = await BarcodeScanner.checkPermissions();
  if (camera !== 'granted' && camera !== 'limited') {
    ({ camera } = await BarcodeScanner.requestPermissions());
  }
  if (camera !== 'granted' && camera !== 'limited') {
    throw new CameraPermissionError();
  }
}

function setActive(active: boolean) {
  document.documentElement.classList.toggle(ACTIVE_CLASS, active);
  document.body.classList.toggle(ACTIVE_CLASS, active);
}

/** Starts scanning; `onCode` fires once with the first QR payload, then scanning stops. */
export async function startNativeScan(onCode: (payload: string) => void): Promise<void> {
  await stopNativeScan();
  const mySession = session;

  await ensureCameraPermission();
  if (mySession !== session) return; // cancelled while the permission prompt was open

  setActive(true);
  listener = await BarcodeScanner.addListener('barcodesScanned', (event) => {
    if (mySession !== session) return;
    const payload = event.barcodes.find((b) => b.rawValue)?.rawValue;
    if (!payload) return;
    void stopNativeScan();
    onCode(payload);
  });

  try {
    await BarcodeScanner.startScan({ formats: [BarcodeFormat.QrCode] });
  } catch (err) {
    await stopNativeScan();
    throw err;
  }
  if (mySession !== session) await stopNativeScan(); // cancelled while the camera was starting
}

export async function stopNativeScan(): Promise<void> {
  session++;
  setActive(false);
  if (listener) {
    const l = listener;
    listener = null;
    await l.remove();
  }
  try {
    await BarcodeScanner.stopScan();
  } catch {
    // not scanning — ignore
  }
}
