import type { ServiceConfig } from '@shared/types';
import { cn } from '../../lib/cn';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';
import { ServiceIcon } from './ServiceIcon';
import { SERVICE_ICONS_RAW } from '../../assets/services/raw';
import { DockBadge } from './DockBadge';
import { useBadgeStore } from '../../stores/useBadgeStore';

interface DockIconProps {
  service: ServiceConfig;
  active: boolean;
  onClick: () => void;
}

export function DockIcon({ service, active, onClick }: DockIconProps) {
  const hasIcon = Boolean(SERVICE_ICONS_RAW[service.icon]);
  const badgeCount = useBadgeStore((state) => state.counts[service.id] ?? 0);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          onClick={onClick}
          aria-label={service.name}
          className={cn(
            'relative flex h-11 w-11 items-center justify-center rounded-xl border transition-colors',
            active
              ? 'border-glass-border bg-glass-hover text-foreground'
              : 'border-transparent text-muted-foreground hover:border-glass-border hover:bg-glass-hover hover:text-foreground',
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-accent transition-transform',
              active ? 'scale-100' : 'scale-0',
            )}
          />
          {hasIcon ? (
            <ServiceIcon
              iconId={service.icon}
              borderColor={service.iconBorderColor}
              internalColor={service.iconInternalColor}
              className="h-6 w-6"
            />
          ) : (
            <span className="text-xs font-semibold">{service.name.slice(0, 2).toUpperCase()}</span>
          )}
          <DockBadge count={badgeCount} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">{service.name}</TooltipContent>
    </Tooltip>
  );
}
