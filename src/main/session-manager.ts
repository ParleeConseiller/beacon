import { session, type Session } from 'electron';
import { isSameService } from '@shared/link-policy';
import type { ServiceConfig } from '@shared/types';
import { appState } from './app-state';

const serviceIdBySession = new WeakMap<Session, string>();

export function findServiceForSession(ses: Session): ServiceConfig | undefined {
  const serviceId = serviceIdBySession.get(ses);
  return appState.getState().services.find((service) => service.id === serviceId);
}

/** Mic/camera needs the service's own switch AND a request from the service's own site: a link can
 *  take a tile anywhere, and the switch shouldn't follow it there. */
function isMediaAllowed(ses: Session, requestingUrl: string | undefined): boolean {
  const service = findServiceForSession(ses);
  return Boolean(service?.mediaEnabled && requestingUrl && isSameService(requestingUrl, service.url));
}

/** Grants "notifications" (for native OS toasts) always and mic/camera per service; denies every
 *  other request. The service is looked up on each request, so flipping its switch applies to the
 *  next call without a restart. */
export function configureSessionPermissions(partition: string, serviceId: string): void {
  const ses = session.fromPartition(partition);
  if (serviceIdBySession.has(ses)) return;
  serviceIdBySession.set(ses, serviceId);

  ses.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    if (permission === 'media') {
      const origin = 'securityOrigin' in details ? details.securityOrigin : undefined;
      callback(isMediaAllowed(ses, origin || details.requestingUrl));
      return;
    }
    callback(permission === 'notifications');
  });

  // Without this, pages are told the mic is available and only fail once a call starts. Every other
  // check keeps Electron's default answer (allowed).
  ses.setPermissionCheckHandler((_webContents, permission, requestingOrigin) =>
    permission === 'media' ? isMediaAllowed(ses, requestingOrigin) : true,
  );
}
