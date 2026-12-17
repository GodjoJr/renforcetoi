"use client";
import { useEffect } from "react";
import { useStore, DonneesSynchronisees } from "@/lib/store";
import { getSupabaseClient } from "@/lib/supabase/client";
import { decider, envoyer, lireDistant, useEtatSync } from "@/lib/sync";

const DELAI_ENVOI_MS = 2000;

function extraire(): DonneesSynchronisees {
  const { profile, programs, programActifId } = useStore.getState();
  return { profile, programs, programActifId };
}

/**
 * Synchronise les données du compte connecté avec Supabase :
 *  1. au démarrage et à chaque retour sur l'app, récupère la version du serveur
 *     et garde la plus récente ;
 *  2. ensuite, chaque modification locale est envoyée après un court délai
 *     (regroupe les modifications rapprochées), et renvoyée au retour du réseau.
 */
export default function SyncManager({ userId }: { userId: string }) {
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const etat = useEtatSync.getState().set;
    let pret = false; // on n'envoie rien avant d'avoir comparé avec le serveur
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    let enCours = false;
    let annule = false;
    let applicationDistante = false; // modifications venues du serveur : rien à renvoyer

    async function pousser() {
      const majLocale = useStore.getState().majLocale;
      if (!majLocale) return;
      etat("en_cours");
      try {
        await envoyer(supabase!, userId, extraire(), majLocale);
        etat("ok");
      } catch {
        etat("erreur");
      }
    }

    async function synchroniser() {
      if (enCours || annule) return;
      enCours = true;
      etat("en_cours");
      try {
        const distant = await lireDistant(supabase!, userId);
        if (annule) return;
        const decision = decider(useStore.getState().majLocale, distant?.modifieLe ?? null);
        if (decision === "appliquer" && distant) {
          applicationDistante = true;
          useStore.getState().appliquerDonneesDistantes(distant.donnees, distant.modifieLe);
          applicationDistante = false;
          etat("ok");
        } else if (decision === "envoyer") {
          if (!useStore.getState().majLocale) useStore.getState().marquerModifie();
          await pousser();
        } else etat("ok");
        pret = true;
      } catch {
        etat("erreur");
      } finally {
        enCours = false;
      }
    }

    // Toute modification des données marque l'état local comme plus récent, puis l'envoie.
    const desabonner = useStore.subscribe((state, prev) => {
      if (!pret || applicationDistante) return;
      if (state.profile === prev.profile && state.programs === prev.programs && state.programActifId === prev.programActifId) return;
      if (state.majLocale === prev.majLocale) useStore.getState().marquerModifie();
      clearTimeout(minuterie);
      minuterie = setTimeout(pousser, DELAI_ENVOI_MS);
    });

    const auRetour = () => document.visibilityState === "visible" && synchroniser();
    const auReseau = () => synchroniser();
    // Si l'app passe en arrière-plan avec un envoi en attente, on l'envoie tout de suite.
    const auDepart = () => {
      if (document.visibilityState === "hidden" && minuterie) {
        clearTimeout(minuterie);
        minuterie = undefined;
        pousser();
      }
    };

    synchroniser();
    document.addEventListener("visibilitychange", auRetour);
    document.addEventListener("visibilitychange", auDepart);
    window.addEventListener("online", auReseau);
    return () => {
      annule = true;
      clearTimeout(minuterie);
      desabonner();
      document.removeEventListener("visibilitychange", auRetour);
      document.removeEventListener("visibilitychange", auDepart);
      window.removeEventListener("online", auReseau);
    };
  }, [userId]);

  return null;
}
