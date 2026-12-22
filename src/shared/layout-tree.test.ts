import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FlexDirection, LayoutNode, LayoutTreeState } from './types';
import {
  DropDirection,
  computeMoveNode,
  countLeaves,
  deleteNode,
  determineDropDirection,
  findLeafByServiceId,
  findNode,
  findParent,
  insertNode,
  magnifyNodeToggle,
  moveNode,
  newLayoutNode,
  resizeNode,
  splitHorizontal,
  splitVertical,
  swapNode,
  walkNodes,
} from './layout-tree';

let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

function leaf(serviceId: string, flexDirection: FlexDirection = 'column', size?: number): LayoutNode {
  const node = newLayoutNode(flexDirection, size, undefined, { serviceId });
  node.id = serviceId;
  return node;
}

function group(id: string, flexDirection: FlexDirection, children: LayoutNode[]): LayoutNode {
  const node = newLayoutNode(flexDirection, undefined, children);
  node.id = id;
  return node;
}

function services(state: LayoutTreeState): string[] {
  const found: string[] = [];
  walkNodes(state.rootNode ?? undefined, (n) => {
    if (n.data) found.push(n.data.serviceId ?? '(empty)');
  });
  return found;
}

function drop(state: LayoutTreeState, target: string, moved: string, direction: DropDirection): void {
  const computed = computeMoveNode(state, target, moved, direction);
  if (!computed) return;
  if (computed.kind === 'swap') swapNode(state, computed.node1Id, computed.node2Id);
  else moveNode(state, computed.operation);
}

function expectWellFormed(state: LayoutTreeState): void {
  const ids: string[] = [];
  walkNodes(state.rootNode ?? undefined, (n) => {
    ids.push(n.id);
    expect(Boolean(n.data) !== Boolean(n.children), `node ${n.id} has exactly one of data/children`).toBe(true);
    if (n.children) expect(n.children.length, `group ${n.id} is not empty`).toBeGreaterThan(0);
    expect(n.size).toBeGreaterThan(0);
  });
  expect(new Set(ids).size, 'ids are unique').toBe(ids.length);
}

describe('newLayoutNode', () => {
  it('rejects nodes with neither or both of children and data', () => {
    expect(() => newLayoutNode('row')).toThrow();
    expect(() => newLayoutNode('row', 10, [leaf('a')], { serviceId: 'b' })).toThrow();
    expect(() => newLayoutNode('row', 10, [])).toThrow();
  });
});

describe('insertNode', () => {
  it('uses the first node as root, then adds siblings', () => {
    const state: LayoutTreeState = { rootNode: null };
    insertNode(state, leaf('a', 'row'), { focused: true });
    expect(state.rootNode?.id).toBe('a');
    insertNode(state, leaf('b', 'row'), { focused: true });
    expect(services(state)).toEqual(['a', 'b']);
    expect(state.focusedNodeId).toBe('b');
    expectWellFormed(state);
  });

  it('keeps every tile when many are opened', () => {
    const state: LayoutTreeState = { rootNode: null };
    const names = Array.from({ length: 20 }, (_, i) => `s${i}`);
    names.forEach((name) => insertNode(state, leaf(name, 'row')));
    expect(services(state).sort()).toEqual([...names].sort());
    expectWellFormed(state);
  });
});

describe('deleteNode', () => {
  it('collapses to a leaf root and preserves its id', () => {
    const state: LayoutTreeState = {
      rootNode: group('root', 'row', [leaf('a'), leaf('b')]),
      focusedNodeId: 'b',
      magnifiedNodeId: 'b',
    };
    deleteNode(state, 'b');
    expect(state.rootNode).toMatchObject({ id: 'a', data: { serviceId: 'a' } });
    expect(state.focusedNodeId).toBeUndefined();
    expect(state.magnifiedNodeId).toBeUndefined();
  });

  it('clears everything when the root is deleted', () => {
    const state: LayoutTreeState = { rootNode: leaf('a'), focusedNodeId: 'a' };
    deleteNode(state, 'a');
    expect(state).toEqual({ rootNode: null, focusedNodeId: undefined, magnifiedNodeId: undefined });
  });

  it('recovers from an empty group in an already-saved layout', () => {
    const empty = group('empty', 'column', [leaf('x', 'row')]);
    empty.children = [];
    const state: LayoutTreeState = { rootNode: group('root', 'row', [empty, leaf('a')]) };
    deleteNode(state, 'a');
    expect(state.rootNode).toBeNull();
  });

  it('leaves the tree alone for an unknown id', () => {
    const state: LayoutTreeState = { rootNode: group('root', 'row', [leaf('a'), leaf('b')]) };
    const before = structuredClone(state);
    deleteNode(state, 'nope');
    expect(state).toEqual(before);
    expect(errors).toHaveBeenCalled();
  });
});

