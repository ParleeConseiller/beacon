/** Each (tab, service) pair gets its own persistent, isolated session so the same service can be
 *  logged into different accounts in different tabs, and cookies/storage never leak between them.
 *  Pure string function — no Electron dependency — so both main (validating <webview> attachment)
 *  and renderer (the <webview partition> attribute) can use the exact same naming. */
export function getTabServicePartition(tabId: string, serviceId: string): string {
  return `persist:tab-${tabId}-service-${serviceId}`;
}
