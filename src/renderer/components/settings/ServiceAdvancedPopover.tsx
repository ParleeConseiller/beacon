import type { ServiceConfig } from '@shared/types';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Slider } from '../ui/slider';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';
import { cn } from '../../lib/cn';

type UserAgentMode = NonNullable<ServiceConfig['userAgentMode']>;

const UA_MODE_OPTIONS: { mode: UserAgentMode; label: string }[] = [
  { mode: 'default', label: 'Default' },
  { mode: 'desktop', label: 'Desktop Chrome' },
  { mode: 'mobile-android', label: 'Mobile Android' },
  { mode: 'mobile-ios', label: 'Mobile iOS' },
  { mode: 'custom', label: 'Custom' },
];

interface ServiceAdvancedPopoverProps {
  service: ServiceConfig;
  onUpdate: (patch: Partial<ServiceConfig>) => void;
  children: React.ReactNode;
}

/** Per-service zoom + user-agent controls, tucked behind a popover trigger on each row in the
 *  Services list so the row itself stays compact. Zoom takes effect immediately on an already-
 *  open webview; a user-agent change needs a reload to actually apply (called out in the UI). */
export function ServiceAdvancedPopover({ service, onUpdate, children }: ServiceAdvancedPopoverProps) {
  const zoomPercent = Math.round((service.zoomFactor ?? 1) * 100);
  const uaMode = service.userAgentMode ?? 'default';

  return (
    <Popover>
      <PopoverTrigger asChild onClick={(event) => event.stopPropagation()}>
        {children}
      </PopoverTrigger>
      <PopoverContent className="w-64" align="end">
        <div className="flex flex-col gap-3">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-medium text-foreground">Zoom</span>
              <span className="text-xs text-muted-foreground">{zoomPercent}%</span>
            </div>
            <Slider
              min={50}
              max={200}
              step={10}
              value={[zoomPercent]}
              onValueChange={([value]) => onUpdate({ zoomFactor: value / 100 })}
            />
          </div>
          <div>
            <span className="mb-1 block text-xs font-medium text-foreground">Browser identity</span>
            <div className="flex flex-wrap gap-1">
              {UA_MODE_OPTIONS.map(({ mode, label }) => (
                <Button
                  key={mode}
                  type="button"
                  size="xs"
                  variant={uaMode === mode ? 'default' : 'outline'}
                  className={cn('h-6 w-auto px-2 text-xs')}
                  onClick={() => onUpdate({ userAgentMode: mode })}
                >
                  {label}
                </Button>
              ))}
            </div>
            {uaMode === 'custom' && (
              <Input
                className="mt-2 h-8 text-xs"
                placeholder="Custom user-agent string"
                defaultValue={service.customUserAgent ?? ''}
                onBlur={(event) => onUpdate({ customUserAgent: event.target.value })}
              />
            )}
            {uaMode !== 'default' && (
              <p className="mt-2 text-[11px] text-muted-foreground">
                Reloads this service to apply.
              </p>
            )}
          </div>
          <div>
            <span className="mb-1 block text-xs font-medium text-foreground">Icon colors</span>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  type="color"
                  className="h-6 w-6 cursor-pointer rounded border border-glass-border bg-transparent p-0"
                  value={service.iconBorderColor ?? '#9ca3af'}
                  onChange={(event) => onUpdate({ iconBorderColor: event.target.value })}
                />
                Border
              </label>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  type="color"
                  className="h-6 w-6 cursor-pointer rounded border border-glass-border bg-transparent p-0"
                  value={service.iconInternalColor ?? '#9ca3af'}
                  onChange={(event) => onUpdate({ iconInternalColor: event.target.value })}
                />
                Internal
              </label>
              {(service.iconBorderColor || service.iconInternalColor) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="h-6 w-auto px-2 text-xs"
                  onClick={() => onUpdate({ iconBorderColor: undefined, iconInternalColor: undefined })}
                >
                  Reset
                </Button>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-foreground">Keep running in background</p>
              <p className="text-[11px] text-muted-foreground">
                Badges and notifications work without an open tile. Off saves memory.
              </p>
            </div>
            <Switch
              aria-label="Keep running in background"
              checked={service.preload}
              onCheckedChange={(checked) => onUpdate({ preload: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-foreground">Notify on new messages</span>
            <Switch
              checked={service.notificationsEnabled !== false}
              onCheckedChange={(checked) => onUpdate({ notificationsEnabled: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-foreground">Microphone and camera</span>
            <Switch
              aria-label="Microphone and camera"
              checked={service.mediaEnabled === true}
              onCheckedChange={(checked) => onUpdate({ mediaEnabled: checked })}
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