describe('moving tiles', () => {
  const row = (): LayoutTreeState => ({ rootNode: group('root', 'row', [leaf('a'), leaf('b'), leaf('c')]) });

  it('reorders in both directions within one parent', () => {
    const right = row();
    drop(right, 'c', 'a', DropDirection.Right);
    expect(services(right)).toEqual(['b', 'c', 'a']);

    const left = row();
    drop(left, 'a', 'c', DropDirection.Left);
    expect(services(left)).toEqual(['c', 'a', 'b']);
  });

  it('ignores drops that would not change anything', () => {
    expect(computeMoveNode(row(), 'a', 'a', DropDirection.Left)).toBeUndefined();
    expect(computeMoveNode(row(), 'a', 'b', DropDirection.Right)).toBeUndefined();
  });

  it('stacks a tile when dropped on the bottom edge', () => {
    const state = row();
    drop(state, 'a', 'c', DropDirection.Bottom);
    const parent = findParent(state.rootNode!, 'c');
    expect(parent?.flexDirection).toBe('column');
    expect(parent?.children?.map((n) => n.data?.serviceId)).toEqual(['a', 'c']);
    expectWellFormed(state);
  });

  it('swaps on centre drop, keeping slot sizes', () => {
    const state: LayoutTreeState = {
      rootNode: group('root', 'row', [leaf('a', 'column', 30), leaf('b', 'column', 70)]),
    };
    drop(state, 'a', 'b', DropDirection.Center);
    expect(state.rootNode?.children?.map((n) => [n.id, n.size])).toEqual([
      ['b', 30],
      ['a', 70],
    ]);
  });

  it('does not leave an empty group when its last tiles are dragged out', () => {
    const state: LayoutTreeState = {
      rootNode: group('root', 'row', [leaf('a'), group('g', 'column', [leaf('b', 'row'), leaf('c', 'row')])]),
    };
    drop(state, 'a', 'b', DropDirection.Left);
    drop(state, 'a', 'c', DropDirection.Left);
    expect(services(state).sort()).toEqual(['a', 'b', 'c']);
    expectWellFormed(state);
    expect(() => deleteNode(state, 'a')).not.toThrow();
  });
});

describe('split', () => {
  it('adds to the parent when directions match, otherwise wraps', () => {
    const state: LayoutTreeState = { rootNode: leaf('a', 'row') };
    splitHorizontal(state, 'a', leaf('b'), 'after', { focused: true });
    splitHorizontal(state, 'a', leaf('c'), 'before');
    expect(state.rootNode?.children?.map((n) => n.id)).toEqual(['c', 'a', 'b']);
    expect(state.focusedNodeId).toBe('b');
    splitVertical(state, 'a', leaf('d'), 'after');
    expect(findParent(state.rootNode!, 'd')?.children?.map((n) => n.id)).toEqual(['a', 'd']);
    expectWellFormed(state);
  });
});

describe('resize and magnify', () => {
  it('applies positive sizes only', () => {
    const state: LayoutTreeState = { rootNode: group('root', 'row', [leaf('a'), leaf('b')]) };
    resizeNode(state, [
      { nodeId: 'a', size: 25 },
      { nodeId: 'b', size: 0 },
    ]);
    expect(findNode(state.rootNode!, 'a')?.size).toBe(25);
    expect(findNode(state.rootNode!, 'b')?.size).toBe(10);
  });

  it('toggles magnify but never for the root', () => {
    const state: LayoutTreeState = { rootNode: group('root', 'row', [leaf('a'), leaf('b')]) };
    magnifyNodeToggle(state, 'a');
    expect(state).toMatchObject({ magnifiedNodeId: 'a', focusedNodeId: 'a' });
    magnifyNodeToggle(state, 'a');
    magnifyNodeToggle(state, 'root');
    expect(state.magnifiedNodeId).toBeUndefined();
  });
});

describe('determineDropDirection', () => {
  const box = { left: 100, top: 200, width: 100, height: 100 };
  it.each([
    [150, 250, DropDirection.Center],
    [150, 230, DropDirection.Top],
    [170, 250, DropDirection.Right],
    [150, 270, DropDirection.Bottom],
    [130, 250, DropDirection.Left],
    [150, 205, DropDirection.OuterTop],
    [195, 250, DropDirection.OuterRight],
    [150, 295, DropDirection.OuterBottom],
    [105, 250, DropDirection.OuterLeft],
  ])('(%i, %i) -> %i', (x, y, expected) => {
    expect(determineDropDirection(box, { x, y })).toBe(expected);
  });

  it('is undefined outside the box or without input', () => {
    expect(determineDropDirection(box, { x: 99, y: 250 })).toBeUndefined();
    expect(determineDropDirection(undefined, { x: 1, y: 1 })).toBeUndefined();
    expect(determineDropDirection(box, null)).toBeUndefined();
  });
});

describe('lookups', () => {
  it('finds and counts tiles', () => {
    const root = group('root', 'row', [leaf('a'), group('g', 'column', [leaf('b', 'row'), leaf('c', 'row')])]);
    expect(findLeafByServiceId(root, 'c')).toBe('c');
    expect(findLeafByServiceId(root, 'zzz')).toBeUndefined();
    expect(countLeaves(root)).toBe(3);
    expect(countLeaves(null)).toBe(0);
  });
});

describe('random sequences of user actions', () => {
  function rng(seed: number): (n: number) => number {
    let s = seed;
    return (n) => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return Math.floor((s / 2 ** 32) * n);
    };
  }

  it.each(Array.from({ length: 200 }, (_, i) => i + 1))('seed %i keeps the tree valid and loses no tile', (seed) => {
    const pick = rng(seed);
    const state: LayoutTreeState = { rootNode: null };
    const open = new Set<string>();
    let next = 0;
    for (let step = 0; step < 40; step++) {
      const ids = [...open];
      const target = ids[pick(ids.length || 1)];
      const action = pick(5);
      if (ids.length < 2 || action === 0) {
        const id = `s${next++}`;
        insertNode(state, leaf(id, 'row'));
        open.add(id);
      } else if (action === 1) {
        const id = `s${next++}`;
        (pick(2) ? splitHorizontal : splitVertical)(state, target, leaf(id, 'row'), 'after');
        open.add(id);
      } else if (action === 2) {
        deleteNode(state, target);
        open.delete(target);
      } else {
        drop(state, target, ids[pick(ids.length)], pick(9) as DropDirection);
      }
      expect(services(state).sort()).toEqual([...open].sort());
      expectWellFormed(state);
    }
  });
});
