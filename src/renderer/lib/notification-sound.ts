import type { NotificationCustomSound, NotificationSoundMode } from '@shared/types';

let sharedContext: AudioContext | null = null;

/** Default sound: a short two-tone "pop" synthesized at runtime via the Web Audio API — no
 *  bundled audio asset needed (there was nothing suitable to source for this), and zero licensing
 *  concerns since nothing is sampled from anywhere. */
function playSynthesizedPop(): void {
  const ctx = sharedContext ?? new AudioContext();
  sharedContext = ctx;

  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.25, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(740, now);
  osc.frequency.exponentialRampToValueAtTime(1180, now + 0.09);
  osc.connect(gain);
  osc.start(now);
  osc.stop(now + 0.16);
}

function playCustomSound(sound: NotificationCustomSound): void {
  const audio = new Audio(`beacon-sound://sound/${encodeURIComponent(sound.filename)}`);
  void audio.play().catch(() => {
    // Autoplay can be blocked in some contexts — not worth surfacing as an error to the user for
    // a notification chime; the bubble itself still appeared.
  });
}

export function playNotificationSound(mode: NotificationSoundMode, customSound: NotificationCustomSound | null): void {
  if (mode === 'none') return;
  if (mode === 'custom' && customSound) {
    playCustomSound(customSound);
    return;
  }
  playSynthesizedPop();
}
