import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { utilisateurCourant } from "@/lib/supabase/admin";
import { adressePushAutorisee } from "@/lib/pushHotes";

export const runtime = "nodejs";

const HEURE = /^[0-2]\d:[0-5]\d$/;

// Enregistre (ou met à jour) l'abonnement push de cet appareil pour le compte connecté.
export async function POST(request: Request) {
  const user = await utilisateurCourant();
  if (!user) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  const admin = await getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Indisponible." }, { status: 503 });

  let body: { abonnement?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }; heure?: string; fuseau?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  const a = body.abonnement;
  if (!a?.endpoint || !adressePushAutorisee(a.endpoint) || !a.keys?.p256dh || !a.keys?.auth) return NextResponse.json({ error: "Abonnement invalide." }, { status: 400 });
  const heure = HEURE.test(body.heure ?? "") ? body.heure! : "18:00";
  let fuseau = "Europe/Paris";
  try {
    if (body.fuseau) {
      new Intl.DateTimeFormat("fr-FR", { timeZone: body.fuseau });
      fuseau = body.fuseau;
    }
  } catch {
    // fuseau inconnu : on garde Europe/Paris
  }

  const { error } = await admin
    .from("abonnements_push")
    .upsert({ endpoint: a.endpoint, user_id: user.id, p256dh: a.keys.p256dh, auth: a.keys.auth, heure, fuseau });
  if (error) {
    console.error("abonnements_push:", error.message);
    return NextResponse.json({ error: "Impossible d'enregistrer les rappels." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

// Désabonne cet appareil.
export async function DELETE(request: Request) {
  const user = await utilisateurCourant();
  if (!user) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  const admin = await getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Indisponible." }, { status: 503 });
  const endpoint = new URL(request.url).searchParams.get("endpoint") ?? "";
  await admin.from("abonnements_push").delete().eq("endpoint", endpoint).eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}
