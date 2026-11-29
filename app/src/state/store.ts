import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n, { deviceLang, type Lang } from '@/i18n';

interface AppState {
  lang: Lang;
  from: string | null;
  to: string | null;
  setLang: (l: Lang) => void;
  setFrom: (id: string | null) => void;
  setTo: (id: string | null) => void;
  swap: () => void;
}

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      lang: deviceLang(),
      from: null,
      to: null,
      setLang: (lang) => {
        i18n.changeLanguage(lang);
        set({ lang });
      },
      setFrom: (from) => set({ from }),
      setTo: (to) => set({ to }),
      swap: () => set((s) => ({ from: s.to, to: s.from })),
    }),
    {
      name: 'bhopal-metro-prefs',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ lang: s.lang }),
      onRehydrateStorage: () => (state) => {
        if (state) i18n.changeLanguage(state.lang);
      },
    },
  ),
);
