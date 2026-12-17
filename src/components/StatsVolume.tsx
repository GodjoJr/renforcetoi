import { ExerciseType, EXERCISE_TYPE_LABELS } from "@/types";
import { VolumeStats, ExerciceVolume, formatDuree, alerteDouleur } from "@/lib/statsVolume";
import clsx from "clsx";

const TYPE_HEX: Record<ExerciseType, string> = {
  renforcement_bas: "#F97316",
  renforcement_haut: "#0EA5E9",
  gainage: "#8B5CF6",
  mobilite: "#10B981",
  pliometrie: "#F43F5E",
  proprioception: "#F59E0B",
};

const fmt = (n: number) => n.toLocaleString("fr-FR");

function Carte({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="mb-6 rounded-xl bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold text-neutral-700">{titre}</h2>
      {children}
    </section>
  );
}

function Vide() {
  return <p className="text-sm text-neutral-400">Complète une première séance pour voir apparaître ces chiffres.</p>;
}

function volumeExercice(e: ExerciceVolume): string {
  return e.repetitions > 0 ? `${fmt(e.repetitions)} répétitions` : `${formatDuree(e.secondes)}`;
}

export function Volume({ v }: { v: VolumeStats }) {
  if (v.series === 0)
    return (
      <Carte titre="Volume">
        <Vide />
      </Carte>
    );
  const tuiles = [
    { valeur: fmt(v.repetitions), label: "répétitions au total" },
    { valeur: formatDuree(v.secondesGainage), label: "de gainage" },
    { valeur: formatDuree(v.minutesEntrainement * 60), label: "d'entraînement (estimé)" },
    { valeur: fmt(v.series), label: "séries réalisées" },
    v.tonnageKg > 0
      ? { valeur: `${fmt(v.tonnageKg)} kg`, label: "soulevés (charge × reps)" }
      : { valeur: fmt(v.seriesChargees), label: "séries avec charge" },
  ];
  return (
    <Carte titre="Volume">
      <div className="grid grid-cols-2 gap-2">
        {tuiles.map((t) => (
          <div key={t.label} className="rounded-lg bg-neutral-50 p-2.5">
            <p className="text-lg font-bold">{t.valeur}</p>
            <p className="text-[11px] text-neutral-500">{t.label}</p>
          </div>
        ))}
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {v.parExercice.slice(0, 5).map((e) => (
          <li key={e.id} className="flex justify-between gap-2">
            <span className="truncate text-neutral-600">{e.nom}</span>
            <span className="shrink-0 font-semibold">{volumeExercice(e)}</span>
          </li>
        ))}
      </ul>
    </Carte>
  );
}

export function RepartitionTypes({ v }: { v: VolumeStats }) {
  const total = v.parType.reduce((a, t) => a + t.series, 0);
  if (!total)
    return (
      <Carte titre="Répartition par type">
        <Vide />
      </Carte>
    );
  let acc = 0;
  const gradient = v.parType
    .map((t) => {
      const debut = (acc / total) * 360;
      acc += t.series;
      return `${TYPE_HEX[t.type]} ${debut}deg ${(acc / total) * 360}deg`;
    })
    .join(", ");
  return (
    <Carte titre="Répartition par type">
      <div className="flex items-center gap-5">
        <div className="relative h-28 w-28 shrink-0 rounded-full" style={{ background: `conic-gradient(${gradient})` }}>
          <div className="absolute inset-5 rounded-full bg-white" />
        </div>
        <ul className="space-y-1 text-xs">
          {v.parType.map((t) => (
            <li key={t.type} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: TYPE_HEX[t.type] }} />
              <span className="text-neutral-600">{EXERCISE_TYPE_LABELS[t.type]}</span>
              <span className="font-semibold">{Math.round((t.series / total) * 100)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </Carte>
  );
}

export function Muscles({ v }: { v: VolumeStats }) {
  const top = v.parMuscle.slice(0, 8);
  const max = top[0]?.series ?? 0;
  return (
    <Carte titre="Muscles les plus travaillés">
      {!max ? (
        <Vide />
      ) : (
        <ul className="space-y-1.5">
          {top.map((m) => (
            <li key={m.muscle} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-2 text-xs">
              <span className="truncate text-neutral-600">{m.muscle}</span>
              <span className="h-2 overflow-hidden rounded-full bg-neutral-100">
                <span className="block h-full rounded-full bg-sky-400" style={{ width: `${(m.series / max) * 100}%` }} />
              </span>
              <span className="text-right font-semibold">{m.series}</span>
            </li>
          ))}
        </ul>
      )}
      {max > 0 && <p className="mt-2 text-[11px] text-neutral-400">En nombre de séries.</p>}
    </Carte>
  );
}

export function Exercices({ v }: { v: VolumeStats }) {
  const top = v.parExercice[0];
  return (
    <Carte titre="Exercices">
      {top ? (
        <p className="text-sm">
          🥇 Le plus pratiqué : <span className="font-semibold">{top.nom}</span>
          <span className="text-neutral-500">
            {" "}
            · {top.seances} séance{top.seances > 1 ? "s" : ""}, {volumeExercice(top)}
          </span>
        </p>
      ) : (
        <Vide />
      )}
      {v.jamaisFaits.length > 0 && (
        <>
          <p className="mt-3 text-xs font-semibold text-neutral-500">Jamais faits ({v.jamaisFaits.length})</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {v.jamaisFaits.map((e) => (
              <span key={e.id} className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] text-neutral-600">
                {e.nom}
              </span>
            ))}
          </div>
        </>
      )}
    </Carte>
  );
}

export function AlerteDouleur({ a }: { a: ReturnType<typeof alerteDouleur> }) {
  if (!a)
    return (
      <Carte titre="Douleur : 4 dernières séances">
        <p className="text-sm text-neutral-400">Il faut au moins 2 séances avec un ressenti pour voir la tendance.</p>
      </Carte>
    );
  const fleche = a.tendance === "hausse" ? "↗ en hausse" : a.tendance === "baisse" ? "↘ en baisse" : "→ stable";
  return (
    <Carte titre="Douleur : 4 dernières séances">
      <div className="flex items-end gap-2">
        {a.valeurs.map((d, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex h-16 w-full items-end rounded bg-neutral-50">
              <div className={clsx("w-full rounded", d >= 4 ? "bg-rose-500" : d >= 3 ? "bg-amber-400" : "bg-emerald-400")} style={{ height: `${(d / 5) * 100}%` }} />
            </div>
            <span className="text-[11px] font-semibold">{d}/5</span>
          </div>
        ))}
      </div>
      <p className={clsx("mt-3 rounded-lg p-2.5 text-xs", a.alerte ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800")}>
        Tendance {fleche}.{" "}
        {a.alerte
          ? "La douleur augmente ou reste élevée : allège les prochaines séances et, si elle persiste, consulte un professionnel de santé."
          : "Rien d'inquiétant, continue d'écouter ton corps."}
      </p>
    </Carte>
  );
}
