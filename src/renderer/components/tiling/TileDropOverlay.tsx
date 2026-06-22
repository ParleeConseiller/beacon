import { useRef, useState, type RefObject } from 'react';
import { useDrop } from 'react-dnd';
import { determineDropDirection, type DropDirection } from '@shared/layout-tree';
import type { LayoutNode } from '@shared/types';
import { useLayoutStore } from '../../stores/useLayoutStore';
import { cn } from '../../lib/cn';
import { throttle } from '../../lib/throttle';
import { ItemTypes, type TileDragItem } from './dnd-item-types';
import { DropZonePreview } from './DropZonePreview';

interface TileDropOverlayProps {
  node: LayoutNode;
  containerRef: RefObject<HTMLDivElement | null>;
}

/** Per-tile drop target + 9-zone hover detection. Mirrors Wave's OverlayNode. */
export function TileDropOverlay({ node, containerRef }: TileDropOverlayProps) {
  const liveMoveDrop = useLayoutStore((state) => state.liveMoveDrop);
  const endDrag = useLayoutStore((state) => state.endDrag);
  const isDragging = useLayoutStore((state) => state.isDragging);
  const [hoverDirection, setHoverDirection] = useState<DropDirection | undefined>(undefined);
  // react-dnd's spec callbacks can close over stale state; a ref keeps `drop` reading the
  // latest hover zone without needing to recreate the drop target on every hover event.
  const hoverDirectionRef = useRef<DropDirection | undefined>(undefined);

  const [, drop] = useDrop<TileDragItem>(
    () => ({
      accept: ItemTypes.TILE,
      hover: throttle((item, monitor) => {
        if (item.nodeId === node.id) {
          hoverDirectionRef.current = undefined;
          setHoverDirection(undefined);
          return;
        }
        const rect = containerRef.current?.getBoundingClientRect();
        const dims = rect ? { top: rect.top, left: rect.left, width: rect.width, height: rect.height } : undefined;
        const direction = determineDropDirection(dims, monitor.getClientOffset());
        hoverDirectionRef.current = direction;
        setHoverDirection(direction);
      }, 50),
      drop: (item) => {
        const direction = hoverDirectionRef.current;
        if (direction !== undefined && item.nodeId !== node.id) {
          liveMoveDrop(node.id, item.nodeId, direction);
        }
        hoverDirectionRef.current = undefined;
        setHoverDirection(undefined);
        endDrag();
      },
    }),
    [node.id],
  );

  return (
    <div
      ref={(el) => {
        drop(el);
      }}
      // Only capture pointer input while a tile drag is in progress — otherwise clicks must pass
      // straight through to the actual <webview> content underneath for normal interaction.
      className={cn('absolute inset-0', isDragging ? 'pointer-events-auto' : 'pointer-events-none')}
    >
      {hoverDirection !== undefined && <DropZonePreview direction={hoverDirection} />}
    </div>
  );
}
