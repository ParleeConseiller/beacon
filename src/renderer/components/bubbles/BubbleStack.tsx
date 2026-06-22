import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { AppState, NotificationBubble } from '@shared/types';
import { ServiceIcon } from '../dock/ServiceIcon';
import { playNotificationSound } from '../../lib/notification-sound';

/** Renders in its own small always-on-top, frameless, transparent BrowserWindow (see
 *  notification-bubbles.ts) — not inside the main window. The whole window IS the bubble stack,
 *  so there's no separate overlay/click-through region to manage: dragging the empty space moves
 *  the window (-webkit-app-region: drag), each bubble button opts out of that (no-drag) so clicks
 *  reach it instead. */
export function BubbleStack() {
  const [bubbles, setBubbles] = useState<NotificationBubble[]>([]);
  const [appState, setAppState] = useState<AppState | null>(null);
  const lastBumpCounts = useRef(new Map<string, number>());
  // onBubblesUpdate's subscription is set up once (empty deps); read the latest appState via a
  // ref instead of a dependency so the sound setting is always current without resubscribing.
  const appStateRef = useRef(appState);
  appStateRef.current = appState;

  // index.css's `body` rule paints a solid background-color + gradient on every window that
  // loads this bundle — fine for the main window, but this window is `transparent: true` and
  // that body background was the actual "ugly flat stamp" the bubbles sat on, not the (already
  // transparent) button itself. Override it for this window only.
  useEffect(() => {
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
  }, []);

  useEffect(() => {
    window.beaconAPI.getSnapshot().then(setAppState);
    const unsubscribeState = window.beaconAPI.onStateUpdate(setAppState);
    const unsubscribeBubbles = window.beaconAPI.onBubblesUpdate((next) => {
      const previous = lastBumpCounts.current;
      const grew = next.some((bubble) => (previous.get(bubble.serviceId) ?? 0) < bubble.bumpCount);
      lastBumpCounts.current = new Map(next.map((bubble) => [bubble.serviceId, bubble.bumpCount]));
      if (grew && appStateRef.current) {
        playNotificationSound(appStateRef.current.notificationsSound, appStateRef.current.notificationsCustomSound);
      }
      setBubbles(next);
    });
    return () => {
      unsubscribeState();
      unsubscribeBubbles();
    };
  }, []);

  const services = appState?.services ?? [];

  return (
    <div
      className="flex h-full w-full flex-col items-center gap-2 py-2"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      <AnimatePresence>
        {bubbles.map((bubble) => {
          const service = services.find((candidate) => candidate.id === bubble.serviceId);
          if (!service) return null;
          return (
            <motion.button
              key={bubble.serviceId}
              layout
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              whileHover={{ scale: 1.08 }}
              transition={{ type: 'spring', stiffness: 400, damping: 18 }}
              onClick={() => window.beaconAPI.bubbleClick(bubble.serviceId)}
              aria-label={`Open ${service.name}`}
              className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-transparent"
              style={{ WebkitAppRegion: 'no-drag', filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.6))' } as React.CSSProperties}
            >
              <ServiceIcon
                iconId={service.icon}
                borderColor={service.iconBorderColor ?? '#e5e7eb'}
                internalColor={service.iconInternalColor ?? '#e5e7eb'}
                className="h-10 w-10"
              />
            </motion.button>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
