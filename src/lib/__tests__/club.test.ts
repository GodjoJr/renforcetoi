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

describe("niveaux des personnages", () => {
  it("entre 3 et 10 selon leur elo", () => {
    const t = todayISO();
    for (const semaines of [1, 8, 30]) {
      const ref = programme({ semainesPassees: semaines, seances: 3 }).sessions;
      const n = PERSONNAGES.map((p) => membrePersonnage(p, ref, t, `${t}T23:59`).membre.niveau);
      expect(n[0]).toBeGreaterThanOrEqual(3);
      expect(n[2]).toBeLessThanOrEqual(10);
      expect(n[0]).toBeLessThanOrEqual(n[1]);
      expect(n[1]).toBeLessThanOrEqual(n[2]);
    }
  });
});

describe("commentaires partagés", () => {
  it("texte brut uniquement, sans balises ni caractères invisibles, 280 caractères max", async () => {
    const { nettoyerCommentaire } = await import("@/lib/club");
    expect(nettoyerCommentaire('<script>alert("x")</script>Super‮ séance')).toBe('alert("x")Super séance');
    expect(nettoyerCommentaire("   ")).toBeUndefined();
    expect(nettoyerCommentaire("a".repeat(500))!.length).toBe(280);
  });
});

describe("étapes du fil", () => {
  it("annonce les paliers de séances et les séries d'affilée", () => {
    const t = todayISO();
    const ref = programme({ semainesPassees: 2, seances: 3 }).sessions;
    const hugo = PERSONNAGES[2];
    const r = membrePersonnage({ ...hugo, elo: 1500 }, ref, t, `${t}T23:59`); // assiduité 100 %
    const textes = r.evenements.map((e) => e.texte);
    expect(textes).toContain("a fait sa toute première séance");
    expect(textes).toContain("a atteint 5 séances");
    expect(textes).toContain("enchaîne 3 séances d'affilée");
    expect(textes.some((x) => x.includes("débloqué"))).toBe(false);
  });
});

describe("fil du Club : séances terminées", () => {
  it("ne garde que les séances, avec leurs étapes en pastilles et leur contenu", async () => {
    const { filDesSeances, detailSeance } = await import("@/lib/club");
    const ev = [
      { id: "u:s:1", membreId: "u", quand: "2026-12-01T10:00:00", emoji: "✅", texte: "a terminé sa séance « Force »" },
      { id: "u:j:1", membreId: "u", quand: "2026-12-01T10:00:01", emoji: "🐣", texte: "a fait sa toute première séance" },
      { id: "u:m:2026-11", membreId: "u", quand: "2026-11-28T20:00:00", emoji: "🥇", texte: "a gagné la médaille" },
    ];
    const fil = filDesSeances(ev);
    expect(fil.map((e) => e.id)).toEqual(["u:s:1"]);
    expect(fil[0].etapes).toEqual(["🐣 fait sa toute première séance"]);

    const d = detailSeance({
      dureeEstimeeMinutes: 20,
      exercises: [{ id: "a", exerciseId: "squat", series: [1, 2, 3].map((i) => ({ id: `${i}`, repetitions: 12, reposSecondes: 60 })) }],
    });
    expect(d.duree).toBe(20);
    expect(d.exercices[0]).toEqual({ nom: expect.any(String), detail: "3 × 12 reps" });
  });
});
