/**
 * Pure, framework-agnostic tiling-tree operations. Ported from Wave Terminal's
 * frontend/layout/lib/{layoutNode.ts,layoutTree.ts,utils.ts} (Apache 2.0) and adapted from
 * Wave's Jotai-action-object dispatch style to plain function calls, since Beacon has no
 * reducer/dispatch layer — callers (useLayoutStore) call these directly and own committing
 * the result. No Jotai, no React, no backend sync: just tree math.
 */
import type { FlexDirection, LayoutNode, LayoutTreeState, TileData } from './types';

export const DEFAULT_MAX_CHILDREN = 5;
export const DEFAULT_NODE_SIZE = 10;

function lazy<T extends (...args: never[]) => unknown>(callback: T): (...args: Parameters<T>) => ReturnType<T> {
  let result: ReturnType<T>;
  let computed = false;
  return (...args: Parameters<T>): ReturnType<T> => {
    if (!computed) {
      result = callback(...args) as ReturnType<T>;
      computed = true;
    }
    return result;
  };
}

export function reverseFlexDirection(flexDirection: FlexDirection): FlexDirection {
  return flexDirection === 'row' ? 'column' : 'row';
}

// --- node-level pure ops ---

export function newLayoutNode(
  flexDirection?: FlexDirection,
  size?: number,
  children?: LayoutNode[],
  data?: TileData,
): LayoutNode {
  const node: LayoutNode = {
    id: crypto.randomUUID(),
    flexDirection: flexDirection ?? 'row',
    size: size ?? DEFAULT_NODE_SIZE,
    children,
    data,
  };
  if (!validateNode(node)) {
    throw new Error('Invalid node: exactly one of children/data must be set');
  }
  return node;
}

export function validateNode(node: LayoutNode): boolean {
  if (!node.children === !node.data) {
    console.error('Either children or data must be defined for node, not both', node);
    return false;
  }
  if (node.children?.length === 0) {
    console.error('Node cannot define an empty array of children', node);
    return false;
  }
  return true;
}

export function addChildAt(node: LayoutNode, idx: number, ...children: LayoutNode[]): void {
  if (children.length === 0) return;
  if (!node.children) {
    addIntermediateNode(node);
  }

  const childrenToAdd = children.flatMap((child) => {
    if (child.flexDirection !== node.flexDirection) {
      return child;
    } else if (child.children) {
      return child.children;
    } else {
      child.flexDirection = reverseFlexDirection(node.flexDirection);
      return child;
    }
  });

  if (node.children!.length <= idx) {
    node.children!.push(...childrenToAdd);
  } else if (idx >= 0) {
    node.children!.splice(idx, 0, ...childrenToAdd);
  }
}

/** Moves a node's own children/data one level deeper, turning it into a wrapper around an intermediate node. */
export function addIntermediateNode(node: LayoutNode): LayoutNode {
  let intermediateNode: LayoutNode;

  if (node.data) {
    intermediateNode = newLayoutNode(reverseFlexDirection(node.flexDirection), undefined, undefined, node.data);
    node.children = [intermediateNode];
    node.data = undefined;
  } else {
    const intermediateNodeInner = newLayoutNode(node.flexDirection, undefined, node.children);
    intermediateNode = newLayoutNode(reverseFlexDirection(node.flexDirection), undefined, [intermediateNodeInner]);
    node.children = [intermediateNode];
  }
  const intermediateNodeId = intermediateNode.id;
  intermediateNode.id = node.id;
  node.id = intermediateNodeId;
  return intermediateNode;
}

export function removeChild(parent: LayoutNode, childToRemove: LayoutNode, startingIndex = 0): void {
  if (!parent.children) return;
  const idx = parent.children.indexOf(childToRemove, startingIndex);
  if (idx === -1) return;
  parent.children.splice(idx, 1);
}

export function findNode(node: LayoutNode | undefined, id: string): LayoutNode | undefined {
  if (!node) return undefined;
  if (node.id === id) return node;
  if (!node.children) return undefined;
  for (const child of node.children) {
    const result = findNode(child, id);
    if (result) return result;
  }
  return undefined;
}

export function findParent(node: LayoutNode | undefined, id: string): LayoutNode | undefined {
  if (!node || node.id === id || !node.children) return undefined;
  for (const child of node.children) {
    if (child.id === id) return node;
    const result = findParent(child, id);
    if (result) return result;
  }
  return undefined;
}

