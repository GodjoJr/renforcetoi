import { describe, expect, it } from "vitest";
import { CATALOGUE, ESPECES, grainesDepensees, grainesGagnees, humeur } from "@/lib/compagnon";
import { computeStats, todayISO } from "@/lib/gamification";
import { fusionner } from "@/lib/sync";
import { programme, faireSeancesPassees } from "./helpers";

describe("compagnon", () => {
  it("sprites 16×16 et objets valides", () => {
    for (const e of Object.values(ESPECES)) {
      expect(e.a).toHaveLength(16);
      expect(e.a.every((r) => r.length === 16)).toBe(true);
    }
    expect(new Set(CATALOGUE.map((o) => o.id)).size).toBe(CATALOGUE.length);
  });

  it("graines gagnées avec les séances, tout le catalogue en environ 8 semaines à 3 séances", () => {
    const s = computeStats([faireSeancesPassees(programme({ semainesPassees: 8, seances: 3 }))]);
    const total = CATALOGUE.reduce((t, o) => t + o.prix, 0);
    expect(grainesGagnees(s)).toBeGreaterThanOrEqual(total * 0.8);
    expect(grainesDepensees({ espece: "renard", nom: "x", possedes: ["plante", "inconnu"], equipes: {} })).toBe(30);
  });

  it("humeur : fatigué après 2 séances manquées, jamais pire", () => {
    const p = programme({ semainesPassees: 3 });
    expect(humeur([p], todayISO())).toBe("fatigue");
    expect(humeur([faireSeancesPassees(p)], todayISO())).not.toBe("fatigue");
  });

  it("synchro : les achats des deux appareils sont conservés", () => {
    const base = { id: "u", prenom: "A", dateInscription: "", notificationsActivees: true, heureRappel: "18:00", chargeActivee: true, avatarId: "renard" };
    const a = { profile: { ...base, compagnon: { espece: "chat" as const, nom: "Mimi", possedes: ["plante"], equipes: {} } }, programs: [], programActifId: null };
    const b = { profile: { ...base, maj: "2030-01-01", compagnon: { espece: "chat" as const, nom: "Mimi", possedes: ["tapis"], equipes: {} } }, programs: [], programActifId: null };
    expect(fusionner(a, b).profile.compagnon?.possedes.sort()).toEqual(["plante", "tapis"]);
  });
});

describe("œufs", () => {
  it("3 œufs différents en 16×16, fissure visible", async () => {
    const { spriteOeuf } = await import("@/lib/compagnon");
    const oeufs = (["renard", "lapin", "chat"] as const).map((e) => spriteOeuf(e).join());
    expect(new Set(oeufs).size).toBe(3);
    expect(spriteOeuf("chat", true).join()).not.toBe(spriteOeuf("chat").join());
    expect(spriteOeuf("lapin").every((r) => r.length === 16)).toBe(true);
  });
});

describe("objets exclusifs", () => {
  it("un par catégorie, gratuits, offerts par code", async () => {
    const { CATEGORIES } = await import("@/lib/compagnon");
    const { parseRecompense, extrasDepuisCodes } = await import("@/lib/recompenses");
    const caches = CATALOGUE.filter((o) => o.cache);
    expect(CATEGORIES.every((k) => caches.filter((o) => k.emplacements.includes(o.emplacement)).length === 1)).toBe(true);
    expect(parseRecompense("objet:arcade")).toEqual({ type: "objet", id: "arcade" });
    expect(extrasDepuisCodes([{ code: "X", recompenses: ["objet:lunettes"], date: "" }]).objets.has("lunettes")).toBe(true);
  });
});

describe("graines par code et changement de compagnon", () => {
  it("code graines:<n> et changement à 150", async () => {
    const { parseRecompense, extrasDepuisCodes } = await import("@/lib/recompenses");
    const { PRIX_CHANGEMENT } = await import("@/lib/compagnon");
    expect(parseRecompense("graines:200")).toEqual({ type: "graines", montant: 200 });
    expect(parseRecompense("graines:abc")).toBeNull();
    expect(extrasDepuisCodes([{ code: "A", recompenses: ["graines:100", "graines:50"], date: "" }]).graines).toBe(150);
    expect(grainesDepensees({ espece: "chat", nom: "M", possedes: ["plante"], equipes: {}, changements: 2 })).toBe(30 + 2 * PRIX_CHANGEMENT);
  });
});
