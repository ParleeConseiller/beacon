import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { findNode } from '@shared/layout-tree';
import { useLayoutStore } from '../../stores/useLayoutStore';
import { TileNode } from './TileNode';
import { EmptyGridPlaceholder } from './EmptyGridPlaceholder';
import { MagnifyBackdrop } from './MagnifyBackdrop';
import { WarmPool } from '../warmpool/WarmPool';

/** Top-level grid container. The tiles are only frames: they sit above the pages (WarmPool), which are
 *  anchored to them, and let the pointer through everywhere except on their own controls. */
export function TileLayout() {
  const rootNode = useLayoutStore((state) => state.liveTree.rootNode);
  const magnifiedNodeId = useLayoutStore((state) => state.liveTree.magnifiedNodeId);

  const magnifiedNode = magnifiedNodeId ? findNode(rootNode ?? undefined, magnifiedNodeId) : undefined;

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="relative h-full flex-1 overflow-hidden p-1.5">
        <div className="pointer-events-none relative z-10 h-full w-full">
          {magnifiedNode ? (
            <MagnifyBackdrop node={magnifiedNode} />
          ) : rootNode ? (
            <TileNode node={rootNode} />
          ) : (
            <EmptyGridPlaceholder />
          )}
        </div>
        {/* After the tiles on purpose: an element can only be anchored to one that precedes it. */}
        <WarmPool />
      </div>
    </DndProvider>
  );
}
