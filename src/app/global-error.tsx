"use client";
import { useEffect } from "react";
import { signalerErreur } from "@/lib/erreurs";

// Plantage de toute l'app (y compris la mise en page) : page minimale autonome.
export default function ErreurGlobale({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => signalerErreur(error, "app"), [error]);
  return (
    <html lang="fr">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "4rem 1.5rem" }}>
        <p style={{ fontSize: 48 }}>😵</p>
        <h1 style={{ fontSize: 18 }}>Oups, l&apos;application a rencontré un problème</h1>
        <p style={{ color: "#737373", fontSize: 14 }}>L&apos;erreur a été signalée automatiquement.</p>
        <button onClick={reset} style={{ marginTop: 24, padding: "12px 24px", borderRadius: 12, border: 0, background: "#f97316", color: "#fff", fontWeight: 600 }}>
          Réessayer
        </button>
      </body>
    </html>
  );
}
