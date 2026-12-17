"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, Plus, SkipForward, Timer, X } from "lucide-react";
import clsx from "clsx";

// Minuteur de séance : enchaîne des phases (effort puis repos), sans quitter l'app.
// Le temps restant est calculé à partir d'une heure de fin : il reste juste même
// si l'iPhone met l'app en veille quelques secondes.

export interface Phase {
  type: "effort" | "repos" | "libre";
  label: string;
  secondes: number;
}

interface Etat {
  phases: Phase[];
  index: number;
  fin: number | null; // horodatage de fin (null = en pause)
  restantPause: number; // secondes restantes quand en pause
}

// ---- Sons et vibrations ----
let audio: AudioContext | null = null;
function contexteAudio(): AudioContext | null {
  try {
    if (!audio) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audio = new AC();
    }
    if (audio.state === "suspended") audio.resume();
    return audio;
  } catch {
    return null;
  }
}
export function bip(frequence: number, duree = 0.15) {
  const ac = contexteAudio();
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.frequency.value = frequence;
  const t = ac.currentTime;
  g.gain.setValueAtTime(0.2, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duree);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + duree + 0.02);
}

// ---- Garder l'écran allumé pendant le minuteur ----
function useEcranAllume(actif: boolean) {
  useEffect(() => {
    if (!actif || !("wakeLock" in navigator)) return;
    let verrou: WakeLockSentinel | null = null;
    let annule = false;
    const demander = () =>
      navigator.wakeLock
        .request("screen")
        .then((v) => {
          if (annule) v.release();
          else verrou = v;
        })
        .catch(() => {});
    demander();
    const auRetour = () => document.visibilityState === "visible" && demander();
    document.addEventListener("visibilitychange", auRetour);
    return () => {
      annule = true;
      verrou?.release().catch(() => {});
      document.removeEventListener("visibilitychange", auRetour);
    };
  }, [actif]);
}

export function useMinuteur() {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const dernierBip = useRef<number | null>(null);

  const phase = etat ? etat.phases[etat.index] : null;
  const restant = etat ? (etat.fin === null ? etat.restantPause : Math.max(0, Math.ceil((etat.fin - maintenant) / 1000))) : 0;

  const lancer = useCallback((phases: Phase[]) => {
    contexteAudio(); // à créer pendant le geste de l'utilisateur (exigence d'iOS)
    const p = phases.filter((x) => x.secondes > 0);
    if (p.length === 0) return;
    bip(880, 0.08);
    setEtat({ phases: p, index: 0, fin: Date.now() + p[0].secondes * 1000, restantPause: p[0].secondes });
  }, []);

  const passer = useCallback(() => {
    setEtat((e) => {
      if (!e) return e;
      const i = e.index + 1;
      if (i >= e.phases.length) return null;
      return { ...e, index: i, fin: Date.now() + e.phases[i].secondes * 1000, restantPause: e.phases[i].secondes };
    });
  }, []);

  // Tic chaque 250 ms tant qu'un minuteur tourne.
  useEffect(() => {
    if (!etat || etat.fin === null) return;
    const id = setInterval(() => setMaintenant(Date.now()), 250);
    return () => clearInterval(id);
  }, [etat]);

  // Bips des 3 dernières secondes, puis fin de phase.
  useEffect(() => {
    if (!etat || etat.fin === null || !phase) return;
    if (restant <= 3 && restant > 0 && dernierBip.current !== restant) {
      dernierBip.current = restant;
      bip(660);
    }
    if (restant === 0) {
      dernierBip.current = null;
      bip(phase.type === "effort" ? 990 : 1320, 0.35);
      navigator.vibrate?.([200, 100, 200]);
      passer();
    }
  }, [restant, etat, phase, passer]);

  useEcranAllume(!!etat);

  return {
    phase,
    restant,
    enPause: etat?.fin === null,
    suivante: etat ? etat.phases[etat.index + 1] ?? null : null,
    lancer,
    passer,
    arreter: () => setEtat(null),
    pause: () => setEtat((e) => (e && e.fin !== null ? { ...e, fin: null, restantPause: Math.max(0, Math.ceil((e.fin - Date.now()) / 1000)) } : e)),
    reprendre: () => setEtat((e) => (e && e.fin === null ? { ...e, fin: Date.now() + e.restantPause * 1000 } : e)),
    ajouter: (s: number) =>
      setEtat((e) => (e ? (e.fin === null ? { ...e, restantPause: e.restantPause + s } : { ...e, fin: e.fin + s * 1000 }) : e)),
  };
}

const format = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Barre fixe en bas de l'écran pendant la séance. */
export function BarreMinuteur({ m }: { m: ReturnType<typeof useMinuteur> }) {
  const [presets, setPresets] = useState(false);
  const couleur = !m.phase ? "bg-neutral-800" : m.phase.type === "effort" ? "bg-orange-500" : m.phase.type === "repos" ? "bg-sky-600" : "bg-violet-600";

  return (
    <div className="fixed inset-x-0 z-40 px-3" style={{ bottom: "calc(4.25rem + env(safe-area-inset-bottom))" }}>
      <div className={clsx("mx-auto max-w-md rounded-2xl p-3 text-white shadow-lg", couleur)}>
        {m.phase ? (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-white/80">{m.phase.label}</p>
              <p className="font-mono text-3xl font-bold tabular-nums leading-tight">{format(m.restant)}</p>
              {m.suivante && <p className="truncate text-[11px] text-white/70">Ensuite : {m.suivante.label}</p>}
            </div>
            <button onClick={() => m.ajouter(15)} className="flex h-10 items-center gap-0.5 rounded-full bg-white/20 px-3 text-xs font-semibold" aria-label="Ajouter 15 secondes">
              <Plus size={14} />
              15s
            </button>
            <button onClick={m.enPause ? m.reprendre : m.pause} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20" aria-label={m.enPause ? "Reprendre" : "Pause"}>
              {m.enPause ? <Play size={18} /> : <Pause size={18} />}
            </button>
            <button onClick={m.passer} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20" aria-label="Passer">
              <SkipForward size={18} />
            </button>
            <button onClick={m.arreter} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20" aria-label="Arrêter le minuteur">
              <X size={18} />
            </button>
          </div>
        ) : presets ? (
          <div className="flex items-center gap-2">
            {[30, 45, 60, 90, 120].map((s) => (
              <button
                key={s}
                onClick={() => {
                  m.lancer([{ type: "libre", label: "Minuteur", secondes: s }]);
                  setPresets(false);
                }}
                className="flex-1 rounded-xl bg-white/15 py-2 text-xs font-semibold"
              >
                {s < 60 ? `${s}s` : `${s / 60}${s % 60 ? "m30" : " min"}`}
              </button>
            ))}
            <button onClick={() => setPresets(false)} aria-label="Fermer" className="p-1">
              <X size={16} />
            </button>
          </div>
        ) : (
          <button onClick={() => setPresets(true)} className="flex w-full items-center justify-center gap-2 text-sm font-semibold">
            <Timer size={16} /> Minuteur libre
          </button>
        )}
      </div>
    </div>
  );
}
