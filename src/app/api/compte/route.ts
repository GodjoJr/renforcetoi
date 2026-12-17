import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { estAdmin, utilisateurCourant } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/**
 * Suppression de son propre compte (droit à l'effacement, RGPD).
 * Les données liées (synchro, codes utilisés, amis, réactions, abonnements push)
 * sont effacées en cascade ; les signalements et erreurs restent, anonymisés.
 */
export async function DELETE(request: Request) {
  const user = await utilisateurCourant();
  if (!user) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  const { confirmation } = (await request.json().catch(() => ({}))) as { confirmation?: string };
  if (confirmation !== "SUPPRIMER") return NextResponse.json({ error: "Confirmation manquante." }, { status: 400 });

  const admin = await getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Indisponible." }, { status: 503 });

  // Un administrateur ne peut pas supprimer le dernier compte admin par erreur.
  if (estAdmin(user)) {
    const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
    if ((data?.users ?? []).filter((u) => estAdmin(u)).length <= 1)
      return NextResponse.json({ error: "Tu es le seul administrateur : retire d'abord ce rôle dans Supabase." }, { status: 400 });
  }

  // Lignes sans suppression en cascade : effacées explicitement.
  await Promise.all([
    admin.from("donnees_utilisateur").delete().eq("user_id", user.id),
    admin.from("abonnements_push").delete().eq("user_id", user.id),
    admin.from("amis").delete().or(`user_id.eq.${user.id},ami_id.eq.${user.id}`),
    admin.from("reactions").delete().eq("user_id", user.id),
  ]);
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return NextResponse.json({ error: "Suppression impossible pour le moment." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
