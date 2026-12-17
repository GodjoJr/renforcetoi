import { NextResponse } from "next/server";
import { parseRecompense } from "@/lib/recompenses";

export const runtime = "nodejs";

// Les codes secrets sont définis dans la variable d'environnement CODES_SECRETS,
// au format : CODE=recompense[+recompense...] séparés par des points-virgules.
// Exemple : CODES_SECRETS="NOEL2026=avatar:renne+xp:200;BIENVENUE=xp:100"
// Pour ajouter un code : modifier la variable dans Vercel puis redéployer.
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
  return NextResponse.json({ code, recompenses });
}
