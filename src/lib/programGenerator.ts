import {
  Program,
  Session,
  SessionExercise,
  SetSpec,
  Objectif,
  Niveau,
  Intensite,
  ExerciseType,
} from "@/types";
import { EXERCISES } from "./exerciseLibrary";

function uid(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function addDays(dateIso: string, days: number): string {
  const d = new Date(dateIso);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function diffWeeks(startIso: string, endIso: string): number {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  return Math.max(1, Math.round((end - start) / (7 * 24 * 3600 * 1000)));
}

function niveauRank(n: Niveau): number {
  return n === "debutant" ? 0 : n === "intermediaire" ? 1 : 2;
}

interface GenerationParams {
  objectif: Objectif;
  dateDebut: string;
  dateCompetition: string;
  niveau: Niveau;
  vma?: number;
  seancesParSemaine: number;
  joursDisponibles: number[]; // 0=dimanche..6=samedi
  intensite: Intensite;
  avecCharge?: boolean; // false = toutes les séries restent au poids du corps
}

// Détermine la phase d'entraînement en fonction de l'avancement du programme (0..1)
function getPhase(progress: number): "base" | "developpement" | "affutage" {
  if (progress >= 0.85) return "affutage";
  if (progress >= 0.45) return "developpement";
  return "base";
}

// Exercices privilégiés par phase
const PHASE_TYPES: Record<string, ExerciseType[]> = {
  base: ["renforcement_bas", "gainage", "mobilite", "proprioception"],
  developpement: ["renforcement_bas", "gainage", "pliometrie", "renforcement_haut"],
  affutage: ["gainage", "mobilite", "proprioception"],
};

const INTENSITE_FACTOR: Record<Intensite, number> = {
  legere: 0.8,
  moderee: 1,
  intense: 1.2,
}

function buildSetSpec(
  exerciseType: ExerciseType,
  niveau: Niveau,
  semaineDansPhase: number,
  intensite: Intensite,
  avecCharge: boolean
): SetSpec[] {
  const factor = INTENSITE_FACTOR[intensite];
  const baseReps = Math.round((niveau === "debutant" ? 10 : niveau === "intermediaire" ? 12 : 14) * factor);
  const progressionReps = Math.min(semaineDansPhase * 1, 4); // +1 rep max par semaine, plafonné
  const nbSeries = niveau === "debutant" ? 3 : 4;
  const repos = exerciseType === "pliometrie" ? 60 : exerciseType === "gainage" ? 30 : 45;

  const series: SetSpec[] = [];
  for (let i = 0; i < nbSeries; i++) {
    if (exerciseType === "gainage" || exerciseType === "proprioception") {
      const duree = Math.round((20 + niveauRank(niveau) * 10 + semaineDansPhase * 2) * factor);
      series.push({ id: uid("set"), dureeSecondes: duree, reposSecondes: repos, charge: "poids du corps" });
    } else if (exerciseType === "pliometrie") {
      series.push({
        id: uid("set"),
        repetitions: Math.round((8 + niveauRank(niveau) * 2) * factor),
        reposSecondes: repos,
        charge: "poids du corps",
      });
    } else {
      series.push({
        id: uid("set"),
        repetitions: baseReps + progressionReps,
        reposSecondes: repos,
        charge: !avecCharge || niveau === "debutant" ? "poids du corps" : "charge légère à modérée",
      });
    }
  }
  return series;
}

function pickExercisesForSession(
  phase: "base" | "developpement" | "affutage",
  niveau: Niveau,
  seanceIndexDansSemaine: number
): SessionExercise[] {
  const priorityTypes = PHASE_TYPES[phase];
  // Alterne un peu l'accent du jour (bas du corps vs gainage/haut du corps) selon l'indice de la séance
  const emphasis: ExerciseType =
    seanceIndexDansSemaine % 2 === 0 ? "renforcement_bas" : (priorityTypes.includes("renforcement_haut") ? "renforcement_haut" : "gainage");

  const pool = EXERCISES.filter((e) => niveauRank(e.niveauMin) <= niveauRank(niveau));

  const chosenIds = new Set<string>();
  const selection: typeof EXERCISES = [];

  // 2 exercices de l'accent du jour
  pool
    .filter((e) => e.type === emphasis)
    .slice(0, 6)
    .forEach((e, i) => {
      if (i < 2 && !chosenIds.has(e.id)) {
        chosenIds.add(e.id);
        selection.push(e);
      }
    });

  // puis on complète avec les autres types prioritaires de la phase
  for (const t of priorityTypes) {
    if (selection.length >= 5) break;
    const candidate = pool.find((e) => e.type === t && !chosenIds.has(e.id));
    if (candidate) {
      chosenIds.add(candidate.id);
      selection.push(candidate);
    }
  }
  // gainage systématique si pas déjà présent
  if (!selection.some((e) => e.type === "gainage")) {
    const g = pool.find((e) => e.type === "gainage" && !chosenIds.has(e.id));
    if (g) selection.push(g);
  }

  return selection.map((ex, idx) => ({
    id: uid("sex"),
    exerciseId: ex.id,
    series: [],
    notes: idx === 0 ? "Échauffement articulaire conseillé avant de démarrer." : undefined,
  }));
}

export function generateProgram(params: GenerationParams): Program {
  const programId = uid("prog");
  const totalWeeks = diffWeeks(params.dateDebut, params.dateCompetition);
  const sessions: Session[] = [];

  // Répartit les jours disponibles sur la semaine (triés), cycle si moins de jours que de séances
  const jours = [...params.joursDisponibles].sort((a, b) => a - b);

  for (let week = 0; week < totalWeeks; week++) {
    const progress = week / totalWeeks;
    const phase = getPhase(progress);
    // numéro de semaine au sein de la phase courante (pour la progression des charges)
    const semaineDansPhase = week % 4;

    for (let s = 0; s < params.seancesParSemaine; s++) {
      const jourSemaine = jours.length > 0 ? jours[s % jours.length] : (1 + s * 2) % 7;
      // date du lundi de la semaine "week"
      const lundiSemaine = addDays(params.dateDebut, week * 7 - new Date(params.dateDebut).getDay() + 1);
      const offsetJour = (jourSemaine - 1 + 7) % 7;
      const dateSeance = addDays(lundiSemaine, offsetJour);

      const exercises = pickExercisesForSession(phase, params.niveau, s);
      const exercisesAvecSeries = exercises.map((se) => {
        const ex = EXERCISES.find((e) => e.id === se.exerciseId)!;
        return {
          ...se,
          series: buildSetSpec(ex.type, params.niveau, semaineDansPhase, params.intensite, params.avecCharge ?? true),
        };
      });

      const typesPrincipaux = Array.from(new Set(exercisesAvecSeries.map((se) => EXERCISES.find((e) => e.id === se.exerciseId)!.type)));

      const dureeEstimee =
        10 + // échauffement
        exercisesAvecSeries.reduce((total, se) => {
          const perSet = se.series.reduce((t, set) => t + (set.dureeSecondes ?? (set.repetitions ?? 10) * 3) + set.reposSecondes, 0);
          return total + perSet / 60;
        }, 0);

      sessions.push({
        id: uid("sess"),
        programId,
        date: dateSeance,
        titre: phase === "affutage" ? `Séance d'affûtage ${semaineDansPhase + 1}` : `Semaine ${week + 1} · Séance ${s + 1}`,
        typesPrincipaux,
        dureeEstimeeMinutes: Math.round(dureeEstimee),
        semaine: week + 1,
        phase,
        exercises: exercisesAvecSeries,
        status: "a_venir",
      });
    }
  }

  return {
    id: programId,
    nom: `Programme ${labelObjectif(params.objectif)}`,
    objectif: params.objectif,
    dateCompetition: params.dateCompetition,
    dateDebut: params.dateDebut,
    niveau: params.niveau,
    vma: params.vma,
    seancesParSemaine: params.seancesParSemaine,
    joursDisponibles: params.joursDisponibles,
    intensite: params.intensite,
    statut: "actif",
    sessions: sessions.sort((a, b) => a.date.localeCompare(b.date)),
    createdAt: new Date().toISOString(),
  };
}

export function labelObjectif(o: Objectif): string {
  return { "5km": "5 km", "10km": "10 km", semi: "Semi-marathon", marathon: "Marathon" }[o];
}

// Adapte la prochaine séance non commencée en fonction des feedbacks récents.
// Règle simple : si fatigue/courbatures élevées ou difficulté ressentie trop forte sur les
// dernières séances, on réduit légèrement le volume (séries/charge) de la prochaine séance.
export function adapterProchaineSeance(program: Program): Program {
  const completed = program.sessions.filter((s) => s.status === "faite" && s.feedbackApres);
  const recent = completed.slice(-3);
  if (recent.length === 0) return program;

  const avgDifficulte = recent.reduce((t, s) => t + (s.feedbackApres?.difficulte ?? 3), 0) / recent.length;
  const avgDouleur = recent.reduce((t, s) => t + (s.feedbackApres?.douleur ?? 1), 0) / recent.length;
  const avgFatigueAvant = recent.reduce((t, s) => t + (s.feedbackAvant?.fatigue ?? 2), 0) / recent.length;

  const shouldReduce = avgDifficulte >= 4.3 || avgDouleur >= 3.5 || avgFatigueAvant >= 4;
  const shouldIncrease = avgDifficulte <= 2.2 && avgDouleur <= 1.5 && avgFatigueAvant <= 2.5;

  const next = program.sessions.find((s) => s.status === "a_venir");
  if (!next) return program;

  if (!shouldReduce && !shouldIncrease) return program;

  const adjust = shouldReduce ? -1 : 1;
  const updatedSessions = program.sessions.map((s) => {
    if (s.id !== next.id) return s;
    return {
      ...s,
      exercises: s.exercises.map((se) => ({
        ...se,
        series: se.series.map((set) => ({
          ...set,
          repetitions: set.repetitions ? Math.max(6, set.repetitions + adjust * 2) : set.repetitions,
          dureeSecondes: set.dureeSecondes ? Math.max(15, set.dureeSecondes + adjust * 5) : set.dureeSecondes,
        })),
      })),
      notesAdaptation: shouldReduce
        ? "Volume légèrement réduit suite à une fatigue/difficulté élevée sur les dernières séances."
        : "Volume légèrement augmenté : les dernières séances semblaient bien maîtrisées.",
    } as Session & { notesAdaptation?: string };
  });

  return { ...program, sessions: updatedSessions };
}
