import { create } from 'zustand';

/** Composite key so the same service can run independently in several tabs without colliding. */
export function warmPoolKey(tabId: string, serviceId: string): string {
  return `${tabId}:${serviceId}`;
}

/** The live <webview> of each running service, so tile chrome can call goBack()/reload() on it.
 *  ServiceWebview registers itself here; everything else only reads. */
interface WarmPoolState {
  webviewRefs: Map<string, HTMLWebViewElement>;
  setWebviewRef: (key: string, el: HTMLWebViewElement | null) => void;
  getWebviewRef: (key: string) => HTMLWebViewElement | undefined;
}

export const useWarmPoolStore = create<WarmPoolState>((_set, get) => ({
  webviewRefs: new Map(),

  setWebviewRef: (key, el) => {
    if (el) get().webviewRefs.set(key, el);
    else get().webviewRefs.delete(key);
  },

  getWebviewRef: (key) => get().webviewRefs.get(key),
}));
