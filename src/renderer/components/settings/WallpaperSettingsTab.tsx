import type { WallpaperFit } from '@shared/types';
import { useWallpaperStore } from '../../stores/useWallpaperStore';
import { Button } from '../ui/button';
import { Slider } from '../ui/slider';
import { cn } from '../../lib/cn';

const FIT_OPTIONS: { fit: WallpaperFit; label: string }[] = [
  { fit: 'cover', label: 'Fill' },
  { fit: 'contain', label: 'Fit' },
  { fit: 'stretch', label: 'Stretch' },
  { fit: 'center', label: 'Center' },
  { fit: 'tile', label: 'Tile' },
];

export function WallpaperSettingsTab() {
  const wallpaper = useWallpaperStore((state) => state.wallpaper);
  const contentOpacity = useWallpaperStore((state) => state.contentOpacity);
  const fit = useWallpaperStore((state) => state.fit);
  const pickWallpaper = useWallpaperStore((state) => state.pickWallpaper);
  const clearWallpaper = useWallpaperStore((state) => state.clearWallpaper);
  const setContentOpacity = useWallpaperStore((state) => state.setContentOpacity);
  const setFit = useWallpaperStore((state) => state.setFit);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-foreground">Wallpaper</p>
          <p className="text-xs text-muted-foreground">
            Static image (PNG/JPG/WEBP/GIF) or video (MP4/WEBM) behind the whole window.
          </p>
        </div>
        <div className="flex gap-2">
          {wallpaper && (
            <Button variant="outline" size="default" onClick={() => clearWallpaper()}>
              Clear
            </Button>
          )}
          <Button variant="default" size="default" onClick={() => pickWallpaper()}>
            Choose…
          </Button>
        </div>
      </div>

      {wallpaper && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-foreground">Fit</p>
          <div className="flex flex-wrap gap-1">
            {FIT_OPTIONS.map(({ fit: option, label }) => {
              const disabled = option === 'tile' && wallpaper.kind === 'video';
              return (
                <Button
                  key={option}
                  type="button"
                  size="xs"
                  variant={fit === option ? 'default' : 'outline'}
                  className={cn('h-6 w-auto px-2 text-xs')}
                  disabled={disabled}
                  title={disabled ? 'Tiling is not available for video wallpapers' : undefined}
                  onClick={() => setFit(option)}
                >
                  {label}
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {wallpaper && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-foreground">Content transparency</p>
            <span className="text-xs text-muted-foreground">{contentOpacity}%</span>
          </div>
          <p className="text-xs text-muted-foreground">
            Lets the wallpaper show through the dock, dialogs, and the actual rendered services.
            Pushing this lower can hurt legibility on some sites — it's a look, not a guarantee.
          </p>
          <Slider
            min={40}
            max={100}
            step={1}
            value={[contentOpacity]}
            onValueChange={([value]) => setContentOpacity(value)}
          />
        </div>
      )}
    </div>
  );
}
