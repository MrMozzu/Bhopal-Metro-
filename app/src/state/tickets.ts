import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { DemoTicket } from '@/domain/booking';

interface TicketState {
  tickets: DemoTicket[];
  add: (t: DemoTicket) => void;
  remove: (id: string) => void;
}

/** Demo tickets saved on the phone so they stay visible offline. */
export const useTickets = create<TicketState>()(
  persist(
    (set) => ({
      tickets: [],
      add: (t) => set((s) => ({ tickets: [t, ...s.tickets.filter((x) => x.id !== t.id)] })),
      remove: (id) => set((s) => ({ tickets: s.tickets.filter((x) => x.id !== id) })),
    }),
    { name: 'bhopal-metro-demo-tickets', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
