import { afterEach, describe, expect, it } from "vitest";
import { definirExercicesExclus, remplacerExercicesBloques } from "@/lib/programGenerator";
import { getExercise } from "@/lib/exerciseLibrary";
import { programme } from "./helpers";

afterEach(() => definirExercicesExclus([]));

describe("exercices bloqués", () => {
  it("les remplace par un équivalent dans les séances à venir, sans toucher aux séances faites", () => {
    const p0 = programme();
    const cible = p0.sessions[0].exercises[0].exerciseId;
    const role = getExercise(cible)!.role;
    const p = { ...p0, sessions: p0.sessions.map((s, i) => (i === 0 ? { ...s, status: "faite" as const } : s)) };
    const r = remplacerExercicesBloques(p, [cible], true);

    expect(r.sessions[0].exercises.some((e) => e.exerciseId === cible)).toBe(true); // séance faite intacte
    const avenir = r.sessions.filter((s) => s.status === "a_venir");
    expect(avenir.every((s) => s.exercises.every((e) => e.exerciseId !== cible))).toBe(true);
    // Le remplaçant d'une séance qui contenait l'exercice garde le même rôle.
    const i = p.sessions.findIndex((s, k) => k > 0 && s.exercises.some((e) => e.exerciseId === cible));
    if (i > 0) {
      const ids = new Set(p.sessions[i].exercises.map((e) => e.exerciseId));
      const nouveaux = r.sessions[i].exercises.filter((e) => !ids.has(e.exerciseId));
      expect(nouveaux.length).toBeGreaterThan(0);
      expect(getExercise(nouveaux[0].exerciseId)!.role).toBe(role);
    }
  });

  it("ne les propose plus à la génération", () => {
    const cible = programme().sessions[0].exercises[0].exerciseId;
    definirExercicesExclus([cible]);
    const p = programme();
    expect(p.sessions.every((s) => s.exercises.every((e) => e.exerciseId !== cible))).toBe(true);
  });
});
