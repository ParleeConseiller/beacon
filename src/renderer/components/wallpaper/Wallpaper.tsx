import type { WallpaperFit } from '@shared/types';
import { useWallpaperStore } from '../../stores/useWallpaperStore';
import { cn } from '../../lib/cn';

function wallpaperUrl(filename: string): string {
  return `beacon-wallpaper://wallpaper/${encodeURIComponent(filename)}`;
}

/** object-fit equivalents for the <img>/<video> cases. 'tile' has no object-fit analog (it's
 *  handled separately, below, as a backgroundImage div instead of an <img>). */
const OBJECT_FIT_CLASS: Record<Exclude<WallpaperFit, 'tile'>, string> = {
  cover: 'object-cover',
  contain: 'object-contain',
  stretch: 'object-fill',
  center: 'object-none',
};

/** Fixed, full-window, behind-everything background. Renders nothing when no wallpaper is set —
 *  the existing index.css radial-gradient background shows through unchanged in that case. */
export function Wallpaper() {
  const wallpaper = useWallpaperStore((state) => state.wallpaper);
  const fit = useWallpaperStore((state) => state.fit);
  if (!wallpaper) return null;

  const src = wallpaperUrl(wallpaper.filename);

  if (wallpaper.kind === 'video') {
    // Tiling a video has no sensible meaning — silently fall back to 'cover'.
    const videoFit = fit === 'tile' ? 'cover' : fit;
    return (
      <video
        src={src}
        autoPlay
        loop
        muted
        playsInline
        className={cn('fixed inset-0 -z-10 h-full w-full', OBJECT_FIT_CLASS[videoFit])}
      />
    );
  }

  if (fit === 'tile') {
    return (
      <div
        className="fixed inset-0 -z-10"
        style={{ backgroundImage: `url(${src})`, backgroundRepeat: 'repeat' }}
      />
    );
  }

  return (
    <img src={src} alt="" className={cn('fixed inset-0 -z-10 h-full w-full', OBJECT_FIT_CLASS[fit])} />
  );
}
