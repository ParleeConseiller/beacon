import { protocol } from 'electron';

/** All custom-scheme privilege registrations, combined into one call. Must run at module load,
 *  before app "ready" — protocol.handle() alone covers fetch()/XHR/navigation, but <img>/<video>/
 *  <audio> subresource loading from a separate page context needs each scheme registered as
 *  "standard" up front too, the same privilege file:/http(s): get implicitly.
 *
 *  Real bug found here: this used to be two separate `protocol.registerSchemesAsPrivileged([...])`
 *  calls, one in wallpaper-manager.ts and one in notification-sound-manager.ts. Electron's
 *  implementation does not merge multiple calls — the second call's scheme list silently replaced
 *  the first's, breaking whichever was registered first (the wallpaper completely stopped
 *  rendering once the notification-sound module was added, with `img-src` CSP now blocking it
 *  instead of the `bypassCSP` privilege exempting it). Register every custom scheme in exactly one
 *  call, here, rather than letting each feature module register its own. */
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'beacon-wallpaper',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true },
  },
  {
    scheme: 'beacon-sound',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true },
  },
]);