export function walkNodes(
  node: LayoutNode | undefined,
  before?: (node: LayoutNode) => void,
  after?: (node: LayoutNode) => void,
): void {
  if (!node) return;
  before?.(node);
  node.children?.forEach((child) => walkNodes(child, before, after));
  after?.(node);
}

/** Recursively flattens redundant single-child wrappers, fixes flex-direction violations, drops empty children. */
export function balanceNode(
  node: LayoutNode,
  before?: (node: LayoutNode) => void,
  after?: (node: LayoutNode) => void,
): LayoutNode {
  walkNodes(
    node,
    (n) => {
      if (!validateNode(n)) throw new Error('Invalid node during balance');
      n.children = n.children?.flatMap((child) => {
        if (child.flexDirection === n.flexDirection) {
          child.flexDirection = reverseFlexDirection(n.flexDirection);
        }
        if (child.children?.length === 1 && child.children[0].children) {
          return child.children[0].children;
        }
        if (child.children?.length === 0) return [];
        return [child];
      });
      before?.(n);
    },
    (n) => {
      n.children = n.children?.filter((v) => v);
      if (n.children?.length === 1 && !n.children[0].children) {
        n.data = n.children[0].data;
        n.id = n.children[0].id;
        n.children = undefined;
      }
      after?.(n);
    },
  );
  return node;
}

export function findNextInsertLocation(
  node: LayoutNode,
  maxChildren: number = DEFAULT_MAX_CHILDREN,
): { node: LayoutNode; index: number } | undefined {
  const loc = findNextInsertLocationHelper(node, maxChildren, 1);
  return loc ? { node: loc.node, index: loc.index } : undefined;
}

function findNextInsertLocationHelper(
  node: LayoutNode | undefined,
  maxChildren: number,
  curDepth: number,
): { node: LayoutNode; index: number; depth: number } | undefined {
  if (!node) return undefined;
  if (!node.children) return { node, index: 1, depth: curDepth };

  let candidates: { node: LayoutNode; index: number; depth: number }[] = [];
  if (node.children.length < maxChildren) {
    candidates.push({ node, index: node.children.length, depth: curDepth });
  }
  for (const child of [...node.children].reverse()) {
    const found = findNextInsertLocationHelper(child, maxChildren, curDepth + 1);
    if (found) candidates.push(found);
  }
  candidates = candidates.sort(
    (a, b) => Math.pow(a.depth, a.index + maxChildren) - Math.pow(b.depth, b.index + maxChildren),
  );
  return candidates[0];
}

export function totalChildrenSize(node: LayoutNode): number {
  return node.children?.reduce((sum, child) => sum + child.size, 0) ?? 0;
}

// --- tree-level pure ops, operating on LayoutTreeState ---

export interface MoveOperation {
  index: number;
  parentId?: string;
  insertAtRoot?: boolean;
  node: LayoutNode;
}

export type ComputedMove =
  | { kind: 'move'; operation: MoveOperation }
  | { kind: 'swap'; node1Id: string; node2Id: string };

export enum DropDirection {
  Top = 0,
  Right = 1,
  Bottom = 2,
  Left = 3,
  OuterTop = 4,
  OuterRight = 5,
  OuterBottom = 6,
  OuterLeft = 7,
  Center = 8,
}

