import { create } from 'zustand';
import type { BadgeState } from '@shared/types';

interface BadgeStoreState {
  counts: BadgeState;
  setSnapshot: (counts: BadgeState) => void;
  setCount: (serviceId: string, count: number) => void;
}

export const useBadgeStore = create<BadgeStoreState>((set) => ({
  counts: {},
  setSnapshot: (counts) => set({ counts }),
  setCount: (serviceId, count) =>
    set((state) => ({ counts: { ...state.counts, [serviceId]: count } })),
}));
