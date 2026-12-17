"use client";
import { useEffect } from "react";
import { signalerErreur } from "@/lib/erreurs";

// Plantage d'une page : message clair, erreur remontée à l'admin, bouton pour réessayer.
export default function Erreur({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => signalerErreur(error, "page"), [error]);
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
      <p className="text-5xl">😵</p>
      <h1 className="mt-4 text-lg font-bold">Oups, un problème est survenu</h1>
      <p className="mt-1 text-sm text-neutral-500">L&apos;erreur a été signalée automatiquement. Tes données sont intactes.</p>
      <button onClick={reset} className="mt-6 rounded-xl bg-orange-500 px-6 py-3 text-sm font-semibold text-white">
        Réessayer
      </button>
      <a href="/" className="mt-3 text-sm text-neutral-500 underline">
        Revenir à l&apos;accueil
      </a>
    </main>
  );
}