export function computeMoveNode(
  state: LayoutTreeState,
  nodeId: string,
  nodeToMoveId: string,
  direction: DropDirection,
): ComputedMove | undefined {
  const rootNode = state.rootNode;
  if (!rootNode || !nodeId || !nodeToMoveId || direction === undefined) return undefined;
  if (nodeId === nodeToMoveId) return undefined;

  const parent = lazy(() => findParent(rootNode, nodeId));
  const grandparent = lazy(() => findParent(rootNode, parent()!.id));
  const indexInParent = lazy(() => parent()?.children?.findIndex((child) => nodeId === child.id));
  const indexInGrandparent = lazy(() => grandparent()?.children?.findIndex((child) => parent()!.id === child.id));
  const nodeToMoveParent = lazy(() => findParent(rootNode, nodeToMoveId));
  const nodeToMoveIndexInParent = lazy(() =>
    nodeToMoveParent()?.children?.findIndex((child) => nodeToMoveId === child.id),
  );
  const isRoot = rootNode.id === nodeId;

  const node = findNode(rootNode, nodeId);
  const nodeToMove = findNode(rootNode, nodeToMoveId);
  if (!node || !nodeToMove) return undefined;

  /** Tries the outer-edge placement (alongside the parent, in the grandparent) first; falls back to the
   *  cardinal placement (as a sibling inside the target) when the outer case doesn't apply. Mirrors
   *  Wave's switch-fallthrough behavior without relying on actual fallthrough (TS flags it as an error). */
  function outerThenCardinal(
    isOuter: boolean,
    outerOp: () => MoveOperation | undefined,
    cardinalOp: () => MoveOperation | undefined,
  ): MoveOperation | undefined {
    if (isOuter) {
      const result = outerOp();
      if (result) return result;
    }
    return cardinalOp();
  }

  let newMoveOperation: MoveOperation | undefined;

  if (direction === DropDirection.Top || direction === DropDirection.OuterTop) {
    newMoveOperation = outerThenCardinal(
      direction === DropDirection.OuterTop && node.flexDirection === 'column',
      () => {
        const grandparentNode = grandparent();
        return grandparentNode
          ? { parentId: grandparentNode.id, node: nodeToMove, index: indexInGrandparent() ?? 0 }
          : undefined;
      },
      () => {
        if (node.flexDirection === 'column') return { parentId: nodeId, index: 0, node: nodeToMove };
        if (isRoot) return { node: nodeToMove, index: 0, insertAtRoot: true };
        const parentNode = parent();
        return parentNode ? { parentId: parentNode.id, index: indexInParent() ?? 0, node: nodeToMove } : undefined;
      },
    );
  } else if (direction === DropDirection.Bottom || direction === DropDirection.OuterBottom) {
    newMoveOperation = outerThenCardinal(
      direction === DropDirection.OuterBottom && node.flexDirection === 'column',
      () => {
        const grandparentNode = grandparent();
        return grandparentNode
          ? { parentId: grandparentNode.id, node: nodeToMove, index: (indexInGrandparent() ?? 0) + 1 }
          : undefined;
      },
      () => {
        if (node.flexDirection === 'column') return { parentId: nodeId, index: 1, node: nodeToMove };
        if (isRoot) return { node: nodeToMove, index: 1, insertAtRoot: true };
        const parentNode = parent();
        return parentNode
          ? { parentId: parentNode.id, index: (indexInParent() ?? 0) + 1, node: nodeToMove }
          : undefined;
      },
    );
  } else if (direction === DropDirection.Left || direction === DropDirection.OuterLeft) {
    newMoveOperation = outerThenCardinal(
      direction === DropDirection.OuterLeft && node.flexDirection === 'row',
      () => {
        const grandparentNode = grandparent();
        return grandparentNode
          ? { parentId: grandparentNode.id, node: nodeToMove, index: indexInGrandparent() ?? 0 }
          : undefined;
      },
      () => {
        if (node.flexDirection === 'row') return { parentId: nodeId, index: 0, node: nodeToMove };
        const parentNode = parent();
        return parentNode ? { parentId: parentNode.id, index: indexInParent() ?? 0, node: nodeToMove } : undefined;
      },
    );
  } else if (direction === DropDirection.Right || direction === DropDirection.OuterRight) {
    newMoveOperation = outerThenCardinal(
      direction === DropDirection.OuterRight && node.flexDirection === 'row',
      () => {
        const grandparentNode = grandparent();
        return grandparentNode
          ? { parentId: grandparentNode.id, node: nodeToMove, index: (indexInGrandparent() ?? 0) + 1 }
          : undefined;
      },
      () => {
        if (node.flexDirection === 'row') return { parentId: nodeId, index: 1, node: nodeToMove };
        const parentNode = parent();
        return parentNode
          ? { parentId: parentNode.id, index: (indexInParent() ?? 0) + 1, node: nodeToMove }
          : undefined;
      },
    );
  } else if (direction === DropDirection.Center) {
    if (nodeId !== rootNode.id && nodeToMoveId !== rootNode.id) {
      return { kind: 'swap', node1Id: nodeId, node2Id: nodeToMoveId };
    }
    return undefined;
  } else {
    return undefined;
  }

  if (!newMoveOperation) return undefined;

  const sameParent = newMoveOperation.parentId === nodeToMoveParent()?.id;
  const sameIndex =
    newMoveOperation.index === nodeToMoveIndexInParent() || newMoveOperation.index === (nodeToMoveIndexInParent() ?? -1) + 1;
  if (sameParent && sameIndex) return undefined;

  return { kind: 'move', operation: newMoveOperation };
}

