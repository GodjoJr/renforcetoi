import { describe, expect, it } from "vitest";
import { assainir, membrePersonnage, PERSONNAGES, reactionsPersonnages } from "@/lib/club";
import { addDays, todayISO } from "@/lib/gamification";
import { programme } from "./helpers";

describe("club", () => {
  it("anti-triche : pas de séance faite dans le futur ni plus de 2 par jour", () => {
    const p = programme({ semainesPassees: 2 });
    const t = todayISO();
    const triche = { ...p, sessions: p.sessions.map((s) => ({ ...s, status: "faite" as const, dateRealisation: s.date > t ? s.date : t })) };
    const ok = assainir([triche], t)[0].sessions.filter((s) => s.status === "faite");
    expect(ok.every((s) => s.date <= t)).toBe(true);
    expect(ok.filter((s) => s.dateRealisation === t).length).toBeLessThanOrEqual(2);
  });

  it("les personnages sont identiques pour tout le monde et n'ont rien dans le futur", () => {
    const t = todayISO();
    const ref = programme({ semainesPassees: 6 }).sessions;
    const a = membrePersonnage(PERSONNAGES[2], ref, t, `${t}T23:59`);
    expect(membrePersonnage(PERSONNAGES[2], ref, t, `${t}T23:59`)).toEqual(a);
    expect(a.membre.niveau).toBeGreaterThan(1);
    expect(a.evenements.every((e) => e.quand.slice(0, 10) <= t && e.quand.slice(0, 10) >= addDays(t, -21))).toBe(true);
  });

  it("les personnages réagissent aux vrais comptes, pas entre eux", () => {
    const e = { id: "u1:s:x", membreId: "u1", quand: "", emoji: "", texte: "" };
    expect(reactionsPersonnages(e)).toEqual(reactionsPersonnages(e));
    expect(reactionsPersonnages({ ...e, membreId: "bot-lea" })).toEqual([]);
  });
});

describe("personnages calés sur le programme", () => {
  it("ont une assiduité croissante avec leur elo, sous celle du programme", async () => {
    const { assiduite } = await import("@/lib/club");
    const ref = programme({ semainesPassees: 12, seances: 3 }).sessions;
    const t = todayISO();
    const faites = PERSONNAGES.map((p) => membrePersonnage(p, ref, t, `${t}T23:59`).membre.niveau);
    expect(PERSONNAGES.map(assiduite)).toEqual([400 / 1500, 800 / 1500, 1200 / 1500]);
    expect(faites[0]).toBeLessThanOrEqual(faites[1]);
    expect(faites[1]).toBeLessThanOrEqual(faites[2]);
  });
});
