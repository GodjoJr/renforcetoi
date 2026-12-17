"use client";
import { Download, ShieldCheck } from "lucide-react";
import { useStore } from "@/lib/store";

/** Confidentialité : consentement aux données de santé (RGPD art. 9) et export des données (portabilité). */
export default function MesDonnees() {
  const consentement = useStore((s) => s.profile.consentementSante);
  const updateProfile = useStore((s) => s.updateProfile);
  const effacerDonneesSante = useStore((s) => s.effacerDonneesSante);

  function basculer(oui: boolean) {
    if (oui) return updateProfile({ consentementSante: true });
    if (confirm("Retirer ton accord ? Tous tes ressentis déjà enregistrés (sommeil, fatigue, courbatures, douleur) seront effacés.")) effacerDonneesSante();
  }

  function exporter() {
    const { profile, programs, programActifId } = useStore.getState();
    const donnees = { application: "RenforceToi", version: process.env.NEXT_PUBLIC_APP_VERSION, exporteLe: new Date().toISOString(), profil: profile, programmes: programs, programmeActif: programActifId };
    const url = URL.createObjectURL(new Blob([JSON.stringify(donnees, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `renforcetoi-mes-donnees-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="mt-6 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
        <ShieldCheck size={16} /> Mes données
      </h2>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>
          Enregistrer mes ressentis
          <span className="block text-xs text-neutral-400">Sommeil, fatigue, courbatures, douleur : données de santé, utilisées pour adapter tes séances.</span>
        </span>
        <input type="checkbox" checked={!!consentement} onChange={(e) => basculer(e.target.checked)} className="h-5 w-5 shrink-0 accent-orange-500" />
      </label>
      <button onClick={exporter} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 py-2.5 text-sm font-medium text-neutral-600">
        <Download size={15} /> Télécharger mes données (JSON)
      </button>
    </section>
  );
}
