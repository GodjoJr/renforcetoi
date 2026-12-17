// Parcours de récompenses : avatars et cadres alternent, une récompense par
// séance complétée (la n-ième séance débloque l'élément n de la liste).
// Une séance ne fait gagner qu'une séance au compteur : on ne peut donc jamais
// débloquer deux récompenses en même temps. Tout est obtenu en 22 séances,
// soit moins de 3 mois à 2 séances par semaine.

export type ElementParcours = { type: "avatar" | "cadre"; id: string };

export const PARCOURS: ElementParcours[] = [
  { type: "avatar", id: "lion" },
  { type: "cadre", id: "bronze" },
  { type: "avatar", id: "singe" },
  { type: "cadre", id: "feuilles" },
  { type: "avatar", id: "pieuvre" },
  { type: "cadre", id: "fer" },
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

/** Nombre de séances complétées nécessaires pour débloquer l'élément (null s'il n'est pas dans le parcours). */
export function seancesRequises(type: ElementParcours["type"], id: string): number | null {
  const i = PARCOURS.findIndex((e) => e.type === type && e.id === id);
  return i < 0 ? null : i + 1;
}

export function libelleSeances(n: number): string {
  return n === 1 ? "Ta 1re séance complétée" : `${n} séances complétées`;
}
