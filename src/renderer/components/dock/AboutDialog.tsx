import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { useUiStore } from '../../stores/useUiStore';
// See the comment in AppMenuButton.tsx for why `?inline` is required here.
import appIcon from '../../../../assets/app_icon.png?inline';

export function AboutDialog() {
  const aboutOpen = useUiStore((state) => state.aboutOpen);
  const setAboutOpen = useUiStore((state) => state.setAboutOpen);
  const [version, setVersion] = useState('');

  useEffect(() => {
    window.beaconAPI.getAppVersion().then(setVersion);
  }, []);

  return (
    <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
      <DialogContent className="max-w-xs">
        <div className="flex flex-col items-center gap-3 pt-2 text-center">
          <img src={appIcon} alt="" className="h-16 w-16 rounded-2xl" />
          <DialogTitle>Beacon</DialogTitle>
          <DialogDescription>Version {version}</DialogDescription>
          <p className="text-xs text-muted-foreground">
            Developed by Jose-Jorge HERNANDEZ — Parlee Conseiller
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
