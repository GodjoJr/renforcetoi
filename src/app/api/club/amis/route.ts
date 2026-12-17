import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { estBloque, utilisateurCourant } from "@/lib/supabase/admin";
import { parrainDepuisCode } from "@/lib/parrainage";
import { attenteRestante, messageAttente, noterEchec, noterSucces } from "@/lib/tentatives";

export const runtime = "nodejs";

// Ajoute un ami avec son code (AMI-XXXXXX). Le lien est réciproque.
export async function POST(request: Request) {
  const user = await utilisateurCourant();
  if (!user) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  const admin = await getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Indisponible." }, { status: 503 });
  const cle = `ami:${user.id}`;
  const attente = await attenteRestante(admin, cle);
  if (attente > 0) return NextResponse.json({ error: messageAttente(attente), attente }, { status: 429 });

  const { code } = (await request.json().catch(() => ({}))) as { code?: string };
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const ami = parrainDepuisCode(code ?? "", (data?.users ?? []).filter((u) => !estBloque(u)));
  if (!ami) {
    await noterEchec(admin, cle);
    return NextResponse.json({ error: "Code ami inconnu." }, { status: 404 });
  }
  await noterSucces(admin, cle);
  if (ami.id === user.id) return NextResponse.json({ error: "C'est ton propre code !" }, { status: 400 });
  const { error } = await admin.from("amis").upsert([
    { user_id: user.id, ami_id: ami.id },
    { user_id: ami.id, ami_id: user.id },
  ]);
  if (error) return NextResponse.json({ error: "Ajout impossible." }, { status: 500 });
  return NextResponse.json({ ok: true, prenom: (ami.user_metadata?.prenom as string) ?? "Ton ami" });
}

// Retire un ami (des deux côtés).
export async function DELETE(request: Request) {
  const user = await utilisateurCourant();
  if (!user) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  const admin = await getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Indisponible." }, { status: 503 });
  const ami = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(ami)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  await admin.from("amis").delete().or(`and(user_id.eq.${user.id},ami_id.eq.${ami}),and(user_id.eq.${ami},ami_id.eq.${user.id})`);
  return NextResponse.json({ ok: true });
}
