import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { utilisateurCourant } from "@/lib/supabase/admin";
import { REACTIONS } from "@/lib/club";

export const runtime = "nodejs";

// Ajoute, change ou retire (emoji null) la réaction du compte connecté à un événement du fil.
export async function POST(request: Request) {
  const user = await utilisateurCourant();
  if (!user) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  const admin = await getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Indisponible." }, { status: 503 });
  let body: { evenement?: string; emoji?: string | null };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  const evenement = body.evenement ?? "";
  if (!/^[\w-]+:[snmdjr]:[\w-]+$/.test(evenement) || evenement.length > 120) return NextResponse.json({ error: "Événement invalide." }, { status: 400 });
  if (evenement.startsWith(`${user.id}:`)) return NextResponse.json({ error: "Pas de réaction à ses propres événements." }, { status: 400 });
  if (body.emoji === null) {
    await admin.from("reactions").delete().eq("evenement", evenement).eq("user_id", user.id);
    return NextResponse.json({ ok: true });
  }
  if (!REACTIONS.includes(body.emoji as (typeof REACTIONS)[number])) return NextResponse.json({ error: "Réaction invalide." }, { status: 400 });
  const { error } = await admin.from("reactions").upsert({ evenement, user_id: user.id, emoji: body.emoji, cree_le: new Date().toISOString() });
  if (error) return NextResponse.json({ error: "Réaction impossible." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
