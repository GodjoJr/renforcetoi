import { createHash } from "node:crypto";

// SERVEUR UNIQUEMENT. Code de parrainage propre à chaque compte, dérivé de son
// identifiant (rien à stocker). Utilisable comme code d'inscription.
export const SEANCES_PARRAINAGE = 3;
export { AVATAR_PARRAINAGE_ID as AVATAR_PARRAINAGE } from "./avatars";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function codeParrainage(userId: string): string {
  const h = createHash("sha256").update(`renforcetoi-parrainage:${userId}`).digest();
  let code = "";
  for (let i = 0; i < 6; i++) code += ALPHABET[h[i] % ALPHABET.length];
  return `AMI-${code}`;
}

export function parrainDepuisCode<T extends { id: string }>(code: string, users: T[]): T | null {
  const c = code.trim().toUpperCase();
  if (!/^AMI-[A-Z0-9]{6}$/.test(c)) return null;
  return users.find((u) => codeParrainage(u.id) === c) ?? null;
}
