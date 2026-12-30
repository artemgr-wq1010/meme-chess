import { useEffect, useRef, useState } from 'react';
import { shouldUseFullVfx } from '../utils/vfxSettings.js';
import { resolveVfxForEvent } from './vfx/index.js';

/**
 * Lightweight SVG + CSS overlay sitting strictly over the 8x8 chess board.
 * Keeps a queue of concurrent active VFX instances so rapid consecutive actions
 * never abruptly cut off an ongoing animation, and cleans up all timers on unmount.
 */
export function BoardVfxLayer({
  event = null,
  triggerKey = null,
  isFlipped = false,
}) {
  const [activeEffects, setActiveEffects] = useState([]);
  const timersRef = useRef(new Map());
  const lastSignatureRef = useRef(null);
  const seqRef = useRef(0);

  useEffect(() => {
    const timersMap = timersRef.current;
    return () => {
      for (const timerId of timersMap.values()) {
        window.clearTimeout(timerId);
      }
      timersMap.clear();
    };
  }, []);

  useEffect(() => {
    if (!event) {
      return;
    }

    const signature =
      triggerKey ?? `${event.timestamp ?? 0}-${event.type ?? ''}-${event.abilityId ?? ''}`;

    if (!signature || signature === lastSignatureRef.current) {
      return;
    }
    lastSignatureRef.current = signature;

    const resolved = resolveVfxForEvent(event, shouldUseFullVfx());
    if (resolved.length === 0) {
      return;
    }

    const newEntries = resolved.map((descriptor) => {
      seqRef.current += 1;
      return {
        uid: `vfx-${seqRef.current}-${descriptor.kind}`,
        ...descriptor,
      };
    });

    setActiveEffects((prev) => [...prev.slice(-8), ...newEntries]);

    for (const entry of newEntries) {
      const timerId = window.setTimeout(() => {
        timersRef.current.delete(entry.uid);
        setActiveEffects((prev) => prev.filter((item) => item.uid !== entry.uid));
      }, entry.durationMs);
      timersRef.current.set(entry.uid, timerId);
    }
  }, [event, triggerKey]);

  if (activeEffects.length === 0) {
    return null;
  }

  return (
    <svg
      viewBox="0 0 800 800"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[17] h-full w-full overflow-hidden"
    >
      {activeEffects.map((effect) => {
        const EffectComponent = effect.Component;
        return (
          <EffectComponent
            key={effect.uid}
            vfxData={effect.vfxData}
            color={effect.color}
            isFlipped={isFlipped}
          />
        );
      })}
    </svg>
  );
}
