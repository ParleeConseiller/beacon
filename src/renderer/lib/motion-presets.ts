import type { Transition } from 'motion/react';

export const DURATIONS = { instant: 0.08, fast: 0.15, base: 0.22, slow: 0.35 };

export const EASE = {
  standard: [0.4, 0, 0.2, 1] as const,
  emphasized: [0.2, 0, 0, 1] as const,
};

export const dockCollapseTransition: Transition = {
  duration: DURATIONS.base,
  ease: EASE.standard,
};

export const dockCollapseVariants = {
  expanded: { width: 240 },
  collapsed: { width: 64 },
};

export const badgePop = {
  initial: { scale: 0, opacity: 0 },
  animate: { scale: 1, opacity: 1 },
  exit: { scale: 0, opacity: 0 },
};

export const badgePopTransition: Transition = {
  duration: DURATIONS.fast,
  ease: EASE.emphasized,
};

export const activeIndicatorTransition: Transition = {
  duration: DURATIONS.fast,
  ease: EASE.standard,
};

export const tilePop = {
  initial: { opacity: 0, scale: 0.96 },
  animate: { opacity: 1, scale: 1 },
};

export const tilePopTransition: Transition = {
  duration: DURATIONS.base,
  ease: EASE.standard,
};
