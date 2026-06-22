import { create } from 'zustand';

interface UiState {
  dockCollapsed: boolean;
  settingsOpen: boolean;
  /** When set, the settings dialog should scroll/highlight this service's row — set when
   *  opened from a pane header's gear button rather than the unscoped dock settings button. */
  settingsScopedServiceId: string | null;
  aboutOpen: boolean;
  dockHoverMagnify: boolean;
  dockHoverMagnifyIntensity: number;
  setDockCollapsed: (collapsed: boolean) => void;
  toggleDockCollapsed: () => void;
  setSettingsOpen: (open: boolean, scopedServiceId?: string | null) => void;
  setAboutOpen: (open: boolean) => void;
  setDockHoverMagnifySnapshot: (enabled: boolean, intensity: number) => void;
  setDockHoverMagnify: (enabled: boolean) => void;
  setDockHoverMagnifyIntensity: (intensity: number) => void;
}

export const useUiStore = create<UiState>((set, get) => ({
  dockCollapsed: false,
  settingsOpen: false,
  settingsScopedServiceId: null,
  aboutOpen: false,
  dockHoverMagnify: true,
  dockHoverMagnifyIntensity: 50,
  setDockCollapsed: (collapsed) => set({ dockCollapsed: collapsed }),
  toggleDockCollapsed: () => set({ dockCollapsed: !get().dockCollapsed }),
  setSettingsOpen: (open, scopedServiceId = null) =>
    set({ settingsOpen: open, settingsScopedServiceId: open ? scopedServiceId : null }),
  setAboutOpen: (open) => set({ aboutOpen: open }),
  setDockHoverMagnifySnapshot: (enabled, intensity) =>
    set({ dockHoverMagnify: enabled, dockHoverMagnifyIntensity: intensity }),
  setDockHoverMagnify: (enabled) => {
    set({ dockHoverMagnify: enabled });
    void window.beaconAPI.setDockHoverMagnify(enabled);
  },
  setDockHoverMagnifyIntensity: (intensity) => {
    set({ dockHoverMagnifyIntensity: intensity });
    void window.beaconAPI.setDockHoverMagnifyIntensity(intensity);
  },
}));
