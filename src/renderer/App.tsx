import { useEffect } from 'react';
import { Dock } from './components/dock/Dock';
import { DockCollapseHandle } from './components/dock/DockCollapseHandle';
import { TileLayout } from './components/tiling/TileLayout';
import { TitleBar } from './components/titlebar/TitleBar';
import { SettingsDialog } from './components/settings/SettingsDialog';
import { AboutDialog } from './components/dock/AboutDialog';
import { WarmPool } from './components/warmpool/WarmPool';
import { Wallpaper } from './components/wallpaper/Wallpaper';
import { TooltipProvider } from './components/ui/tooltip';
import { useMainProcessSync } from './hooks/useMainProcessSync';
import { useWallpaperStore } from './stores/useWallpaperStore';
import { cn } from './lib/cn';

export default function App() {
  useMainProcessSync();
  const wallpaper = useWallpaperStore((state) => state.wallpaper);
  const contentOpacity = useWallpaperStore((state) => state.contentOpacity);

  // Set on the document root (not a wrapping div) so it cascades to Radix-portaled content too
  // (Settings dialog, tooltips render to document.body, outside any in-tree wrapper).
  useEffect(() => {
    const multiplier = wallpaper ? contentOpacity / 100 : 1;
    document.documentElement.style.setProperty('--glass-opacity-multiplier', String(multiplier));
  }, [wallpaper, contentOpacity]);

  return (
    <TooltipProvider delayDuration={300}>
      <Wallpaper />
      <div
        className={cn(
          'flex h-screen w-screen flex-col overflow-hidden',
          // A solid background here would paint over the wallpaper: position:fixed elements with
          // a negative z-index still paint *behind* a normal-flow sibling's own background,
          // regardless of z-index — z-index only orders within the same stacking-context bucket.
          wallpaper ? 'bg-transparent' : 'bg-background',
        )}
      >
        <TitleBar />
        <div className="flex flex-1 overflow-hidden">
          <Dock />
          <DockCollapseHandle />
          <TileLayout />
        </div>
      </div>
      <SettingsDialog />
      <AboutDialog />
      <WarmPool />
    </TooltipProvider>
  );
}
