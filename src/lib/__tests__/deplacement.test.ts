import { describe, expect, it } from "vitest";
import { modifierReglages } from "@/lib/programGenerator";
import { fusionner, seancesEnDoublon } from "@/lib/sync";
import { addDays, todayISO } from "@/lib/gamification";
import { useStore, type DonneesSynchronisees } from "@/lib/store";
import { programme } from "./helpers";
import type { Program, UserProfile } from "@/types";

const doublons = (p: Program) => {
  const vus = new Map<string, number>();
  for (const s of p.sessions) vus.set(s.date, (vus.get(s.date) ?? 0) + 1);
  return [...vus].filter(([, n]) => n > 1);
};
const profil = { id: "u", prenom: "A" } as UserProfile;

describe("séances déplacées puis nombre de séances changé (synchro)", () => {
  it("les séances remplacées ne reviennent pas du serveur", () => {
    const t = todayISO();
    const serveur: Program = { ...programme({ seances: 2 }), maj: "2026-01-01T00:00:00.000Z" };
    useStore.setState({ programs: [serveur], profile: profil, suppressions: {} });
    const avant: DonneesSynchronisees = { profile: profil, programs: [serveur], programActifId: serveur.id };
    // Deux séances déplacées, puis 3 séances par semaine.
    const f = serveur.sessions.filter((s) => s.date >= t);
    useStore.getState().moveSession(f[0].id, addDays(f[0].date, 1));
    useStore.getState().moveSession(f[1].id, addDays(f[1].date, 1));
    useStore.getState().modifierProgramme(serveur.id, { intensite: serveur.intensite, seancesParSemaine: 3, joursDisponibles: [1, 3, 5], dureeMaxMinutes: serveur.dureeMaxMinutes });
    useStore.getState().horodaterChangements(avant);
    const { profile, programs, programActifId, suppressions } = useStore.getState();

    const fusion = fusionner({ profile, programs, programActifId, suppressions }, { profile: profil, programs: [serveur], programActifId: serveur.id });
    expect(doublons(fusion.programs[0])).toEqual([]);
  });

  it("répare les comptes déjà touchés sans toucher un déplacement volontaire", () => {
    const base = { programId: "p", titre: "", typesPrincipaux: [], dureeEstimeeMinutes: 20, semaine: 1, phase: "base" as const, exercises: [] };
    const sessions = [
      { ...base, id: "ancienne", date: "2027-01-04", status: "a_venir" as const, maj: "2026-01-01" },
      { ...base, id: "nouvelle", date: "2027-01-04", status: "a_venir" as const, maj: "2026-02-01" },
      { ...base, id: "deplacee-ancienne", date: "2027-01-06", status: "deplacee" as const, maj: "2026-01-01" },
      { ...base, id: "recree", date: "2027-01-06", status: "a_venir" as const, maj: "2026-02-01" },
      { ...base, id: "prevue", date: "2027-01-08", status: "a_venir" as const, maj: "2026-01-01" },
      { ...base, id: "deplacee-volontaire", date: "2027-01-08", status: "deplacee" as const, maj: "2026-02-01" },
    ];
    expect(seancesEnDoublon(sessions).sort()).toEqual(["ancienne", "deplacee-ancienne"]);
  });
});
