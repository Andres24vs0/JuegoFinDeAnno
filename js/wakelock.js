// Screen Wake Lock manager with silent fallback

let wakeLockSentinel = null;
let wantWakeLock = false;

export async function requestWakeLock() {
  wantWakeLock = true;
  if (!('wakeLock' in navigator)) return;
  try {
    if (wakeLockSentinel && !wakeLockSentinel.released) return;
    wakeLockSentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel.addEventListener('release', () => {
      wakeLockSentinel = null;
    });
  } catch {
    // Silent fallback when battery saver or browser blocks wakeLock
  }
}

export async function releaseWakeLock() {
  wantWakeLock = false;
  if (wakeLockSentinel) {
    try {
      await wakeLockSentinel.release();
    } catch {
      // ignore
    }
    wakeLockSentinel = null;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && wantWakeLock) {
    requestWakeLock();
  }
});
