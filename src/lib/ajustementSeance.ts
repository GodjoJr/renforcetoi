import { FeedbackAvant, SessionExercise } from "@/types";
import { getExercise } from "./exerciseLibrary";

// Adapte la séance du jour au ressenti saisi juste avant de la commencer.
// Échelles : sommeil et motivation 1 (mauvais) → 5 (excellent) ;
//            fatigue et courbatures 1 (aucune) → 5 (très fortes).

export type NiveauAjustement = "allegee" | "legere" | "normale" | "boostee";

export interface AjustementJour {
  niveau: NiveauAjustement;
  messages: string[];
}

export const LIBELLE_AJUSTEMENT: Record<NiveauAjustement, string> = {
  allegee: "Séance allégée",
  legere: "Séance un peu allégée",
  normale: "Séance prévue",
  boostee: "Séance légèrement renforcée",
};

/** Forme du jour entre -1 (très mauvaise) et 1 (excellente). */
export function formeDuJour(f: FeedbackAvant): number {
  return (f.sommeil - 3 + (f.motivation - 3) - (f.fatigue - 3) - (f.courbatures - 3)) / 8;
}

function secondesSerie(s: SessionExercise["series"][number]): number {
  return (s.dureeSecondes ?? (s.repetitions ?? 0) * 3) + s.reposSecondes;
}

function estimerSecondes(exs: SessionExercise[]): number {
  return exs.reduce((t, e) => t + e.series.reduce((u, s) => u + secondesSerie(s), 0), 0);
}

/** Contexte entre les séances, calculé au moment de démarrer. */
export interface ContexteSeance {
  /** Jours depuis la dernière séance faite (null : aucune séance avant). */
  joursDepuisDerniere: number | null;
  /** Séances manquées ou sautées depuis la dernière séance faite. */
  seancesManquees: number;
}

export function ajusterSeance(
  exercisesPrevus: SessionExercise[],
  dureePrevue: number,
  f: FeedbackAvant,
  contexte: ContexteSeance = { joursDepuisDerniere: null, seancesManquees: 0 }
): { exercises: SessionExercise[]; dureeEstimeeMinutes: number; ajustement: AjustementJour } {
  const forme = formeDuJour(f);
  const messages: string[] = [];

  let niveau: NiveauAjustement = "normale";
  if (forme <= -0.5) niveau = "allegee";
  else if (forme <= -0.15) niveau = "legere";
  else if (forme >= 0.5 && f.fatigue <= 2 && f.courbatures <= 2) niveau = "boostee";

  // Moins de 48 h depuis la dernière séance : les muscles n'ont pas fini de récupérer.
  const recuperationCourte = contexte.joursDepuisDerniere !== null && contexte.joursDepuisDerniere < 2;
  // Plusieurs séances manquées : on revient au palier précédent (~ -15 % de volume)
  // au lieu d'enchaîner directement sur le palier prévu, plus difficile.
  const reprise = contexte.seancesManquees >= 2;
  if (niveau === "boostee" && (recuperationCourte || reprise)) niveau = "normale";

  let facteur = { allegee: 0.7, legere: 0.85, normale: 1, boostee: 1.1 }[niveau];
  if (reprise) facteur *= 0.85;
  const reposEnPlus = { allegee: 10, legere: 0, normale: 0, boostee: 0 }[niveau];
  const serieEnMoins = niveau === "allegee" || recuperationCourte;

  if (niveau === "allegee") messages.push("Répétitions et durées réduites d'environ 30 %, une série de moins par exercice et plus de récupération.");
  if (niveau === "legere") messages.push("Répétitions et durées réduites d'environ 15 %.");
  if (niveau === "boostee") messages.push("Tu es en forme : répétitions et durées augmentées d'environ 10 %.");
  if (recuperationCourte && niveau !== "allegee")
    messages.push(
      contexte.joursDepuisDerniere === 0
        ? "Tu as déjà fait une séance aujourd'hui : une série de moins par exercice."
        : "Ta dernière séance date d'hier : une série de moins par exercice pour laisser récupérer tes muscles."
    );
  if (reprise)
    messages.push(`Reprise après ${contexte.seancesManquees} séances manquées : volume ramené au palier précédent (environ 15 % de moins).`);
  if ((recuperationCourte || reprise) && niveau === "normale") niveau = "legere";

  // Courbatures fortes : on évite les impacts (pliométrie) qui sollicitent des muscles déjà endommagés.
  const sansImpact = f.courbatures >= 4;
  // Grosse fatigue ou mauvaise nuit : pliométrie réduite (coordination et explosivité moins bonnes).
  const pliometrieReduite = !sansImpact && (f.fatigue >= 4 || f.sommeil <= 2);

  let exercises = exercisesPrevus;
  if (sansImpact) {
    const sans = exercises.filter((e) => getExercise(e.exerciseId)?.type !== "pliometrie");
    if (sans.length > 0 && sans.length < exercises.length) {
      exercises = sans;
      if (niveau === "normale" || niveau === "boostee") niveau = "legere";
      messages.push("Courbatures marquées : exercices de pliométrie (sauts) retirés pour aujourd'hui.");
    }
  }
  if (pliometrieReduite && exercises.some((e) => getExercise(e.exerciseId)?.type === "pliometrie"))
    messages.push("Fatigue ou mauvaise nuit : une série de pliométrie en moins.");

  exercises = exercises.map((e) => {
    const plio = getExercise(e.exerciseId)?.type === "pliometrie";
    let nb = e.series.length;
    if (serieEnMoins) nb -= 1;
    if (plio && pliometrieReduite) nb -= 1;
    nb = Math.max(Math.min(2, e.series.length), nb);
    return {
      ...e,
      series: e.series.slice(0, nb).map((s) => ({
        ...s,
        repetitions: s.repetitions ? Math.max(4, Math.round(s.repetitions * facteur)) : s.repetitions,
        dureeSecondes: s.dureeSecondes ? Math.max(10, Math.round((s.dureeSecondes * facteur) / 5) * 5) : s.dureeSecondes,
        reposSecondes: s.reposSecondes + reposEnPlus,
      })),
    };
  });

  const avant = estimerSecondes(exercisesPrevus);
  const duree = avant > 0 ? Math.max(5, Math.round((dureePrevue * estimerSecondes(exercises)) / avant)) : dureePrevue;
  if (messages.length === 0) messages.push("Ressenti correct : la séance reste telle que prévue.");
  if (niveau !== "normale" && niveau !== "boostee" && f.motivation <= 2)
    messages.push("Motivation basse : l'important aujourd'hui, c'est de bouger, même une version courte compte.");

  return { exercises, dureeEstimeeMinutes: duree, ajustement: { niveau, messages } };
}
