import { NextResponse } from "next/server";
import { exigerAdmin } from "@/lib/supabase/admin";
import { FORMAT_CODE, normaliserCode, parseRecompense } from "@/lib/recompenses";

export const runtime = "nodejs";

const REFUS = () => NextResponse.json({ error: "Accès réservé aux administrateurs." }, { status: 403 });
const ERREUR = (message = "L'action a échoué. Réessaie.", status = 500) => NextResponse.json({ error: message }, { status });

/** Liste des codes avec leur nombre d'utilisations. */
export async function GET() {
  const ctx = await exigerAdmin();
  if (!ctx) return REFUS();
  const [{ data: codes, error }, { data: usages }] = await Promise.all([
    ctx.admin.from("codes_secrets").select("code, recompenses, actif, cree_le").order("cree_le", { ascending: false }),
    ctx.admin.from("codes_utilises").select("code"),
  ]);
  if (error) {
    console.error("codes_secrets:", error.message);
    return ERREUR("Impossible de lire les codes (table codes_secrets créée ?).");
  }
  const compte = new Map<string, number>();
  for (const u of usages ?? []) compte.set(u.code, (compte.get(u.code) ?? 0) + 1);
  return NextResponse.json({ codes: (codes ?? []).map((c) => ({ ...c, utilisations: compte.get(c.code) ?? 0 })) });
}

/** Création d'un code. */
export async function POST(request: Request) {
  const ctx = await exigerAdmin();
  if (!ctx) return REFUS();
  let code = "";
  let recompenses: string[] = [];
  try {
    const body = await request.json();
    code = normaliserCode(String(body.code ?? ""));
    recompenses = Array.isArray(body.recompenses) ? body.recompenses.map(String) : [];
  } catch {
    return ERREUR("Requête invalide.", 400);
  }
  if (!FORMAT_CODE.test(code)) return ERREUR("Code invalide : 3 à 32 caractères, lettres, chiffres, - ou _.", 400);
  recompenses = [...new Set(recompenses)].filter((r) => parseRecompense(r));
  if (recompenses.length === 0 || recompenses.length > 10) return ERREUR("Choisis entre 1 et 10 récompenses.", 400);

  const { error } = await ctx.admin.from("codes_secrets").insert({ code, recompenses, cree_par: ctx.user.id });
  if (error) {
    if (error.code === "23505") return ERREUR("Ce code existe déjà.", 409);
    console.error("création code:", error.message);
    return ERREUR();
  }
  return NextResponse.json({ ok: true, code });
}

/** Activation / désactivation. */
export async function PATCH(request: Request) {
  const ctx = await exigerAdmin();
  if (!ctx) return REFUS();
  let code = "";
  let actif = true;
  try {
    const body = await request.json();
    code = normaliserCode(String(body.code ?? ""));
    actif = Boolean(body.actif);
  } catch {
    return ERREUR("Requête invalide.", 400);
  }
  const { error } = await ctx.admin.from("codes_secrets").update({ actif }).eq("code", code);
  return error ? ERREUR() : NextResponse.json({ ok: true });
}

/** Suppression (les récompenses déjà obtenues sont conservées par les comptes). */
export async function DELETE(request: Request) {
  const ctx = await exigerAdmin();
  if (!ctx) return REFUS();
  const code = normaliserCode(new URL(request.url).searchParams.get("code") ?? "");
  if (!code) return ERREUR("Requête invalide.", 400);
  const { error } = await ctx.admin.from("codes_secrets").delete().eq("code", code);
  return error ? ERREUR() : NextResponse.json({ ok: true });
}
