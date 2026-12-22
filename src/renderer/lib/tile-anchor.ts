/** CSS anchor linking a tile's body to the page shown in it. Only the active tab has tiles on screen,
 *  so the service id alone is unique. */
export function tileAnchorName(serviceId: string): string {
  return `--tile-${serviceId.replace(/[^\w-]/g, '_')}`;
}
