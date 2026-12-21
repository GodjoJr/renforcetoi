import { create } from "zustand";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DonneesSynchronisees } from "./store";
import type { CodeActive, Program, Session } from "@/types";

// Synchronisation des données de l'app avec Supabase (table donnees_utilisateur).
//
// L'état complet (profil, programmes, séances) est stocké en JSON, une ligne
// par compte. À chaque ouverture, retour sur l'app ou retour du réseau, la
// version locale et celle du serveur sont FUSIONNÉES élément par élément :
// pour chaque séance, chaque programme et le profil, la version modifiée le
// plus récemment l'emporte (champ `maj`). Deux appareils qui modifient des
// séances différentes ne s'écrasent donc plus. Les suppressions de programmes
// et de séances (séances à venir recalculées) sont propagées grâce à `suppressions`.

// En cas d'égalité (données d'avant l'horodatage, sans `maj`), le choix doit
// être le même sur tous les appareils, sinon chacun garde sa version et ils ne
// convergent jamais : on prend la version la plus « avancée » (séance faite
// plutôt qu'à venir…), puis celle du serveur.
const plusRecent = <T extends { maj?: string }>(local: T, distant: T, rang: (x: T) => number = () => 0): T => {
  const l = local.maj ?? "";
  const d = distant.maj ?? "";
  if (l !== d) return d > l ? distant : local;
  return rang(local) > rang(distant) ? local : distant;
};

const RANG_STATUT: Record<Session["status"], number> = { faite: 3, manquee: 2, deplacee: 1, a_venir: 0 };
const rangSeance = (s: Session) =>
  RANG_STATUT[s.status] * 10 + (s.feedbackAvant ? 2 : 0) + (s.feedbackApres ? 2 : 0) + (s.dateRealisation ? 1 : 0);

function fusionnerSeances(local: Session[], distant: Session[], suppressions: Record<string, string>): Session[] {
  const parId = new Map(local.map((s) => [s.id, s]));
  for (const d of distant) {
    const l = parId.get(d.id);
    parId.set(d.id, l ? plusRecent(l, d, rangSeance) : d);
  }
  // Une séance supprimée après sa dernière modification ne revient pas.
  return [...parId.values()].filter((s) => !(suppressions[s.id] && (s.maj ?? "") <= suppressions[s.id])).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Réparation des comptes touchés avant la propagation des suppressions : des
 * séances remplacées lors d'un changement de réglages sont revenues du serveur
 * à côté des nouvelles. Pour deux séances pas encore commencées le même jour,
 * on retire la plus ancienne si elle est « à venir » face à une autre « à venir »
 * plus récente, ou « déplacée » face à une « à venir » recréée après elle.
 * Un déplacement volontaire sur un jour déjà pris (déplacée plus récente) est conservé.
 */
export function seancesEnDoublon(sessions: Session[]): string[] {
  const enAttente = sessions.filter((s) => (s.status === "a_venir" || s.status === "deplacee") && !s.feedbackAvant && s.maj);
  const retirees: string[] = [];
  for (const s of enAttente) {
    const plusRecente = enAttente.some((x) => x !== s && x.date === s.date && x.status === "a_venir" && x.maj! > s.maj!);
    if (plusRecente) retirees.push(s.id);
  }
  return retirees;
}

/** Fusionne l'état local et celui du serveur (même résultat quel que soit l'appareil). */
export function fusionner(local: DonneesSynchronisees, distant: DonneesSynchronisees): DonneesSynchronisees {
  const suppressions: Record<string, string> = { ...(distant.suppressions ?? {}) };
  for (const [id, le] of Object.entries(local.suppressions ?? {})) if (!suppressions[id] || le > suppressions[id]) suppressions[id] = le;

  const programmes = new Map<string, Program>();
  for (const p of local.programs ?? []) programmes.set(p.id, p);
  for (const d of distant.programs ?? []) {
    const l = programmes.get(d.id);
    if (!l) programmes.set(d.id, d);
    else programmes.set(d.id, { ...plusRecent(l, d), sessions: fusionnerSeances(l.sessions, d.sessions, suppressions) });
  }
  // Doublons laissés par l'ancien bug : retirés et notés comme supprimés.
  const maintenant = new Date().toISOString();
  for (const [id, p] of programmes) {
    const doublons = seancesEnDoublon(p.sessions);
    if (doublons.length === 0) continue;
    for (const sid of doublons) suppressions[sid] = maintenant;
    programmes.set(id, { ...p, sessions: p.sessions.filter((x) => !doublons.includes(x.id)) });
  }

  // Un programme supprimé après sa dernière modification disparaît partout.
  for (const [id, le] of Object.entries(suppressions)) {
    const p = programmes.get(id);
    if (p && (p.maj ?? "") <= le) programmes.delete(id);
  }

  // Un seul programme actif : le plus récemment modifié.
  let programs = [...programmes.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const actifs = programs.filter((p) => p.statut === "actif").sort((a, b) => (b.maj ?? "").localeCompare(a.maj ?? ""));
  if (actifs.length > 1) programs = programs.map((p) => (p.statut === "actif" && p.id !== actifs[0].id ? { ...p, statut: "archive" as const } : p));

  // Profil : le plus récent, mais les codes utilisés des deux côtés sont tous conservés.
  const profile = plusRecent(local.profile, distant.profile);
  const codes = new Map<string, CodeActive>();
  for (const c of [...(distant.profile.codesActives ?? []), ...(local.profile.codesActives ?? [])]) codes.set(c.code, c);

  // Compagnon : les objets achetés sur l'un ou l'autre appareil sont tous conservés.
  const compagnon = profile.compagnon && {
    ...profile.compagnon,
    possedes: [...new Set([...(local.profile.compagnon?.possedes ?? []), ...(distant.profile.compagnon?.possedes ?? [])])],
    changements: Math.max(local.profile.compagnon?.changements ?? 0, distant.profile.compagnon?.changements ?? 0),
  };
  return {
    profile: { ...(codes.size ? { ...profile, codesActives: [...codes.values()] } : profile), ...(compagnon ? { compagnon } : {}) },
    programs,
    programActifId: actifs[0]?.id ?? null,
    suppressions,
  };
}

/** Deux états identiques ? (évite des écritures ou envois inutiles) */
export function identiques(a: DonneesSynchronisees, b: DonneesSynchronisees): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export async function lireDistant(
  supabase: SupabaseClient,
  userId: string
): Promise<{ donnees: DonneesSynchronisees; modifieLe: string } | null> {
  const { data, error } = await supabase.from("donnees_utilisateur").select("donnees, modifie_le").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data ? { donnees: data.donnees as DonneesSynchronisees, modifieLe: new Date(data.modifie_le).toISOString() } : null;
}

export async function envoyer(supabase: SupabaseClient, userId: string, donnees: DonneesSynchronisees, modifieLe: string) {
  const { error } = await supabase.from("donnees_utilisateur").upsert({ user_id: userId, donnees, modifie_le: modifieLe });
  if (error) throw error;
}

// État affiché dans le profil.
export type EtatSync = "inactif" | "en_cours" | "ok" | "erreur" | "hors_ligne";
export const useEtatSync = create<{ etat: EtatSync; derniere: string | null; set: (etat: EtatSync) => void }>((set) => ({
  etat: "inactif",
  derniere: null,
  set: (etat) => set(etat === "ok" ? { etat, derniere: new Date().toISOString() } : { etat }),
}));
