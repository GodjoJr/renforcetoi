// Centralise l'accès aux variables d'environnement Supabase côté client.
// Tant qu'elles ne sont pas définies, l'authentification est désactivée
// et l'application affiche un écran d'instructions au lieu de planter.
export function getSupabasePublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return { url, anonKey };
}
