export interface AvatarOption {
  id: string;
  emoji: string;
  fond: string; // couleur de fond (hex fixe : identique en mode jour et nuit, toujours opaque)
  exclusif?: boolean; // obtenable uniquement avec un code secret
  cache?: boolean; // invisible dans la liste tant qu'il n'est pas débloqué
}

// Panel fixe de 26 avatars, dans l'ordre de progression : animaux communs
// (gratuits), animaux plus rares (récompenses des premiers niveaux), puis on
// s'éloigne des animaux (récompenses avancées) ; enfin le trophée et les
// exclusifs. Fond : teinte de la couleur principale de l'emoji, assez soutenue
// pour être vive mais assez claire pour garder le contraste.
export const AVATAR_OPTIONS: AvatarOption[] = [
  // Gratuits : animaux communs
  { id: "renard", emoji: "🦊", fond: "#fed7aa" },
  { id: "chat", emoji: "🐱", fond: "#fde68a" },
  { id: "chien", emoji: "🐶", fond: "#f3d3b0" },
  { id: "lapin", emoji: "🐰", fond: "#e2e8f0" },
  { id: "ours", emoji: "🐻", fond: "#e6c9a8" },
  { id: "koala", emoji: "🐨", fond: "#d4d4d8" },
  // Récompenses : animaux plus rares (voir parcours.ts)
  { id: "panda", emoji: "🐼", fond: "#cbd5e1" },
  { id: "pingouin", emoji: "🐧", fond: "#bfdbfe" },
  { id: "hibou", emoji: "🦉", fond: "#dcc8ae" },
  { id: "tortue", emoji: "🐢", fond: "#bbf7d0" },
  { id: "lion", emoji: "🦁", fond: "#fcd68a" },
  { id: "tigre", emoji: "🐯", fond: "#fdba74" },
  { id: "licorne", emoji: "🦄", fond: "#f5d0fe" },
  // Récompenses avancées : on s'éloigne des animaux
  { id: "cactus", emoji: "🌵", fond: "#a7f3d0" },
  { id: "fusee", emoji: "🚀", fond: "#c7d2fe" },
  { id: "voiture", emoji: "🏎️", fond: "#fecaca" },
  // Trophée : terminer un programme complet
  { id: "trophee", emoji: "🏆", fond: "#fde68a" },
  // Exclusifs : codes secrets, tutoriel, parrainage
  { id: "renne", emoji: "🦌", fond: "#e6c9a8", exclusif: true },
  { id: "dragon", emoji: "🐉", fond: "#bbf7d0", exclusif: true },
  { id: "flamant", emoji: "🦩", fond: "#fbcfe8", exclusif: true, cache: true }, // masqué (grille de 6 × 4), toujours obtenable par code
  { id: "papillon", emoji: "🦋", fond: "#bfdbfe", exclusif: true }, // offert en terminant le tutoriel (ou par code)
  { id: "poulpe", emoji: "🐙", fond: "#fecdd3", exclusif: true },
  { id: "coeur", emoji: "❤️", fond: "#fecaca", exclusif: true },
  // Exclusif parrainage : débloqué pour le parrain et l'ami parrainé (3 séances faites)
  { id: "girafe", emoji: "🦒", fond: "#fde68a", exclusif: true },
  // Avatar des personnages fictifs du Club : caché, uniquement par code secret
  { id: "robot", emoji: "🤖", fond: "#d1d5db", exclusif: true, cache: true },
];

export const AVATAR_TROPHEE = "trophee";

export const AVATAR_PARRAINAGE_ID = "girafe";

/** Anciens identifiants d'avatars remplacés (v1.7) : les profils et codes existants restent valides. */
export const ANCIENS_AVATARS: Record<string, string> = { singe: "cactus", pieuvre: "voiture", grenouille: "fusee", loup: "trophee", velo: "trophee", dauphin: "fusee", eclair: "fusee", paon: "poulpe" };
export const idAvatar = (id: string | undefined) => (id && ANCIENS_AVATARS[id]) || id;

export const AVATAR_TUTORIEL = "papillon";

export function getAvatar(id: string | undefined): AvatarOption {
  const vrai = idAvatar(id);
  return AVATAR_OPTIONS.find((a) => a.id === vrai) ?? AVATAR_OPTIONS[0];
}
