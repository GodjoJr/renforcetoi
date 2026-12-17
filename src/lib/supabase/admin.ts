import type { User } from "@supabase/supabase-js";
import { getSupabaseAdminClient, getSupabaseServerClient } from "./server";

// SERVEUR UNIQUEMENT.
//
// Un compte est administrateur si app_metadata.role = "admin". Les app_metadata
// ne sont modifiables qu'avec la clé de service (pas par l'utilisateur), et ce
// rôle ne s'attribue que par SQL (voir supabase/schema.sql).

export function estAdmin(user: Pick<User, "app_metadata"> | null | undefined): boolean {
  return user?.app_metadata?.role === "admin";
}

export function estBloque(user: Pick<User, "banned_until"> | null | undefined): boolean {
  return !!user?.banned_until && new Date(user.banned_until).getTime() > Date.now();
}

/**
 * Utilisateur connecté, vérifié auprès de Supabase (getUser fait un appel
 * réseau : on obtient l'état à jour, y compris un blocage récent).
 */
export async function utilisateurCourant({ inclureBloques = false } = {}): Promise<User | null> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const user = data.user ?? null;
  // Un compte bloqué garde un jeton valide jusqu'à 1 h : on le refuse dès maintenant.
  if (user && estBloque(user) && !inclureBloques) return null;
  return user;
}

/** Renvoie le client admin si l'appelant est un administrateur non bloqué, sinon null. */
export async function exigerAdmin() {
  const user = await utilisateurCourant();
  if (!user || !estAdmin(user) || estBloque(user)) return null;
  const admin = await getSupabaseAdminClient();
  return admin ? { admin, user } : null;
}
