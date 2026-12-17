"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv } from "./env";

// Client Supabase côté navigateur. Mis en cache (singleton) pour que tous les
// composants partagent la même instance : les événements d'authentification
// (connexion/déconnexion) doivent se propager de manière fiable à l'ensemble
// de l'application via onAuthStateChange.
let cached: SupabaseClient | null | undefined;

export function getSupabaseClient(): SupabaseClient | null {
  if (cached !== undefined) return cached;
  const env = getSupabasePublicEnv();
  cached = env ? createBrowserClient(env.url, env.anonKey) : null;
  return cached;
}
