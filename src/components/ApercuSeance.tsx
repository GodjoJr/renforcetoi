"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { Session } from "@/types";
import { getExercise } from "@/lib/exerciseLibrary";
import ExerciseTypeBadge from "@/components/ExerciseTypeBadge";

/** Résume les séries d'un exercice : « 3 × 12 reps · repos 60 s ». */
function resumeSeries(series: Session["exercises"][number]["series"]): string {
  if (series.length === 0) return "";
  const effort = (s: (typeof series)[number]) => (s.repetitions ? `${s.repetitions} reps` : `${s.dureeSecondes} s`);
  const identiques = series.every((s) => effort(s) === effort(series[0]));
  const efforts = identiques ? `${series.length} × ${effort(series[0])}` : series.map(effort).join(" / ");
  const repos = series[0].reposSecondes;
  return repos ? `${efforts} · repos ${repos} s` : efforts;
}

/** Aperçu en lecture seule des exercices de la séance, avant de la commencer. */
export default function ApercuSeance({ session, onFermer }: { session: Session; onFermer: () => void }) {
  // Réf. stable : l'effet ne se relance pas à chaque rendu du parent.
  const fermer = useRef(onFermer);
  fermer.current = onFermer;
  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === "Escape" && fermer.current();
    window.addEventListener("keydown", echap);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", echap);
      document.body.style.overflow = "";
    };
  }, []);

  const totalSeries = session.exercises.reduce((n, e) => n + e.series.length, 0);

  return (
    <div className="fixed inset-0 z-[65] flex items-end justify-center bg-black/55 sm:items-center" onClick={onFermer}>
      <div
        role="dialog"
        aria-label="Aperçu de la séance"
        onClick={(e) => e.stopPropagation()}
        className="pop flex max-h-[85dvh] w-full max-w-md flex-col rounded-t-3xl bg-white sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-neutral-100 p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-orange-600">Aperçu</p>
            <h2 className="font-bold">{session.titre}</h2>
            <p className="text-xs text-neutral-500">
              {session.exercises.length} exercices · {totalSeries} séries · ~{session.dureeEstimeeMinutes} min
            </p>
          </div>
          <button onClick={onFermer} aria-label="Fermer l'aperçu" className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100">
            <X size={18} />
          </button>
        </div>
        <ol className="space-y-2 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {session.exercises.map((se, i) => {
            const ex = getExercise(se.exerciseId);
            if (!ex) return null;
            return (
              <li key={se.id} className="flex gap-3 rounded-2xl bg-neutral-50 p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-100 text-xs font-bold text-orange-700">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-semibold">{ex.nom}</p>
                    <ExerciseTypeBadge type={ex.type} small />
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-neutral-700">{resumeSeries(se.series)}</p>
                  {ex.muscles.length > 0 && <p className="mt-0.5 text-[11px] text-neutral-500">{ex.muscles.join(", ")}</p>}
                  {ex.materiel && <p className="mt-0.5 text-[11px] text-amber-700">Matériel : {ex.materiel === "elastique" ? "élastique" : "chaise"}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
