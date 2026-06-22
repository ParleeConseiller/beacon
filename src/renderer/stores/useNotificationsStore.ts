import { create } from 'zustand';
import type { NotificationCustomSound, NotificationSoundMode } from '@shared/types';

interface NotificationsState {
  bubbleEnabled: boolean;
  sound: NotificationSoundMode;
  customSound: NotificationCustomSound | null;

  setSnapshot: (bubbleEnabled: boolean, sound: NotificationSoundMode, customSound: NotificationCustomSound | null) => void;
  setBubbleEnabled: (enabled: boolean) => void;
  setSound: (mode: NotificationSoundMode) => void;
  pickCustomSound: () => void;
  clearCustomSound: () => void;
}

export const useNotificationsStore = create<NotificationsState>((set) => ({
  bubbleEnabled: true,
  sound: 'default',
  customSound: null,

  setSnapshot: (bubbleEnabled, sound, customSound) => set({ bubbleEnabled, sound, customSound }),
  setBubbleEnabled: (enabled) => {
    void window.beaconAPI.setNotificationsBubbleEnabled(enabled);
  },
  setSound: (mode) => {
    void window.beaconAPI.setNotificationsSound(mode);
  },
  pickCustomSound: () => {
    void window.beaconAPI.pickCustomNotificationSound();
  },
  clearCustomSound: () => {
    void window.beaconAPI.clearCustomNotificationSound();
  },
}));
