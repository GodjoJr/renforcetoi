import { NextResponse } from "next/server";
import { exigerAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Admin → Erreurs : liste et suppression (une erreur, ou toutes avec ?tout=1).
export async function GET() {
  const ctx = await exigerAdmin();
  if (!ctx) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const { data, error } = await ctx.admin.from("erreurs").select("id, prenom, message, pile, page, appareil, version, cree_le").order("cree_le", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: `Erreurs indisponibles : ${error.message}` }, { status: 500 });
  return NextResponse.json({ erreurs: data });
}

export async function DELETE(request: Request) {
  const ctx = await exigerAdmin();
  if (!ctx) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const params = new URL(request.url).searchParams;
  if (params.get("tout") === "1") {
    const { error } = await ctx.admin.from("erreurs").delete().gt("id", 0);
    return error ? NextResponse.json({ error: "Suppression impossible." }, { status: 500 }) : NextResponse.json({ ok: true });
  }
  const id = Number(params.get("id"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const { error } = await ctx.admin.from("erreurs").delete().eq("id", id);
  return error ? NextResponse.json({ error: "Suppression impossible." }, { status: 500 }) : NextResponse.json({ ok: true });
}
