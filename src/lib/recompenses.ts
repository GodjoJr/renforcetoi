import { CodeActive } from "@/types";
import { getAvatar, AVATAR_OPTIONS } from "./avatars";
import { CADRES, getCadre } from "./cadres";

// Une récompense s'écrit "type:valeur" :
//   avatar:<id>   débloque un avatar (y compris les avatars exclusifs aux codes)
//   cadre:<id>    débloque un cadre d'avatar (voir src/lib/cadres.ts)
//   xp:<nombre>   ajoute des points d'XP bonus
// Les codes eux-mêmes ne sont jamais dans le code source : ils sont définis
// côté serveur dans la variable d'environnement CODES_SECRETS (voir
// src/app/api/codes/route.ts), pour pouvoir en distribuer de nouveaux.

export type Recompense = { type: "avatar"; id: string } | { type: "cadre"; id: string } | { type: "xp"; montant: number };

export function parseRecompense(r: string): Recompense | null {
  const [type, valeur] = r.trim().split(":");
  if (type === "avatar" && AVATAR_OPTIONS.some((a) => a.id === valeur)) return { type, id: valeur };
  if (type === "cadre" && CADRES.some((c) => c.id === valeur)) return { type, id: valeur };
  if (type === "xp" && /^\d{1,5}$/.test(valeur ?? "")) return { type, montant: Number(valeur) };
  return null;
}

export function libelleRecompense(r: string): string {
  const p = parseRecompense(r);
  if (!p) return "Récompense inconnue";
  if (p.type === "xp") return `+${p.montant} XP bonus`;
  if (p.type === "cadre") return `Cadre « ${getCadre(p.id).nom} » débloqué`;
  return `Avatar ${getAvatar(p.id).emoji} débloqué`;
}

export interface ExtrasCodes {
  bonusXp: number;
  avatars: Set<string>;
  cadres: Set<string>;
}

export function extrasDepuisCodes(codes: CodeActive[] | undefined): ExtrasCodes {
  const extras: ExtrasCodes = { bonusXp: 0, avatars: new Set(), cadres: new Set() };
  for (const c of codes ?? []) {
    for (const r of c.recompenses) {
      const p = parseRecompense(r);
      if (p?.type === "xp") extras.bonusXp += p.montant;
      if (p?.type === "avatar") extras.avatars.add(p.id);
      if (p?.type === "cadre") extras.cadres.add(p.id);
    }
  }
  return extras;
}
