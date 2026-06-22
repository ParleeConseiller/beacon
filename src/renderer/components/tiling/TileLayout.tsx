import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { findNode } from '@shared/layout-tree';
import { useLayoutStore } from '../../stores/useLayoutStore';
import { TileNode } from './TileNode';
import { EmptyGridPlaceholder } from './EmptyGridPlaceholder';
import { MagnifyBackdrop } from './MagnifyBackdrop';

/** Top-level grid container. Content is now a normal DOM <webview> (via the warm pool's
 *  OutPortal), so there's no native-view bounds to measure/report anymore — magnify is just CSS. */
export function TileLayout() {
  const rootNode = useLayoutStore((state) => state.liveTree.rootNode);
  const magnifiedNodeId = useLayoutStore((state) => state.liveTree.magnifiedNodeId);

  const magnifiedNode = magnifiedNodeId ? findNode(rootNode ?? undefined, magnifiedNodeId) : undefined;

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="relative h-full flex-1 overflow-hidden p-1.5">
        {magnifiedNode ? (
          <MagnifyBackdrop node={magnifiedNode} />
        ) : rootNode ? (
          <TileNode node={rootNode} />
        ) : (
          <EmptyGridPlaceholder />
        )}
      </div>
    </DndProvider>
  );
}
