export interface AvatarOption {
  id: string;
  emoji: string;
  fond: string; // couleur de fond (hex fixe : identique en mode jour et nuit, toujours opaque)
  exclusif?: boolean; // obtenable uniquement avec un code secret
}

// Panel fixe d'avatars (emoji animaux + fond pastel). Les fonds sont clairs et de teinte
// contrastée avec l'animal (ex. renard orange sur bleu pâle) pour bien le faire ressortir.
export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: "renard", emoji: "🦊", fond: "#e0f2fe" },
  { id: "koala", emoji: "🐨", fond: "#fef3c7" },
  { id: "panda", emoji: "🐼", fond: "#d1fae5" },
  { id: "lapin", emoji: "🐰", fond: "#fce7f3" },
  { id: "lion", emoji: "🦁", fond: "#ccfbf1" },
  { id: "tigre", emoji: "🐯", fond: "#ecfccb" },
  { id: "ours", emoji: "🐻", fond: "#cffafe" },
  { id: "chat", emoji: "🐱", fond: "#ede9fe" },
  { id: "chien", emoji: "🐶", fond: "#ffedd5" },
  { id: "licorne", emoji: "🦄", fond: "#e0e7ff" },
  { id: "singe", emoji: "🐵", fond: "#ecfccb" },
  { id: "hibou", emoji: "🦉", fond: "#e0f2fe" },
  { id: "tortue", emoji: "🐢", fond: "#fef3c7" },
  { id: "pieuvre", emoji: "🐙", fond: "#cffafe" },
  { id: "grenouille", emoji: "🐸", fond: "#fce7f3" },
  { id: "pingouin", emoji: "🐧", fond: "#e0f2fe" },
  { id: "loup", emoji: "🐺", fond: "#ffedd5" },
  { id: "dauphin", emoji: "🐬", fond: "#fef9c3" },
  // Exclusifs : uniquement via un code secret
  { id: "renne", emoji: "🦌", fond: "#fee2e2", exclusif: true },
  { id: "dragon", emoji: "🐉", fond: "#ffe4e6", exclusif: true },
  { id: "flamant", emoji: "🦩", fond: "#ccfbf1", exclusif: true },
  { id: "papillon", emoji: "🦋", fond: "#fef3c7", exclusif: true },
  { id: "paon", emoji: "🦚", fond: "#f3e8ff", exclusif: true },
  { id: "coeur", emoji: "❤️", fond: "#fce7f3", exclusif: true },
];

export function getAvatar(id: string | undefined): AvatarOption {
  return AVATAR_OPTIONS.find((a) => a.id === id) ?? AVATAR_OPTIONS[0];
}
