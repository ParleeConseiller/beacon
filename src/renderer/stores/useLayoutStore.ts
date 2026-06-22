import { create } from 'zustand';
import type { LayoutTreeState } from '@shared/types';
import * as tree from '@shared/layout-tree';

interface LayoutState {
  /** Which tab's tree this store currently reflects — only the active tab's layout is ever
   *  live/interactive at once (other tabs' layouts are inert data until switched to). */
  activeTabId: string;
  /** Renderer-local working copy of the active tab's tile tree. Source of truth during a live
   *  gesture; hydrated from/reconciled with the main-process-persisted tree otherwise. */
  liveTree: LayoutTreeState;
  /** Derived convenience cache: which service's tile currently has focus. */
  focusedServiceId: string | null;
  isDragging: boolean;
  isResizing: boolean;

  setSnapshot: (activeTabId: string, incoming: LayoutTreeState) => void;
  openService: (serviceId: string) => void;
  closeTile: (nodeId: string) => void;
  focusTile: (nodeId: string) => void;
  toggleMagnify: (nodeId: string) => void;
  splitTile: (nodeId: string, direction: 'horizontal' | 'vertical') => void;
  fillEmptyLeaf: (nodeId: string, serviceId: string) => void;

  beginResize: () => void;
  liveResize: (operations: { nodeId: string; size: number }[]) => void;
  endResize: () => void;

  beginDrag: () => void;
  liveMoveDrop: (nodeId: string, nodeToMoveId: string, direction: tree.DropDirection) => void;
  endDrag: () => void;
}

function resolveFocusedServiceId(t: LayoutTreeState): string | null {
  if (!t.rootNode || !t.focusedNodeId) return null;
  return tree.findNode(t.rootNode, t.focusedNodeId)?.data?.serviceId ?? null;
}

export const useLayoutStore = create<LayoutState>((set, get) => ({
  activeTabId: '',
  liveTree: { rootNode: null },
  focusedServiceId: null,
  isDragging: false,
  isResizing: false,

  setSnapshot: (activeTabId, incoming) => {
    // Never clobber an in-progress local gesture with a stale broadcast.
    if (get().isDragging || get().isResizing) return;
    set({ activeTabId, liveTree: incoming, focusedServiceId: resolveFocusedServiceId(incoming) });
  },

  openService: (serviceId) => {
    const next = structuredClone(get().liveTree);
    const existingLeafId = tree.findLeafByServiceId(next.rootNode, serviceId);
    if (existingLeafId) {
      tree.focusNode(next, existingLeafId);
    } else {
      const newLeaf = tree.newLayoutNode(undefined, undefined, undefined, { serviceId });
      tree.insertNode(next, newLeaf, { focused: true });
    }
    set({ liveTree: next, focusedServiceId: resolveFocusedServiceId(next) });
    window.beaconAPI.commitLayout(get().activeTabId, next);
  },

  closeTile: (nodeId) => {
    const next = structuredClone(get().liveTree);
    tree.deleteNode(next, nodeId);
    set({ liveTree: next, focusedServiceId: resolveFocusedServiceId(next) });
    window.beaconAPI.commitLayout(get().activeTabId, next);
  },

  focusTile: (nodeId) => {
    const next = structuredClone(get().liveTree);
    tree.focusNode(next, nodeId);
    set({ liveTree: next, focusedServiceId: resolveFocusedServiceId(next) });
    window.beaconAPI.commitLayout(get().activeTabId, next);
  },

  toggleMagnify: (nodeId) => {
    const next = structuredClone(get().liveTree);
    tree.magnifyNodeToggle(next, nodeId);
    // Not persisted (see shared/types.ts LayoutTreeState.magnifiedNodeId doc) — local set only,
    // never committed to main.
    set({ liveTree: next });
  },

  splitTile: (nodeId, direction) => {
    const next = structuredClone(get().liveTree);
    const emptyLeaf = tree.newLayoutNode(undefined, undefined, undefined, { serviceId: null });
    if (direction === 'horizontal') {
      tree.splitHorizontal(next, nodeId, emptyLeaf, 'after', { focused: true });
    } else {
      tree.splitVertical(next, nodeId, emptyLeaf, 'after', { focused: true });
    }
    set({ liveTree: next, focusedServiceId: resolveFocusedServiceId(next) });
    window.beaconAPI.commitLayout(get().activeTabId, next);
  },

  fillEmptyLeaf: (nodeId, serviceId) => {
    const next = structuredClone(get().liveTree);
    const node = tree.findNode(next.rootNode ?? undefined, nodeId);
    if (!node?.data) return;
    node.data.serviceId = serviceId;
    set({ liveTree: next, focusedServiceId: resolveFocusedServiceId(next) });
    window.beaconAPI.commitLayout(get().activeTabId, next);
  },

  beginResize: () => set({ isResizing: true }),

  liveResize: (operations) => {
    // Mutate in place during the gesture for perf — structuredClone only at gesture boundaries
    // (begin/end), not on every mousemove. `{ ...next }` still gives Zustand a new top-level
    // reference so subscribers re-render.
    const next = get().liveTree;
    tree.resizeNode(next, operations);
    set({ liveTree: { ...next } });
  },

  endResize: () => {
    set({ isResizing: false });
    window.beaconAPI.commitLayout(get().activeTabId, get().liveTree);
  },

  beginDrag: () => set({ isDragging: true }),

  liveMoveDrop: (nodeId, nodeToMoveId, direction) => {
    const next = structuredClone(get().liveTree);
    const computed = tree.computeMoveNode(next, nodeId, nodeToMoveId, direction);
    if (!computed) return;
    if (computed.kind === 'swap') {
      tree.swapNode(next, computed.node1Id, computed.node2Id);
    } else {
      tree.moveNode(next, computed.operation);
    }
    set({ liveTree: next, focusedServiceId: resolveFocusedServiceId(next) });
  },

  endDrag: () => {
    set({ isDragging: false });
    window.beaconAPI.commitLayout(get().activeTabId, get().liveTree);
  },
}));
