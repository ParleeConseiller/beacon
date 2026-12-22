import { useRef } from 'react';
import { useDrag } from 'react-dnd';
import { OutPortal } from 'react-reverse-portal';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import type { LayoutNode } from '@shared/types';
import { useLayoutStore } from '../../stores/useLayoutStore';
import { useServicesStore } from '../../stores/useServicesStore';
import { useWarmPoolStore, warmPoolKey } from '../../stores/useWarmPoolStore';
import { cn } from '../../lib/cn';
import { tilePop, tilePopTransition } from '../../lib/motion-presets';
import { TileDropOverlay } from './TileDropOverlay';
import { PaneHeader } from './PaneHeader';
import { LoadErrorOverlay } from './LoadErrorOverlay';
import { EmptySplitPicker } from './EmptySplitPicker';
import { Button } from '../ui/button';
import { ItemTypes, type TileDragItem } from './dnd-item-types';

interface TileLeafProps {
  node: LayoutNode;
}

/** A single visible tile: header (drag handle + navigation chrome) + the native-view placeholder
 *  + the drop-zone overlay for receiving other tiles being dragged onto this one. A freshly-split
 *  leaf with no service yet shows a simplified header + EmptySplitPicker instead. */
export function TileLeaf({ node }: TileLeafProps) {
  const serviceId = node.data!.serviceId;
  const activeTabId = useLayoutStore((state) => state.activeTabId);
  const focusedServiceId = useLayoutStore((state) => state.focusedServiceId);
  const focusTile = useLayoutStore((state) => state.focusTile);
  const beginDrag = useLayoutStore((state) => state.beginDrag);
  const closeTile = useLayoutStore((state) => state.closeTile);
  const fillEmptyLeaf = useLayoutStore((state) => state.fillEmptyLeaf);
  const isFocused = serviceId !== null && serviceId === focusedServiceId;
  const serviceName = useServicesStore((state) => state.services.find((s) => s.id === serviceId)?.name);
  const containerRef = useRef<HTMLDivElement>(null);
  // Re-render when the warm pool's portal map changes (e.g. right after this service warms up).
  useWarmPoolStore((state) => state.version);
  const portalNode = useWarmPoolStore((state) =>
    serviceId ? state.portals.get(warmPoolKey(activeTabId, serviceId)) : undefined,
  );

  const [{ isDragSource }, drag] = useDrag<TileDragItem, unknown, { isDragSource: boolean }>(
    () => ({
      type: ItemTypes.TILE,
      item: () => {
        beginDrag();
        return { nodeId: node.id };
      },
      collect: (monitor) => ({ isDragSource: monitor.isDragging() }),
    }),
    [node.id],
  );

  return (
    <motion.div
      ref={containerRef}
      initial={tilePop.initial}
      animate={tilePop.animate}
      transition={tilePopTransition}
      onMouseDownCapture={() => focusTile(node.id)}
      className={cn(
        'relative flex h-full w-full flex-col overflow-hidden rounded-lg border bg-glass',
        isFocused ? 'border-accent' : 'border-glass-border',
        isDragSource && 'opacity-40',
      )}
    >
      {serviceId ? (
        <>
          <PaneHeader
            node={node}
            ref={(el) => {
              drag(el);
            }}
          />
          <div className="relative flex-1">
            {portalNode && <OutPortal node={portalNode} />}
            <LoadErrorOverlay warmKey={warmPoolKey(activeTabId, serviceId)} serviceName={serviceName ?? serviceId} />
            <TileDropOverlay node={node} containerRef={containerRef} />
          </div>
        </>
      ) : (
        <>
          <div className="flex h-9 flex-shrink-0 items-center justify-end border-b border-glass-border bg-glass px-2 backdrop-blur-xl">
            <Button variant="ghost" size="xs" aria-label="Close" onClick={() => closeTile(node.id)}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="relative flex-1">
            <EmptySplitPicker onPick={(pickedId) => fillEmptyLeaf(node.id, pickedId)} />
            <TileDropOverlay node={node} containerRef={containerRef} />
          </div>
        </>
      )}
    </motion.div>
  );
}
