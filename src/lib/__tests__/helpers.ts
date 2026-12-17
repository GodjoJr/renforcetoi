import { generateProgram } from "@/lib/programGenerator";
import { addDays, todayISO } from "@/lib/gamification";
import type { Objectif, Niveau, Program } from "@/types";

/** Programme de test démarré il y a `semainesPassees` semaines. */
export function programme(opts: { objectif?: Objectif; niveau?: Niveau; seances?: number; semainesPassees?: number; duree?: number; semainesRestantes?: number } = {}): Program {
  const t = todayISO();
  return generateProgram({
    objectif: opts.objectif ?? "10km",
    niveau: opts.niveau ?? "intermediaire",
    dateDebut: addDays(t, -7 * (opts.semainesPassees ?? 0)),
    dateCompetition: addDays(t, 7 * (opts.semainesRestantes ?? 16)),
    seancesParSemaine: opts.seances ?? 2,
    joursDisponibles: [1, 3, 5].slice(0, opts.seances ?? 2),
    intensite: "moderee",
    avecCharge: true,
    dureeMaxMinutes: opts.duree ?? 25,
  });
}

/** Marque comme faites toutes les séances passées. */
export function faireSeancesPassees(p: Program): Program {
  const t = todayISO();
  return { ...p, sessions: p.sessions.map((s) => (s.date < t ? { ...s, status: "faite" as const, dateRealisation: s.date } : s)) };
}
