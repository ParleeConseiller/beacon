import { AnimatePresence, motion } from 'motion/react';
import { badgePop, badgePopTransition } from '../../lib/motion-presets';

interface DockBadgeProps {
  count: number;
}

export function DockBadge({ count }: DockBadgeProps) {
  if (count <= 0) return null;
  const label = count > 9 ? '9+' : String(count);

  return (
    <AnimatePresence>
      <motion.span
        key="badge"
        initial={badgePop.initial}
        animate={badgePop.animate}
        exit={badgePop.exit}
        transition={badgePopTransition}
        className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-white/20 bg-badge px-1 text-[10px] font-bold leading-none text-badge-foreground shadow-md"
      >
        {label}
      </motion.span>
    </AnimatePresence>
  );
}
