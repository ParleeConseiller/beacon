import { useNotificationsStore } from '../../stores/useNotificationsStore';
import { Switch } from '../ui/switch';
import { Button } from '../ui/button';
import { cn } from '../../lib/cn';

const SOUND_OPTIONS: { mode: 'default' | 'none' | 'custom'; label: string }[] = [
  { mode: 'default', label: 'Default' },
  { mode: 'none', label: 'None' },
  { mode: 'custom', label: 'Custom…' },
];

export function NotificationsSettingsTab() {
  const bubbleEnabled = useNotificationsStore((state) => state.bubbleEnabled);
  const sound = useNotificationsStore((state) => state.sound);
  const customSound = useNotificationsStore((state) => state.customSound);
  const setBubbleEnabled = useNotificationsStore((state) => state.setBubbleEnabled);
  const setSound = useNotificationsStore((state) => state.setSound);
  const pickCustomSound = useNotificationsStore((state) => state.pickCustomSound);
  const clearCustomSound = useNotificationsStore((state) => state.clearCustomSound);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-foreground">Chat-bubble notifications</p>
          <p className="text-xs text-muted-foreground">
            A floating, always-on-top bubble appears when a service gets a new unread message —
            click it to read/reply without switching to Beacon. Drag the bubble stack anywhere;
            it remembers where you put it. Turn off per-service in that service's row below.
          </p>
        </div>
        <Switch checked={bubbleEnabled} onCheckedChange={setBubbleEnabled} />
      </div>
      {bubbleEnabled && (
        <div>
          <p className="mb-1 text-sm font-medium text-foreground">Sound</p>
          <div className="flex flex-wrap items-center gap-1">
            {SOUND_OPTIONS.map(({ mode, label }) => (
              <Button
                key={mode}
                type="button"
                size="xs"
                variant={sound === mode ? 'default' : 'outline'}
                className={cn('h-6 w-auto px-2 text-xs')}
                onClick={() => (mode === 'custom' ? pickCustomSound() : setSound(mode))}
              >
                {label}
              </Button>
            ))}
            {sound === 'custom' && customSound && (
              <Button type="button" variant="ghost" size="xs" className="h-6 w-auto px-2 text-xs" onClick={clearCustomSound}>
                Clear
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
