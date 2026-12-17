import { NextResponse } from "next/server";
import { sendNotification, setVapidDetails } from "web-push";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { maintenantDans, messageRappel } from "@/lib/rappels";
import { adressePushAutorisee } from "@/lib/pushHotes";
import type { DonneesSynchronisees } from "@/lib/store";

export const runtime = "nodejs";

// Appelée toutes les 15 min par la tâche pg_cron de Supabase (voir schema.sql).
// Protégée par un secret partagé (en-tête Authorization: Bearer <RAPPELS_SECRET>).
export async function POST(request: Request) {
  const secret = process.env.RAPPELS_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  const publique = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privee = process.env.VAPID_PRIVATE_KEY;
  const admin = await getSupabaseAdminClient();
  if (!publique || !privee || !admin) return NextResponse.json({ error: "Rappels non configurés." }, { status: 503 });
  setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@renforcetoi.app", publique, privee);

  const { data: abonnements, error } = await admin.from("abonnements_push").select("endpoint, user_id, p256dh, auth, heure, fuseau, dernier_envoi");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!abonnements?.length) return NextResponse.json({ envoyes: 0 });

  const ids = [...new Set(abonnements.map((a) => a.user_id))];
  const { data: lignes } = await admin.from("donnees_utilisateur").select("user_id, donnees").in("user_id", ids);
  const donneesParCompte = new Map((lignes ?? []).map((l) => [l.user_id as string, l.donnees as DonneesSynchronisees]));

  let envoyes = 0;
  await Promise.all(
    abonnements.map(async (a) => {
      const local = maintenantDans(a.fuseau);
      if (!adressePushAutorisee(a.endpoint)) return; // ancienne adresse non conforme : ignorée
      const message = messageRappel(donneesParCompte.get(a.user_id) ?? null, a, local);
      if (!message) return;
      try {
        await sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(message), { TTL: 6 * 3600 });
        envoyes++;
        await admin.from("abonnements_push").update({ dernier_envoi: local.date }).eq("endpoint", a.endpoint);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        // Abonnement expiré ou révoqué : on le supprime.
        if (code === 404 || code === 410) await admin.from("abonnements_push").delete().eq("endpoint", a.endpoint);
        else console.error("push:", code, (e as Error).message);
      }
    })
  );
  return NextResponse.json({ envoyes });
}
