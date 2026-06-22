import { useServicesStore } from '../../stores/useServicesStore';
import { SERVICE_ICONS } from '../../assets/services';
import { cn } from '../../lib/cn';

interface EmptySplitPickerProps {
  onPick: (serviceId: string) => void;
}

/** Shown inside a freshly-split empty leaf — pick which service goes here. */
export function EmptySplitPicker({ onPick }: EmptySplitPickerProps) {
  const services = useServicesStore((state) => state.services);
  const enabledServices = services.filter((service) => service.enabled);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-4">
      <p className="text-sm text-muted-foreground">Choose a service for this pane</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {enabledServices.map((service) => {
          const iconSrc = SERVICE_ICONS[service.icon];
          return (
            <button
              key={service.id}
              onClick={() => onPick(service.id)}
              className={cn(
                'flex flex-col items-center gap-1.5 rounded-lg border border-glass-border bg-glass-hover px-3 py-2',
                'transition-colors hover:border-accent',
              )}
            >
              {iconSrc ? (
                <img src={iconSrc} alt="" className="h-6 w-6" />
              ) : (
                <span className="text-xs font-semibold">{service.name.slice(0, 2).toUpperCase()}</span>
              )}
              <span className="text-[11px] text-foreground">{service.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
