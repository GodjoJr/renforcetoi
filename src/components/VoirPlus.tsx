"use client";
import { useState } from "react";

/**
 * Pagination simple : affiche les `pas` premiers éléments, puis « Voir plus ».
 * Garde le DOM léger sur les longues listes (historique, fil d'activité…).
 */
export function useVoirPlus<T>(items: T[], pas = 10) {
  const [n, setN] = useState(pas);
  const visibles = items.slice(0, n);
  const reste = items.length - visibles.length;
  const bouton =
    reste > 0 ? (
      <button
        type="button"
        onClick={() => setN((x) => x + pas)}
        className="mt-3 w-full rounded-xl border border-neutral-200 bg-white py-2.5 text-sm font-semibold text-neutral-600"
      >
        Voir plus ({reste} restant{reste > 1 ? "s" : ""})
      </button>
    ) : null;
  return { visibles, bouton };
}
