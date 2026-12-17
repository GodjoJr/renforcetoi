"use client";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";

// Évite les problèmes d'hydratation SSR/CSR avec zustand+persist :
// on n'affiche l'app qu'une fois le store réhydraté depuis localStorage.
export default function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const unsub = useStore.persist.onFinishHydration(() => setReady(true));
    if (useStore.persist.hasHydrated()) setReady(true);
    return unsub;
  }, []);

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-neutral-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
      </div>
    );
  }
  return <>{children}</>;
}
