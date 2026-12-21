"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { useShallow } from "zustand/react/shallow";
import { getExercise } from "@/lib/exerciseLibrary";
import ExerciseTypeBadge from "@/components/ExerciseTypeBadge";
import { formatDateLong } from "@/lib/utils";
import { FeedbackAvant, FeedbackApres, RessentiPerformance } from "@/types";
import { ChevronLeft, Clock, Play, CalendarClock, Check, Maximize2, ListChecks } from "lucide-react";
import ApercuSeance from "@/components/ApercuSeance";
import { useMinuteur, BarreMinuteur } from "@/components/Minuteur";
import PersonnaliserSeance from "@/components/PersonnaliserSeance";
import dynamicGuidee from "next/dynamic";
const SeanceGuidee = dynamicGuidee(() => import("@/components/SeanceGuidee"), { ssr: false });
import { ChoixOeuf } from "@/components/Oeufs";
import { ESPECES, baseAdoption, grainesGagnees } from "@/lib/compagnon";
import Echauffement from "@/components/Echauffement";
import { echauffementPour, DUREE_MAX_DEFAUT } from "@/lib/programGenerator";
import clsx from "clsx";
import { feedbackValidation } from "@/components/Confettis";
import dynamic from "next/dynamic";
import { chargerConfettis, ouRepli, Rien } from "@/lib/modulesDifferes";
const Confettis = dynamic(() => ouRepli(chargerConfettis().then((m) => m.default), Rien), { ssr: false });
import { computeStats, celebrations, Celebration, titreNiveau } from "@/lib/gamification";
import { extrasDepuisCodes } from "@/lib/recompenses";
import { etatBadges } from "@/lib/badges";
import { CADRES, cadreDebloque } from "@/lib/cadres";
import { LIBELLE_AJUSTEMENT } from "@/lib/ajustementSeance";

function Slider({ label, value, onChange, bornes }: { label: string; value: number; onChange: (v: number) => void; bornes?: [string, string] }) {
  return (
    <div className="mb-4">
      <div className="mb-1 flex justify-between text-sm">
        <span>{label}</span>
        <span className="font-semibold">{value}/5</span>
      </div>
      <input type="range" min={1} max={5} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-orange-500" />
      {bornes && (
        <div className="flex justify-between text-[10px] text-neutral-400">
          <span>1 · {bornes[0]}</span>
          <span>5 · {bornes[1]}</span>
        </div>
      )}
    </div>
  );
}

/**
 * Détail et déroulé d'une séance. Affiché par /entrainement/seance?id=… :
 * une seule page statique pour toutes les séances, ce qui permet de la garder
 * en cache et de l'ouvrir hors ligne.
 */
