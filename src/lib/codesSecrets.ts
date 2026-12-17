import type { SupabaseClient } from "@supabase/supabase-js";
import { normaliserCode, parseRecompense } from "./recompenses";

// SERVEUR UNIQUEMENT. Source des codes secrets : la table codes_secrets
// (gérée depuis /admin), complétée en secours par la variable d'environnement
// CODES_SECRETS (format CODE=recompense+recompense;AUTRE=...).

function codesEnvironnement(): Map<string, string[]> {
  const codes = new Map<string, string[]>();
  for (const entree of (process.env.CODES_SECRETS ?? "").split(";")) {
    const [code, recompenses] = entree.split("=");
    if (!code?.trim() || !recompenses) continue;
    const valides = recompenses.split("+").map((r) => r.trim()).filter((r) => parseRecompense(r));
    if (valides.length) codes.set(normaliserCode(code), valides);
  }
  return codes;
}

/** Récompenses d'un code actif, ou null s'il n'existe pas (ou est désactivé). */
export async function trouverCode(admin: SupabaseClient, code: string): Promise<string[] | null> {
  const { data, error } = await admin.from("codes_secrets").select("recompenses, actif").eq("code", code).maybeSingle();
  if (!error && data) return data.actif ? (data.recompenses as string[]).filter((r) => parseRecompense(r)) : null;
  return codesEnvironnement().get(code) ?? null;
}
