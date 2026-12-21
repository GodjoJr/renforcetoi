import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { estAdmin, estBloque, utilisateurCourant } from "@/lib/supabase/admin";
import { nettoyerCommentaire } from "@/lib/club";
import { visiblesPour } from "@/lib/clubServeur";

export const runtime = "nodejs";

const PAR_HEURE = 30; // anti-spam : messages par compte et par heure

// Laisse un message sous une séance du fil : la sienne, celle d'un ami ou d'un personnage.
export async function POST(request: Request) {
  const user = await utilisateurCourant();
  if (!user) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  const admin = await getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Indisponible." }, { status: 503 });
  let body: { evenement?: string; texte?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  const evenement = body.evenement ?? "";
  if (!/^[\w-]+:s:[\w-]+$/.test(evenement) || evenement.length > 120) return NextResponse.json({ error: "Séance invalide." }, { status: 400 });
  const texte = nettoyerCommentaire(body.texte);
  if (!texte) return NextResponse.json({ error: "Message vide." }, { status: 400 });

  // La séance doit appartenir à soi, à un ami ou à un personnage du Club.
  const auteurSeance = evenement.split(":")[0];
  if (!auteurSeance.startsWith("bot-")) {
    const { data: liste } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const visibles = await visiblesPour(admin, user.id, (liste?.users ?? []).filter((u) => !estBloque(u)));
    if (!visibles.has(auteurSeance)) return NextResponse.json({ error: "Séance introuvable." }, { status: 403 });
  }

  const depuis = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin.from("messages_club").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("cree_le", depuis);
  if ((count ?? 0) >= PAR_HEURE) return NextResponse.json({ error: "Trop de messages : réessaie dans un moment." }, { status: 429 });

  const { data, error } = await admin.from("messages_club").insert({ evenement, user_id: user.id, texte }).select("id, cree_le").single();
  if (error) return NextResponse.json({ error: "Message impossible pour le moment." }, { status: 500 });
  return NextResponse.json({ ok: true, id: data.id, quand: data.cree_le, texte });
}

// Supprime un message : le sien, ou n'importe lequel pour un admin (modération).
export async function DELETE(request: Request) {
  const user = await utilisateurCourant();
  if (!user) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  const admin = await getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Indisponible." }, { status: 503 });
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Message invalide." }, { status: 400 });
  const requete = admin.from("messages_club").delete().eq("id", id);
  const { data, error } = await (estAdmin(user) ? requete : requete.eq("user_id", user.id)).select("id");
  if (error) return NextResponse.json({ error: "Suppression impossible." }, { status: 500 });
  if (!data?.length) return NextResponse.json({ error: "Message introuvable ou pas à toi." }, { status: 403 });
  return NextResponse.json({ ok: true });
}
