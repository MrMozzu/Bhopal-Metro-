import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';

export type LocationState =
  | { kind: 'idle' }
  | { kind: 'requesting' }
  | { kind: 'denied' }
  | { kind: 'unavailable' }
  | { kind: 'ok'; lat: number; lon: number; accuracyM: number | null };

/**
 * Foreground location only. Nothing starts until `start()` is called (user action),
 * and the watch stops when the screen unmounts or `stop()` is called.
 */
export function useLocation() {
  const [state, setState] = useState<LocationState>({ kind: 'idle' });
  const sub = useRef<Location.LocationSubscription | null>(null);

  const stop = useCallback(() => {
    sub.current?.remove();
    sub.current = null;
    setState({ kind: 'idle' });
  }, []);

  const start = useCallback(async () => {
    if (sub.current) return;
    setState({ kind: 'requesting' });
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setState({ kind: 'denied' });
        return;
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        setState({ kind: 'unavailable' });
        return;
      }
      sub.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 20, timeInterval: 5000 },
        (loc) => setState({ kind: 'ok', lat: loc.coords.latitude, lon: loc.coords.longitude, accuracyM: loc.coords.accuracy ?? null }),
        () => setState({ kind: 'unavailable' }),
      );
    } catch {
      setState({ kind: 'unavailable' });
    }
  }, []);

  useEffect(() => () => sub.current?.remove(), []);

  return { state, start, stop, active: state.kind === 'ok' || state.kind === 'requesting' };
}
