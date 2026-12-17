import { NextResponse } from "next/server";
import { estAdmin, estBloque, utilisateurCourant } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Appelé par l'app au démarrage et à chaque retour au premier plan : un compte
// bloqué est déconnecté tout de suite, sans attendre l'expiration de son jeton.
export async function GET() {
  const user = await utilisateurCourant();
  if (!user) return NextResponse.json({ connecte: false, bloque: false, admin: false });
  return NextResponse.json({ connecte: true, bloque: estBloque(user), admin: estAdmin(user) && !estBloque(user) });
}
