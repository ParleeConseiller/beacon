import { motion } from 'motion/react';
import { useServicesStore } from '../../stores/useServicesStore';
import { useUiStore } from '../../stores/useUiStore';
import { useLayoutStore } from '../../stores/useLayoutStore';
import { useDockMagnify } from '../../hooks/useDockMagnify';
import { DockIcon } from './DockIcon';
import { DockSettingsButton } from './DockSettingsButton';
import { AppMenuButton } from './AppMenuButton';
import { dockCollapseTransition } from '../../lib/motion-presets';

export function Dock() {
  const services = useServicesStore((state) => state.services);
  const focusedServiceId = useLayoutStore((state) => state.focusedServiceId);
  const openService = useLayoutStore((state) => state.openService);
  const dockCollapsed = useUiStore((state) => state.dockCollapsed);
  const dockHoverMagnify = useUiStore((state) => state.dockHoverMagnify);
  const dockHoverMagnifyIntensity = useUiStore((state) => state.dockHoverMagnifyIntensity);

  const enabledServices = services
    .filter((service) => service.enabled)
    .sort((a, b) => a.order - b.order);

  const { setItemRef, scaleFor, handleMouseMove, handleMouseLeave } = useDockMagnify(
    dockHoverMagnify,
    dockHoverMagnifyIntensity,
    enabledServices.length,
  );

  return (
    <motion.div
      animate={{ width: dockCollapsed ? 0 : 64 }}
      transition={dockCollapseTransition}
      className="h-full flex-shrink-0 overflow-hidden border-r border-glass-border bg-glass backdrop-blur-xl"
    >
      <div className="flex h-full w-16 flex-col items-center py-4">
        <AppMenuButton />
        <div
          className="themed-scrollbar flex flex-1 flex-col items-center gap-2 overflow-y-auto overflow-x-hidden"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          {enabledServices.map((service, index) => (
            <div
              key={service.id}
              ref={setItemRef(index)}
              className="transition-transform duration-150 ease-out"
              style={{ transform: `scale(${scaleFor(index)})`, zIndex: scaleFor(index) > 1.01 ? 10 : undefined }}
            >
              <DockIcon
                service={service}
                active={service.id === focusedServiceId}
                onClick={() => openService(service.id)}
              />
            </div>
          ))}
        </div>
        <DockSettingsButton />
      </div>
    </motion.div>
  );
}
