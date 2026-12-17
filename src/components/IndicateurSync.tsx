"use client";
import { useEtatSync } from "@/lib/sync";
import { Cloud, CloudOff, RefreshCw } from "lucide-react";

export default function IndicateurSync() {
  const { etat, derniere } = useEtatSync();
  if (etat === "inactif") return null;
  const heure = derniere ? new Date(derniere).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : null;
  return (
    <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-neutral-400">
      {etat === "en_cours" && (
        <>
          <RefreshCw size={12} className="animate-spin" /> Synchronisation…
        </>
      )}
      {etat === "ok" && (
        <>
          <Cloud size={12} /> Données synchronisées{heure ? ` à ${heure}` : ""}
        </>
      )}
      {etat === "hors_ligne" && (
        <>
          <CloudOff size={12} /> Hors ligne : tes modifications seront envoyées au retour du réseau
        </>
      )}
      {etat === "erreur" && (
        <>
          <CloudOff size={12} /> Synchronisation impossible pour l&apos;instant, nouvel essai automatique
        </>
      )}
    </p>
  );
}
