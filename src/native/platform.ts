import { Capacitor } from '@capacitor/core';

/** True when running inside the iOS/Android Capacitor shell (not a browser). */
export const isNative = (): boolean => Capacitor.isNativePlatform();

export const platform = (): 'ios' | 'android' | 'web' =>
  Capacitor.getPlatform() as 'ios' | 'android' | 'web';
