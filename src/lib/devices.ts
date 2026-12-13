import { useCallback, useEffect, useState } from 'react';

type DeviceKind = 'audioinput' | 'videoinput';

export function useDevices(kind: DeviceKind) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);

  const refresh = useCallback(async () => {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      setDevices(all.filter((device) => device.kind === kind));
    } catch {
      setDevices([]);
    }
  }, [kind]);

  useEffect(() => {
    void refresh();
    navigator.mediaDevices?.addEventListener('devicechange', refresh);
    return () => navigator.mediaDevices?.removeEventListener('devicechange', refresh);
  }, [refresh]);

  return devices;
}
