/** Height (px) of the custom title bar strip. Shared so main's `titleBarOverlay.height` (which
 *  controls where Windows/Linux draw the native min/max/close box) and the renderer's TitleBar
 *  component stay in sync — a mismatch causes the OS-drawn buttons to misalign with the bar. */
export const TITLE_BAR_HEIGHT_PX = 36;
