import { NextResponse } from "next/server";
import { estAdmin, estBloque, exigerAdmin } from "@/lib/supabase/admin";

/** « sebastien@icloud.com » → « seb******@ic****.com » */
function masquerEmail(email: string | undefined): string {
  if (!email?.includes("@")) return "";
  const [local, domaine] = email.split("@");
  const point = domaine.lastIndexOf(".");
  const nom = point > 0 ? domaine.slice(0, point) : domaine;
  const ext = point > 0 ? domaine.slice(point) : "";
  const garder = (t: string, n: number) => t.slice(0, Math.min(n, Math.max(1, t.length - 1))) + "*".repeat(Math.max(3, t.length - n));
  return `${garder(local, 3)}@${garder(nom, 2)}${ext}`;
}

export const runtime = "nodejs";

const REFUS = () => NextResponse.json({ error: "Accès réservé aux administrateurs." }, { status: 403 });
const MAX_USERS = Number(process.env.MAX_USERS ?? 15);

export async function GET() {
  const ctx = await exigerAdmin();
  if (!ctx) return REFUS();
  const { data, error } = await ctx.admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) return NextResponse.json({ error: "Impossible de lister les comptes." }, { status: 500 });
  const utilisateurs = data.users
    .map((u) => ({
      id: u.id,
      email: masquerEmail(u.email), // jamais envoyé en clair au navigateur
      prenom: (u.user_metadata as { prenom?: string } | null)?.prenom ?? "",
      creeLe: u.created_at,
      derniereConnexion: u.last_sign_in_at ?? null,
      bloque: estBloque(u),
      admin: estAdmin(u),
      moi: u.id === ctx.user.id,
    }))
    .sort((a, b) => a.creeLe.localeCompare(b.creeLe));
  return NextResponse.json({ utilisateurs, maxUtilisateurs: MAX_USERS });
}

type Action = "bloquer" | "debloquer" | "supprimer" | "reinitialiser";

export async function POST(request: Request) {
  const ctx = await exigerAdmin();
  if (!ctx) return REFUS();

  let id = "";
  let action: Action;
  try {
    const body = await request.json();
    id = String(body.id ?? "");
    action = body.action;
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  if (!id || !["bloquer", "debloquer", "supprimer", "reinitialiser"].includes(action)) {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  if (id === ctx.user.id && (action === "bloquer" || action === "supprimer")) {
    return NextResponse.json({ error: "Tu ne peux pas bloquer ou supprimer ton propre compte." }, { status: 400 });
  }

  const auth = ctx.admin.auth.admin;
  const { data: cible, error: errCible } = await auth.getUserById(id);
  if (errCible || !cible.user) return NextResponse.json({ error: "Compte introuvable." }, { status: 404 });
  if (estAdmin(cible.user) && (action === "bloquer" || action === "supprimer")) {
    return NextResponse.json({ error: "Retire d'abord le rôle admin de ce compte (par SQL)." }, { status: 400 });
  }

  let erreur: string | undefined;
  if (action === "bloquer") {
    // ~100 ans : empêche toute connexion et tout renouvellement de session.
    erreur = (await auth.updateUserById(id, { ban_duration: "876000h" })).error?.message;
  } else if (action === "debloquer") {
    erreur = (await auth.updateUserById(id, { ban_duration: "none" })).error?.message;
  } else if (action === "supprimer") {
    erreur = (await auth.deleteUser(id)).error?.message;
  } else {
    const email = cible.user.email;
    if (!email) return NextResponse.json({ error: "Ce compte n'a pas d'email." }, { status: 400 });
    const origine = new URL(request.url).origin;
    erreur = (await ctx.admin.auth.resetPasswordForEmail(email, { redirectTo: `${origine}/reinitialiser` })).error?.message;
  }

  if (erreur) {
    console.error(`admin ${action}:`, erreur);
    return NextResponse.json({ error: "L'action a échoué. Réessaie." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
