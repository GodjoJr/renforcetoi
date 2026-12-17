"use client";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { getSupabaseClient } from "@/lib/supabase/client";

// Évite les problèmes d'hydratation SSR/CSR avec zustand+persist, et
// synchronise le profil local avec le compte Supabase connecté. Si un autre
// compte était utilisé précédemment sur cet appareil, le store repart à zéro
// (voir syncWithAuthUser dans src/lib/store.ts) pour ne jamais mélanger les
// données de deux utilisateurs sur un même appareil.
export default function StoreProvider({ children }: { children: React.ReactNode }) {
  const [storeReady, setStoreReady] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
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
      if (session?.user) {
        const prenomCompte = (session.user.user_metadata as { prenom?: string } | null)?.prenom;
        syncWithAuthUser(session.user.id, prenomCompte);
      } else if (event === "SIGNED_OUT") {
        resetToGuest();
      }
      setAuthChecked(true);
    });

    return () => subscription.subscription.unsubscribe();
  }, [syncWithAuthUser, resetToGuest]);

  if (!storeReady || !authChecked) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-neutral-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
      </div>
    );
  }
  return <>{children}</>;
}
