import type { SupabaseClient, User } from "@supabase/supabase-js";

// SERVEUR UNIQUEMENT. Comptes visibles dans le Club d'un membre : lui-même,
// ses amis (ajoutés par code) et son parrain / ses filleuls.
export async function visiblesPour(admin: SupabaseClient, moiId: string, tous: User[]): Promise<Set<string>> {
  const { data: liens } = await admin.from("amis").select("ami_id").eq("user_id", moiId);
  const ids = new Set<string>([moiId, ...(liens ?? []).map((l) => l.ami_id as string)]);
  const moi = tous.find((u) => u.id === moiId);
  if (moi?.user_metadata?.parrain) ids.add(moi.user_metadata.parrain as string);
  for (const u of tous) if (u.user_metadata?.parrain === moiId) ids.add(u.id);
  return ids;
}

/** Réaction ou message laissé par un ami réel sous une séance du compte. */
export interface NouveauteClub {
  type: "reaction" | "message";
  evenement: string;
  prenom: string;
  emoji?: string;
  texte?: string;
  quand: string;
}

/**
 * Réactions et messages d'amis réels (personnages exclus : ils ne sont pas
 * stockés) sous les séances du compte, depuis `depuis`. Les amis retirés ou
 * bloqués ne comptent plus.
 */
export async function nouveautesClub(admin: SupabaseClient, moiId: string, depuis: string): Promise<NouveauteClub[]> {
  const motif = `${moiId}:s:%`;
  const [{ data: reactions }, { data: messages }, { data: liste }] = await Promise.all([
    admin.from("reactions").select("evenement, user_id, emoji, cree_le").like("evenement", motif).neq("user_id", moiId).gt("cree_le", depuis),
    admin.from("messages_club").select("evenement, user_id, texte, cree_le").like("evenement", motif).neq("user_id", moiId).gt("cree_le", depuis).limit(50),
    admin.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  const tous = (liste?.users ?? []).filter((u) => !(u.banned_until && new Date(u.banned_until).getTime() > Date.now()));
  const visibles = await visiblesPour(admin, moiId, tous);
  const auteurs = [...new Set([...(reactions ?? []), ...(messages ?? [])].map((x) => x.user_id as string))].filter((id) => visibles.has(id));
  const { data: lignes } = auteurs.length
    ? await admin.from("donnees_utilisateur").select("user_id, donnees->profile->>prenom").in("user_id", auteurs)
    : { data: [] as { user_id: string; prenom: string | null }[] };
  const prenom = (id: string) =>
    ((lignes as { user_id: string; prenom: string | null }[] | null)?.find((l) => l.user_id === id)?.prenom ||
      (tous.find((u) => u.id === id)?.user_metadata?.prenom as string) ||
      "Un ami"
    ).slice(0, 30);
  return [
    ...(reactions ?? []).map((r) => ({ type: "reaction" as const, evenement: r.evenement as string, auteur: r.user_id as string, emoji: r.emoji as string, quand: r.cree_le as string })),
    ...(messages ?? []).map((m) => ({ type: "message" as const, evenement: m.evenement as string, auteur: m.user_id as string, texte: m.texte as string, quand: m.cree_le as string })),
  ]
    .filter((x) => visibles.has(x.auteur))
    .sort((a, b) => b.quand.localeCompare(a.quand))
    .map(({ auteur, ...x }) => ({ ...x, prenom: prenom(auteur) }));
}
