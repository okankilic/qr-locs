import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { isNative } from './platform';

function webVibrate(ms: number) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // unsupported — ignore
  }
}

/** Success buzz, e.g. after a QR code is recognised. */
export function tapSuccess(): void {
  if (isNative()) {
    void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
  } else {
    webVibrate(40);
  }
}

/** Light tick for minor UI confirmations. */
export function tapLight(): void {
  if (isNative()) {
    void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
  } else {
    webVibrate(10);
  }
}