export function moveNode(state: LayoutTreeState, operation: MoveOperation): void {
  const rootNode = state.rootNode;
  if (!rootNode) return;
  if (operation.parentId && operation.insertAtRoot) {
    console.error('parentId and insertAtRoot cannot both be defined in a move operation');
    return;
  }

  const node = findNode(rootNode, operation.node.id) ?? operation.node;
  const parent = operation.parentId ? findNode(rootNode, operation.parentId) : undefined;
  const oldParent = findParent(rootNode, operation.node.id);

  let startingIndex = 0;
  if (oldParent && parent) {
    if (oldParent.id === parent.id) {
      const curIndexInParent = parent.children!.indexOf(node);
      if (curIndexInParent >= operation.index) {
        startingIndex = operation.index + 1;
      }
    } else {
      node.size = DEFAULT_NODE_SIZE;
    }
  }

  if (!parent && operation.insertAtRoot) {
    if (!rootNode.children) {
      addIntermediateNode(rootNode);
    }
    addChildAt(rootNode, operation.index, node);
  } else if (parent) {
    addChildAt(parent, operation.index, node);
  } else {
    throw new Error('Invalid move operation: no parent and not insertAtRoot');
  }

  if (oldParent) {
    removeChild(oldParent, node, startingIndex);
    pruneEmptyGroup(rootNode, oldParent);
  }
}

/** Dragging the last tile out of a group would otherwise leave an invisible empty group that still
 *  takes up space in the grid. Removing it can empty its own parent in turn, hence the loop. */
function pruneEmptyGroup(rootNode: LayoutNode, group: LayoutNode): void {
  let current: LayoutNode | undefined = group;
  while (current && current.children?.length === 0) {
    const parent = findParent(rootNode, current.id);
    if (!parent) return;
    removeChild(parent, current);
    current = parent;
  }
}

export function swapNode(state: LayoutTreeState, node1Id: string, node2Id: string): void {
  const rootNode = state.rootNode;
  if (!rootNode) return;
  if (node1Id === rootNode.id || node2Id === rootNode.id) {
    console.error('the root node cannot be swapped');
    return;
  }
  if (node1Id === node2Id) return;

  const parentNode1 = findParent(rootNode, node1Id);
  const parentNode2 = findParent(rootNode, node2Id);
  if (!parentNode1 || !parentNode2) return;

  const idx1 = parentNode1.children!.findIndex((child) => child.id === node1Id);
  const idx2 = parentNode2.children!.findIndex((child) => child.id === node2Id);
  const node1 = parentNode1.children![idx1];
  const node2 = parentNode2.children![idx2];

  const node1Size = node1.size;
  node1.size = node2.size;
  node2.size = node1Size;

  parentNode1.children![idx1] = node2;
  parentNode2.children![idx2] = node1;
}

export function insertNode(state: LayoutTreeState, node: LayoutNode, opts?: { focused?: boolean }): void {
  if (!state.rootNode) {
    state.rootNode = node;
  } else {
    const insertLoc = findNextInsertLocation(state.rootNode, DEFAULT_MAX_CHILDREN);
    if (!insertLoc) return;
    addChildAt(insertLoc.node, insertLoc.index, node);
  }
  if (opts?.focused) {
    state.focusedNodeId = node.id;
  }
}

export function deleteNode(state: LayoutTreeState, nodeId: string): void {
  if (!state.rootNode) return;
  if (state.rootNode.id === nodeId) {
    state.rootNode = null;
    state.focusedNodeId = undefined;
    state.magnifiedNodeId = undefined;
    return;
  }
  const parent = findParent(state.rootNode, nodeId);
  if (!parent) {
    console.error('deleteNode: node not found in tree', nodeId);
    return;
  }
  const node = parent.children!.find((child) => child.id === nodeId);
  if (!node) return;
  removeChild(parent, node);
  pruneEmptyGroup(state.rootNode, parent);
  // Layouts saved before pruning existed can still hold empty groups, so "no tiles left" has to be
  // checked explicitly rather than inferred from the deleted node being the root.
  if (countLeaves(state.rootNode) === 0) {
    state.rootNode = null;
  } else {
    balanceNode(state.rootNode);
  }
  if (state.focusedNodeId === nodeId) {
    state.focusedNodeId = undefined;
  }
  if (state.magnifiedNodeId === nodeId) {
    state.magnifiedNodeId = undefined;
  }
}

export function resizeNode(state: LayoutTreeState, operations: { nodeId: string; size: number }[]): void {
  if (!state.rootNode) return;
  for (const op of operations) {
    // `size` is a relative weight among siblings (normalized by totalChildrenSize), not a literal
    // 0-100 percentage, so only a positive-size invariant is enforced — no upper clamp.
    if (!op.nodeId || op.size <= 0) {
      console.error('invalid resize operation: nodeId must be defined and size must be positive', op);
      continue;
    }
    const node = findNode(state.rootNode, op.nodeId);
    if (node) node.size = op.size;
  }
}

