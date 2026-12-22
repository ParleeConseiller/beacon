import { useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import type { FlexDirection } from '@shared/types';
import { useLayoutStore } from '../../stores/useLayoutStore';
import { cn } from '../../lib/cn';

interface ResizeHandleProps {
  flexDirection: FlexDirection;
  leftSiblingId: string;
  rightSiblingId: string;
  leftSiblingSize: number;
  rightSiblingSize: number;
  totalSize: number;
  containerRef: RefObject<HTMLDivElement | null>;
}

interface DragState {
  startPos: number;
  containerPx: number;
  leftStart: number;
  rightStart: number;
}

/** Thin draggable divider between two siblings. Plain pointer-event math (not react-dnd) since
 *  this is simple 1D resize, not 9-zone drop detection. */
export function ResizeHandle({
  flexDirection,
  leftSiblingId,
  rightSiblingId,
  leftSiblingSize,
  rightSiblingSize,
  totalSize,
  containerRef,
}: ResizeHandleProps) {
  const beginResize = useLayoutStore((state) => state.beginResize);
  const liveResize = useLayoutStore((state) => state.liveResize);
  const endResize = useLayoutStore((state) => state.endResize);
  const dragRef = useRef<DragState | null>(null);

  const isRow = flexDirection === 'row';

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    const containerRect = containerRef.current?.getBoundingClientRect();
    if (!containerRect) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      startPos: isRow ? event.clientX : event.clientY,
      containerPx: isRow ? containerRect.width : containerRect.height,
      leftStart: leftSiblingSize,
      rightStart: rightSiblingSize,
    };
    beginResize();
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    const drag = dragRef.current;
    if (!drag || drag.containerPx <= 0) return;
    const pos = isRow ? event.clientX : event.clientY;
    const deltaPx = pos - drag.startPos;
    const deltaSize = (deltaPx / drag.containerPx) * totalSize;

    const pairTotal = drag.leftStart + drag.rightStart;
    const minSize = Math.max(totalSize * 0.05, 0.01);
    const newLeft = Math.max(minSize, Math.min(pairTotal - minSize, drag.leftStart + deltaSize));
    const newRight = pairTotal - newLeft;

    liveResize([
      { nodeId: leftSiblingId, size: newLeft },
      { nodeId: rightSiblingId, size: newRight },
    ]);
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>): void {
    if (dragRef.current) {
      dragRef.current = null;
      endResize();
    }
    event.currentTarget.releasePointerCapture(event.pointerId);
  }

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={cn(
        'group pointer-events-auto flex flex-shrink-0 items-center justify-center',
        isRow ? 'w-1.5 cursor-ew-resize' : 'h-1.5 cursor-ns-resize',
      )}
    >
      <div
        className={cn(
          'rounded-full bg-transparent transition-colors group-hover:bg-accent',
          isRow ? 'h-full w-0.5' : 'h-0.5 w-full',
        )}
      />
    </div>
  );
}
