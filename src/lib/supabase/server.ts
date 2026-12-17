import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabasePublicEnv } from "./env";

// Client Supabase côté serveur (Route Handlers, Server Components), lié
// aux cookies de session de la requête en cours.
export async function getSupabaseServerClient() {
  const env = getSupabasePublicEnv();
  if (!env) return null;
  const cookieStore = await cookies();
  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Appelé depuis un Server Component : ignoré, le middleware
          // se charge du rafraîchissement de session dans ce cas.
        }
      },
    },
  });
}

// Client "admin" utilisant la clé de service — SERVEUR UNIQUEMENT.
// Ne jamais importer ce fichier depuis un composant "use client" ni exposer
// SUPABASE_SERVICE_ROLE_KEY avec le préfixe NEXT_PUBLIC_.
export async function getSupabaseAdminClient() {
  const env = getSupabasePublicEnv();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!env || !serviceRoleKey) return null;
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(env.url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
