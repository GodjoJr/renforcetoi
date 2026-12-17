import { Defi } from "@/lib/gamification";
import clsx from "clsx";

export default function DefisSemaine({ defis }: { defis: Defi[] }) {
  if (defis.length === 0) return null;
  return (
    <section className="mt-6">
      <h3 className="mb-2 text-sm font-semibold text-neutral-700">Défis de la semaine</h3>
      <div className="space-y-2">
        {defis.map((d) => (
          <div key={d.id} className={clsx("rounded-xl p-3 shadow-sm", d.reussi ? "bg-emerald-50" : "bg-white")}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className={clsx("font-medium", d.reussi && "text-emerald-800")}>
                {d.emoji} {d.titre}
              </span>
              <span className={clsx("shrink-0 text-xs font-semibold", d.reussi ? "text-emerald-700" : "text-neutral-400")}>
                {d.reussi ? "Réussi ✓" : `${Math.min(d.actuel, d.objectif)}/${d.objectif}`}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
              <div
                className={clsx("h-full rounded-full", d.reussi ? "bg-emerald-500" : "bg-sky-400")}
                style={{ width: `${Math.round((Math.min(d.actuel, d.objectif) / d.objectif) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
