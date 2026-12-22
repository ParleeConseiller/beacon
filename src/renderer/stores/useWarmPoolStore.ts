import { create } from 'zustand';

export { warmPoolKey } from '@shared/running-services';

/** The live <webview> of each running service, so tile chrome can call goBack()/reload() on it.
 *  ServiceWebview registers itself here; everything else only reads. */
interface WarmPoolState {
  webviewRefs: Map<string, HTMLWebViewElement>;
  /** Pages past their first load; the next background page waits for these. */
  settled: ReadonlySet<string>;
  setSettled: (key: string, isSettled: boolean) => void;
  setWebviewRef: (key: string, el: HTMLWebViewElement | null) => void;
  getWebviewRef: (key: string) => HTMLWebViewElement | undefined;
}

export const useWarmPoolStore = create<WarmPoolState>((set, get) => ({
  webviewRefs: new Map(),
  settled: new Set(),

  setSettled: (key, isSettled) => {
    if (get().settled.has(key) === isSettled) return;
    const settled = new Set(get().settled);
    if (isSettled) settled.add(key);
    else settled.delete(key);
    set({ settled });
  },

  setWebviewRef: (key, el) => {
    if (el) get().webviewRefs.set(key, el);
    else get().webviewRefs.delete(key);
  },

  getWebviewRef: (key) => get().webviewRefs.get(key),
}));
