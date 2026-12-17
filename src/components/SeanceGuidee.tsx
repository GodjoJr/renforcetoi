"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import clsx from "clsx";
import { getExercise } from "@/lib/exerciseLibrary";
import { bip } from "@/components/Minuteur";
import type { SessionExercise } from "@/types";

// Séance guidée plein écran : un exercice et une série à la fois, minuteur
// d'effort (séries en durée) puis de repos qui s'enchaînent tout seuls,
// annonce vocale facultative, écran maintenu allumé.

interface Etape {
  ex: SessionExercise;
  serie: number;
  total: number;
}

function parler(texte: string, actif: boolean) {
  if (!actif || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texte);
  u.lang = "fr-FR";
  window.speechSynthesis.speak(u);
}

export default function SeanceGuidee({
  exercises,
  onSerieFaite,
  onFermer,
}: {
  exercises: SessionExercise[];
  onSerieFaite: (setId: string) => void;
  onFermer: (terminee: boolean) => void;
}) {
  const etapes = useMemo<Etape[]>(() => exercises.flatMap((ex) => ex.series.map((_, serie) => ({ ex, serie, total: ex.series.length }))), [exercises]);
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<"effort" | "repos" | "fin">("effort");
  const [fin, setFin] = useState<number | null>(null); // fin du minuteur en cours
  const [pauseRestant, setPauseRestant] = useState<number | null>(null);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const [voix, setVoix] = useState(true);
  const dernierBip = useRef<number | null>(null);

  const etape = etapes[i];
  const set = etape?.ex.series[etape.serie];
  const exo = etape ? getExercise(etape.ex.exerciseId) : undefined;
  const enDuree = !!set?.dureeSecondes;
  const restant = pauseRestant ?? (fin ? Math.max(0, Math.ceil((fin - maintenant) / 1000)) : 0);

  // Écran allumé pendant toute la séance guidée.
  useEffect(() => {
    let verrou: WakeLockSentinel | null = null;
    navigator.wakeLock?.request("screen").then((v) => (verrou = v)).catch(() => {});
    return () => {
      verrou?.release().catch(() => {});
      window.speechSynthesis?.cancel();
    };
  }, []);

  // Début de chaque série : annonce et, pour une série en durée, minuteur d'effort.
  useEffect(() => {
    if (phase !== "effort" || !set || !exo) return;
    parler(`${exo.nom}. Série ${etape.serie + 1} sur ${etape.total}. ${set.dureeSecondes ? `${set.dureeSecondes} secondes` : `${set.repetitions} répétitions`}`, voix);
    setPauseRestant(null);
    setFin(set.dureeSecondes ? Date.now() + set.dureeSecondes * 1000 : null);
  }, [i, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!fin || pauseRestant !== null) return;
    const id = setInterval(() => setMaintenant(Date.now()), 250);
    return () => clearInterval(id);
  }, [fin, pauseRestant]);

  function serieTerminee() {
    if (!set) return;
    onSerieFaite(set.id);
    if (i >= etapes.length - 1) {
      setPhase("fin");
      setFin(null);
      bip(1320, 0.4);
      parler("Séance terminée, bravo !", voix);
      return;
    }
    setPhase("repos");
    setPauseRestant(null);
    setFin(Date.now() + set.reposSecondes * 1000);
    parler(`Repos, ${set.reposSecondes} secondes`, voix);
  }
  function suivante() {
    setI((x) => Math.min(etapes.length - 1, x + 1));
    setPhase("effort");
  }

  // Fin des minuteurs : bips des 3 dernières secondes puis enchaînement.
  useEffect(() => {
    if (!fin || pauseRestant !== null || phase === "fin") return;
    if (restant <= 3 && restant > 0 && dernierBip.current !== restant) {
      dernierBip.current = restant;
      bip(660);
    }
    if (restant === 0) {
      dernierBip.current = null;
      bip(990, 0.3);
      navigator.vibrate?.([200, 100, 200]);
      if (phase === "effort") serieTerminee();
      else suivante();
    }
  }, [restant]); // eslint-disable-line react-hooks/exhaustive-deps

  const basculerPause = () => {
    if (pauseRestant !== null) {
      setFin(Date.now() + pauseRestant * 1000);
      setPauseRestant(null);
    } else if (fin) setPauseRestant(restant);
  };
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const progression = Math.round(((i + (phase === "fin" ? 1 : 0)) / etapes.length) * 100);

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-neutral-950 text-white" role="dialog" aria-label="Séance guidée">
      <div className="flex items-center justify-between px-4 pb-2 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <button onClick={() => onFermer(phase === "fin")} aria-label="Quitter le mode guidé" className="rounded-full bg-white/10 p-2">
          <X size={20} />
        </button>
        <span className="text-xs text-white/60">
          {Math.min(i + 1, etapes.length)} / {etapes.length}
        </span>
        <button onClick={() => setVoix((v) => !v)} aria-label={voix ? "Couper la voix" : "Activer la voix"} className="rounded-full bg-white/10 p-2">
          {voix ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </button>
      </div>
      <div className="mx-4 h-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-orange-500 transition-[width] duration-500" style={{ width: `${progression}%` }} />
      </div>

      {phase === "fin" ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <p className="text-6xl">🎉</p>
          <p className="mt-4 text-2xl font-bold">Toutes les séries sont faites !</p>
          <p className="mt-2 text-sm text-white/60">Valide ta séance pour enregistrer ton ressenti.</p>
          <button onClick={() => onFermer(true)} className="mt-8 w-full rounded-2xl bg-orange-500 py-4 text-base font-semibold">
            Valider la séance
          </button>
        </div>
      ) : (
        <div className="flex flex-1 flex-col px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            {phase === "repos" ? (
              <>
                <p className="text-sm font-semibold uppercase tracking-widest text-sky-300">Repos</p>
                <p className="mt-2 font-mono text-8xl font-bold tabular-nums">{mmss(restant)}</p>
                {etapes[i + 1] && <p className="mt-6 text-sm text-white/60">Ensuite : {getExercise(etapes[i + 1].ex.exerciseId)?.nom}</p>}
              </>
            ) : (
              <>
                <p className="text-xs font-semibold uppercase tracking-widest text-orange-300">
                  Série {etape.serie + 1} / {etape.total}
                </p>
                <h2 className="mt-2 text-3xl font-bold leading-tight">{exo?.nom}</h2>
                <p className={clsx("mt-6 font-mono font-bold tabular-nums", enDuree ? "text-8xl" : "text-7xl")}>
                  {enDuree ? mmss(restant) : `× ${set?.repetitions}`}
                </p>
                {set?.charge && set.charge !== "poids du corps" && <p className="mt-2 text-sm text-white/70">{set.charge}</p>}
                {etape.ex.notes && <p className="mt-3 text-sm text-white/60">{etape.ex.notes}</p>}
                {exo?.conseils && <p className="mt-4 max-w-sm text-xs leading-relaxed text-white/50">{exo.conseils}</p>}
              </>
            )}
          </div>

          <div className="flex items-center justify-center gap-6">
            <button onClick={() => { setI((x) => Math.max(0, x - 1)); setPhase("effort"); }} disabled={i === 0} aria-label="Série précédente" className="rounded-full bg-white/10 p-4 disabled:opacity-30">
              <ChevronLeft size={24} />
            </button>
            {phase === "effort" && !enDuree ? (
              <button onClick={serieTerminee} className="rounded-full bg-orange-500 px-8 py-5 text-lg font-bold">
                Série faite
              </button>
            ) : (
              <button onClick={basculerPause} aria-label={pauseRestant !== null ? "Reprendre" : "Pause"} className="rounded-full bg-orange-500 p-5">
                {pauseRestant !== null ? <Play size={28} fill="currentColor" /> : <Pause size={28} fill="currentColor" />}
              </button>
            )}
            <button
              onClick={() => (phase === "repos" ? suivante() : serieTerminee())}
              aria-label={phase === "repos" ? "Passer le repos" : "Série suivante"}
              className="rounded-full bg-white/10 p-4"
            >
              <ChevronRight size={24} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
