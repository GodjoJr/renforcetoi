import type { Program } from "@/types";
import { computeVolume } from "./statsVolume";
import { getExercise } from "./exerciseLibrary";

// Badges calculés à partir du volume réellement réalisé (séances faites) :
// répétitions de fentes, minutes de gainage, etc. Trois paliers par famille
// (bronze, argent, or), calibrés pour un programme de 2 séances par semaine :
// le premier palier en quelques semaines, l'or en 2 à 3 mois.

export type Palier = "bronze" | "argent" | "or";

interface Famille {
  id: string;
  nom: string;
  emoji: string;
  unite: string;
  seuils: [number, number, number];
}

const FAMILLES: Famille[] = [
  { id: "seances", nom: "Séances", emoji: "🏃", unite: "séances", seuils: [5, 15, 30] },
  { id: "fentes", nom: "Fentes", emoji: "🦵", unite: "fentes", seuils: [50, 150, 300] },
  { id: "squats", nom: "Squats", emoji: "🏋️", unite: "squats", seuils: [50, 120, 250] },
  { id: "chaine", nom: "Chaîne arrière", emoji: "🍑", unite: "répétitions (ponts, soulevés…)", seuils: [100, 300, 600] },
  { id: "mollets", nom: "Mollets d'acier", emoji: "🦶", unite: "montées sur pointes", seuils: [100, 300, 600] },
  { id: "sauts", nom: "Ressorts", emoji: "🐇", unite: "sauts", seuils: [50, 150, 300] },
  { id: "gainage", nom: "Gainage", emoji: "🧱", unite: "minutes de gainage", seuils: [5, 15, 30] },
  { id: "stabilite", nom: "Équilibre", emoji: "🤸", unite: "répétitions de stabilité", seuils: [50, 150, 300] },
  { id: "haut", nom: "Haut du corps", emoji: "💪", unite: "répétitions (pompes, rowing…)", seuils: [20, 60, 120] },
];

export const COULEUR_PALIER: Record<Palier, string> = {
  bronze: "conic-gradient(#8c5a2b, #e2a76b, #7a4a22, #d79a5b, #8c5a2b)",
  argent: "conic-gradient(#6b7280, #f3f4f6, #9ca3af, #ffffff, #6b7280)",
  or: "conic-gradient(#b8860b, #fff3b0, #c99a06, #ffe27a, #b8860b)",
};

export interface EtatBadge {
  id: string;
  nom: string;
  emoji: string;
  unite: string;
  valeur: number;
  palier: Palier | null; // palier atteint (null = aucun)
  prochainSeuil: number | null;
  seuilPrecedent: number;
}

function totaux(programs: Program[]): Record<string, number> {
  const v = computeVolume(programs);
  const t: Record<string, number> = { gainage: Math.floor(v.secondesGainage / 60) };
  t.seances = programs.flatMap((p) => p.sessions).filter((s) => s.status === "faite").length;
  for (const e of v.parExercice) {
    const role = getExercise(e.id)?.role;
    const cle =
      e.id.startsWith("fentes") ? "fentes" : role === "genou" && e.id.startsWith("squat") ? "squats" : role === "hanche" ? "chaine" : role === "pliometrie" ? "sauts" : role;
    if (cle && cle !== "gainage") t[cle] = (t[cle] ?? 0) + e.repetitions;
  }
  return t;
}

const cacheBadges = new WeakMap<Program[], EtatBadge[]>();

export function etatBadges(programs: Program[]): EtatBadge[] {
  const deja = cacheBadges.get(programs);
  if (deja) return deja;
  const b = calculerBadges(programs);
  cacheBadges.set(programs, b);
  return b;
}

function calculerBadges(programs: Program[]): EtatBadge[] {
  const t = totaux(programs);
  const paliers: Palier[] = ["bronze", "argent", "or"];
  return FAMILLES.map((f) => {
    const valeur = t[f.id] ?? 0;
    const atteints = f.seuils.filter((s) => valeur >= s).length;
    return {
      id: f.id,
      nom: f.nom,
      emoji: f.emoji,
      unite: f.unite,
      valeur,
      palier: atteints ? paliers[atteints - 1] : null,
      prochainSeuil: atteints < 3 ? f.seuils[atteints] : null,
      seuilPrecedent: atteints ? f.seuils[atteints - 1] : 0,
    };
  });
}

/** Nombre total de paliers obtenus (pour l'accueil et les célébrations). */
export function nombrePaliers(badges: EtatBadge[]): number {
  return badges.reduce((n, b) => n + (b.palier ? ["bronze", "argent", "or"].indexOf(b.palier) + 1 : 0), 0);
}
