import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { utilisateurCourant } from "@/lib/supabase/admin";
import { nettoyerCommentaire } from "@/lib/club";

export const runtime = "nodejs";

const MAX_PAR_HEURE = 5;

// Enregistre un signalement de problème (visible dans Admin → Messagerie).
export async function POST(request: Request) {
  const user = await utilisateurCourant();
  if (!user) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  const admin = await getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Indisponible." }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as { message?: string; page?: string; appareil?: string };
  // Texte brut uniquement (affiché échappé par React), sans caractères invisibles.
  const message = (body.message ?? "")
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F​-‏‪-‮⁦-⁩]/g, "")
    .replace(/<[^>]*>/g, "")
    .trim()
    .slice(0, 2000);
  if (message.length < 3) return NextResponse.json({ error: "Décris le problème en quelques mots." }, { status: 400 });

  // Anti-abus : 5 signalements par heure et par compte.
  const { count } = await admin
    .from("signalements")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("cree_le", new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) >= MAX_PAR_HEURE) return NextResponse.json({ error: "Trop de signalements, réessaie dans une heure." }, { status: 429 });

  const { error } = await admin.from("signalements").insert({
    user_id: user.id,
    prenom: ((user.user_metadata?.prenom as string) ?? "").slice(0, 50) || null,
    message,
    page: nettoyerCommentaire(body.page)?.slice(0, 200) ?? null,
    appareil: nettoyerCommentaire(body.appareil)?.slice(0, 300) ?? null,
  });
  if (error) {
    console.error("signalements:", error.message);
    return NextResponse.json({ error: "Envoi impossible pour le moment." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
