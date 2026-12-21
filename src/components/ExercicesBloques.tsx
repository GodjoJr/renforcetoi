"use client";
import { ChevronDown } from "lucide-react";
import { useStore } from "@/lib/store";
import { getExercise } from "@/lib/exerciseLibrary";

/** Profil : exercices bloqués en fin de séance, avec la possibilité de les réactiver. */
export default function ExercicesBloques() {
  const bloques = useStore((s) => s.profile.exercicesBloques) ?? [];
  const debloquer = useStore((s) => s.debloquerExercice);

  return (
    <details data-visite="exercices-bloques" className="group rounded-2xl border border-neutral-200 px-4 py-2.5">
      <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-neutral-500">
        <span>🚫 Exercices bloqués ({bloques.length})</span>
        <ChevronDown size={14} className="transition-transform group-open:rotate-180" />
      </summary>
      {bloques.length === 0 ? (
        <p className="mt-2 text-xs text-neutral-500">Aucun. En fin de séance, tu peux choisir les exercices que tu ne veux plus revoir.</p>
      ) : (
        <>
          <p className="mt-2 mb-2 text-xs text-neutral-500">
            Ils ne sont plus proposés dans tes séances. Une fois réactivé, un exercice pourra revenir dans les prochains programmes ou séances
            personnalisées.
          </p>
          <ul className="space-y-1.5">
            {bloques.map((id) => (
              <li key={id} className="flex items-center justify-between gap-2 rounded-xl bg-neutral-50 px-3 py-2 text-sm">
                <span>{getExercise(id)?.nom ?? id}</span>
                <button onClick={() => debloquer(id)} className="shrink-0 text-xs font-semibold text-orange-600">
                  Réactiver
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}
