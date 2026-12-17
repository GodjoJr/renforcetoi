import { describe, expect, it } from "vitest";
import { addDays, parseISO } from "@/lib/gamification";
import { changerDureeMax, estimerDureeMinutes, echauffementPour, planifierSemaines } from "@/lib/programGenerator";
import { getExercise } from "@/lib/exerciseLibrary";
import { programme } from "./helpers";

describe("générateur de programmes", () => {
  it("adapte le contenu à l'objectif", () => {
    const court = programme({ objectif: "5km" }).sessions.map((s) => s.exercises.map((e) => e.exerciseId).join());
    const long = programme({ objectif: "marathon" }).sessions.map((s) => s.exercises.map((e) => e.exerciseId).join());
    expect(court).not.toEqual(long);
  });

  it("ne place aucune séance dans les 2 jours avant la course", () => {
    const p = programme();
    const limite = addDays(p.dateCompetition, -3);
    expect(p.sessions.every((s) => s.date <= limite)).toBe(true);
  });

  it("respecte les jours disponibles", () => {
    const p = programme({ seances: 3 });
    expect(p.sessions.every((s) => p.joursDisponibles.includes(parseISO(s.date).getDay()))).toBe(true);
  });

  it.each([5, 10, 15, 20, 25, 30])("tient dans une durée maximale de %i min", (duree) => {
    const p = programme({ duree, niveau: "avance", seances: 3 });
    expect(Math.max(...p.sessions.map((s) => estimerDureeMinutes(s.exercises, echauffementPour(duree))))).toBeLessThanOrEqual(duree);
  });

  it("ne propose pas de sauts à fort impact aux débutants", () => {
    const p = programme({ niveau: "debutant" });
    expect(p.sessions.some((s) => s.exercises.some((e) => getExercise(e.exerciseId)?.impact === "fort"))).toBe(false);
  });

  it("varie les exercices au fil du programme", () => {
    const p = programme();
    const distincts = new Set(p.sessions.flatMap((s) => s.exercises.map((e) => e.exerciseId)));
    expect(distincts.size).toBeGreaterThanOrEqual(15);
  });

  it("planifie un affûtage plus long pour le marathon", () => {
    const affutage = (o: "10km" | "marathon") => planifierSemaines(16, o).filter((w) => w.phase === "affutage").length;
    expect(affutage("marathon")).toBeGreaterThan(affutage("10km"));
  });

  it("changer la durée ne modifie pas les séances déjà faites", () => {
    const p = programme({ duree: 30 });
    p.sessions[0] = { ...p.sessions[0], status: "faite" };
    const q = changerDureeMax(p, 10, true);
    expect(q.sessions[0].exercises).toEqual(p.sessions[0].exercises);
    expect(Math.max(...q.sessions.slice(1).map((s) => s.dureeEstimeeMinutes))).toBeLessThanOrEqual(10);
  });
});
