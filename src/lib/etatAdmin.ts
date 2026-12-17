import { create } from "zustand";

/** Nombre de messages (signalements) en attente pour un admin : pastille de l'onglet Profil. */
export const useMessagesAdmin = create<{ nombre: number; set: (n: number) => void }>((set) => ({
  nombre: 0,
  set: (nombre) => set({ nombre }),
}));
