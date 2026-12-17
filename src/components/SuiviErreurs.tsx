"use client";
import { useEffect } from "react";
import { signalerErreur } from "@/lib/erreurs";

/** Écoute les erreurs JavaScript non gérées et les remonte à l'admin. */
export default function SuiviErreurs() {
  useEffect(() => {
    const surErreur = (e: ErrorEvent) => signalerErreur(e.error ?? e.message, "erreur");
    const surRejet = (e: PromiseRejectionEvent) => signalerErreur(e.reason, "promesse");
    window.addEventListener("error", surErreur);
    window.addEventListener("unhandledrejection", surRejet);
    return () => {
      window.removeEventListener("error", surErreur);
      window.removeEventListener("unhandledrejection", surRejet);
    };
  }, []);
  return null;
}
