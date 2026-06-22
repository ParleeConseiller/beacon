import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { useUiStore } from '../../stores/useUiStore';
import { ServiceList } from './ServiceList';
import { AddServiceForm } from './AddServiceForm';
import { GeneralSettingsTab } from './GeneralSettingsTab';
import { WallpaperSettingsTab } from './WallpaperSettingsTab';
import { NotificationsSettingsTab } from './NotificationsSettingsTab';

export function SettingsDialog() {
  const settingsOpen = useUiStore((state) => state.settingsOpen);
  const setSettingsOpen = useUiStore((state) => state.setSettingsOpen);

  return (
    <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
      <DialogContent>
        <DialogTitle>Settings</DialogTitle>
        <DialogDescription>Manage your services and preferences.</DialogDescription>
        <div className="themed-scrollbar mt-4 flex max-h-[70vh] flex-col gap-6 overflow-y-auto pr-1">
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Services
            </h3>
            <ServiceList />
            <AddServiceForm />
          </section>
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              General
            </h3>
            <GeneralSettingsTab />
          </section>
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Wallpaper
            </h3>
            <WallpaperSettingsTab />
          </section>
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Notifications
            </h3>
            <NotificationsSettingsTab />
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
