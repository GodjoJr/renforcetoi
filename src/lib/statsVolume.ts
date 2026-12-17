import { ExerciseType, Program, Session } from "@/types";
import { getExercise, EXERCISES } from "./exerciseLibrary";

export interface ExerciceVolume {
  id: string;
  nom: string;
  type: ExerciseType;
  repetitions: number;
  secondes: number;
  series: number;
  seances: number;
}

export interface VolumeStats {
  repetitions: number;
  secondesGainage: number;
  minutesEntrainement: number;
  series: number;
  seriesChargees: number;
  tonnageKg: number; // seulement pour les charges chiffrées ("5 kg")
  parExercice: ExerciceVolume[]; // trié du plus pratiqué au moins pratiqué
  jamaisFaits: { id: string; nom: string }[];
  parType: { type: ExerciseType; series: number }[];
  parMuscle: { muscle: string; series: number }[];
}

const KG = /(\d+(?:[.,]\d+)?)\s*kg/i;

function chargeKg(charge?: string): number {
  const m = charge?.match(KG);
  return m ? Number(m[1].replace(",", ".")) : 0;
}

function estChargee(charge?: string): boolean {
  return !!charge && !/poids du corps/i.test(charge);
}

const cacheVolume = new WeakMap<Program[], VolumeStats>(); // voir le cache de computeStats

export function computeVolume(programs: Program[]): VolumeStats {
  const deja = cacheVolume.get(programs);
  if (deja) return deja;
  const v = calculerVolume(programs);
  cacheVolume.set(programs, v);
  return v;
}

function calculerVolume(programs: Program[]): VolumeStats {
  const faites: Session[] = programs.flatMap((p) => p.sessions.filter((s) => s.status === "faite"));
  const parEx = new Map<string, ExerciceVolume>();
  const parType = new Map<ExerciseType, number>();
  const parMuscle = new Map<string, number>();
  let repetitions = 0, secondesGainage = 0, series = 0, seriesChargees = 0, tonnageKg = 0, minutesEntrainement = 0;

  for (const s of faites) {
    minutesEntrainement += s.dureeEstimeeMinutes;
    for (const se of s.exercises) {
      const ex = getExercise(se.exerciseId);
      if (!ex) continue;
      const v = parEx.get(ex.id) ?? { id: ex.id, nom: ex.nom, type: ex.type, repetitions: 0, secondes: 0, series: 0, seances: 0 };
      v.seances++;
      for (const set of se.series) {
        series++;
        v.series++;
        v.repetitions += set.repetitions ?? 0;
        v.secondes += set.dureeSecondes ?? 0;
        repetitions += set.repetitions ?? 0;
        if (ex.type === "gainage") secondesGainage += set.dureeSecondes ?? 0;
        if (estChargee(set.charge)) seriesChargees++;
        tonnageKg += chargeKg(set.charge) * (set.repetitions ?? 0);
      }
      parEx.set(ex.id, v);
      parType.set(ex.type, (parType.get(ex.type) ?? 0) + se.series.length);
      for (const m of ex.muscles) parMuscle.set(m, (parMuscle.get(m) ?? 0) + se.series.length);
    }
  }

  return {
    repetitions,
    secondesGainage,
    minutesEntrainement,
    series,
    seriesChargees,
    tonnageKg: Math.round(tonnageKg),
    parExercice: [...parEx.values()].sort((a, b) => b.series - a.series),
    jamaisFaits: EXERCISES.filter((e) => !parEx.has(e.id)).map((e) => ({ id: e.id, nom: e.nom })),
    parType: [...parType.entries()].map(([type, n]) => ({ type, series: n })).sort((a, b) => b.series - a.series),
    parMuscle: [...parMuscle.entries()].map(([muscle, n]) => ({ muscle, series: n })).sort((a, b) => b.series - a.series),
  };
}

export type TendanceDouleur = "hausse" | "baisse" | "stable";

export function alerteDouleur(programs: Program[]): { valeurs: number[]; tendance: TendanceDouleur; alerte: boolean } | null {
  const valeurs = programs
    .flatMap((p) => p.sessions)
    .filter((s) => s.status === "faite" && s.feedbackApres)
    .sort((a, b) => (a.dateRealisation ?? a.date).localeCompare(b.dateRealisation ?? b.date))
    .slice(-4)
    .map((s) => s.feedbackApres!.douleur);
  if (valeurs.length < 2) return null;
  const delta = valeurs[valeurs.length - 1] - valeurs[0];
  const tendance: TendanceDouleur = delta >= 1 ? "hausse" : delta <= -1 ? "baisse" : "stable";
  const moyenne = valeurs.reduce((a, b) => a + b, 0) / valeurs.length;
  return { valeurs, tendance, alerte: tendance === "hausse" || moyenne >= 3 || valeurs[valeurs.length - 1] >= 4 };
}

export function formatDuree(secondes: number): string {
  const h = Math.floor(secondes / 3600);
  const m = Math.floor((secondes % 3600) / 60);
  const s = secondes % 60;
  if (h) return `${h} h ${String(m).padStart(2, "0")}`;
  if (m) return s ? `${m} min ${String(s).padStart(2, "0")}` : `${m} min`;
  return `${s} s`;
}
