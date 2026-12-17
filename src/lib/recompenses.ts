import { CodeActive } from "@/types";
import { getAvatar, AVATAR_OPTIONS } from "./avatars";

// Une récompense s'écrit "type:valeur" :
//   avatar:<id>   débloque un avatar (y compris les avatars exclusifs aux codes)
//   xp:<nombre>   ajoute des points d'XP bonus
// Les codes eux-mêmes ne sont jamais dans le code source : ils sont définis
// côté serveur dans la variable d'environnement CODES_SECRETS (voir
// src/app/api/codes/route.ts), pour pouvoir en distribuer de nouveaux.

export type Recompense = { type: "avatar"; id: string } | { type: "xp"; montant: number };

export function parseRecompense(r: string): Recompense | null {
  const [type, valeur] = r.trim().split(":");
  if (type === "avatar" && AVATAR_OPTIONS.some((a) => a.id === valeur)) return { type, id: valeur };
  if (type === "xp" && /^\d{1,5}$/.test(valeur ?? "")) return { type, montant: Number(valeur) };
  return null;
}

export function libelleRecompense(r: string): string {
  const p = parseRecompense(r);
  if (!p) return "Récompense inconnue";
  if (p.type === "xp") return `+${p.montant} XP bonus`;
  return `Avatar ${getAvatar(p.id).emoji} débloqué`;
}

export interface ExtrasCodes {
  bonusXp: number;
  avatars: Set<string>;
}

export function extrasDepuisCodes(codes: CodeActive[] | undefined): ExtrasCodes {
  const extras: ExtrasCodes = { bonusXp: 0, avatars: new Set() };
  for (const c of codes ?? []) {
    for (const r of c.recompenses) {
      const p = parseRecompense(r);
      if (p?.type === "xp") extras.bonusXp += p.montant;
      if (p?.type === "avatar") extras.avatars.add(p.id);
    }
  }
  return extras;
}
