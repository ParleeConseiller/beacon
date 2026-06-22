import { useEffect, useRef } from 'react';
import { useServicesStore } from '../../stores/useServicesStore';
import { useUiStore } from '../../stores/useUiStore';
import { ServiceListItem } from './ServiceListItem';
import { ScrollArea } from '../ui/scroll-area';

export function ServiceList() {
  const services = useServicesStore((state) => state.services);
  const updateService = useServicesStore((state) => state.updateService);
  const removeService = useServicesStore((state) => state.removeService);
  const scopedServiceId = useUiStore((state) => state.settingsScopedServiceId);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const sorted = [...services].sort((a, b) => a.order - b.order);

  useEffect(() => {
    if (!scopedServiceId) return;
    itemRefs.current[scopedServiceId]?.scrollIntoView({ block: 'nearest' });
  }, [scopedServiceId]);

  function swapOrder(currentIndex: number, otherIndex: number): void {
    const current = sorted[currentIndex];
    const other = sorted[otherIndex];
    updateService(current.id, { order: other.order });
    updateService(other.id, { order: current.order });
  }

  return (
    <ScrollArea className="h-64 pr-2">
      <div className="flex flex-col gap-1">
        {sorted.map((service, index) => (
          <ServiceListItem
            key={service.id}
            ref={(el) => {
              itemRefs.current[service.id] = el;
            }}
            service={service}
            isScoped={service.id === scopedServiceId}
            canMoveUp={index > 0}
            canMoveDown={index < sorted.length - 1}
            onToggleEnabled={(enabled) => updateService(service.id, { enabled })}
            onMoveUp={() => swapOrder(index, index - 1)}
            onMoveDown={() => swapOrder(index, index + 1)}
            onRemove={service.isCustom ? () => removeService(service.id) : undefined}
            onUpdate={(patch) => updateService(service.id, patch)}
          />
        ))}
      </div>
    </ScrollArea>
  );
}
