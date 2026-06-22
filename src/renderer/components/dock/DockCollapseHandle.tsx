import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useUiStore } from '../../stores/useUiStore';

/** Always-visible slim handle that toggles dock collapse, even when the dock itself is hidden. */
export function DockCollapseHandle() {
  const dockCollapsed = useUiStore((state) => state.dockCollapsed);

  return (
    <button
      onClick={() => window.beaconAPI.toggleDockCollapsed()}
      aria-label={dockCollapsed ? 'Expand dock' : 'Collapse dock'}
      className="flex w-3 flex-shrink-0 items-center justify-center border-r border-glass-border bg-glass text-muted-foreground backdrop-blur-xl transition-colors hover:bg-glass-hover hover:text-foreground"
    >
      {dockCollapsed ? <PanelLeftOpen className="h-3 w-3" /> : <PanelLeftClose className="h-3 w-3" />}
    </button>
  );
}
