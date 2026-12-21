import { describe, expect, it } from "vitest";
import { fusionner } from "@/lib/sync";
import type { DonneesSynchronisees } from "@/lib/store";
import { parseRecompense, normaliserCode, FORMAT_CODE } from "@/lib/recompenses";
import { delaiSecondes } from "@/lib/tentatives";
import { ajusterSeance } from "@/lib/ajustementSeance";
import { replanifier, seancesEnRetard } from "@/lib/replanification";
import { addDays, todayISO } from "@/lib/gamification";
import { getExercise } from "@/lib/exerciseLibrary";
import { programme } from "./helpers";

describe("synchronisation (fusion)", () => {
  const base = programme({ semainesPassees: 1 });
  const etat = (programs = [base], extra: Partial<DonneesSynchronisees> = {}): DonneesSynchronisees => ({
    profile: { id: "u", prenom: "A", dateInscription: "", notificationsActivees: true, heureRappel: "18:00", chargeActivee: true, avatarId: "renard" },
    programs,
    programActifId: programs[0]?.id ?? null,
    ...extra,
  });
  const avecSeance = (i: number, maj: string) => ({
    ...base,
    maj,
    sessions: base.sessions.map((s, j) => (j === i ? { ...s, status: "faite" as const, maj } : s)),
  });

  it("garde les séances validées sur deux appareils différents", () => {
    const f = fusionner(etat([avecSeance(0, "2026-01-01T10:00:00Z")]), etat([avecSeance(1, "2026-01-01T11:00:00Z")]));
    expect(f.programs[0].sessions[0].status).toBe("faite");
    expect(f.programs[0].sessions[1].status).toBe("faite");
  });

  it("la modification la plus récente d'une même séance l'emporte", () => {
    const vieux = { ...base, sessions: base.sessions.map((s, j) => (j === 0 ? { ...s, status: "manquee" as const, maj: "2026-01-01T09:00:00Z" } : s)) };
    const f = fusionner(etat([vieux]), etat([avecSeance(0, "2026-01-01T10:00:00Z")]));
    expect(f.programs[0].sessions[0].status).toBe("faite");
  });

  it("propage la suppression d'un programme", () => {
    const f = fusionner(etat([], { suppressions: { [base.id]: "2026-02-01T00:00:00Z" } }), etat([{ ...base, maj: "2026-01-01T00:00:00Z" }]));
    expect(f.programs).toHaveLength(0);
  });

  it("conserve les codes utilisés des deux côtés", () => {
    const l = etat();
    l.profile = { ...l.profile, codesActives: [{ code: "A", recompenses: ["xp:100"], date: "" }] };
    const d = etat();
    d.profile = { ...d.profile, maj: "2030-01-01T00:00:00Z", codesActives: [{ code: "B", recompenses: ["xp:100"], date: "" }] };
    expect(fusionner(l, d).profile.codesActives?.map((c) => c.code).sort()).toEqual(["A", "B"]);
  });

  it("données sans date de modification : les deux appareils convergent (séance faite gardée)", () => {
    const faite = { ...base, sessions: base.sessions.map((x, j) => (j === 0 ? { ...x, status: "faite" as const } : x)) };
    const tablette = etat([faite]);
    const iphone = etat([base]);
    const surIphone = fusionner(iphone, tablette);
    const surTablette = fusionner(tablette, iphone);
    expect(surIphone.programs[0].sessions[0].status).toBe("faite");
    expect(surTablette.programs[0].sessions[0].status).toBe("faite");
    expect(JSON.stringify(surIphone)).toBe(JSON.stringify(surTablette));
  });

  it("un nouvel appareil prend les données du serveur", () => {
    const distant = etat([base]);
    const f = fusionner(etat([]), distant);
    expect(f.programs).toHaveLength(1);
  });
});

