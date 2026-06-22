import { Fragment, useRef } from 'react';
import type { LayoutNode } from '@shared/types';
import { totalChildrenSize } from '@shared/layout-tree';
import { TileLeaf } from './TileLeaf';
import { ResizeHandle } from './ResizeHandle';

interface TileNodeProps {
  node: LayoutNode;
}

/** Recursive split renderer: internal nodes become a flex container along their flexDirection
 *  (with each child's relative `size` as its flexGrow weight, separated by ResizeHandles —
 *  the handle itself occupies the gap, so no CSS `gap` utility is used here); leaf nodes render
 *  a TileLeaf. */
export function TileNode({ node }: TileNodeProps) {
  if (node.data) {
    return <TileLeaf node={node} />;
  }

  const children = node.children ?? [];
  const containerRef = useRef<HTMLDivElement>(null);
  const totalSize = totalChildrenSize(node) || children.length;

  return (
    <div ref={containerRef} className="flex h-full w-full" style={{ flexDirection: node.flexDirection }}>
      {children.map((child, index) => (
        <Fragment key={child.id}>
          {index > 0 && (
            <ResizeHandle
              flexDirection={node.flexDirection}
              leftSiblingId={children[index - 1].id}
              rightSiblingId={child.id}
              leftSiblingSize={children[index - 1].size}
              rightSiblingSize={child.size}
              totalSize={totalSize}
              containerRef={containerRef}
            />
          )}
          <div
            style={{ flexGrow: child.size || 1, flexBasis: 0, flexShrink: 1, minWidth: 0, minHeight: 0 }}
            className="overflow-hidden"
          >
            <TileNode node={child} />
          </div>
        </Fragment>
      ))}
    </div>
  );
}
