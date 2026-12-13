import { useEffect, useRef } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
}

export function useScreenWakeLock(active: boolean): void {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    let cancelled = false;

    const release = async () => {
      const current = sentinelRef.current;
      sentinelRef.current = null;
      if (current && !current.released) {
        try {
          await current.release();
        } catch {
          // Ignore wake lock release error
        }
      }
    };

    const request = async () => {
      if (!active || cancelled) return;
      if (typeof navigator === 'undefined') return;
      const wl = (navigator as unknown as {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      }).wakeLock;
      if (!wl) return;
      try {
        const sentinel = await wl.request('screen');
        if (cancelled) {
          await sentinel.release();
        } else {
          sentinelRef.current = sentinel;
        }
      } catch {
        // Ignore wake lock rejection (battery saver / iOS older versions)
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && active) {
        void request();
      }
    };

    if (active) {
      void request();
      document.addEventListener('visibilitychange', onVisibility);
    } else {
      void release();
    }

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      void release();
    };
  }, [active]);
}