describe("codes secrets", () => {
  it("valide les récompenses", () => {
    expect(parseRecompense("avatar:lion")).toEqual({ type: "avatar", id: "lion" });
    expect(parseRecompense("cadre:or")).toEqual({ type: "cadre", id: "or" });
    expect(parseRecompense("xp:500")).toEqual({ type: "xp", montant: 500 });
    expect(parseRecompense("avatar:inconnu")).toBeNull();
    expect(parseRecompense("xp:abc")).toBeNull();
  });
  it("normalise les codes", () => {
    expect(normaliserCode(" noel 2026 ")).toBe("NOEL2026");
    expect(FORMAT_CODE.test("AB")).toBe(false);
    expect(FORMAT_CODE.test("BIEN-VENUE_1")).toBe(true);
  });
});

describe("délai progressif", () => {
  it("double à chaque échec, plafonné à 60 s", () => {
    expect([0, 1, 2, 3, 4, 7, 20].map(delaiSecondes)).toEqual([0, 1, 2, 4, 8, 60, 60]);
  });
});

describe("ajustement du jour", () => {
  const seance = programme({ objectif: "5km" }).sessions.find((s) => s.exercises.some((e) => getExercise(e.exerciseId)?.role === "pliometrie"))!;
  const forme = { sommeil: 5, motivation: 5, fatigue: 1, courbatures: 1 };
  it("retire les sauts en cas de courbatures marquées", () => {
    const r = ajusterSeance(seance.exercises, 25, { ...forme, courbatures: 4 });
    expect(r.exercises.some((e) => getExercise(e.exerciseId)?.role === "pliometrie")).toBe(false);
  });
  it("allège une séance qui suit la précédente de moins de 48 h", () => {
    // séance à 3 séries (on ne descend jamais sous 2 séries)
    const longue = programme({ niveau: "avance", duree: 30 }).sessions.find((x) => x.exercises.some((e) => e.series.length >= 3))!;
    const series = (exs: typeof longue.exercises) => exs.reduce((t, e) => t + e.series.length, 0);
    const r = ajusterSeance(longue.exercises, 30, forme, { joursDepuisDerniere: 1, seancesManquees: 0 });
    expect(series(r.exercises)).toBeLessThan(series(longue.exercises));
    expect(r.ajustement.messages.join(" ")).toMatch(/hier/);
  });
});

describe("replanification", () => {
  it("rattrape le retard sans dépasser la veille de la course", () => {
    const p = programme({ semainesPassees: 3, semainesRestantes: 4 });
    expect(seancesEnRetard(p).length).toBeGreaterThan(0);
    const { program } = replanifier(p);
    expect(seancesEnRetard(program)).toHaveLength(0);
    const limite = addDays(p.dateCompetition, -1);
    expect(program.sessions.filter((s) => s.status !== "manquee").every((s) => s.date <= limite)).toBe(true);
    expect(program.sessions.filter((s) => s.status === "deplacee").every((s) => s.date >= todayISO())).toBe(true);
  });
});

describe("échauffement", () => {
  it("dure 2 min 30 au maximum", async () => {
    const { echauffementPourDuree, ECHAUFFEMENT_MAX_SECONDES } = await import("@/lib/echauffement");
    for (const m of [1, 2, 3, 5]) {
      expect(echauffementPourDuree(m).reduce((t, x) => t + x.secondes, 0)).toBeLessThanOrEqual(ECHAUFFEMENT_MAX_SECONDES);
    }
  });
});

describe("notes de patch", () => {
  it("par version mineure uniquement (1.X), pas pour les 1.X.Y", async () => {
    const { nouveautesDepuis, NOUVEAUTES } = await import("@/lib/nouveautes");
    expect(nouveautesDepuis("1.8.1")).toEqual(NOUVEAUTES);
    expect(nouveautesDepuis("1.9")).toEqual([]);
    expect(nouveautesDepuis("1.9.4")).toEqual([]); // un correctif 1.9.x ne réaffiche rien
    expect(nouveautesDepuis(null)).toEqual(NOUVEAUTES);
  });
});
