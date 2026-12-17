import { describe, expect, it } from "vitest";
import { computeStats, niveauPour, XP, avatarDebloque } from "@/lib/gamification";
import { AVATAR_OPTIONS } from "@/lib/avatars";
import { CADRES, cadreDebloque } from "@/lib/cadres";
import { programme, faireSeancesPassees } from "./helpers";

describe("gamification", () => {
  it("courbe de niveaux : 400 XP pour le niveau 2, puis +100 par niveau, plafonnée à 1200", () => {
    expect(niveauPour(0).niveau).toBe(1);
    expect(niveauPour(900).niveau).toBe(3); // 400 + 500
    expect(niveauPour(899).niveau).toBe(2);
  });

  it("+100 XP par série de 3", () => {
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

  it("débloque au plus une récompense du parcours par séance", () => {
    const p = programme({ semainesPassees: 14 });
    const passees = p.sessions.filter((s) => s.date < new Date().toISOString().slice(0, 10));
    const compter = () => {
      const st = computeStats([{ ...p, sessions: [...p.sessions] }]);
      return AVATAR_OPTIONS.filter((a) => avatarDebloque(a.id, st)).length + CADRES.filter((c) => c.id !== "saison" && cadreDebloque(c, st)).length;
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

describe("progression rapide", () => {
  it("la première séance ne fait pas sauter plusieurs niveaux", () => {
    const p = programme();
    p.sessions[0] = { ...p.sessions[0], status: "faite", date: p.sessions[0].date };
    expect(computeStats([p]).niveau.niveau).toBeLessThanOrEqual(3);
  });

  it("tout est débloqué en 8 semaines à 3 séances par semaine (hors badges)", async () => {
    const { titresDe, TITRES_POSSIBLES } = await import("@/lib/titres");
    const { JALONS, avatarDebloque } = await import("@/lib/gamification");
    const p = faireSeancesPassees(programme({ semainesPassees: 8, seances: 3 }));
    p.sessions = p.sessions.map((s) => (s.status === "faite" ? { ...s, feedbackAvant: { sommeil: 4, motivation: 4, fatigue: 2, courbatures: 2 } } : s));
    const s = computeStats([p]);
    // le titre médaille dépend du calendrier (mois) : tous les autres doivent être obtenus
    expect(titresDe(s, "femme").length).toBeGreaterThanOrEqual(TITRES_POSSIBLES.length - 1);
    expect(s.total).toBeGreaterThanOrEqual(23);
    expect(AVATAR_OPTIONS.filter((a) => !a.exclusif).every((a) => avatarDebloque(a.id, s))).toBe(true);
    expect(CADRES.every((c) => cadreDebloque(c, s))).toBe(true);
    expect(JALONS.filter((j) => j.id !== "programme").every((j) => s.jalons.includes(j.id))).toBe(true);
  });
});
