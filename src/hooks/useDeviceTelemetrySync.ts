import { useEffect, useMemo, useState } from 'react';
import { DeviceTelemetryState } from '../types/scheduler';
import {
  BridgeCapabilities,
  getTelemetryBridge,
} from '../services/telemetryBridge';

export type { BridgeCapabilities };

export function useDeviceTelemetrySync(
  enabled: boolean,
  onSync: (patch: Partial<DeviceTelemetryState>) => void
): BridgeCapabilities {
  const bridge = useMemo(() => getTelemetryBridge(), []);
  const [caps, setCaps] = useState<BridgeCapabilities>(() => bridge.getCapabilities());

  useEffect(() => {
    const unsubscribe = bridge.subscribe((snapshot, nextCaps) => {
      setCaps(nextCaps);
      if (!enabled) return;

      const patch: Partial<DeviceTelemetryState> = {
        networkMode: snapshot.networkMode,
      };
      if (snapshot.batteryPct !== null) {
        patch.batteryPct = snapshot.batteryPct;
      }
      if (snapshot.isCharging !== null) {
        patch.isCharging = snapshot.isCharging;
      }
      onSync(patch);
    });

    return unsubscribe;
  }, [bridge, enabled, onSync]);

  return caps;
}