export default function SeanceDetail({ id }: { id: string }) {
  const router = useRouter();
  const { programs, saveFeedbackAvant, completeSession, moveSession, annulerAjustement } = useStore(
    useShallow((s) => ({
      programs: s.programs,
      saveFeedbackAvant: s.saveFeedbackAvant,
      completeSession: s.completeSession,
      moveSession: s.moveSession,
      annulerAjustement: s.annulerAjustement,
    }))
  );

  const session = useMemo(() => programs.flatMap((p) => p.sessions).find((s) => s.id === id), [programs, id]);
  const programme = useMemo(() => programs.find((p) => p.sessions.some((s) => s.id === id)), [programs, id]);

  const [etape, setEtape] = useState<"avant" | "en_cours" | "apres">(session?.feedbackAvant ? "en_cours" : "avant");
  const minuteur = useMinuteur();
  const [guidee, setGuidee] = useState(false);
  const [apercu, setApercu] = useState(false);
  // Exercices cochés en fin de séance pour ne plus les retrouver.
  const [aBloquer, setABloquer] = useState<Set<string>>(() => new Set());
  // Séries cochées pendant la séance (aide au suivi, non enregistré).
  const [seriesFaites, setSeriesFaites] = useState<Set<string>>(() => new Set());
  const basculerSerie = (id: string, faite: boolean) =>
    setSeriesFaites((prev) => {
      const n = new Set(prev);
      if (faite) n.add(id);
      else n.delete(id);
      return n;
    });
  const [avant, setAvant] = useState<FeedbackAvant>({ sommeil: 5, motivation: 5, fatigue: 1, courbatures: 1 });
  const [apres, setApres] = useState<FeedbackApres>({ difficulte: 3, satisfaction: 3, douleur: 1, performance: "comme_prevu" });
  const consentement = useStore((s) => s.profile.consentementSante);
  const updateProfile = useStore((s) => s.updateProfile);
  const [nouvelleDate, setNouvelleDate] = useState(session?.date ?? "");
  const [afficherDeplacement, setAfficherDeplacement] = useState(false);
  const [bravo, setBravo] = useState<{ xp: number; niveau: string; messages: Celebration[]; graines: number; oeuf: boolean } | null>(null);
  const [grainesTotales, setGrainesTotales] = useState(0);
  const [oeufChoisi, setOeufChoisi] = useState(false);

  if (bravo) {
    return (
      <main className="flex min-h-[80dvh] flex-col items-center justify-center px-6 text-center">
        <Confettis />
        <p className="text-6xl">🎉</p>
        <h1 className="mt-4 text-2xl font-bold">Séance validée !</h1>
        <p className="mt-2 rounded-full bg-sky-100 px-4 py-1.5 text-sm font-bold text-sky-700">+{bravo.xp} XP</p>
        <p className="mt-2 text-xs text-neutral-500">
          {bravo.niveau}
          {bravo.graines > 0 && <> · 🌰 +{bravo.graines} graines</>}
        </p>
        {bravo.oeuf && (
          <div className="mt-6 w-full">
            {oeufChoisi ? (
              <button onClick={() => router.push("/compagnon")} className="w-full rounded-2xl bg-amber-100 p-4 text-sm font-semibold text-amber-900">
                🥚 Ton œuf t&apos;attend : va le voir éclore !
              </button>
            ) : (
              <ChoixOeuf
                onChoisir={(espece) => {
                  useStore.getState().updateProfile({
                    compagnon: { espece, nom: ESPECES[espece].nom, possedes: [], equipes: {}, eclos: false, base: baseAdoption(grainesTotales) },
                  });
                  setOeufChoisi(true);
                }}
              />
            )}
          </div>
        )}
        {bravo.messages.length > 0 && (
          <ul className="mt-6 w-full space-y-2">
            {bravo.messages.map((m, i) => (
              <li key={i} className="flex items-center gap-3 rounded-xl bg-white p-3 text-left text-sm font-medium shadow-sm">
                <span className="text-2xl">{m.emoji}</span>
                {m.texte}
              </li>
            ))}
          </ul>
        )}
        <button onClick={() => router.push("/")} className="mt-8 w-full rounded-xl bg-neutral-800 py-3 text-sm font-semibold text-white">
          Continuer
        </button>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="px-4 pt-6">
        <p>Séance introuvable.</p>
      </main>
    );
  }

  const dejaFaite = session.status === "faite";

  function demarrer() {
    // Sans consentement : séance adaptée au ressenti du jour, mais rien n'est conservé.
    saveFeedbackAvant(session!.id, avant, !!consentement);
    setEtape("en_cours");
  }

  function terminer() {
    const genre = useStore.getState().profile.genre;
    const extras = extrasDepuisCodes(useStore.getState().profile.codesActives);
    const programsAvant = useStore.getState().programs;
    const avant = computeStats(programsAvant, extras);
    const badgesAvant = etatBadges(programsAvant);
    completeSession(session!.id, apres);
    if (aBloquer.size > 0) useStore.getState().bloquerExercices([...aBloquer]);
    const apresStats = computeStats(useStore.getState().programs, extras);
    feedbackValidation();
    setGrainesTotales(grainesGagnees(apresStats));
    setBravo({
      graines: grainesGagnees(apresStats) - grainesGagnees(avant),
      // Première séance (ou compagnon pas encore choisi) : choix d'un œuf.
      oeuf: !useStore.getState().profile.compagnon && apresStats.total >= 1,
      xp: apresStats.xp - avant.xp,
      niveau: `Niveau ${apresStats.niveau.niveau} · ${titreNiveau(apresStats.niveau.niveau, genre)}`,
      messages: [
        ...celebrations(avant, apresStats, genre),
        // Nouveaux paliers de badges (fentes, gainage…)
        ...etatBadges(useStore.getState().programs)
          .filter((b, i) => b.palier && b.palier !== badgesAvant[i].palier)
          .map((b) => ({ emoji: b.emoji, texte: `Badge ${b.nom} : palier ${b.palier} !` })),
        // Nouveaux cadres d'avatar
        ...CADRES.filter((c) => !cadreDebloque(c, avant, extras.cadres) && cadreDebloque(c, apresStats, extras.cadres)).map((c) => ({
          emoji: "🖼️",
          texte: `Nouveau cadre d'avatar : ${c.nom}`,
        })),
      ],
    });
  }

  function fermerApercu() {
    setApercu(false);
  }

  function confirmerDeplacement() {
    if (nouvelleDate) {
      moveSession(session!.id, nouvelleDate);
      setAfficherDeplacement(false);
    }
  }

  return (
    <main className={clsx("px-4 pt-6", etape === "en_cours" && !dejaFaite && "pb-32")}>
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

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          onClick={() => setApercu(true)}
          className="flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700"
        >
          <ListChecks size={14} /> Aperçu de la séance
        </button>
        {!dejaFaite && (
          <button
            onClick={() => setAfficherDeplacement((v) => !v)}
            className="flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-600"
          >
            <CalendarClock size={14} /> Déplacer cette séance
          </button>
        )}
      </div>
      {apercu && <ApercuSeance session={session} onFermer={fermerApercu} />}
      {!dejaFaite && etape === "avant" && !session.feedbackAvant && <PersonnaliserSeance key={session.repartition ? JSON.stringify(session.repartition) : "origine"} session={session} />}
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
              Difficulté ressentie : {session.feedbackApres.difficulte}/5
              {consentement && <> · Douleur : {session.feedbackApres.douleur}/5</>}
            </p>
          )}
        </section>
      ) : etape === "avant" ? (
        <section className="mt-6">
          {session.notesAdaptation && (
            <p className="mb-4 rounded-xl bg-sky-50 p-3 text-xs text-sky-800">🔄 {session.notesAdaptation}</p>
          )}
          {consentement === undefined && (
            <div className="mb-5 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm">
              <p className="font-semibold text-sky-900">Tes ressentis sont des données de santé</p>
              <p className="mt-1 text-xs leading-relaxed text-sky-800">
                Sommeil, fatigue, courbatures et douleur servent à adapter tes séances. Acceptes-tu qu&apos;ils soient enregistrés (sur ton appareil et dans
                ton compte) ? Tu peux changer d&apos;avis à tout moment dans le Profil. Sans accord, la séance reste adaptée le jour même, sans rien conserver.
              </p>
              <div className="mt-3 flex gap-2">
                <button onClick={() => updateProfile({ consentementSante: true })} className="flex-1 rounded-xl bg-sky-600 py-2 text-xs font-semibold text-white">
                  J&apos;accepte
                </button>
                <button onClick={() => updateProfile({ consentementSante: false })} className="flex-1 rounded-xl border border-sky-200 bg-white py-2 text-xs font-semibold text-sky-800">
                  Non merci
                </button>
              </div>
            </div>
          )}
          <h2 className="mb-3 font-semibold">Avant la séance, comment te sens-tu ?</h2>
          <Slider label="Qualité du sommeil" bornes={["très mauvaise", "excellente"]} value={avant.sommeil} onChange={(v) => setAvant({ ...avant, sommeil: v })} />
          <Slider label="Motivation" bornes={["aucune", "à fond"]} value={avant.motivation} onChange={(v) => setAvant({ ...avant, motivation: v })} />
          <Slider label="Fatigue" bornes={["aucune", "épuisement"]} value={avant.fatigue} onChange={(v) => setAvant({ ...avant, fatigue: v })} />
          <Slider label="Courbatures" bornes={["aucune", "très fortes"]} value={avant.courbatures} onChange={(v) => setAvant({ ...avant, courbatures: v })} />
          <p className="mb-3 text-xs text-neutral-400">La séance sera adaptée à tes réponses (répétitions, durées, séries, récupération).</p>
          <button onClick={demarrer} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 text-sm font-semibold text-white">
            <Play size={16} /> Démarrer la séance
          </button>
        </section>
      ) : etape === "en_cours" ? (
        <section className="mt-6 space-y-4">
          {!dejaFaite && (
            <button
              onClick={() => setGuidee(true)}
              className="mb-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-neutral-900 py-3.5 text-sm font-semibold text-white"
            >
              <Maximize2 size={16} /> Séance guidée plein écran
            </button>
          )}
          {guidee && (
            <SeanceGuidee
              exercises={session.exercises}
              onSerieFaite={(id) => basculerSerie(id, true)}
              onFermer={(terminee) => {
                setGuidee(false);
                // Toutes les séries faites : on passe directement au ressenti de fin.
                if (terminee) {
                  setEtape("apres");
                  window.scrollTo({ top: 0 });
                }
              }}
            />
          )}
          <Echauffement minutes={echauffementPour(programme?.dureeMaxMinutes ?? DUREE_MAX_DEFAUT)} minuteur={minuteur} />
          {session.ajustementJour && (
            <div
              className={clsx(
                "rounded-2xl p-4 text-sm",
                session.ajustementJour.niveau === "boostee" ? "bg-emerald-50 text-emerald-900" : session.ajustementJour.niveau === "normale" ? "bg-neutral-100 text-neutral-700" : "bg-sky-50 text-sky-900"
              )}
            >
              <p className="font-semibold">
                {LIBELLE_AJUSTEMENT[session.ajustementJour.niveau]}
                {session.dureePrevueMinutes && session.dureePrevueMinutes !== session.dureeEstimeeMinutes && (
                  <span className="font-normal"> · {session.dureeEstimeeMinutes} min au lieu de {session.dureePrevueMinutes}</span>
                )}
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                {session.ajustementJour.messages.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
              {session.exercisesPrevus && session.exercises !== session.exercisesPrevus && session.ajustementJour.niveau !== "normale" && (
                <div className="mt-2 flex gap-3 text-xs font-semibold">
                  <button onClick={() => annulerAjustement(session.id)} className="underline">
                    Garder la séance prévue
                  </button>
                  <button
                    onClick={() => {
                      if (session.feedbackAvant) setAvant(session.feedbackAvant);
                      setEtape("avant");
                    }}
                    className="underline"
                  >
                    Modifier mon ressenti
                  </button>
                </div>
              )}
            </div>
          )}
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
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-neutral-400">
                        <th className="w-10 pb-1" aria-label="Lancer la série" />
                        <th className="pb-1">Série</th>
                        <th className="pb-1">Répétitions / Durée</th>
                        <th className="pb-1">Charge</th>
                        <th className="pb-1">Repos</th>
                      </tr>
                    </thead>
                    <tbody>
                      {se.series.map((set, idx) => (
                        <tr key={set.id} className={clsx("border-t border-neutral-100", seriesFaites.has(set.id) && "text-neutral-400 line-through")}>
                          <td className="py-1">
                            {seriesFaites.has(set.id) ? (
                              <button
                                onClick={() => basculerSerie(set.id, false)}
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"
                                aria-label="Marquer la série comme non faite"
                              >
                                <Check size={16} />
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  basculerSerie(set.id, true);
                                  const derniere = idx === se.series.length - 1;
                                  const repos = { type: "repos" as const, label: derniere ? "Repos avant l'exercice suivant" : `Repos · ${ex.nom}, série ${idx + 2}`, secondes: set.reposSecondes };
                                  minuteur.lancer(
                                    set.dureeSecondes
                                      ? [{ type: "effort", label: `${ex.nom} · série ${idx + 1}`, secondes: set.dureeSecondes }, repos]
                                      : [repos]
                                  );
                                }}
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-100 text-orange-700"
                                aria-label={set.dureeSecondes ? "Lancer le chrono de la série" : "Série faite, lancer le repos"}
                              >
                                {set.dureeSecondes ? <Play size={14} /> : <Check size={14} />}
                              </button>
                            )}
                          </td>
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
          {consentement && <Slider label="Douleur / gêne" value={apres.douleur} onChange={(v) => setApres({ ...apres, douleur: v })} />}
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
          <details className="mb-4 rounded-2xl border border-neutral-200 p-3">
            <summary className="cursor-pointer text-sm font-semibold">🚫 Un exercice à ne plus revoir ?</summary>
            <p className="mt-1 text-xs text-neutral-500">
              Coche ceux que tu ne veux plus faire : ils seront remplacés par un exercice équivalent dans tes prochaines séances. Tu pourras les
              réactiver dans le Profil.
            </p>
            <ul className="mt-2 space-y-1">
              {Array.from(new Set(session.exercises.map((se) => se.exerciseId))).map((exId) => {
                const ex = getExercise(exId);
                if (!ex) return null;
                const coche = aBloquer.has(exId);
                return (
                  <li key={exId}>
                    <label className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm hover:bg-neutral-50">
                      <input
                        type="checkbox"
                        checked={coche}
                        onChange={(e) =>
                          setABloquer((prev) => {
                            const n = new Set(prev);
                            if (e.target.checked) n.add(exId);
                            else n.delete(exId);
                            return n;
                          })
                        }
                        className="h-4 w-4 accent-red-500"
                      />
                      <span className={clsx(coche && "text-red-600 line-through")}>{ex.nom}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </details>
          <textarea
            placeholder="Un commentaire sur la séance ? Tes amis le verront dans le Club (facultatif)"
            maxLength={280}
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
      {etape === "en_cours" && !dejaFaite && <BarreMinuteur m={minuteur} />}
    </main>
  );
}
