"use client";
import { useState } from "react";
import clsx from "clsx";
import { Settings2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { DUREE_MAX_DEFAUT, DUREES_POSSIBLES } from "@/lib/programGenerator";
import type { Intensite, Ponderation, Program } from "@/types";
import ChoixPonderation from "@/components/ChoixPonderation";

const JOURS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const ORDRE_JOURS = [1, 2, 3, 4, 5, 6, 0];
const INTENSITES: [Intensite, string][] = [
  ["legere", "Légère"],
  ["moderee", "Modérée"],
  ["intense", "Intense"],
];

const choix = (actif: boolean) =>
  clsx("rounded-xl border py-2 text-xs font-semibold", actif ? "border-orange-500 bg-orange-50 text-orange-700" : "border-neutral-200 text-neutral-600");

/** Réglages du programme actif : modifient les séances à venir, jamais les passées. */
export default function ReglagesProgramme({ programme, onEnregistre }: { programme: Program; onEnregistre?: () => void }) {
  const modifierProgramme = useStore((s) => s.modifierProgramme);
  const [intensite, setIntensite] = useState(programme.intensite);
  const [seances, setSeances] = useState(programme.seancesParSemaine);
  const [jours, setJours] = useState<number[]>(programme.joursDisponibles);
  const [duree, setDuree] = useState(programme.dureeMaxMinutes ?? DUREE_MAX_DEFAUT);
  const [ponderation, setPonderation] = useState<Ponderation>(programme.ponderation ?? {});
  const [message, setMessage] = useState("");
  const cleNotes = (p?: Ponderation) =>
    Object.entries(p ?? {})
      .filter(([, v]) => v !== 3)
      .sort()
      .join();

  const modifie =
    intensite !== programme.intensite ||
    seances !== programme.seancesParSemaine ||
    duree !== (programme.dureeMaxMinutes ?? DUREE_MAX_DEFAUT) ||
    cleNotes(ponderation) !== cleNotes(programme.ponderation) ||
    [...jours].sort().join() !== [...programme.joursDisponibles].sort().join();
  const erreur = jours.length < seances ? `Choisis au moins ${seances} jours disponibles.` : "";

  function enregistrer() {
    if (erreur) return;
    modifierProgramme(programme.id, { intensite, seancesParSemaine: seances, joursDisponibles: [...jours].sort(), dureeMaxMinutes: duree, ponderation });
    if (onEnregistre) return onEnregistre();
    setMessage("Séances à venir mises à jour. Les séances passées n'ont pas changé.");
    setTimeout(() => setMessage(""), 4000);
  }

  return (
    <div className="mt-3 space-y-4 rounded-xl bg-white p-3 shadow-sm">
      <div>
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <Settings2 size={15} /> Réglages de « {programme.nom} »
        </p>
        <p className="text-xs text-neutral-400">S&apos;appliquent aux séances à venir ; les séances passées ne changent pas.</p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-neutral-600">Intensité</p>
        <div className="grid grid-cols-3 gap-1.5">
          {INTENSITES.map(([i, l]) => (
            <button key={i} onClick={() => setIntensite(i)} className={choix(intensite === i)}>
              {l}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-neutral-600">Séances par semaine</p>
        <div className="grid grid-cols-4 gap-1.5">
          {[1, 2, 3, 4].map((n) => (
            <button key={n} onClick={() => setSeances(n)} className={choix(seances === n)}>
              {n}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-neutral-600">Jours disponibles</p>
        <div className="grid grid-cols-7 gap-1">
          {ORDRE_JOURS.map((i) => (
            <button
              key={i}
              onClick={() => setJours((j) => (j.includes(i) ? j.filter((x) => x !== i) : [...j, i]))}
              className={choix(jours.includes(i))}
            >
              {JOURS[i]}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-neutral-600">Durée maximale des séances</p>
        <div className="grid grid-cols-6 gap-1.5">
          {DUREES_POSSIBLES.map((d) => (
            <button key={d} onClick={() => setDuree(d)} className={choix(duree === d)}>
              {d} min
            </button>
          ))}
        </div>
      </div>

      <ChoixPonderation valeur={ponderation} onChange={setPonderation} />

      {erreur && <p className="text-xs text-rose-600">{erreur}</p>}
      {message && <p className="text-xs text-emerald-700">{message}</p>}
      <button
        onClick={enregistrer}
        disabled={!modifie || !!erreur}
        className="w-full rounded-xl bg-orange-500 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
      >
        Enregistrer les modifications
      </button>
    </div>
  );
}
