import type { Genre } from "@/types";
import { accord, addDays, weekStart, todayISO, type GamiStats } from "./gamification";

// Titres honorifiques, visibles par les membres du club. Calculés à partir des
// statistiques (aucune saisie possible) et accordés selon le genre.

export interface Titre {
  id: string;
  emoji: string;
  nom: string;
  description: string;
}

function regulariteRecente(stats: GamiStats, today: string): { prevues: number; taux: number } {
  const limite = addDays(weekStart(today), -7 * 4);
  let prevues = 0, faites = 0;
  for (const w of stats.semaines.values()) {
    if (w.debut < limite || w.debut >= weekStart(today)) continue;
    prevues += w.prevues;
    faites += w.faites;
  }
  return { prevues, taux: prevues ? faites / prevues : 0 };
}

// Durées indicatives pour 2 séances par semaine : aucun titre au-delà de 8 semaines.
const REGLES: { id: string; emoji: string; noms: [string, string, string]; description: string; test: (s: GamiStats, today: string) => boolean }[] = [
  { id: "recrue", emoji: "🐣", noms: ["Nouvelle recrue", "Nouvelle recrue", "Nouvelle recrue"], description: "Première séance faite", test: (s) => s.total >= 1 },
  { id: "ponctuel", emoji: "⏰", noms: ["Ponctuelle", "Ponctuel", "Ponctualité"], description: "4 séances faites le jour prévu", test: (s) => [...s.semaines.values()].reduce((t, w) => t + w.aLHeure, 0) >= 4 },
  { id: "pilier", emoji: "🏛️", noms: ["Pilier du club", "Pilier du club", "Pilier du club"], description: "3 semaines complètes", test: (s) => s.semainesCompletes >= 3 },
  { id: "serie", emoji: "🔥", noms: ["Machine à séries", "Machine à séries", "Machine à séries"], description: "Série de 6 séances", test: (s) => s.streakRecord >= 6 },
  { id: "defis", emoji: "🎯", noms: ["Chasseuse de défis", "Chasseur de défis", "Chasse aux défis"], description: "8 défis réussis", test: (s) => s.defisReussis >= 8 },
  { id: "regularite", emoji: "👑", noms: ["Reine de la régularité", "Roi de la régularité", "As de la régularité"], description: "90 % des séances faites sur les 4 dernières semaines", test: (s, t) => { const r = regulariteRecente(s, t); return r.prevues >= 6 && r.taux >= 0.9; } },
  { id: "medaille", emoji: "🏅", noms: ["Médaillée du mois", "Médaillé du mois", "Médaille du mois"], description: "Une médaille du mois", test: (s) => s.medailles.length >= 1 },
  { id: "saison", emoji: "🌟", noms: ["Étoile de la saison", "Étoile de la saison", "Étoile de la saison"], description: "Une saison réussie (80 % des séances sur 6 semaines)", test: (s) => s.saisonsReussies >= 1 },
  { id: "inarretable", emoji: "💎", noms: ["Inarrêtable", "Inarrêtable", "Inarrêtable"], description: "Série de 12 séances", test: (s) => s.streakRecord >= 12 },
];

/** Titres obtenus, du plus prestigieux au plus simple. */
export function titresDe(stats: GamiStats, genre: Genre | undefined, today = todayISO()): Titre[] {
  return REGLES.filter((r) => r.test(stats, today))
    .reverse()
    .map((r) => ({ id: r.id, emoji: r.emoji, nom: accord(genre, ...r.noms), description: r.description }));
}

/** Toutes les possibilités (pour l'affichage des titres à obtenir). */
export const TITRES_POSSIBLES = REGLES.map((r) => ({ emoji: r.emoji, nom: r.noms[0] === r.noms[1] ? r.noms[0] : `${r.noms[1]} / ${r.noms[0]}`, description: r.description }));
