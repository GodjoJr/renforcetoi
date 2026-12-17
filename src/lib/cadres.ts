import type { GamiStats } from "./gamification";
import { libelleNiveau, niveauRequis } from "./parcours";

// Cadres décoratifs autour de l'avatar, débloqués comme récompenses au fil des
// séances (parcours alterné avec les avatars, voir parcours.ts), ou offerts
// par code secret (récompense "cadre:<id>"). Les conditions écrites ci-dessous
// sont remplacées par celles du parcours.

export interface Cadre {
  id: string;
  nom: string;
  /** Dégradé de l'anneau (CSS background). */
  anneau?: string;
  /** Petites décorations réparties autour de l'anneau. */
  deco?: { emoji: string; nombre: number; arc?: [number, number] };
  /** Reflet qui tourne lentement (métaux précieux, diamant, arc-en-ciel). */
  brillant?: boolean;
  /** Animation des décorations (voir globals.css). */
  animDeco?: "battement" | "flamme" | "scintille" | "balance";
  label: string; // condition de déblocage affichée
  test: (s: GamiStats) => boolean;
}

export const CADRES: Cadre[] = [
  { id: "aucun", nom: "Sans cadre", label: "Toujours disponible", test: () => true },
  {
    id: "bronze",
    nom: "Bronze",
    anneau: "conic-gradient(#8c5a2b, #e2a76b, #7a4a22, #d79a5b, #8c5a2b)",
    label: "Atteindre le niveau 3",
    test: (s) => s.niveau.niveau >= 3,
  },
  {
    id: "feuilles",
    nom: "Feuillage",
    anneau: "conic-gradient(#3f7d3a, #8bc34a, #2e6b2a, #a5d66b, #3f7d3a)",
    deco: { emoji: "🍃", nombre: 8 },
    animDeco: "balance",
    label: "5 séances complétées",
    test: (s) => s.total >= 5,
  },
  {
    id: "fer",
    nom: "Fer",
    anneau: "conic-gradient(#4a4f55, #d9dde2, #5b6168, #eef0f2, #4a4f55)",
    label: "Atteindre le niveau 6",
    test: (s) => s.niveau.niveau >= 6,
  },
  {
    id: "argent",
    nom: "Argent",
    anneau: "conic-gradient(#8e9aa6, #f8fafc, #a7b1bb, #e2e8f0, #8e9aa6)",
    brillant: true,
    label: "Atteindre le niveau 8",
    test: (s) => s.niveau.niveau >= 8,
  },
  {
    id: "flammes",
    nom: "Flammes",
    anneau: "conic-gradient(#b91c1c, #f97316, #facc15, #f97316, #b91c1c)",
    deco: { emoji: "🔥", nombre: 5, arc: [30, 150] },
    animDeco: "flamme",
    label: "Série de 6 séances",
    test: (s) => s.streakRecord >= 6,
  },
  {
    id: "coeurs",
    nom: "Petits cœurs",
    anneau: "conic-gradient(#f472b6, #fecdd3, #ec4899, #fbcfe8, #f472b6)",
    deco: { emoji: "❤️", nombre: 4 },
    animDeco: "battement",
    label: "2 semaines complètes d'affilée",
    test: (s) => s.semainesCompletesConsecutivesMax >= 2,
  },
  {
    id: "or",
    nom: "Or",
    anneau: "conic-gradient(#b8860b, #fff3b0, #c99a06, #ffe27a, #b8860b)",
    brillant: true,
    label: "Atteindre le niveau 10",
    test: (s) => s.niveau.niveau >= 10,
  },
  {
    id: "arc_en_ciel",
    nom: "Arc-en-ciel",
    anneau: "conic-gradient(#ef4444, #f59e0b, #eab308, #22c55e, #0ea5e9, #6366f1, #a855f7, #ef4444)",
    brillant: true,
    label: "4 semaines complètes",
    test: (s) => s.semainesCompletes >= 4,
  },
  {
    id: "laurier",
    nom: "Couronne de laurier",
    anneau: "conic-gradient(#a16207, #fde68a, #a16207)",
    deco: { emoji: "🌿", nombre: 12, arc: [-50, 230] }, // couronne ouverte en haut
    animDeco: "balance",
    label: "16 séances complétées (Ave, César !)",
    test: (s) => s.total >= 16,
  },
  {
    id: "etoiles",
    nom: "Étoiles",
    anneau: "conic-gradient(#1e1b4b, #6366f1, #1e1b4b, #818cf8, #1e1b4b)",
    deco: { emoji: "⭐", nombre: 6 },
    animDeco: "scintille",
    label: "Atteindre le niveau 15",
    test: (s) => s.niveau.niveau >= 15,
  },
  {
    id: "diamant",
    nom: "Diamant",
    anneau: "conic-gradient(#7dd3fc, #ffffff, #a78bfa, #e0f2fe, #67e8f9, #ffffff, #7dd3fc)",
    deco: { emoji: "✨", nombre: 4 },
    animDeco: "scintille",
    brillant: true,
    label: "Atteindre le niveau 20",
    test: (s) => s.niveau.niveau >= 20,
  },
  {
    id: "saison",
    nom: "Étoile de saison",
    anneau: "conic-gradient(#0f766e, #5eead4, #0d9488, #99f6e4, #0f766e)",
    deco: { emoji: "🏅", nombre: 3, arc: [200, 340] },
    animDeco: "scintille",
    brillant: true,
    label: "Réussir une saison : 80 % des séances sur 6 semaines",
    test: (s) => s.saisonsReussies >= 1,
  },
];

// Déblocage : parcours commun avatars / cadres, une récompense par séance (voir parcours.ts).
for (const c of CADRES) {
  const n = niveauRequis("cadre", c.id);
  if (n !== null) {
    c.label = libelleNiveau(n);
    c.test = (s) => s.niveau.niveau >= n;
  }
}

export function getCadre(id: string | undefined): Cadre {
  return CADRES.find((c) => c.id === id) ?? CADRES[0];
}

export function cadreDebloque(c: Cadre, s: GamiStats, offerts?: Set<string>): boolean {
  return !!offerts?.has(c.id) || c.test(s);
}
