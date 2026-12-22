import { create } from 'zustand';

export interface LoadError {
  kind: 'crashed' | 'failed';
  detail?: string;
}

interface LoadErrorState {
  /** Keyed by warmPoolKey, since the same service can fail in one tab and work in another. */
  errors: Record<string, LoadError>;
  setError: (key: string, error: LoadError) => void;
  clearError: (key: string) => void;
}

export const useLoadErrorStore = create<LoadErrorState>((set) => ({
  errors: {},
  setError: (key, error) => set((state) => ({ errors: { ...state.errors, [key]: error } })),
  clearError: (key) =>
    set((state) => {
      if (!(key in state.errors)) return state;
      const errors = { ...state.errors };
      delete errors[key];
      return { errors };
    }),
}));
