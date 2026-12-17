import { NextResponse } from "next/server";
import { estBloque } from "@/lib/supabase/admin";
import { normaliserCode } from "@/lib/recompenses";
import { trouverCode } from "@/lib/codesSecrets";
import { attenteRestante, messageAttente, noterEchec, noterSucces } from "@/lib/tentatives";
import { getSupabaseAdminClient, getSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

// Codes secrets : gérés depuis /admin (table codes_secrets), voir src/lib/codesSecrets.ts.
// Chaque code ne peut être utilisé qu'une fois par compte (tous appareils
// confondus) ; l'utilisation est enregistrée dans la table codes_utilises.

export async function POST(request: Request) {
  let code = "";
  try {
    code = normaliserCode(String((await request.json()).code ?? ""));
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  if (!code || code.length > 64) return NextResponse.json({ error: "Code invalide." }, { status: 400 });

  const supabase = await getSupabaseServerClient();
  const admin = await getSupabaseAdminClient();
  if (!supabase || !admin) return NextResponse.json({ error: "Les codes ne sont pas disponibles sur ce serveur." }, { status: 503 });

  const {
    data: { user: compte },
  } = await supabase.auth.getUser();
  if (!compte || estBloque(compte)) return NextResponse.json({ error: "Connecte-toi pour utiliser un code." }, { status: 401 });

  // Délai progressif entre deux codes erronés pour un même compte.
  const cleTentative = `code:${compte.id}`;
  const attente = await attenteRestante(admin, cleTentative);
  if (attente > 0) return NextResponse.json({ error: messageAttente(attente), attente }, { status: 429 });

  const recompenses = await trouverCode(admin, code);
  if (!recompenses || recompenses.length === 0) {
    await noterEchec(admin, cleTentative);
    return NextResponse.json({ error: "Ce code n'existe pas." }, { status: 404 });
  }
  await noterSucces(admin, cleTentative);

  // Insertion atomique : échoue si ce compte a déjà utilisé ce code.
  const { error } = await admin.from("codes_utilises").insert({ code, user_id: compte.id });
  if (error) {
    if (error.code === "23505") return NextResponse.json({ error: "Tu as déjà utilisé ce code." }, { status: 409 });
    console.error("codes_utilises:", error.message);
    return NextResponse.json({ error: "Impossible de valider le code pour le moment." }, { status: 500 });
  }
  return NextResponse.json({ code, recompenses });
}
