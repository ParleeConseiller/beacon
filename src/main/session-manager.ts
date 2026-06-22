import { session } from 'electron';

const configuredPartitions = new Set<string>();

/** Grants only the "notifications" permission (for native OS toasts); denies everything else. */
export function configureSessionPermissions(partition: string): void {
  if (configuredPartitions.has(partition)) return;
  configuredPartitions.add(partition);

  const ses = session.fromPartition(partition);
  ses.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'notifications');
  });
}
