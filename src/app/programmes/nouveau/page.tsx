"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { Objectif, Niveau, Intensite } from "@/types";
import { ChevronLeft } from "lucide-react";
import clsx from "clsx";
import { DUREE_MAX_DEFAUT, DUREES_POSSIBLES } from "@/lib/programGenerator";

const JOURS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];

export default function NouveauProgrammePage() {
  const router = useRouter();
  const createProgram = useStore((s) => s.createProgram);

  const [objectif, setObjectif] = useState<Objectif>("10km");
  const [dateCompetition, setDateCompetition] = useState("");
  const [dateDebut, setDateDebut] = useState(new Date().toISOString().slice(0, 10));
  const [niveau, setNiveau] = useState<Niveau>("intermediaire");
  const [vma, setVma] = useState("");
  const [seancesParSemaine, setSeancesParSemaine] = useState(2);
  const [jours, setJours] = useState<number[]>([1, 4]);
  const [intensite, setIntensite] = useState<Intensite>("moderee");
  const [dureeMax, setDureeMax] = useState(DUREE_MAX_DEFAUT);
  const [erreur, setErreur] = useState("");

  function toggleJour(i: number) {
    setJours((prev) => (prev.includes(i) ? prev.filter((j) => j !== i) : [...prev, i].sort()));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!dateCompetition) {
      setErreur("Merci de renseigner une date de compétition.");
      return;
    }
    if (new Date(dateCompetition) <= new Date(dateDebut)) {
      setErreur("La date de compétition doit être après la date de début.");
      return;
    }
    if (jours.length === 0) {
      setErreur("Sélectionne au moins un jour disponible.");
      return;
    }
    const program = createProgram({
      objectif,
      dateCompetition,
      dateDebut,
      niveau,
      vma: vma ? Number(vma) : undefined,
      seancesParSemaine,
      joursDisponibles: jours,
      intensite,
      dureeMaxMinutes: dureeMax,
    });
    router.push(`/planning`);
  }

  return (
    <main className="px-4 pt-6">
      <button onClick={() => router.back()} className="mb-4 flex items-center gap-1 text-sm text-neutral-500">
        <ChevronLeft size={16} /> Retour
      </button>
      <h1 className="mb-1 text-xl font-bold">Nouveau programme</h1>
      <p className="mb-6 text-sm text-neutral-500">Renforcement musculaire adapté à ta préparation course à pied.</p>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="mb-1.5 block text-sm font-medium">Objectif sportif</label>
          <div className="grid grid-cols-4 gap-2">
            {(["5km", "10km", "semi", "marathon"] as Objectif[]).map((o) => (
              <button
                type="button"
                key={o}
                onClick={() => setObjectif(o)}
                className={clsx(
                  "rounded-xl border py-2 text-xs font-semibold",
                  objectif === o ? "border-orange-500 bg-orange-50 text-orange-700" : "border-neutral-200 bg-white text-neutral-600"
                )}
              >
                {o === "5km" ? "5 km" : o === "10km" ? "10 km" : o === "semi" ? "Semi" : "Marathon"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium">Date de début</label>
            <input type="date" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} className="w-full rounded-xl border border-neutral-200 p-2.5 text-sm" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium">Date de compétition</label>
            <input type="date" value={dateCompetition} onChange={(e) => setDateCompetition(e.target.value)} className="w-full rounded-xl border border-neutral-200 p-2.5 text-sm" />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium">Niveau sportif</label>
          <div className="grid grid-cols-3 gap-2">
            {(["debutant", "intermediaire", "avance"] as Niveau[]).map((n) => (
              <button
                type="button"
                key={n}
                onClick={() => setNiveau(n)}
                className={clsx(
                  "rounded-xl border py-2 text-xs font-semibold capitalize",
                  niveau === n ? "border-orange-500 bg-orange-50 text-orange-700" : "border-neutral-200 bg-white text-neutral-600"
                )}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium">VMA (facultatif, en km/h)</label>
          <input
            type="number"
            step="0.1"
            value={vma}
            onChange={(e) => setVma(e.target.value)}
            placeholder="ex: 14.5"
            className="w-full rounded-xl border border-neutral-200 p-2.5 text-sm"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium">Séances de renforcement / semaine</label>
          <div className="flex gap-2">
            {[1, 2, 3, 4].map((n) => (
              <button
                type="button"
                key={n}
                onClick={() => setSeancesParSemaine(n)}
                className={clsx(
                  "h-10 w-10 rounded-full border text-sm font-semibold",
                  seancesParSemaine === n ? "border-orange-500 bg-orange-50 text-orange-700" : "border-neutral-200 bg-white text-neutral-600"
                )}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium">Jours disponibles</label>
          <div className="flex flex-wrap gap-2">
            {JOURS.map((j, i) => (
              <button
                type="button"
                key={j}
                onClick={() => toggleJour(i)}
                className={clsx(
                  "rounded-full border px-3 py-1.5 text-xs font-semibold",
                  jours.includes(i) ? "border-violet-500 bg-violet-50 text-violet-700" : "border-neutral-200 bg-white text-neutral-600"
                )}
              >
                {j}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium">Intensité souhaitée</label>
          <div className="grid grid-cols-3 gap-2">
            {(["legere", "moderee", "intense"] as Intensite[]).map((i) => (
              <button
                type="button"
                key={i}
                onClick={() => setIntensite(i)}
                className={clsx(
                  "rounded-xl border py-2 text-xs font-semibold capitalize",
                  intensite === i ? "border-orange-500 bg-orange-50 text-orange-700" : "border-neutral-200 bg-white text-neutral-600"
                )}
              >
                {i}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium">Durée maximale d&apos;une séance</label>
          <div className="grid grid-cols-6 gap-1.5">
            {DUREES_POSSIBLES.map((d) => (
              <button
                type="button"
                key={d}
                onClick={() => setDureeMax(d)}
                className={clsx(
                  "rounded-xl border py-2 text-xs font-semibold",
                  dureeMax === d ? "border-orange-500 bg-orange-50 text-orange-700" : "border-neutral-200 bg-white text-neutral-600"
                )}
              >
                {d} min
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-neutral-400">Échauffement compris. Les séances sont raccourcies (séries, puis exercices) pour tenir dans ce temps.</p>
        </div>

        {erreur && <p className="text-sm text-red-600">{erreur}</p>}

        <button type="submit" className="w-full rounded-xl bg-orange-500 py-3 text-sm font-semibold text-white shadow-sm">
          Générer le programme
        </button>
      </form>
    </main>
  );
}
