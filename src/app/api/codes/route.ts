import { NextResponse } from "next/server";
import { parseRecompense } from "@/lib/recompenses";
import { getSupabaseAdminClient, getSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

// Les codes secrets sont définis dans la variable d'environnement CODES_SECRETS,
// au format : CODE=recompense[+recompense...] séparés par des points-virgules.
// Exemple : CODES_SECRETS="NOEL2026=avatar:renne+xp:200;BIENVENUE=xp:100"
// Pour ajouter un code : modifier la variable dans Vercel puis redéployer.
//
// Chaque code ne peut être utilisé qu'une fois par compte (tous appareils
// confondus) ; plusieurs comptes peuvent utiliser le même code. L'utilisation est enregistrée dans la
// table Supabase `codes_utilises` (voir supabase/schema.sql).
function lireCodes(): Map<string, string[]> {
  const codes = new Map<string, string[]>();
  for (const entree of (process.env.CODES_SECRETS ?? "").split(";")) {
    const [code, recompenses] = entree.split("=");
    if (!code?.trim() || !recompenses) continue;
    const valides = recompenses.split("+").map((r) => r.trim()).filter((r) => parseRecompense(r));
    if (valides.length) codes.set(normaliser(code), valides);
  }
  return codes;
}

function normaliser(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}

export async function POST(request: Request) {
  let code = "";
  try {
    code = normaliser(String((await request.json()).code ?? ""));
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  if (!code || code.length > 64) return NextResponse.json({ error: "Code invalide." }, { status: 400 });

  const recompenses = lireCodes().get(code);
  if (!recompenses) return NextResponse.json({ error: "Ce code n'existe pas." }, { status: 404 });

  const supabase = await getSupabaseServerClient();
  const admin = await getSupabaseAdminClient();
  if (!supabase || !admin) return NextResponse.json({ error: "Les codes ne sont pas disponibles sur ce serveur." }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Connecte-toi pour utiliser un code." }, { status: 401 });

  // Insertion atomique : échoue si ce compte a déjà utilisé ce code.
  const { error } = await admin.from("codes_utilises").insert({ code, user_id: user.id });
  if (error) {
    if (error.code === "23505") return NextResponse.json({ error: "Tu as déjà utilisé ce code." }, { status: 409 });
    console.error("codes_utilises:", error.message);
    return NextResponse.json({ error: "Impossible de valider le code pour le moment." }, { status: 500 });
  }
  return NextResponse.json({ code, recompenses });
}
