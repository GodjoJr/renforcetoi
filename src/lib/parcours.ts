// Parcours de récompenses : avatars et cadres alternent, une récompense à
// chaque niveau gagné (le niveau 2 débloque le 1er élément, le niveau 3 le 2e…).
// La courbe d'XP (voir coutNiveau) fait gagner un niveau toutes les 1 à 3
// séances : une récompense arrive donc au plus toutes les 3 séances.

export type ElementParcours = { type: "avatar" | "cadre"; id: string };

export const PARCOURS: ElementParcours[] = [
  { type: "avatar", id: "lion" },
  { type: "cadre", id: "bronze" },
  { type: "avatar", id: "singe" },
  { type: "cadre", id: "feuilles" },
  { type: "avatar", id: "pieuvre" },
  { type: "cadre", id: "fer" },
  { type: "cadre", id: "argent" },
  { type: "avatar", id: "grenouille" },
  { type: "cadre", id: "flammes" },
  { type: "avatar", id: "pingouin" },
  { type: "cadre", id: "coeurs" },
  { type: "avatar", id: "tortue" },
  { type: "cadre", id: "or" },
  { type: "avatar", id: "hibou" },
  { type: "cadre", id: "arc_en_ciel" },
  { type: "avatar", id: "loup" },
  { type: "cadre", id: "laurier" },
  { type: "avatar", id: "tigre" },
  { type: "cadre", id: "etoiles" },
  { type: "avatar", id: "ours" },
  { type: "avatar", id: "dauphin" },
  { type: "avatar", id: "licorne" },
  { type: "cadre", id: "diamant" },
];

/** Niveau requis pour l'élément : le n-ième élément se débloque au niveau n + 1 (null s'il n'est pas dans le parcours). */
export function niveauRequis(type: ElementParcours["type"], id: string): number | null {
  const i = PARCOURS.findIndex((e) => e.type === type && e.id === id);
  return i < 0 ? null : i + 2;
}

export function libelleNiveau(n: number): string {
  return `Atteindre le niveau ${n}`;
}
