export interface AvatarOption {
  id: string;
  emoji: string;
  bg: string; // classe Tailwind de fond
  exclusif?: boolean; // obtenable uniquement avec un code secret
}

// Panel fixe d'avatars (emoji animaux + fond pastel). Les fonds sont clairs et de teinte
// contrastée avec l'animal (ex. renard orange sur bleu pâle) pour bien le faire ressortir.
export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: "renard", emoji: "🦊", bg: "bg-sky-100" },
  { id: "koala", emoji: "🐨", bg: "bg-amber-100" },
  { id: "panda", emoji: "🐼", bg: "bg-emerald-100" },
  { id: "lapin", emoji: "🐰", bg: "bg-pink-100" },
  { id: "lion", emoji: "🦁", bg: "bg-teal-100" },
  { id: "tigre", emoji: "🐯", bg: "bg-lime-100" },
  { id: "ours", emoji: "🐻", bg: "bg-cyan-100" },
  { id: "chat", emoji: "🐱", bg: "bg-violet-100" },
  { id: "chien", emoji: "🐶", bg: "bg-orange-100" },
  { id: "licorne", emoji: "🦄", bg: "bg-indigo-100" },
  { id: "singe", emoji: "🐵", bg: "bg-lime-100" },
  { id: "hibou", emoji: "🦉", bg: "bg-sky-100" },
  { id: "tortue", emoji: "🐢", bg: "bg-amber-100" },
  { id: "pieuvre", emoji: "🐙", bg: "bg-cyan-100" },
  { id: "grenouille", emoji: "🐸", bg: "bg-pink-100" },
  { id: "pingouin", emoji: "🐧", bg: "bg-sky-100" },
  { id: "loup", emoji: "🐺", bg: "bg-orange-100" },
  { id: "dauphin", emoji: "🐬", bg: "bg-yellow-100" },
  // Exclusifs : uniquement via un code secret
  { id: "renne", emoji: "🦌", bg: "bg-red-100", exclusif: true },
  { id: "dragon", emoji: "🐉", bg: "bg-rose-100", exclusif: true },
  { id: "flamant", emoji: "🦩", bg: "bg-teal-100", exclusif: true },
  { id: "papillon", emoji: "🦋", bg: "bg-amber-100", exclusif: true },
  { id: "paon", emoji: "🦚", bg: "bg-purple-100", exclusif: true },
  { id: "coeur", emoji: "❤️", bg: "bg-pink-100", exclusif: true },
];

export function getAvatar(id: string | undefined): AvatarOption {
  return AVATAR_OPTIONS.find((a) => a.id === id) ?? AVATAR_OPTIONS[0];
}
