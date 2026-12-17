"use client";
import { use, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { getExercise } from "@/lib/exerciseLibrary";
import ExerciseTypeBadge from "@/components/ExerciseTypeBadge";
import { formatDateLong } from "@/lib/utils";
import { FeedbackAvant, FeedbackApres, RessentiPerformance } from "@/types";
import { ChevronLeft, Clock, Play, CalendarClock } from "lucide-react";
import clsx from "clsx";

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="mb-4">
      <div className="mb-1 flex justify-between text-sm">
        <span>{label}</span>
        <span className="font-semibold">{value}/5</span>
      </div>
      <input type="range" min={1} max={5} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-orange-500" />
    </div>
  );
}

export default function SeanceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { programs, saveFeedbackAvant, completeSession, moveSession } = useStore();

  const session = useMemo(() => programs.flatMap((p) => p.sessions).find((s) => s.id === id), [programs, id]);

  const [etape, setEtape] = useState<"avant" | "en_cours" | "apres">(session?.feedbackAvant ? "en_cours" : "avant");
  const [avant, setAvant] = useState<FeedbackAvant>({ fatigue: 5, sommeil: 5, motivation: 5, courbatures: 5 });
  const [apres, setApres] = useState<FeedbackApres>({ difficulte: 3, satisfaction: 3, douleur: 1, performance: "comme_prevu" });
  const [nouvelleDate, setNouvelleDate] = useState(session?.date ?? "");
  const [afficherDeplacement, setAfficherDeplacement] = useState(false);

  if (!session) {
    return (
      <main className="px-4 pt-6">
        <p>Séance introuvable.</p>
      </main>
    );
  }

  const dejaFaite = session.status === "faite";

  function demarrer() {
    saveFeedbackAvant(session!.id, avant);
    setEtape("en_cours");
  }

  function terminer() {
    completeSession(session!.id, apres);
    router.push("/entrainement");
  }

  function confirmerDeplacement() {
    if (nouvelleDate) {
      moveSession(session!.id, nouvelleDate);
      setAfficherDeplacement(false);
    }
  }

  return (
    <main className="px-4 pt-6">
      <button onClick={() => router.back()} className="mb-4 flex items-center gap-1 text-sm text-neutral-500">
        <ChevronLeft size={16} /> Retour
      </button>

      <p className="text-xs font-medium capitalize text-neutral-500">{formatDateLong(session.date)}</p>
      <h1 className="mt-0.5 text-xl font-bold">{session.titre}</h1>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {session.typesPrincipaux.map((t) => (
          <ExerciseTypeBadge key={t} type={t} />
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1 text-xs text-neutral-500">
        <Clock size={14} /> {session.dureeEstimeeMinutes} min estimées
      </div>

      {!dejaFaite && (
        <button
          onClick={() => setAfficherDeplacement((v) => !v)}
          className="mt-3 flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-600"
        >
          <CalendarClock size={14} /> Déplacer cette séance
        </button>
      )}
      {afficherDeplacement && (
        <div className="mt-2 flex items-center gap-2">
          <input type="date" value={nouvelleDate} onChange={(e) => setNouvelleDate(e.target.value)} className="rounded-xl border border-neutral-200 p-2 text-sm" />
          <button onClick={confirmerDeplacement} className="rounded-xl bg-neutral-800 px-3 py-2 text-xs font-semibold text-white">
            Confirmer
          </button>
        </div>
      )}

      {dejaFaite ? (
        <section className="mt-6 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">
          Séance complétée ✅
          {session.feedbackApres && (
            <p className="mt-1 text-emerald-700">
              Difficulté ressentie : {session.feedbackApres.difficulte}/5 · Douleur : {session.feedbackApres.douleur}/5
            </p>
          )}
        </section>
      ) : etape === "avant" ? (
        <section className="mt-6">
          <h2 className="mb-3 font-semibold">Avant la séance, comment te sens-tu ?</h2>
          <Slider label="Fatigue" value={avant.fatigue} onChange={(v) => setAvant({ ...avant, fatigue: v })} />
          <Slider label="Qualité du sommeil" value={avant.sommeil} onChange={(v) => setAvant({ ...avant, sommeil: v })} />
          <Slider label="Motivation" value={avant.motivation} onChange={(v) => setAvant({ ...avant, motivation: v })} />
          <Slider label="Courbatures" value={avant.courbatures} onChange={(v) => setAvant({ ...avant, courbatures: v })} />
          <button onClick={demarrer} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 text-sm font-semibold text-white">
            <Play size={16} /> Démarrer la séance
          </button>
        </section>
      ) : etape === "en_cours" ? (
        <section className="mt-6 space-y-4">
          {session.exercises.map((se, i) => {
            const ex = getExercise(se.exerciseId);
            if (!ex) return null;
            return (
              <div key={se.id} className="rounded-2xl border border-neutral-200 bg-white p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium text-neutral-400">Exercice {i + 1}</p>
                    <h3 className="font-semibold">{ex.nom}</h3>
                  </div>
                  <ExerciseTypeBadge type={ex.type} small />
                </div>
                <p className="mt-1 text-sm text-neutral-600">{ex.description}</p>
                {ex.conseils && <p className="mt-1 text-xs italic text-neutral-400">💡 {ex.conseils}</p>}
                {ex.videoUrl && (
                  <a href={ex.videoUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-medium text-sky-600 underline">
                    Voir une vidéo explicative
                  </a>
                )}
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-neutral-400">
                        <th className="pb-1">Série</th>
                        <th className="pb-1">Répétitions / Durée</th>
                        <th className="pb-1">Charge</th>
                        <th className="pb-1">Repos</th>
                      </tr>
                    </thead>
                    <tbody>
                      {se.series.map((set, idx) => (
                        <tr key={set.id} className="border-t border-neutral-100">
                          <td className="py-1.5">{idx + 1}</td>
                          <td className="py-1.5">{set.repetitions ? `${set.repetitions} reps` : `${set.dureeSecondes}s`}</td>
                          <td className="py-1.5">{set.charge ?? "-"}</td>
                          <td className="py-1.5">{set.reposSecondes}s</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {se.notes && <p className="mt-2 text-xs text-amber-600">{se.notes}</p>}
              </div>
            );
          })}
          <button onClick={() => setEtape("apres")} className="w-full rounded-xl bg-neutral-800 py-3 text-sm font-semibold text-white">
            J&apos;ai terminé la séance
          </button>
        </section>
      ) : (
        <section className="mt-6">
          <h2 className="mb-3 font-semibold">Comment s&apos;est passée la séance ?</h2>
          <Slider label="Difficulté ressentie" value={apres.difficulte} onChange={(v) => setApres({ ...apres, difficulte: v })} />
          <Slider label="Satisfaction" value={apres.satisfaction} onChange={(v) => setApres({ ...apres, satisfaction: v })} />
          <Slider label="Douleur / gêne" value={apres.douleur} onChange={(v) => setApres({ ...apres, douleur: v })} />
          <div className="mb-4">
            <p className="mb-1.5 text-sm">Performance par rapport à ce que tu attendais</p>
            <div className="grid grid-cols-3 gap-2">
              {(["en_dessous", "comme_prevu", "au_dessus"] as RessentiPerformance[]).map((p) => (
                <button
                  key={p}
                  onClick={() => setApres({ ...apres, performance: p })}
                  className={clsx(
                    "rounded-xl border py-2 text-xs font-semibold",
                    apres.performance === p ? "border-orange-500 bg-orange-50 text-orange-700" : "border-neutral-200 bg-white text-neutral-600"
                  )}
                >
                  {p === "en_dessous" ? "En dessous" : p === "comme_prevu" ? "Comme prévu" : "Au dessus"}
                </button>
              ))}
            </div>
          </div>
          <textarea
            placeholder="Un commentaire sur la séance ? (facultatif)"
            value={apres.commentaire ?? ""}
            onChange={(e) => setApres({ ...apres, commentaire: e.target.value })}
            className="mb-4 w-full rounded-xl border border-neutral-200 p-2.5 text-sm"
            rows={3}
          />
          <button onClick={terminer} className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white">
            Valider la séance
          </button>
        </section>
      )}
    </main>
  );
}
