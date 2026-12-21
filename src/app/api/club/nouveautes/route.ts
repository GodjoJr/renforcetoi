import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { utilisateurCourant } from "@/lib/supabase/admin";
import { nouveautesClub } from "@/lib/clubServeur";

export const runtime = "nodejs";

// Détail des réactions et messages d'amis reçus sur ses séances depuis `depuis`.
export async function GET(request: Request) {
  const user = await utilisateurCourant();
  if (!user) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  const admin = await getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Indisponible." }, { status: 503 });
  const depuis = new URL(request.url).searchParams.get("depuis") ?? "";
  if (Number.isNaN(Date.parse(depuis))) return NextResponse.json({ error: "Date invalide." }, { status: 400 });
  return NextResponse.json({ nouveautes: await nouveautesClub(admin, user.id, new Date(depuis).toISOString()).catch(() => []) });
}
