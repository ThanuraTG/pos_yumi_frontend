import { create } from 'zustand';
import { CashSession } from '../types';

interface CashSessionStore {
  activeSession: CashSession | null;
  setActiveSession: (session: CashSession | null) => void;
  isOpen: boolean;
}

export const useCashSessionStore = create<CashSessionStore>((set) => ({
  activeSession: null,
  isOpen: false,
  setActiveSession: (session) =>
    set({
      activeSession: session,
      isOpen: session?.status === 'OPEN'
    })
}));

