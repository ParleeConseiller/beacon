import type { LayoutNode, LayoutTreeState, ServiceConfig, TabState, TabWarmth } from './types';
import { findNode, walkNodes } from './layout-tree';

/** Composite key so the same service can run independently in several tabs without colliding. */
export function warmPoolKey(tabId: string, serviceId: string): string {
  return `${tabId}:${serviceId}`;
}

export interface RunningService {
  tabId: string;
  service: ServiceConfig;
  /** True when a tile on screen shows it right now; otherwise it runs in the background. */
  visible: boolean;
}

export function runningServiceKey(entry: RunningService): string {
  return warmPoolKey(entry.tabId, entry.service.id);
}

function tiledServiceIds(root: LayoutNode | null | undefined): Set<string> {
  const ids = new Set<string>();
  walkNodes(root ?? undefined, (node) => {
    if (node.data?.serviceId) ids.add(node.data.serviceId);
  });
  return ids;
}

/** Decides which (tab, service) pages exist and which of them are on screen. An enabled service runs
 *  if it may run in the background (`preload`) or has a tile, in the active tab — or in every tab
 *  under 'all-warm'. The result is in a stable order that never depends on dock or tile order: the
 *  pages are rendered as siblings, and moving a <webview> in the DOM reloads it. */
export function getRunningServices(input: {
  services: ServiceConfig[];
  tabs: TabState[];
  activeTabId: string;
  tabWarmth: TabWarmth;
  /** The active tab's tree as currently shown, which is ahead of `tabs` during a drag. */
  liveTree: LayoutTreeState;
}): RunningService[] {
  const { services, tabs, activeTabId, tabWarmth, liveTree } = input;
  const running: RunningService[] = [];

  for (const tab of tabs) {
    const isActive = tab.id === activeTabId;
    if (!isActive && tabWarmth !== 'all-warm') continue;

    const tree = isActive ? liveTree : tab.layoutTree;
    const tiled = tiledServiceIds(tree.rootNode);
    // While a tile is magnified the others aren't drawn, but they must keep running.
    const magnified = tree.magnifiedNodeId ? findNode(tree.rootNode ?? undefined, tree.magnifiedNodeId) : undefined;
    const shown = magnified ? tiledServiceIds(magnified) : tiled;

    for (const service of services) {
      if (!service.enabled || !(service.preload || tiled.has(service.id))) continue;
      running.push({ tabId: tab.id, service, visible: isActive && shown.has(service.id) });
    }
  }

  return running.sort((a, b) => (runningServiceKey(a) < runningServiceKey(b) ? -1 : 1));
}

/** Which pages may exist right now. Everything on screen starts at once; background pages follow one at
 *  a time in dock order, each waiting until all started pages have settled (finished loading, or taken
 *  too long), so they don't slow down what the user is looking at. */
export function getStartedKeys(
  running: RunningService[],
  started: ReadonlySet<string>,
  settled: ReadonlySet<string>,
): Set<string> {
  const next = new Set<string>();
  const waiting: RunningService[] = [];
  for (const entry of running) {
    const key = runningServiceKey(entry);
    if (entry.visible || started.has(key)) next.add(key);
    else waiting.push(entry);
  }
  if (waiting.length > 0 && [...next].every((key) => settled.has(key))) {
    next.add(runningServiceKey(waiting.reduce((a, b) => (b.service.order < a.service.order ? b : a))));
  }
  return next;
}
