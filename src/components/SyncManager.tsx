"use client";
import { useEffect } from "react";
import { useStore, DonneesSynchronisees } from "@/lib/store";
import { getSupabaseClient } from "@/lib/supabase/client";
import { envoyer, fusionner, identiques, lireDistant, useEtatSync } from "@/lib/sync";

const DELAI_ENVOI_MS = 2000;

function extraire(): DonneesSynchronisees {
  const { profile, programs, programActifId, suppressions } = useStore.getState();
  return { profile, programs, programActifId, suppressions };
}

/**
 * Synchronise les données du compte connecté avec Supabase.
 * À chaque passage : lecture du serveur, fusion élément par élément avec l'état
 * local (voir fusionner), puis mise à jour de chaque côté si nécessaire.
 * Déclenché au démarrage, au retour sur l'app, au retour du réseau, et ~2 s
 * après chaque modification locale. Hors ligne, les modifications restent sur
 * l'appareil et partent au retour du réseau.
 */
export default function SyncManager({ userId }: { userId: string }) {
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const etat = useEtatSync.getState().set;
    let pret = false; // pas d'horodatage avant la première fusion avec le serveur
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    let enCours = false;
    let relancer = false;
    let annule = false;
    let ecritureInterne = false; // modifications faites par la synchro elle-même

    async function synchroniser() {
      if (annule) return;
      if (enCours) {
        relancer = true;
        return;
      }
      if (!navigator.onLine) {
        etat("hors_ligne");
        return;
      }
      enCours = true;
      etat("en_cours");
      try {
        const distant = await lireDistant(supabase!, userId);
        if (annule) return;
        const local = extraire();
        const nouvelAppareil = !useStore.getState().majLocale;
        const fusion = distant ? fusionner(local, distant.donnees) : local;
        const maintenant = new Date().toISOString();
        if (!identiques(fusion, local)) {
          ecritureInterne = true;
          useStore.getState().appliquerDonneesDistantes(fusion, maintenant);
          ecritureInterne = false;
        } else if (nouvelAppareil) useStore.getState().marquerModifie();
        if (!distant || !identiques(fusion, distant.donnees)) await envoyer(supabase!, userId, fusion, maintenant);
        pret = true;
        etat("ok");
      } catch {
        etat(navigator.onLine ? "erreur" : "hors_ligne");
      } finally {
        enCours = false;
        if (relancer) {
          relancer = false;
          synchroniser();
        }
      }
    }

    // Toute modification locale est horodatée (profil, programme, séance) puis synchronisée.
    const desabonner = useStore.subscribe((state, prev) => {
      if (ecritureInterne) return;
      if (state.profile === prev.profile && state.programs === prev.programs && state.programActifId === prev.programActifId) return;
      ecritureInterne = true;
      useStore.getState().horodaterChangements(prev);
      useStore.getState().marquerModifie();
      ecritureInterne = false;
      clearTimeout(minuterie);
      // Avant la première synchro réussie (démarrage hors ligne…), la modification
      // est horodatée quand même : elle partira au prochain passage.
      if (pret) minuterie = setTimeout(synchroniser, DELAI_ENVOI_MS);
      else minuterie = setTimeout(synchroniser, DELAI_ENVOI_MS * 5);
    });

    const auRetour = () => {
      if (document.visibilityState === "visible") synchroniser();
      else if (minuterie) {
        // L'app passe en arrière-plan avec un envoi en attente : on l'envoie tout de suite.
        clearTimeout(minuterie);
        minuterie = undefined;
        synchroniser();
      }
    };
    const enLigne = () => synchroniser();
    const horsLigne = () => etat("hors_ligne");

    synchroniser();
    document.addEventListener("visibilitychange", auRetour);
    window.addEventListener("online", enLigne);
    window.addEventListener("offline", horsLigne);
    return () => {
      annule = true;
      clearTimeout(minuterie);
      desabonner();
      document.removeEventListener("visibilitychange", auRetour);
      window.removeEventListener("online", enLigne);
      window.removeEventListener("offline", horsLigne);
    };
  }, [userId]);

  return null;
}
