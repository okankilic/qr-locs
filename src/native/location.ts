import { Geolocation } from '@capacitor/geolocation';
import { isNative } from './platform';

export interface Coords {
  lat: number;
  lng: number;
}

/** Current device position via the native GPS plugin, or the browser Geolocation API on web. */
export async function getCurrentPosition(): Promise<Coords> {
  if (isNative()) {
    let perm = await Geolocation.checkPermissions();
    if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
      perm = await Geolocation.requestPermissions();
    }
    if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
      throw new Error('Location permission was denied.');
    }
    const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 });
    return { lat: pos.coords.latitude, lng: pos.coords.longitude };
  }

  if (!navigator.geolocation) {
    throw new Error('Geolocation is not supported by your browser.');
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      reject,
      { timeout: 10000, enableHighAccuracy: true }
    );
  });
}
