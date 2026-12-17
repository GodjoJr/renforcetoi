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

// ---------- Catalogue (sélecteur de l'admin) ----------
export interface ElementCatalogue {
  valeur: string; // "avatar:lion", "cadre:or", "xp:500"
  libelle: string;
  groupe: "Avatars" | "Cadres" | "XP bonus";
  emoji: string;
}

export const MONTANTS_XP = [100, 200, 300, 500, 1000, 2000];

export function catalogueRecompenses(): ElementCatalogue[] {
  return [
    ...AVATAR_OPTIONS.map((a) => ({
      valeur: `avatar:${a.id}`,
      libelle: `Avatar ${a.id}${a.exclusif ? " (exclusif)" : ""}`,
      groupe: "Avatars" as const,
      emoji: a.emoji,
    })),
    ...CADRES.filter((c) => c.id !== "aucun").map((c) => ({ valeur: `cadre:${c.id}`, libelle: `Cadre ${c.nom}`, groupe: "Cadres" as const, emoji: "🖼️" })),
    ...MONTANTS_XP.map((x) => ({ valeur: `xp:${x}`, libelle: `${x} XP bonus`, groupe: "XP bonus" as const, emoji: "⚡" })),
  ];
}

export const FORMAT_CODE = /^[A-Z0-9_-]{3,32}$/;

export function normaliserCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}
