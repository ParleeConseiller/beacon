import { TITLE_BAR_HEIGHT_PX } from '@shared/ui-constants';
import { TabBar } from './TabBar';

const isMac = window.beaconAPI.platform === 'darwin';

// Approximate width of the OS-drawn min/max/close overlay box on Windows/Linux, so the tab
// strip doesn't render underneath it. macOS instead reserves space on the left for traffic
// lights (positioned via trafficLightPosition in main-window.ts).
const WINDOWS_OVERLAY_RESERVED_WIDTH_PX = 140;

/** Full-width draggable strip replacing the OS default title bar, housing the tab strip. The
 *  strip itself is `-webkit-app-region: drag` (so the window can still be dragged/moved by it);
 *  TabBar marks its own interactive elements `no-drag`. */
export function TitleBar() {
  return (
    <div
      style={{ height: TITLE_BAR_HEIGHT_PX, WebkitAppRegion: 'drag' } as React.CSSProperties}
      className="flex w-full flex-shrink-0 items-stretch border-b border-glass-border bg-glass backdrop-blur-xl"
    >
      <div className={isMac ? 'w-20 flex-shrink-0' : 'w-2 flex-shrink-0'} aria-hidden="true" />
      <div className="min-w-0 flex-1 px-1">
        <TabBar />
      </div>
      {!isMac && (
        <div className="flex-shrink-0" style={{ width: WINDOWS_OVERLAY_RESERVED_WIDTH_PX }} aria-hidden="true" />
      )}
    </div>
  );
}
