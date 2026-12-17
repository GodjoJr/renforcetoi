import type { Defi, Mission } from "@/lib/defis";
import clsx from "clsx";

export default function DefisSemaine({ defis, mission }: { defis: Defi[]; mission?: Mission | null }) {
  if (defis.length === 0 && !mission) return null;
  return (
    <section className="mt-6">
      {mission && (
        <div className={clsx("mb-4 rounded-2xl p-4 shadow-sm", mission.reussi ? "bg-amber-50" : "bg-white")}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-neutral-700">Mission du mois</h3>
            <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              {mission.medaille.emoji} {mission.reussi ? "Médaille obtenue" : "Médaille à gagner"}
            </span>
          </div>
          <p className="mt-1 text-sm font-medium">
            {mission.emoji} {mission.titre}
          </p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
            <div className={clsx("h-full rounded-full", mission.reussi ? "bg-amber-400" : "bg-violet-400")} style={{ width: `${Math.round((mission.actuel / mission.objectif) * 100)}%` }} />
          </div>
          <p className="mt-1 text-[11px] text-neutral-400">
            {mission.actuel}/{mission.objectif} · récompense : {mission.medaille.titre} (unique, à collectionner)
          </p>
        </div>
      )}
      {defis.length > 0 && <h3 className="mb-2 text-sm font-semibold text-neutral-700">Défis de la semaine</h3>}
      <div className="space-y-2">
        {defis.map((d) => (
          <div key={d.id} className={clsx("rounded-xl p-3 shadow-sm", d.reussi ? "bg-emerald-50" : "bg-white")}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className={clsx("font-medium", d.reussi && "text-emerald-800")}>
                {d.emoji} {d.titre}
              </span>
              <span className={clsx("shrink-0 text-xs font-semibold", d.reussi ? "text-emerald-700" : "text-neutral-400")}>
                {d.reussi ? `Réussi ✓ +${d.xp} XP` : `${Math.min(d.actuel, d.objectif)}/${d.objectif} · +${d.xp} XP`}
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
