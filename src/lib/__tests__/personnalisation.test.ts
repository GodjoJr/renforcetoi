import { describe, expect, it } from "vitest";
import { personnaliser, estimerDureeMinutes, echauffementPour } from "@/lib/programGenerator";
import { getExercise } from "@/lib/exerciseLibrary";
import { programme } from "./helpers";

describe("personnalisation d'une séance", () => {
  const p = programme({ duree: 25 });
  const [s0, s1] = p.sessions;
  const types = (ex: typeof s0.exercises) => ex.map((e) => getExercise(e.exerciseId)!.type);

  it("100 % gainage : uniquement du gainage, dans la durée prévue", () => {
    const q = personnaliser(p, s0.id, { gainage: 100 }, true);
    const s = q.sessions[0];
    expect(s.exercises.length).toBeGreaterThan(0);
    expect(types(s.exercises).every((t) => t === "gainage")).toBe(true);
    expect(estimerDureeMinutes(s.exercises, echauffementPour(25))).toBeLessThanOrEqual(25);
    expect(q.sessions[1]).toBe(s1); // les autres séances ne changent pas
  });

  it("respecte à peu près les proportions", () => {
    const s = personnaliser(p, s0.id, { renforcement_bas: 50, gainage: 50 }, true).sessions[0];
    const t = types(s.exercises);
    expect(t.filter((x) => x === "gainage").length).toBeGreaterThan(0);
    expect(t.filter((x) => x === "renforcement_bas").length).toBeGreaterThan(0);
  });

  it("ne modifie que la séance choisie, puis peut revenir au programme", () => {
    const q = personnaliser(p, s0.id, { gainage: 100 }, true);
    expect(q.sessions.slice(1)).toEqual(p.sessions.slice(1));
    const r = personnaliser(q, s0.id, null, true);
    expect(r.sessions[0].repartition).toBeUndefined();
    expect(types(r.sessions[0].exercises).some((t) => t !== "gainage")).toBe(true);
  });

});

describe("réglages d'un programme en cours", async () => {
  const { modifierReglages } = await import("@/lib/programGenerator");
  const { todayISO, parseISO } = await import("@/lib/gamification");
  it("recalcule les séances à venir sans toucher aux passées", () => {
    const p = programme({ semainesPassees: 3, seances: 2 });
    const t = todayISO();
    p.sessions = p.sessions.map((s) => (s.date < t ? { ...s, status: "faite" as const } : s));
    const q = modifierReglages(p, { intensite: "intense", seancesParSemaine: 3, joursDisponibles: [1, 3, 5], dureeMaxMinutes: 15 }, true, t);
    expect(q.sessions.filter((s) => s.date < t)).toEqual(p.sessions.filter((s) => s.date < t));
    const futures = q.sessions.filter((s) => s.date >= t);
    expect(futures.every((s) => [1, 3, 5].includes(parseISO(s.date).getDay()))).toBe(true);
    expect(futures.every((s) => s.dureeEstimeeMinutes <= 15)).toBe(true);
    expect(q.intensite).toBe("intense");
  });
});
