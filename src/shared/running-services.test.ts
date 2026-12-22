import { describe, expect, it } from 'vitest';
import { getRunningServices, getStartedKeys, type RunningService } from './running-services';
import type { LayoutNode, LayoutTreeState, ServiceConfig, TabState } from './types';

const service = (id: string, patch: Partial<ServiceConfig> = {}): ServiceConfig => ({
  id,
  name: id,
  url: `https://${id}.test`,
  icon: id,
  enabled: true,
  preload: true,
  order: 0,
  ...patch,
});
const leaf = (serviceId: string | null): LayoutNode => ({
  id: `leaf-${serviceId}`,
  flexDirection: 'column',
  size: 10,
  data: { serviceId },
});
const tree = (...ids: (string | null)[]): LayoutTreeState => ({
  rootNode: ids.length ? { id: 'root', flexDirection: 'row', size: 10, children: ids.map(leaf) } : null,
});
const tab = (id: string, layoutTree: LayoutTreeState): TabState => ({ id, name: id, layoutTree, createdAt: 0 });

function run(
  services: ServiceConfig[],
  liveTree: LayoutTreeState,
  extra: Partial<Parameters<typeof getRunningServices>[0]> = {},
): string[] {
  return getRunningServices({
    services,
    tabs: [tab('t1', liveTree)],
    activeTabId: 't1',
    tabWarmth: 'active-only',
    liveTree,
    ...extra,
  }).map((r) => `${r.tabId}:${r.service.id}${r.visible ? '*' : ''}`);
}

describe('getRunningServices', () => {
  it('runs enabled background services without a tile', () => {
    expect(run([service('a'), service('b')], tree('a'))).toEqual(['t1:a*', 't1:b']);
    expect(run([service('a')], tree())).toEqual(['t1:a']);
  });

  it('runs a non-background service only while it has a tile', () => {
    const b = service('b', { preload: false });
    expect(run([b], tree('b'))).toEqual(['t1:b*']);
    expect(run([b], tree())).toEqual([]);
  });

  it('never runs a disabled service, even if a tile is left over', () => {
    expect(run([service('a', { enabled: false })], tree('a'))).toEqual([]);
  });

  it('keeps hidden tiles running while another is magnified', () => {
    const live = { ...tree('a', 'b'), magnifiedNodeId: 'leaf-a' };
    expect(run([service('a'), service('b', { preload: false })], live)).toEqual(['t1:a*', 't1:b']);
  });

  it('keeps the same order when the dock or the tiles are reordered', () => {
    const a = service('a');
    const b = service('b');
    const first = run([a, b], tree('a', 'b'));
    expect(run([b, a], tree('b', 'a'))).toEqual(first);
  });

  it('runs other tabs only when all tabs are kept warm, and never shows them', () => {
    const live = tree('a');
    const tabs = [tab('t1', live), tab('t2', tree('a', null))];
    expect(run([service('a')], live, { tabs })).toEqual(['t1:a*']);
    expect(run([service('a')], live, { tabs, tabWarmth: 'all-warm' })).toEqual(['t1:a*', 't2:a']);
  });
});

describe('getStartedKeys', () => {
  const entry = (id: string, order: number, visible = false): RunningService => ({
    tabId: 't',
    service: service(id, { order }),
    visible,
  });
  const start = (running: RunningService[], started: string[], settled: string[]): string[] =>
    [...getStartedKeys(running, new Set(started), new Set(settled))].sort();
  const all = [entry('a', 3), entry('b', 2), entry('c', 1), entry('d', 9, true), entry('e', 8, true)];

  it('starts everything on screen at once and holds the rest', () => {
    expect(start(all, [], [])).toEqual(['t:d', 't:e']);
    expect(start(all, ['t:d', 't:e'], ['t:d'])).toEqual(['t:d', 't:e']);
  });

  it('then starts one background page at a time, in dock order', () => {
    expect(start(all, ['t:d', 't:e'], ['t:d', 't:e'])).toEqual(['t:c', 't:d', 't:e']);
    expect(start(all, ['t:c', 't:d', 't:e'], ['t:d', 't:e'])).toEqual(['t:c', 't:d', 't:e']);
    expect(start(all, ['t:c', 't:d', 't:e'], ['t:c', 't:d', 't:e'])).toEqual(['t:b', 't:c', 't:d', 't:e']);
  });

  it('starts at once when nothing is on screen', () => {
    expect(start([entry('a', 1), entry('b', 2)], [], [])).toEqual(['t:a']);
  });

  it('starts a waiting page immediately when it gets a tile, and keeps it after losing it', () => {
    expect(start([entry('a', 1, true), entry('b', 2)], ['t:b'], [])).toEqual(['t:a', 't:b']);
    expect(start([entry('a', 1), entry('b', 2)], ['t:a', 't:b'], [])).toEqual(['t:a', 't:b']);
  });

  it('forgets services that stopped', () => {
    expect(start([entry('a', 1, true)], ['t:a', 't:gone'], [])).toEqual(['t:a']);
  });
});
