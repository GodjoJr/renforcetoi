import { create } from "zustand";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DonneesSynchronisees } from "./store";

// Synchronisation des données de l'app avec Supabase (table donnees_utilisateur).
//
// Modèle volontairement simple : l'état complet (profil, programmes, séances)
// est stocké en JSON, une ligne par compte. À chaque ouverture ou retour sur
// l'app, on compare la date de dernière modification locale à celle du
// serveur : la plus récente l'emporte. Les modifications locales sont envoyées
// quelques secondes après avoir été faites.

export type DecisionSync = "appliquer" | "envoyer" | "rien";

/** Que faire, selon la date de dernière modification locale et celle du serveur ? */
export function decider(majLocale: string | null, majServeur: string | null): DecisionSync {
  if (!majServeur) return "envoyer"; // rien sur le serveur : on y dépose l'état local
  if (!majLocale) return "appliquer"; // nouvel appareil / nouveau compte : le serveur fait foi
  if (majServeur > majLocale) return "appliquer";
  if (majLocale > majServeur) return "envoyer";
  return "rien";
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
export type EtatSync = "inactif" | "en_cours" | "ok" | "erreur";
export const useEtatSync = create<{ etat: EtatSync; derniere: string | null; set: (etat: EtatSync) => void }>((set) => ({
  etat: "inactif",
  derniere: null,
  set: (etat) => set(etat === "ok" ? { etat, derniere: new Date().toISOString() } : { etat }),
}));
