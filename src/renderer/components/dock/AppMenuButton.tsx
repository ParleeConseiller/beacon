import { useEffect, useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Switch } from '../ui/switch';
import { useUiStore } from '../../stores/useUiStore';
// `?inline` forces a base64 data-URI instead of Vite's default `new URL(asset, import.meta.url)`
// codegen for larger assets — that codegen's bare `URL` identifier collides with react-dnd's own
// unrelated module-scope `const URL = "__NATIVE_URL__"` once Rollup flattens everything into one
// shared scope, throwing "Cannot access 'URL' before initialization" at runtime.
import appIconSmall from '../../../../assets/app_icon_small.png?inline';

/** Replaces the old static "B" badge: the real app icon, now a button that opens a small menu
 *  for the things that don't belong as a dock icon or a settings-tab row (Settings shortcut,
 *  Always on Top, About). */
export function AppMenuButton() {
  const setSettingsOpen = useUiStore((state) => state.setSettingsOpen);
  const setAboutOpen = useUiStore((state) => state.setAboutOpen);
  const [alwaysOnTop, setAlwaysOnTopState] = useState(false);

  useEffect(() => {
    window.beaconAPI.getAlwaysOnTop().then(setAlwaysOnTopState);
  }, []);

  async function handleAlwaysOnTopChange(enabled: boolean): Promise<void> {
    const applied = await window.beaconAPI.setAlwaysOnTop(enabled);
    setAlwaysOnTopState(applied);
  }

  return (
    <Popover>
      <PopoverTrigger
        className="mb-4 flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent"
        aria-label="Beacon menu"
      >
        <img src={appIconSmall} alt="" className="h-full w-full object-cover" />
      </PopoverTrigger>
      <PopoverContent side="right" align="start" className="w-56 p-1">
        <button
          onClick={() => setSettingsOpen(true)}
          className="flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm text-foreground hover:bg-glass-hover"
        >
          Settings
        </button>
        <div className="flex items-center justify-between rounded-md px-2 py-1.5">
          <span className="text-sm text-foreground">Always on Top</span>
          <Switch checked={alwaysOnTop} onCheckedChange={handleAlwaysOnTopChange} />
        </div>
        <button
          onClick={() => setAboutOpen(true)}
          className="flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm text-foreground hover:bg-glass-hover"
        >
          About Beacon
        </button>
      </PopoverContent>
    </Popover>
  );
}
