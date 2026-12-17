import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { utilisateurCourant } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const MAX_PAR_HEURE = 20;
const propre = (t: unknown, max: number) =>
  typeof t === "string" ? t.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").slice(0, max) || null : null;

// Enregistre une erreur remontée par l'app (comptes connectés uniquement).
export async function POST(request: Request) {
  const user = await utilisateurCourant();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const admin = await getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ ok: false }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const message = propre(body.message, 500);
  if (!message) return NextResponse.json({ ok: false }, { status: 400 });

  const { count } = await admin
    .from("erreurs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("cree_le", new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) >= MAX_PAR_HEURE) return NextResponse.json({ ok: false }, { status: 429 });

  await admin.from("erreurs").insert({
    user_id: user.id,
    prenom: propre(user.user_metadata?.prenom, 50),
    message,
    pile: propre(body.pile, 4000),
    page: propre(body.page, 200),
    appareil: propre(body.appareil, 300),
    version: propre(body.version, 20),
  });
  return NextResponse.json({ ok: true });
}
