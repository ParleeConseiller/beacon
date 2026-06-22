import { create } from 'zustand';
import type { WallpaperConfig, WallpaperFit } from '@shared/types';

interface WallpaperState {
  wallpaper: WallpaperConfig | null;
  contentOpacity: number;
  fit: WallpaperFit;

  setSnapshot: (wallpaper: WallpaperConfig | null, contentOpacity: number, fit: WallpaperFit) => void;
  pickWallpaper: () => void;
  clearWallpaper: () => void;
  setContentOpacity: (opacity: number) => void;
  setFit: (fit: WallpaperFit) => void;
}

export const useWallpaperStore = create<WallpaperState>((set) => ({
  wallpaper: null,
  contentOpacity: 100,
  fit: 'cover',

  setSnapshot: (wallpaper, contentOpacity, fit) => set({ wallpaper, contentOpacity, fit }),
  pickWallpaper: () => {
    void window.beaconAPI.pickWallpaper();
  },
  clearWallpaper: () => {
    void window.beaconAPI.clearWallpaper();
  },
  setContentOpacity: (opacity) => {
    void window.beaconAPI.setWallpaperOpacity(opacity);
  },
  setFit: (fit) => {
    void window.beaconAPI.setWallpaperFit(fit);
  },
}));
