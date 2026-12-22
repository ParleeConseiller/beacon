/** Without `allowpopups`, Electron drops a guest's window.open() before main's window-open handler
 *  (src/main/guest-windows.ts) can decide what to do with it. Passed as a string because React omits
 *  boolean values on attributes it doesn't know, even though the types say boolean. */
export const ALLOW_POPUPS = { allowpopups: 'true' as unknown as boolean };
