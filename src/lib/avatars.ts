export interface AvatarOption {
  id: string;
  emoji: string;
  bg: string; // classe Tailwind de fond
  exclusif?: boolean; // obtenable uniquement avec un code secret
}

// Panel fixe d'avatars (emoji animaux + fond coloré). Facile à étendre plus tard.
export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: "renard", emoji: "🦊", bg: "bg-orange-400" },
  { id: "koala", emoji: "🐨", bg: "bg-slate-400" },
  { id: "panda", emoji: "🐼", bg: "bg-neutral-700" },
  { id: "lapin", emoji: "🐰", bg: "bg-pink-300" },
  { id: "lion", emoji: "🦁", bg: "bg-amber-400" },
  { id: "tigre", emoji: "🐯", bg: "bg-orange-500" },
  { id: "ours", emoji: "🐻", bg: "bg-amber-700" },
  { id: "chat", emoji: "🐱", bg: "bg-yellow-400" },
  { id: "chien", emoji: "🐶", bg: "bg-yellow-600" },
  { id: "licorne", emoji: "🦄", bg: "bg-violet-400" },
  { id: "singe", emoji: "🐵", bg: "bg-amber-800" },
  { id: "hibou", emoji: "🦉", bg: "bg-stone-500" },
  { id: "tortue", emoji: "🐢", bg: "bg-emerald-500" },
  { id: "pieuvre", emoji: "🐙", bg: "bg-fuchsia-500" },
  { id: "grenouille", emoji: "🐸", bg: "bg-green-500" },
  { id: "pingouin", emoji: "🐧", bg: "bg-sky-900" },
  { id: "loup", emoji: "🐺", bg: "bg-slate-600" },
  { id: "dauphin", emoji: "🐬", bg: "bg-sky-400" },
  // Exclusifs : uniquement via un code secret
  { id: "renne", emoji: "🦌", bg: "bg-red-500", exclusif: true },
  { id: "dragon", emoji: "🐉", bg: "bg-emerald-700", exclusif: true },
  { id: "flamant", emoji: "🦩", bg: "bg-pink-400", exclusif: true },
  { id: "papillon", emoji: "🦋", bg: "bg-indigo-400", exclusif: true },
  { id: "paon", emoji: "🦚", bg: "bg-teal-600", exclusif: true },
  { id: "phenix", emoji: "🐦‍🔥", bg: "bg-orange-600", exclusif: true },
];

export function getAvatar(id: string | undefined): AvatarOption {
  return AVATAR_OPTIONS.find((a) => a.id === id) ?? AVATAR_OPTIONS[0];
}
