import { describe, expect, it } from "vitest";
import { defisDeLaSemaine, missionDuMois, XP_DEFI } from "@/lib/defis";
import { computeStats, weekStart, todayISO } from "@/lib/gamification";
import { programme, faireSeancesPassees } from "./helpers";

describe("défis de la semaine", () => {
  const p = programme({ semainesPassees: 6 });
  const lundi = weekStart(p.sessions[4].date);

  it("propose 3 défis distincts quand des séances sont prévues", () => {
    const d = defisDeLaSemaine(lundi, p.sessions);
    expect(d).toHaveLength(3);
    expect(new Set(d.map((x) => x.id)).size).toBe(3);
    expect(d[0].id).toBe("seances");
  });

  it("donne toujours les mêmes défis pour une même semaine", () => {
    expect(defisDeLaSemaine(lundi, p.sessions)).toEqual(defisDeLaSemaine(lundi, p.sessions));
  });

  it("aucun défi sans séance prévue", () => {
    expect(defisDeLaSemaine("2000-01-03", p.sessions)).toEqual([]);
  });

  it("chaque défi réussi rapporte de l'XP", () => {
    const s = computeStats([faireSeancesPassees(p)]);
    expect(s.defisReussis).toBeGreaterThan(0);
    expect(s.xpDefis).toBe(s.defisReussis * XP_DEFI);
  });
});

describe("mission du mois", () => {
  it("donne une médaille quand toutes les séances du mois sont faites", () => {
    const p = faireSeancesPassees(programme({ semainesPassees: 10 }));
    const moisPasse = [...new Set(p.sessions.filter((s) => s.date < todayISO()).map((s) => s.date.slice(0, 7)))].sort()[1];
    const m = missionDuMois(moisPasse, p.sessions);
    expect(m).not.toBeNull();
    expect(m!.objectif).toBeGreaterThanOrEqual(2);
    expect(m!.actuel).toBe(m!.objectif); // médaille obtenue : barre pleine
    expect(computeStats([p]).medailles.map((x) => x.mois)).toContain(moisPasse);
  });
});

describe("seuil caché de la mission", () => {
  it("varie entre 50 % et 70 % selon le mois", async () => {
    const { seuilMission } = await import("@/lib/defis");
    const seuils = Array.from({ length: 24 }, (_, i) => seuilMission(`2026-${String((i % 12) + 1).padStart(2, "0")}${i > 11 ? "x" : ""}`));
    expect(Math.min(...seuils)).toBeGreaterThanOrEqual(0.5);
    expect(Math.max(...seuils)).toBeLessThanOrEqual(0.7);
    expect(new Set(seuils).size).toBeGreaterThan(3);
  });
});
