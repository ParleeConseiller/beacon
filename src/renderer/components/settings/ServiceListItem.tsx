import { forwardRef } from 'react';
import { ChevronUp, ChevronDown, Trash2, Sliders } from 'lucide-react';
import type { ServiceConfig } from '@shared/types';
import { SERVICE_ICONS_RAW } from '../../assets/services/raw';
import { ServiceIcon } from '../dock/ServiceIcon';
import { Switch } from '../ui/switch';
import { Button } from '../ui/button';
import { ServiceAdvancedPopover } from './ServiceAdvancedPopover';
import { cn } from '../../lib/cn';

interface ServiceListItemProps {
  service: ServiceConfig;
  canMoveUp: boolean;
  canMoveDown: boolean;
  isScoped?: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove?: () => void;
  onUpdate: (patch: Partial<ServiceConfig>) => void;
}

export const ServiceListItem = forwardRef<HTMLDivElement, ServiceListItemProps>(function ServiceListItem(
  { service, canMoveUp, canMoveDown, isScoped, onToggleEnabled, onMoveUp, onMoveDown, onRemove, onUpdate },
  ref,
) {
  const hasIcon = Boolean(SERVICE_ICONS_RAW[service.icon]);

  return (
    <div
      ref={ref}
      className={cn(
        'flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-glass-hover',
        isScoped && 'ring-1 ring-accent',
      )}
    >
      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md border border-glass-border bg-glass-hover">
        {hasIcon ? (
          <ServiceIcon
            iconId={service.icon}
            borderColor={service.iconBorderColor}
            internalColor={service.iconInternalColor}
            className="h-4 w-4"
          />
        ) : (
          <span className="text-[10px] font-semibold text-foreground">
            {service.name.slice(0, 2).toUpperCase()}
          </span>
        )}
      </div>
      <span className="flex-1 truncate text-sm text-foreground">{service.name}</span>
      <div className="flex items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          disabled={!canMoveUp}
          onClick={onMoveUp}
          aria-label="Move up"
        >
          <ChevronUp className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          disabled={!canMoveDown}
          onClick={onMoveDown}
          aria-label="Move down"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </Button>
        {onRemove && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-destructive"
            onClick={onRemove}
            aria-label="Remove"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
        <ServiceAdvancedPopover service={service} onUpdate={onUpdate}>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            aria-label={`Advanced settings for ${service.name}`}
          >
            <Sliders className="h-3.5 w-3.5" />
          </Button>
        </ServiceAdvancedPopover>
        <Switch
          checked={service.enabled}
          onCheckedChange={onToggleEnabled}
          aria-label={`Enable ${service.name}`}
        />
      </div>
    </div>
  );
});
