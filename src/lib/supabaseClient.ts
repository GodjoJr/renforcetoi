import { createBrowserClient } from "@supabase/ssr";

// Ce client est prêt à l'emploi dès que les variables d'environnement
// NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY sont définies
// (voir .env.local.example et README.md). Tant qu'elles sont absentes,
// l'application fonctionne entièrement en local (localStorage) grâce au
// store Zustand — rien ne casse en développement sans Supabase configuré.
export function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createBrowserClient(url, key);
}
