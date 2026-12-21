import { describe, expect, it } from "vitest";
import { generateProgram } from "@/lib/programGenerator";
import { getExercise } from "@/lib/exerciseLibrary";
import { addDays, todayISO } from "@/lib/gamification";
import type { ExerciseType, Ponderation, Program } from "@/types";

const gen = (ponderation?: Ponderation) =>
  generateProgram({
    objectif: "10km",
    niveau: "intermediaire",
    dateDebut: todayISO(),
    dateCompetition: addDays(todayISO(), 7 * 12),
    seancesParSemaine: 3,
    joursDisponibles: [1, 3, 5],
    intensite: "moderee",
    avecCharge: true,
    dureeMaxMinutes: 30,
    ponderation,
  });
const part = (p: Program, t: ExerciseType) => {
  const tous = p.sessions.flatMap((s) => s.exercises.map((e) => getExercise(e.exerciseId)!.type));
  return tous.filter((x) => x === t).length / tous.length;
};

describe("pondération des catégories", () => {
  it("note 5 : plus de place ; note 1 : beaucoup moins", () => {
    const neutre = gen();
    const p = gen({ renforcement_haut: 5, gainage: 1 });
    expect(part(p, "renforcement_haut")).toBeGreaterThan(part(neutre, "renforcement_haut"));
    expect(part(p, "gainage")).toBeLessThan(part(neutre, "gainage") / 2);
    expect(p.ponderation).toEqual({ renforcement_haut: 5, gainage: 1 });
    expect(p.sessions.every((s) => s.exercises.length > 0 && !s.repartition)).toBe(true);
  });

  it("toutes les notes à 3 : programme identique au défaut, rien d'enregistré", () => {
    const p = gen({ renforcement_bas: 3, gainage: 3 });
    expect(p.ponderation).toBeUndefined();
    expect(p.sessions.map((s) => s.exercises.map((e) => e.exerciseId))).toEqual(gen().sessions.map((s) => s.exercises.map((e) => e.exerciseId)));
  });
});
