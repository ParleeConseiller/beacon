import { create } from 'zustand';
import type { ServiceNavState } from '@shared/types';

interface NavStateStoreState {
  navStates: Record<string, ServiceNavState>;
  setNavState: (serviceId: string, navState: ServiceNavState) => void;
}

export const useNavStateStore = create<NavStateStoreState>((set) => ({
  navStates: {},
  setNavState: (serviceId, navState) =>
    set((state) => ({ navStates: { ...state.navStates, [serviceId]: navState } })),
}));
