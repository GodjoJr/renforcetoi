import { NextResponse } from "next/server";
import { estAdmin, estBloque, utilisateurCourant } from "@/lib/supabase/admin";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { nouveautesClub } from "@/lib/clubServeur";

export const runtime = "nodejs";

// Appelé par l'app au démarrage et à chaque retour au premier plan : un compte
// bloqué est déconnecté tout de suite, sans attendre l'expiration de son jeton.
export async function GET(request: Request) {
  const user = await utilisateurCourant({ inclureBloques: true });
  if (!user) return NextResponse.json({ connecte: false, bloque: false, admin: false });
  const admin = estAdmin(user) && !estBloque(user);
  // Admin : nombre de messages en attente (pastille sur l'onglet Profil).
  let messages = 0;
  if (admin) {
    const client = await getSupabaseAdminClient();
    const [m, e] = await Promise.all([
      client?.from("signalements").select("id", { count: "exact", head: true }),
      client?.from("erreurs").select("id", { count: "exact", head: true }),
    ]);
    messages = (m?.count ?? 0) + (e?.count ?? 0);
  }
  // Club : réactions et messages d'amis sur ses séances depuis la dernière visite (pastille de l'onglet Club).
  let club = 0;
  const vu = new URL(request.url).searchParams.get("clubVu");
  if (vu && !Number.isNaN(Date.parse(vu)) && !estBloque(user)) {
    const client = await getSupabaseAdminClient();
    if (client) club = (await nouveautesClub(client, user.id, new Date(vu).toISOString()).catch(() => [])).length;
  }
  return NextResponse.json({ connecte: true, bloque: estBloque(user), admin, messages, club });
}
