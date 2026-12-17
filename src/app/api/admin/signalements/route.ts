import { NextResponse } from "next/server";
import { exigerAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Messagerie de l'admin : liste et suppression des signalements.
export async function GET() {
  const ctx = await exigerAdmin();
  if (!ctx) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const { data, error } = await ctx.admin.from("signalements").select("id, prenom, message, page, appareil, cree_le").order("cree_le", { ascending: false }).limit(200);
  if (error) {
    console.error("signalements (lecture):", error.message);
    return NextResponse.json({ error: `Messagerie indisponible : ${error.message}` }, { status: 500 });
  }
  return NextResponse.json({ messages: data });
}

export async function DELETE(request: Request) {
  const ctx = await exigerAdmin();
  if (!ctx) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const { error } = await ctx.admin.from("signalements").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Suppression impossible." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