export function focusNode(state: LayoutTreeState, nodeId: string): void {
  state.focusedNodeId = nodeId;
}

export function magnifyNodeToggle(state: LayoutTreeState, nodeId: string): void {
  if (!state.rootNode || state.rootNode.id === nodeId) return;
  if (state.magnifiedNodeId === nodeId) {
    state.magnifiedNodeId = undefined;
  } else {
    state.magnifiedNodeId = nodeId;
    state.focusedNodeId = nodeId;
  }
}

export function splitHorizontal(
  state: LayoutTreeState,
  targetNodeId: string,
  newNode: LayoutNode,
  position: 'before' | 'after',
  opts?: { focused?: boolean },
): void {
  splitInDirection(state, targetNodeId, newNode, position, 'row', opts);
}

export function splitVertical(
  state: LayoutTreeState,
  targetNodeId: string,
  newNode: LayoutNode,
  position: 'before' | 'after',
  opts?: { focused?: boolean },
): void {
  splitInDirection(state, targetNodeId, newNode, position, 'column', opts);
}

function splitInDirection(
  state: LayoutTreeState,
  targetNodeId: string,
  newNode: LayoutNode,
  position: 'before' | 'after',
  direction: FlexDirection,
  opts?: { focused?: boolean },
): void {
  if (!state.rootNode) return;
  const targetNode = findNode(state.rootNode, targetNodeId);
  if (!targetNode) {
    console.error('split: target node not found', targetNodeId);
    return;
  }

  const parent = findParent(state.rootNode, targetNodeId);
  if (parent && parent.flexDirection === direction) {
    const index = parent.children!.findIndex((child) => child.id === targetNodeId);
    if (index === -1) return;
    const insertIndex = position === 'before' ? index : index + 1;
    parent.children!.splice(insertIndex, 0, newNode);
  } else {
    const groupNode = newLayoutNode(direction, targetNode.size, [targetNode]);
    groupNode.children = position === 'before' ? [newNode, targetNode] : [targetNode, newNode];
    if (parent) {
      const index = parent.children!.findIndex((child) => child.id === targetNodeId);
      if (index === -1) return;
      parent.children![index] = groupNode;
    } else {
      state.rootNode = groupNode;
    }
  }
  if (opts?.focused) {
    state.focusedNodeId = newNode.id;
  }
}

// --- geometry / drop-zone detection ---

export interface Dimensions {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/**
 * Divides a target rect into 9 drop zones (4 cardinal, 4 outer-edge, center) based on where a
 * point falls within it. Cardinal = dock as a sibling inside the target; Outer = dock alongside
 * the target's parent; Center = swap the two nodes.
 */
export function determineDropDirection(dimensions: Dimensions | undefined, offset: Point | null | undefined): DropDirection | undefined {
  if (!offset || !dimensions) return undefined;
  const { width, height, left, top } = dimensions;
  let { x, y } = offset;
  x -= left;
  y -= top;

  if (y < 0 || y > height || x < 0 || x > width) return undefined;

  const centerX1 = (2 * width) / 5;
  const centerX2 = (3 * width) / 5;
  const centerY1 = (2 * height) / 5;
  const centerY2 = (3 * height) / 5;
  if (x > centerX1 && x < centerX2 && y > centerY1 && y < centerY2) return DropDirection.Center;

  const diagonal1 = y * width - x * height;
  const diagonal2 = y * width + x * height - height * width;
  if (diagonal1 === 0 || diagonal2 === 0) return undefined;

  let code = 0;
  if (diagonal2 > 0) code += 1;
  if (diagonal1 > 0) {
    code += 2;
    code = 5 - code;
  }

  const xOuter1 = width / 5;
  const xOuter2 = width - width / 5;
  const yOuter1 = height / 5;
  const yOuter2 = height - height / 5;
  if (y < yOuter1 || y > yOuter2 || x < xOuter1 || x > xOuter2) {
    code += 4;
  }

  return code as DropDirection;
}

export function findLeafByServiceId(root: LayoutNode | null | undefined, serviceId: string): string | undefined {
  if (!root) return undefined;
  let found: string | undefined;
  walkNodes(root, (node) => {
    if (!found && node.data?.serviceId === serviceId) {
      found = node.id;
    }
  });
  return found;
}

export function countLeaves(root: LayoutNode | null | undefined): number {
  if (!root) return 0;
  let count = 0;
  walkNodes(root, (node) => {
    if (node.data) count += 1;
  });
  return count;
}
