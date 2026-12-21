"use client";
import { useState } from "react";
import clsx from "clsx";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { EXERCISE_TYPE_COLORS, EXERCISE_TYPE_LABELS, type ExerciseType, type Ponderation } from "@/types";
import { PONDERATION_NEUTRE } from "@/lib/programGenerator";

const TYPES = Object.keys(EXERCISE_TYPE_LABELS) as ExerciseType[];

/**
 * « Personnaliser mon programme » : une note de 1 (très peu) à 5 (beaucoup)
 * par catégorie d'exercices. Replié par défaut ; 3 partout = équilibre prévu.
 */
export default function ChoixPonderation({ valeur, onChange }: { valeur: Ponderation; onChange: (p: Ponderation) => void }) {
  const personnalise = TYPES.some((t) => (valeur[t] ?? PONDERATION_NEUTRE) !== PONDERATION_NEUTRE);
  const [ouvert, setOuvert] = useState(personnalise);

  return (
    <div className="rounded-xl border border-neutral-200 bg-white">
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-sm font-semibold"
      >
        <span className="flex items-center gap-1.5">
          <SlidersHorizontal size={15} className="text-orange-600" /> Personnaliser mon programme
          {personnalise && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-700">modifié</span>}
        </span>
        <ChevronDown size={16} className={clsx("text-neutral-400 transition-transform", ouvert && "rotate-180")} />
      </button>
      {ouvert && (
        <div className="space-y-2.5 border-t border-neutral-100 px-3 py-3">
          <p className="text-xs text-neutral-500">Note chaque catégorie de 1 (très peu) à 5 (beaucoup). 3 = l&apos;équilibre prévu pour ton objectif.</p>
          {TYPES.map((t) => {
            const note = valeur[t] ?? PONDERATION_NEUTRE;
            return (
              <div key={t} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium">
                  <span className={clsx("h-2 w-2 shrink-0 rounded-full", EXERCISE_TYPE_COLORS[t].dot)} />
                  {EXERCISE_TYPE_LABELS[t]}
                </span>
                <div role="radiogroup" aria-label={EXERCISE_TYPE_LABELS[t]} className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={note === n}
                      aria-label={`${EXERCISE_TYPE_LABELS[t]} : ${n} sur 5`}
                      onClick={() => onChange({ ...valeur, [t]: n })}
                      className={clsx(
                        "h-7 w-7 rounded-lg border text-xs font-semibold",
                        note === n
                          ? "border-orange-500 bg-orange-500 text-white"
                          : n <= note
                            ? "border-orange-200 bg-orange-50 text-orange-700"
                            : "border-neutral-200 text-neutral-500"
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {personnalise && (
            <button type="button" onClick={() => onChange({})} className="text-xs text-neutral-500 underline">
              Revenir à l&apos;équilibre prévu
            </button>
          )}
        </div>
      )}
    </div>
  );
}
