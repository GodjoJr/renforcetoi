import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { estAdmin, estBloque, utilisateurCourant } from "@/lib/supabase/admin";
import { assainir, filDesSeances, membrePersonnage, membreReel, PERSONNAGES, reactionsPersonnages, referenceParDefaut, type Evenement, type Membre } from "@/lib/club";
import { computeStats, avatarDebloque, todayISO } from "@/lib/gamification";
import { CADRES, cadreDebloque } from "@/lib/cadres";
import { extrasDepuisCodes } from "@/lib/recompenses";
import { AVATAR_TUTORIEL } from "@/lib/avatars";
import { AVATAR_PARRAINAGE, codeParrainage, SEANCES_PARRAINAGE } from "@/lib/parrainage";
import type { DonneesSynchronisees } from "@/lib/store";
import { visiblesPour } from "@/lib/clubServeur";

export const runtime = "nodejs";

/**
 * Club : membres (vrais comptes + personnages), fil d'activité et réactions,
 * parrainage du compte connecté. Tout ce qui est public est recalculé ici à
 * partir des données assainies (anti-triche) et des codes réellement utilisés.
 */
export async function GET() {
  const moi = await utilisateurCourant();
  if (!moi) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  const admin = await getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Indisponible." }, { status: 503 });

  const { data: liste, error } = await admin.auth.admin.listUsers({ perPage: 100 });
  if (error) return NextResponse.json({ error: "Club indisponible." }, { status: 500 });
  const tous = liste.users.filter((u) => !estBloque(u));

  // Visibles : soi-même, ses amis (ajoutés par code) et son parrain / ses filleuls.
  const amis = await visiblesPour(admin, moi.id, tous);
  const users = tous.filter((u) => amis.has(u.id));
  const ids = users.map((u) => u.id);

  const [{ data: lignes }, { data: utilises }, { data: secrets }, { data: reactions }, { data: messages }] = await Promise.all([
    admin.from("donnees_utilisateur").select("user_id, donnees").in("user_id", ids),
    admin.from("codes_utilises").select("code, user_id").in("user_id", ids),
    admin.from("codes_secrets").select("code, recompenses"),
    admin.from("reactions").select("evenement, user_id, emoji").in("user_id", ids),
    // Messages des comptes visibles uniquement (table absente = pas de messages, le Club fonctionne quand même).
    admin.from("messages_club").select("id, evenement, user_id, texte, cree_le").in("user_id", ids).order("cree_le").limit(1000),
  ]);
  const donnees = new Map((lignes ?? []).map((l) => [l.user_id as string, l.donnees as DonneesSynchronisees]));
  const recompensesCode = new Map((secrets ?? []).map((s) => [s.code as string, s.recompenses as string[]]));
  const today = todayISO();

  // Séances assainies et nombre de séances faites, pour le parrainage.
  const programmes = new Map(users.map((u) => [u.id, assainir(donnees.get(u.id)?.programs ?? [], today)]));
  const faitesDe = (id: string) => (programmes.get(id) ?? []).flatMap((p) => p.sessions).filter((s) => s.status === "faite").length;
  const filleulsDe = (id: string) => users.filter((u) => u.user_metadata?.parrain === id);
  const parrainageReussi = (id: string) => {
    const parrain = users.find((u) => u.id === users.find((x) => x.id === id)?.user_metadata?.parrain);
    return filleulsDe(id).some((f) => faitesDe(f.id) >= SEANCES_PARRAINAGE) || (!!parrain && faitesDe(id) >= SEANCES_PARRAINAGE);
  };

  const membres: Membre[] = [];
  const evenements: Evenement[] = [];
  for (const u of users) {
    const d = donnees.get(u.id);
    const codes = (utilises ?? [])
      .filter((c) => c.user_id === u.id)
      .map((c) => ({ code: c.code as string, recompenses: recompensesCode.get(c.code as string) ?? [], date: "" }));
    // Tutoriel terminé : avatar offert (cosmétique, déclaré par le profil).
    if (d?.profile?.tutoFait) codes.push({ code: "TUTORIEL", recompenses: [`avatar:${AVATAR_TUTORIEL}`], date: "" });
    if (parrainageReussi(u.id)) codes.push({ code: "PARRAINAGE", recompenses: [`avatar:${AVATAR_PARRAINAGE}`], date: "" });
    const extras = extrasDepuisCodes(codes);
    const progs = programmes.get(u.id) ?? [];
    const stats = computeStats(progs, extras, today);
    const toutAutorise = estAdmin(u);
    const r = membreReel(
      { id: u.id, prenom: (d?.profile?.prenom || (u.user_metadata?.prenom as string) || "Membre").slice(0, 30) },
      { programs: progs, genre: d?.profile?.genre, avatarId: d?.profile?.avatarId, cadreId: d?.profile?.cadreId },
      stats,
      {
        avatar: (id) => toutAutorise || avatarDebloque(id, stats),
        cadre: (id) => toutAutorise || CADRES.some((c) => c.id === id && cadreDebloque(c, stats, extras.cadres)),
      },
      today
    );
    membres.push(r.membre);
    evenements.push(...r.evenements);
  }
  // Personnages calés sur le programme actif du compte connecté.
  const reference = (programmes.get(moi.id) ?? []).find((p) => p.statut === "actif")?.sessions ?? referenceParDefaut(today);
  for (const p of PERSONNAGES) {
    const r = membrePersonnage(p, reference, today);
    membres.push(r.membre);
    evenements.push(...r.evenements);
  }

  const fil = filDesSeances(evenements)
    .sort((a, b) => b.quand.localeCompare(a.quand))
    .slice(0, 80)
    .map((e) => {
    const toutes = [
      ...(reactions ?? []).filter((r) => r.evenement === e.id).map((r) => ({ membreId: r.user_id as string, emoji: r.emoji as string })),
      ...reactionsPersonnages(e),
    ];
    const parEmoji = new Map<string, { emoji: string; qui: string[]; ids: string[]; moi: boolean }>();
    for (const r of toutes) {
      const auteur = membres.find((m) => m.id === r.membreId);
      if (!auteur) continue; // réaction d'un compte qui n'est pas (ou plus) ami
      const x = parEmoji.get(r.emoji) ?? { emoji: r.emoji, qui: [], ids: [], moi: false };
      x.qui.push(auteur.prenom);
      x.ids.push(auteur.id);
      if (r.membreId === moi.id) x.moi = true;
      parEmoji.set(r.emoji, x);
    }
    const echanges = (messages ?? [])
      .filter((x) => x.evenement === e.id)
      .map((x) => ({ id: x.id as string, evenement: e.id, membreId: x.user_id as string, texte: x.texte as string, quand: x.cree_le as string }));
    return { ...e, reactions: [...parEmoji.values()], messages: echanges };
  });

  return NextResponse.json({
    moi: moi.id,
    admin: estAdmin(moi), // modération : peut supprimer tous les messages
    membres: membres.sort((a, b) => Number(a.fictif) - Number(b.fictif) || b.niveau - a.niveau),
    evenements: fil,
    parrainage: {
      code: codeParrainage(moi.id),
      filleuls: filleulsDe(moi.id).map((f) => ({ prenom: membres.find((m) => m.id === f.id)?.prenom ?? "Ami", seances: Math.min(faitesDe(f.id), SEANCES_PARRAINAGE) })),
      objectif: SEANCES_PARRAINAGE,
      recompense: parrainageReussi(moi.id),
    },
  });
}
