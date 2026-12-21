import { create } from "zustand";

/** Dernière visite du Club sur cet appareil : sert à repérer les réactions et messages reçus depuis. */
export const CLE_CLUB_VU = "renforcetoi-club-vu";
export function clubVuLe(): string {
  let vu = localStorage.getItem(CLE_CLUB_VU);
  if (!vu) {
    // Première fois : on part de maintenant (pas d'avalanche de notifications anciennes).
    vu = new Date().toISOString();
    localStorage.setItem(CLE_CLUB_VU, vu);
  }
  return vu;
}

/** Nombre de réactions/messages d'amis non vus : pastille de l'onglet Club. */
export const useNouveautesClub = create<{ nombre: number; set: (n: number) => void }>((set) => ({
  nombre: 0,
  set: (nombre) => set({ nombre }),
}));
