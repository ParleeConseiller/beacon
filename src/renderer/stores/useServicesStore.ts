import { create } from 'zustand';
import type { ServiceConfig } from '@shared/types';

interface ServicesState {
  services: ServiceConfig[];
  setSnapshot: (services: ServiceConfig[]) => void;
  updateService: (id: string, patch: Partial<ServiceConfig>) => void;
  addService: (service: Omit<ServiceConfig, 'id'>) => void;
  removeService: (id: string) => void;
}

export const useServicesStore = create<ServicesState>((set) => ({
  services: [],
  setSnapshot: (services) => set({ services }),
  updateService: (id, patch) => window.beaconAPI.updateService(id, patch),
  addService: (service) => window.beaconAPI.addService(service),
  removeService: (id) => window.beaconAPI.removeService(id),
}));
