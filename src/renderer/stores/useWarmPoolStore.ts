import { create } from 'zustand';
import { createHtmlPortalNode, type HtmlPortalNode } from 'react-reverse-portal';

/** Composite key so the same service can be warmed independently in multiple tabs (under the
 *  "all tabs warm" setting) without colliding. */
export function warmPoolKey(tabId: string, serviceId: string): string {
  return `${tabId}:${serviceId}`;
}

/**
 * Registry of "warm" services: one react-reverse-portal node per (tab, service) key, holding the
 * actual <webview> alive regardless of which (if any) TileLeaf currently displays it. WarmPool.tsx
 * is the sole authority that creates/removes entries; other components only read. Maps are
 * mutated in place and a `version` counter is bumped so Zustand subscribers re-render — mirrors
 * the same pattern already used by useLayoutStore's liveResize.
 */
interface WarmPoolState {
  portals: Map<string, HtmlPortalNode>;
  webviewRefs: Map<string, HTMLWebViewElement>;
  version: number;
  createPortal: (key: string) => void;
  removePortal: (key: string) => void;
  setWebviewRef: (key: string, el: HTMLWebViewElement | null) => void;
  getWebviewRef: (key: string) => HTMLWebViewElement | undefined;
}

export const useWarmPoolStore = create<WarmPoolState>((set, get) => ({
  portals: new Map(),
  webviewRefs: new Map(),
  version: 0,

  createPortal: (key) => {
    if (get().portals.has(key)) return;
    const node = createHtmlPortalNode({
      attributes: { style: 'width: 100%; height: 100%;' },
    });
    get().portals.set(key, node);
    set((state) => ({ version: state.version + 1 }));
  },

  removePortal: (key) => {
    if (!get().portals.has(key)) return;
    get().portals.delete(key);
    get().webviewRefs.delete(key);
    set((state) => ({ version: state.version + 1 }));
  },

  setWebviewRef: (key, el) => {
    if (el) get().webviewRefs.set(key, el);
    else get().webviewRefs.delete(key);
  },

  getWebviewRef: (key) => get().webviewRefs.get(key),
}));
