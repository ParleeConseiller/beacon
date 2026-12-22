import { forwardRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Columns2,
  Maximize2,
  Minimize2,
  RotateCw,
  Rows2,
  Settings,
  X,
} from 'lucide-react';
import type { LayoutNode } from '@shared/types';
import { countLeaves } from '@shared/layout-tree';
import { useServicesStore } from '../../stores/useServicesStore';
import { useNavStateStore } from '../../stores/useNavStateStore';
import { useLayoutStore } from '../../stores/useLayoutStore';
import { useUiStore } from '../../stores/useUiStore';
import { useWarmPoolStore, warmPoolKey } from '../../stores/useWarmPoolStore';
import { Button } from '../ui/button';
import { SERVICE_ICONS } from '../../assets/services';

interface PaneHeaderButtonProps {
  icon: typeof ArrowLeft;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}

function PaneHeaderButton({ icon: Icon, label, disabled, onClick }: PaneHeaderButtonProps) {
  return (
    <Button variant="ghost" size="xs" aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      <Icon className="h-3.5 w-3.5" />
    </Button>
  );
}

interface PaneHeaderProps {
  node: LayoutNode;
}

/** One fixed-shape header for every tile — Beacon only ever has one "kind" of pane (an isolated
 *  service web view), unlike Wave's pluggable per-view-type header registry. */
export const PaneHeader = forwardRef<HTMLDivElement, PaneHeaderProps>(function PaneHeader({ node }, dragRef) {
  // PaneHeader is only ever rendered by TileLeaf for a leaf that already has a service (the
  // empty-leaf/split-picker case renders its own simplified header) — safe to assert non-null.
  const serviceId = node.data!.serviceId as string;
  const activeTabId = useLayoutStore((state) => state.activeTabId);
  const service = useServicesStore((state) => state.services.find((s) => s.id === serviceId));
  const navState = useNavStateStore((state) => state.navStates[serviceId]);
  const closeTile = useLayoutStore((state) => state.closeTile);
  const splitTile = useLayoutStore((state) => state.splitTile);
  const toggleMagnify = useLayoutStore((state) => state.toggleMagnify);
  const isMagnified = useLayoutStore((state) => state.liveTree.magnifiedNodeId === node.id);
  const rootNode = useLayoutStore((state) => state.liveTree.rootNode);
  const setSettingsOpen = useUiStore((state) => state.setSettingsOpen);
  const iconSrc = service ? SERVICE_ICONS[service.icon] : undefined;
  const magnifyDisabled = countLeaves(rootNode) <= 1;

  return (
    <div
      ref={dragRef}
      className="pointer-events-auto flex h-9 flex-shrink-0 cursor-grab items-center gap-1 border-b border-glass-border bg-glass px-2 backdrop-blur-xl"
    >
      {iconSrc ? <img src={iconSrc} alt="" className="h-4 w-4 flex-shrink-0" /> : null}
      <span className="ml-0.5 flex-shrink-0 truncate text-xs font-medium text-foreground">
        {service?.name ?? serviceId}
      </span>

      <PaneHeaderButton
        icon={ArrowLeft}
        label="Back"
        disabled={!navState?.canGoBack}
        onClick={() => useWarmPoolStore.getState().getWebviewRef(warmPoolKey(activeTabId, serviceId))?.goBack()}
      />
      <PaneHeaderButton
        icon={ArrowRight}
        label="Forward"
        disabled={!navState?.canGoForward}
        onClick={() => useWarmPoolStore.getState().getWebviewRef(warmPoolKey(activeTabId, serviceId))?.goForward()}
      />
      <PaneHeaderButton
        icon={RotateCw}
        label="Reload"
        onClick={() => useWarmPoolStore.getState().getWebviewRef(warmPoolKey(activeTabId, serviceId))?.reload()}
      />

      <span className="ml-1 flex-1 truncate text-[11px] text-muted-foreground">{navState?.url}</span>

      <PaneHeaderButton
        icon={Settings}
        label="Settings"
        onClick={() => setSettingsOpen(true, serviceId)}
      />
      <PaneHeaderButton
        icon={Columns2}
        label="Split horizontal"
        onClick={() => splitTile(node.id, 'horizontal')}
      />
      <PaneHeaderButton icon={Rows2} label="Split vertical" onClick={() => splitTile(node.id, 'vertical')} />
      <PaneHeaderButton
        icon={isMagnified ? Minimize2 : Maximize2}
        label={isMagnified ? 'Un-magnify' : 'Magnify'}
        disabled={!isMagnified && magnifyDisabled}
        onClick={() => toggleMagnify(node.id)}
      />
      <PaneHeaderButton icon={X} label="Close" onClick={() => closeTile(node.id)} />
    </div>
  );
});
