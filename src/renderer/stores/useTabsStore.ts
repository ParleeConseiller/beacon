import { create } from 'zustand';
import type { TabState, TabWarmth } from '@shared/types';

interface TabsState {
  tabs: TabState[];
  activeTabId: string;
  tabWarmth: TabWarmth;

  setSnapshot: (tabs: TabState[], activeTabId: string, tabWarmth: TabWarmth) => void;
  createTab: () => void;
  closeTab: (tabId: string) => void;
  switchTab: (tabId: string) => void;
  renameTab: (tabId: string, name: string) => void;
  setTabIcon: (tabId: string, icon: string | undefined) => void;
  setTabWarmth: (mode: TabWarmth) => void;
}

export const useTabsStore = create<TabsState>((set) => ({
  tabs: [],
  activeTabId: '',
  tabWarmth: 'active-only',

  setSnapshot: (tabs, activeTabId, tabWarmth) => set({ tabs, activeTabId, tabWarmth }),
  createTab: () => {
    void window.beaconAPI.createTab();
  },
  closeTab: (tabId) => {
    void window.beaconAPI.closeTab(tabId);
  },
  switchTab: (tabId) => {
    void window.beaconAPI.switchTab(tabId);
  },
  renameTab: (tabId, name) => {
    void window.beaconAPI.renameTab(tabId, name);
  },
  setTabIcon: (tabId, icon) => {
    void window.beaconAPI.setTabIcon(tabId, icon);
  },
  setTabWarmth: (mode) => {
    void window.beaconAPI.setTabWarmth(mode);
  },
}));
