import { describe, expect, it } from "vitest";
import { computeStats, niveauPour, XP, avatarDebloque } from "@/lib/gamification";
import { AVATAR_OPTIONS } from "@/lib/avatars";
import { CADRES, cadreDebloque } from "@/lib/cadres";
import { programme, faireSeancesPassees } from "./helpers";

describe("gamification", () => {
  it("courbe de niveaux : 300 XP pour le niveau 2, puis +25 par niveau, plafonnée à 900", () => {
    expect(niveauPour(0).niveau).toBe(1);
    expect(niveauPour(625).niveau).toBe(3); // 300 + 325
    expect(niveauPour(624).niveau).toBe(2);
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

  it("une récompense du parcours toutes les 1 à 3 séances, avec la seule XP de base", async () => {
    const { PARCOURS } = await import("@/lib/parcours");
    let precedent = 0;
    for (let k = 1, niveauAvant = 1; niveauAvant <= PARCOURS.length + 1; k++) {
      const niveau = niveauPour(k * XP.seance).niveau;
      if (niveau > niveauAvant) {
        expect(k - precedent).toBeLessThanOrEqual(3);
        precedent = k;
      }
      niveauAvant = niveau;
      expect(k - precedent).toBeLessThanOrEqual(3);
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
    expect(AVATAR_OPTIONS.filter((a) => !a.exclusif && a.id !== "trophee").every((a) => avatarDebloque(a.id, s))).toBe(true);
    expect(CADRES.every((c) => cadreDebloque(c, s))).toBe(true);
    expect(JALONS.filter((j) => j.id !== "programme").every((j) => s.jalons.includes(j.id))).toBe(true);
  });
});

describe("avatars", () => {
  it("25 avatars, ordre commun → rare → non-animaux, trophée en fin de programme", async () => {
    const { getAvatar, ANCIENS_AVATARS } = await import("@/lib/avatars");
    expect(AVATAR_OPTIONS).toHaveLength(25);
    expect(getAvatar("paon").id).toBe("poulpe");
    expect(getAvatar("velo").id).toBe("trophee");
    expect(Object.keys(ANCIENS_AVATARS).length).toBeGreaterThan(0);
    const s = computeStats([programme()]);
    expect(avatarDebloque("trophee", s)).toBe(false);
    expect(avatarDebloque("trophee", { ...s, programmeTermine: true })).toBe(true);
  });
});
