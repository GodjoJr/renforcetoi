import { describe, expect, it } from "vitest";
import { computeStats, niveauPour, XP, avatarDebloque } from "@/lib/gamification";
import { AVATAR_OPTIONS } from "@/lib/avatars";
import { CADRES, cadreDebloque } from "@/lib/cadres";
import { programme, faireSeancesPassees } from "./helpers";

describe("gamification", () => {
  it("un niveau tous les 500 XP", () => {
    expect(niveauPour(0).niveau).toBe(1);
    expect(niveauPour(499).niveau).toBe(1);
    expect(niveauPour(500).niveau).toBe(2);
    expect(niveauPour(2600).niveau).toBe(6);
  });

  it("300 XP par séance et +100 XP par série de 3", () => {
    const p = faireSeancesPassees(programme({ semainesPassees: 3 }));
    const s = computeStats([p]);
    expect(s.total).toBeGreaterThanOrEqual(5);
    expect(s.bonusSerie).toBe(Math.floor(s.streak / 3) * XP.serie);
  });

  it("un jeton de gel protège la série d'une séance manquée", () => {
    const p = faireSeancesPassees(programme({ semainesPassees: 5 }));
    const passees = p.sessions.filter((x) => x.status === "faite");
    // 6 séances faites (1 jeton gagné à 5), puis une manquée
    const idx = p.sessions.indexOf(passees[6]);
    p.sessions[idx] = { ...p.sessions[idx], status: "manquee" };
    const s = computeStats([p]);
    expect(s.freezesUtilises).toBe(1);
    expect(s.streak).toBeGreaterThan(6);
  });

  it("débloque au plus une récompense (avatar ou cadre) par séance", () => {
    const p = programme({ semainesPassees: 14 });
    const passees = p.sessions.filter((s) => s.date < new Date().toISOString().slice(0, 10));
    const compter = () => {
      const st = computeStats([{ ...p, sessions: [...p.sessions] }]);
      return AVATAR_OPTIONS.filter((a) => avatarDebloque(a.id, st)).length + CADRES.filter((c) => cadreDebloque(c, st)).length;
    };
    let avant = compter();
    for (const s of passees) {
      s.status = "faite";
      const apres = compter();
      expect(apres - avant).toBeLessThanOrEqual(1);
      avant = apres;
    }
  });
});
