"use client";
import { useMemo, useState } from "react";
import { SlidersHorizontal, RotateCcw } from "lucide-react";
import clsx from "clsx";
import { useStore } from "@/lib/store";
import { repartitionDe, type Repartition } from "@/lib/programGenerator";
import { EXERCISE_TYPE_COLORS, EXERCISE_TYPE_LABELS, type ExerciseType, type Session } from "@/types";

const TYPES = Object.keys(EXERCISE_TYPE_LABELS) as ExerciseType[];

const PRESETS: { nom: string; r: Repartition }[] = [
  { nom: "100 % gainage", r: { gainage: 100 } },
  { nom: "Bas du corps", r: { renforcement_bas: 70, gainage: 30 } },
  { nom: "Équilibre", r: { proprioception: 50, gainage: 30, mobilite: 20 } },
  { nom: "Mobilité douce", r: { mobilite: 70, gainage: 30 } },
];

/** Bouton discret + jauges : choisir la part de chaque catégorie dans la séance. */
export default function PersonnaliserSeance({ session }: { session: Session }) {
  const personnaliserSeance = useStore((s) => s.personnaliserSeance);
  const [ouvert, setOuvert] = useState(false);
  const [poids, setPoids] = useState<Repartition>(() => session.repartition ?? repartitionDe(session.exercises));
  const total = useMemo(() => TYPES.reduce((t, k) => t + (poids[k] ?? 0), 0), [poids]);
  const part = (k: ExerciseType) => (total ? Math.round(((poids[k] ?? 0) / total) * 100) : 0);

  if (!ouvert)
    return (
      <button
        onClick={() => setOuvert(true)}
        className="mt-3 flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-600"
      >
        <SlidersHorizontal size={14} /> Personnaliser {session.repartition && <span className="text-orange-600">· modifiée</span>}
      </button>
    );

  return (
    <div className="mt-3 rounded-2xl bg-white p-4 shadow-sm">
      <p className="text-sm font-semibold">Personnaliser la séance</p>
      <p className="mt-0.5 text-xs text-neutral-500">Choisis la part de chaque type de mouvement ; les exercices sont recalculés pour tenir dans la durée prévue.</p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button key={p.nom} onClick={() => setPoids(p.r)} className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-600">
            {p.nom}
          </button>
        ))}
      </div>

      <div className="mt-3 space-y-2.5">
        {TYPES.map((k) => (
          <label key={k} className="block">
            <span className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5">
                <span className={clsx("h-2 w-2 rounded-full", EXERCISE_TYPE_COLORS[k].dot)} /> {EXERCISE_TYPE_LABELS[k]}
              </span>
              <span className="font-semibold tabular-nums">{part(k)} %</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={10}
              value={poids[k] ?? 0}
              onChange={(e) => setPoids({ ...poids, [k]: Number(e.target.value) })}
              className="mt-1 w-full accent-orange-500"
            />
          </label>
        ))}
      </div>

      <p className="mt-3 text-[11px] text-neutral-400">Seule cette séance est modifiée, le reste du programme ne change pas.</p>

      <div className="mt-3 flex gap-2">
        <button
          disabled={total === 0}
          onClick={() => {
            personnaliserSeance(session.id, poids);
            setOuvert(false);
          }}
          className="flex-1 rounded-xl bg-orange-500 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          Appliquer
        </button>
        <button onClick={() => setOuvert(false)} className="rounded-xl border border-neutral-200 px-3 text-sm text-neutral-600">
          Annuler
        </button>
      </div>
      {session.repartition && (
        <button
          onClick={() => {
            personnaliserSeance(session.id, null);
            setOuvert(false);
          }}
          className="mt-2 flex w-full items-center justify-center gap-1 text-xs text-neutral-500"
        >
          <RotateCcw size={12} /> Revenir à la séance prévue
        </button>
      )}
    </div>
  );
}
