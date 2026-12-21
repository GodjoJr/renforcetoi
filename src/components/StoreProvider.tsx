"use client";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { usePathname } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase/client";
import { naviguerEnRechargeant } from "@/lib/navigation";
import SyncManager from "@/components/SyncManager";
import { prechargerModules } from "@/lib/modulesDifferes";
import { useMessagesAdmin } from "@/lib/etatAdmin";
import { CLE_CLUB_VU, clubVuLe, useNouveautesClub } from "@/lib/etatClub";
import { majHeurePush } from "@/lib/push";

// Pages accessibles sans être connecté (le reste redirige vers /login).
const PAGES_PUBLIQUES = ["/login", "/reinitialiser", "/mentions-legales"];

// Évite les problèmes d'hydratation SSR/CSR avec zustand+persist, et
// synchronise le profil local avec le compte Supabase connecté. Si un autre
// compte était utilisé précédemment sur cet appareil, le store repart à zéro
// (voir syncWithAuthUser dans src/lib/store.ts) pour ne jamais mélanger les
// données de deux utilisateurs sur un même appareil.
//
// Garde côté client : le proxy serveur protège les pages, mais une app déjà
// chargée (ou rouverte depuis l'écran d'accueil) peut changer de page sans
// repasser par le serveur. Sans session, on renvoie donc vers /login.
export default function StoreProvider({ children }: { children: React.ReactNode }) {
  const [storeReady, setStoreReady] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [connecte, setConnecte] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const pathname = usePathname();
  const pagePublique = PAGES_PUBLIQUES.some((p) => pathname === p || pathname.startsWith(p + "/"));
  const syncWithAuthUser = useStore((s) => s.syncWithAuthUser);
  const resetToGuest = useStore((s) => s.resetToGuest);

  useEffect(() => {
    const unsub = useStore.persist.onFinishHydration(() => setStoreReady(true));
    if (useStore.persist.hasHydrated()) setStoreReady(true);
    return unsub;
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      // Supabase non configuré (développement local sans backend) : pas d'auth à vérifier.
      setAuthChecked(true);
      return;
    }

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      setConnecte(!!session?.user);
      setUserId(session?.user?.id ?? null);
      if (session?.user) {
        const prenomCompte = (session.user.user_metadata as { prenom?: string } | null)?.prenom;
        syncWithAuthUser(session.user.id, prenomCompte);
      } else if (event === "SIGNED_OUT") {
        resetToGuest();
        // Données d'autres personnes (Club) mises en cache : effacées de l'appareil.
        localStorage.removeItem("renforcetoi-club");
        localStorage.removeItem(CLE_CLUB_VU);
        useMessagesAdmin.getState().set(0);
        useNouveautesClub.getState().set(0);
      }
      setAuthChecked(true);
    });

    return () => subscription.subscription.unsubscribe();
  }, [syncWithAuthUser, resetToGuest]);

  // Compte bloqué par un admin : vérifié au démarrage et à chaque retour au
  // premier plan (le jeton local resterait sinon valide jusqu'à une heure).
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !connecte || !authChecked) return;
    const verifier = async () => {
      try {
        const res = await fetch(`/api/compte/statut?clubVu=${encodeURIComponent(clubVuLe())}`, { cache: "no-store" });
        if (!res.ok) return;
        const { bloque, messages, club } = await res.json();
        useMessagesAdmin.getState().set(messages ?? 0);
        // Sur la page Club, les nouveautés sont affichées directement : pas de pastille.
        if (!window.location.pathname.startsWith("/club")) useNouveautesClub.getState().set(club ?? 0);
        if (bloque) {
          await supabase.auth.signOut({ scope: "local" });
          naviguerEnRechargeant("/login?bloque=1");
        }
      } catch {
        // hors ligne : on réessaiera au prochain retour au premier plan
      }
    };
    verifier();
    const onVisible = () => document.visibilityState === "visible" && verifier();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [connecte, authChecked]);

  // Une fois connecté, demande au service worker de pré-charger toutes les pages
  // de l'app (et leurs fichiers) pour qu'elle fonctionne ensuite hors ligne.
  useEffect(() => {
    if (!userId || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.ready.then((r) => r.active?.postMessage("precharger")).catch(() => {});
    // Modules chargés à la demande (graphiques, bilan…) : téléchargés maintenant pour être en cache.
    prechargerModules();
  }, [userId]);

  // Heure de rappel modifiée (ici ou sur un autre appareil via la synchro) : mise à jour de l'abonnement push.
  const heureRappel = useStore((s) => s.profile.heureRappel);
  useEffect(() => {
    if (userId) majHeurePush(heureRappel);
  }, [userId, heureRappel]);

  const redirection = authChecked && !connecte && !pagePublique;
  useEffect(() => {
    if (redirection) naviguerEnRechargeant(`/login?next=${encodeURIComponent(pathname)}`);
  }, [redirection, pathname]);

  if (!storeReady || !authChecked || redirection) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-neutral-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
      </div>
    );
  }
  return (
    <>
      {userId && <SyncManager userId={userId} />}
      {children}
    </>
  );
}
