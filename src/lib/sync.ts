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
// sont propagées grâce à `suppressions`.

const plusRecent = <T extends { maj?: string }>(local: T, distant: T, preferDistant: boolean): T => {
  const l = local.maj ?? "";
  const d = distant.maj ?? "";
  if (l === d) return preferDistant ? distant : local;
  return d > l ? distant : local;
};

function fusionnerSeances(local: Session[], distant: Session[], preferDistant: boolean): Session[] {
  const parId = new Map(local.map((s) => [s.id, s]));
  for (const d of distant) {
    const l = parId.get(d.id);
    parId.set(d.id, l ? plusRecent(l, d, preferDistant) : d);
  }
  return [...parId.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Fusionne l'état local et celui du serveur.
 * `preferDistant` : en cas d'égalité (données sans date de modification), le
 * serveur l'emporte — pour un appareil qui n'a encore rien en propre.
 */
export function fusionner(local: DonneesSynchronisees, distant: DonneesSynchronisees, preferDistant = false): DonneesSynchronisees {
  const suppressions: Record<string, string> = { ...(distant.suppressions ?? {}) };
  for (const [id, le] of Object.entries(local.suppressions ?? {})) if (!suppressions[id] || le > suppressions[id]) suppressions[id] = le;

  const programmes = new Map<string, Program>();
  for (const p of local.programs ?? []) programmes.set(p.id, p);
  for (const d of distant.programs ?? []) {
    const l = programmes.get(d.id);
    if (!l) programmes.set(d.id, d);
    else programmes.set(d.id, { ...plusRecent(l, d, preferDistant), sessions: fusionnerSeances(l.sessions, d.sessions, preferDistant) });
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
  const profile = plusRecent(local.profile, distant.profile, preferDistant);
  const codes = new Map<string, CodeActive>();
  for (const c of [...(distant.profile.codesActives ?? []), ...(local.profile.codesActives ?? [])]) codes.set(c.code, c);

  return {
    profile: codes.size ? { ...profile, codesActives: [...codes.values()] } : profile,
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
