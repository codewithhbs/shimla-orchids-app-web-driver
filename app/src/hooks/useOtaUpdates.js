// OTA updates via expo-updates against our own server (backend /api/v1/ota/manifest).
//
// Flow:
// 1. Cold start: expo-updates (checkAutomatically ON_LOAD, fallbackToCacheTimeout 0) launches the
//    cached bundle immediately and checks/downloads in the background — launch is never blocked.
// 2. Resume: when the app returns to the foreground (max once per 30 min) we check + download again.
// 3. A downloaded update is applied on the next cold start. If the server marks it `mandatory`, we show
//    a short notice and reload right away; otherwise a small optional "Restart" banner is shown.
// 4. Safety: the bundle hash and (when configured) the manifest signature are verified natively, and
//    expo-updates automatically falls back to the previous working update if a new one crashes on launch.
// OTA only ships JS + assets. Native changes need a store build with a new app version (= new runtime).
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Updates from 'expo-updates';

const RESUME_INTERVAL = 30 * 60 * 1000;

export function useOtaUpdates() {
  const enabled = !__DEV__ && Updates.isEnabled;
  const { isUpdatePending, downloadedUpdate } = Updates.useUpdates();
  const lastCheck = useRef(Date.now());
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    const sub = AppState.addEventListener('change', async (state) => {
      if (state !== 'active' || Date.now() - lastCheck.current < RESUME_INTERVAL) return;
      lastCheck.current = Date.now();
      try {
        const res = await Updates.checkForUpdateAsync();
        if (res.isAvailable || res.isRollBackToEmbedded) await Updates.fetchUpdateAsync();
      } catch { /* offline or server down: try again next resume */ }
    });
    return () => sub.remove();
  }, [enabled]);

  const extra = downloadedUpdate?.manifest?.extra || {};
  const pending = enabled && isUpdatePending;
  return {
    pending: pending && !dismissed,
    mandatory: pending && Boolean(extra.mandatory),
    // A rollback directive has no manifest; treat it like a mandatory fix
    rollback: pending && downloadedUpdate?.type === Updates.UpdateInfoType.ROLLBACK,
    notes: extra.notes || '',
    dismiss: () => setDismissed(true),
    restart: () => Updates.reloadAsync().catch(() => {}),
  };
}
