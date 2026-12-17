import type { SupabaseClient } from "@supabase/supabase-js";

// SERVEUR UNIQUEMENT. Délai progressif entre deux essais ratés, sans limite de
// nombre : 1 s, 2 s, 4 s, 8 s… plafonné à 60 s. Les compteurs sont stockés dans
// la table Supabase `tentatives` (les fonctions serverless n'ont pas de mémoire
// partagée). Si la table est absente, on n'applique pas de délai.

export const delaiSecondes = (echecs: number) => (echecs <= 0 ? 0 : Math.min(60, 2 ** (echecs - 1)));

export function ipDe(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "inconnue";
}

/** Secondes à attendre avant un nouvel essai (0 = autorisé). */
export async function attenteRestante(admin: SupabaseClient, cle: string): Promise<number> {
  const { data } = await admin.from("tentatives").select("echecs, derniere").eq("cle", cle).maybeSingle();
  if (!data) return 0;
  const ecoule = (Date.now() - new Date(data.derniere).getTime()) / 1000;
  return Math.max(0, Math.ceil(delaiSecondes(data.echecs) - ecoule));
}

export async function noterEchec(admin: SupabaseClient, cle: string): Promise<void> {
  const { data } = await admin.from("tentatives").select("echecs").eq("cle", cle).maybeSingle();
  await admin.from("tentatives").upsert({ cle, echecs: (data?.echecs ?? 0) + 1, derniere: new Date().toISOString() });
}

export async function noterSucces(admin: SupabaseClient, cle: string): Promise<void> {
  await admin.from("tentatives").delete().eq("cle", cle);
}

export const messageAttente = (s: number) => `Trop d'essais ratés : réessaie dans ${s} seconde${s > 1 ? "s" : ""}.`;
