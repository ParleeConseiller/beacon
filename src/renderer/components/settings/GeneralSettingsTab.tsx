import { useEffect, useState } from 'react';
import { Switch } from '../ui/switch';
import { Slider } from '../ui/slider';
import { useUiStore } from '../../stores/useUiStore';
import { useTabsStore } from '../../stores/useTabsStore';

export function GeneralSettingsTab() {
  const dockCollapsed = useUiStore((state) => state.dockCollapsed);
  const dockHoverMagnify = useUiStore((state) => state.dockHoverMagnify);
  const dockHoverMagnifyIntensity = useUiStore((state) => state.dockHoverMagnifyIntensity);
  const setDockHoverMagnify = useUiStore((state) => state.setDockHoverMagnify);
  const setDockHoverMagnifyIntensity = useUiStore((state) => state.setDockHoverMagnifyIntensity);
  const tabWarmth = useTabsStore((state) => state.tabWarmth);
  const setTabWarmth = useTabsStore((state) => state.setTabWarmth);
  const [autostart, setAutostartState] = useState(false);
  const [minimizeToTray, setMinimizeToTrayState] = useState(false);
  const [closeToTray, setCloseToTrayState] = useState(false);

  useEffect(() => {
    window.beaconAPI.getAutostart().then(setAutostartState);
    window.beaconAPI.getMinimizeToTray().then(setMinimizeToTrayState);
    window.beaconAPI.getCloseToTray().then(setCloseToTrayState);
  }, []);

  async function handleAutostartChange(enabled: boolean): Promise<void> {
    const applied = await window.beaconAPI.setAutostart(enabled);
    setAutostartState(applied);
  }

  async function handleMinimizeToTrayChange(enabled: boolean): Promise<void> {
    const applied = await window.beaconAPI.setMinimizeToTray(enabled);
    setMinimizeToTrayState(applied);
  }

  async function handleCloseToTrayChange(enabled: boolean): Promise<void> {
    const applied = await window.beaconAPI.setCloseToTray(enabled);
    setCloseToTrayState(applied);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-foreground">Collapse dock</p>
          <p className="text-xs text-muted-foreground">Hide the dock to maximize the viewport.</p>
        </div>
        <Switch
          checked={dockCollapsed}
          onCheckedChange={() => window.beaconAPI.toggleDockCollapsed()}
        />
      </div>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-foreground">Dock hover magnification</p>
          <p className="text-xs text-muted-foreground">
            Icons grow as the cursor passes over them, like the macOS dock.
          </p>
        </div>
        <Switch checked={dockHoverMagnify} onCheckedChange={setDockHoverMagnify} />
      </div>
      {dockHoverMagnify && (
        <div className="flex flex-col gap-2 pl-1">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Magnification intensity</p>
            <span className="text-xs text-muted-foreground">{dockHoverMagnifyIntensity}%</span>
          </div>
          <Slider
            min={0}
            max={100}
            step={5}
            value={[dockHoverMagnifyIntensity]}
            onValueChange={([value]) => setDockHoverMagnifyIntensity(value)}
          />
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-foreground">Launch at login</p>
          <p className="text-xs text-muted-foreground">Start Beacon automatically when you sign in.</p>
        </div>
        <Switch checked={autostart} onCheckedChange={handleAutostartChange} />
      </div>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-foreground">Minimize to tray</p>
          <p className="text-xs text-muted-foreground">Minimizing hides Beacon to the tray instead.</p>
        </div>
        <Switch checked={minimizeToTray} onCheckedChange={handleMinimizeToTrayChange} />
      </div>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-foreground">Close to tray</p>
          <p className="text-xs text-muted-foreground">
            Closing the window hides Beacon to the tray instead of quitting — use the tray icon's
            Quit item to actually exit.
          </p>
        </div>
        <Switch checked={closeToTray} onCheckedChange={handleCloseToTrayChange} />
      </div>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-foreground">Keep all tabs warm</p>
          <p className="text-xs text-muted-foreground">
            Badges and notifications keep working for every tab, not just the one you're on — uses
            more memory the more tabs/services you have open.
          </p>
        </div>
        <Switch
          checked={tabWarmth === 'all-warm'}
          onCheckedChange={(checked) => setTabWarmth(checked ? 'all-warm' : 'active-only')}
        />
      </div>
    </div>
  );
}
