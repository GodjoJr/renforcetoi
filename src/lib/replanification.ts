import { Program, Session } from "@/types";
import { addDays, parseISO, todayISO, weekStart } from "./gamification";

export const estAFaire = (s: Session) => s.status === "a_venir" || s.status === "deplacee";
export const estEnRetard = (s: Session, today = todayISO()) => estAFaire(s) && s.date < today;

export function seancesEnRetard(p: Program | undefined, today = todayISO()): Session[] {
  return (p?.sessions ?? []).filter((s) => estEnRetard(s, today)).sort((a, b) => a.date.localeCompare(b.date));
}

function deplacer(s: Session, date: string): Session {
  if (s.date === date) return s;
  return { ...s, dateInitiale: s.dateInitiale ?? s.date, date, status: "deplacee" };
}

/** Échange les dates de deux séances. */
export function echanger(p: Program, idA: string, idB: string): Program {
  const a = p.sessions.find((s) => s.id === idA);
  const b = p.sessions.find((s) => s.id === idB);
  if (!a || !b) return p;
  return { ...p, sessions: p.sessions.map((s) => (s.id === idA ? deplacer(s, b.date) : s.id === idB ? deplacer(s, a.date) : s)) };
}

/** Marque comme sautées toutes les séances en retard ; le reste du planning ne bouge pas. */
export function passerRetard(p: Program, today = todayISO()): Program {
  return { ...p, sessions: p.sessions.map((s) => (estEnRetard(s, today) ? { ...s, status: "manquee" as const } : s)) };
}

/** Prochain jour disponible du programme (strictement après `apres`). */
export function prochainJourDispo(p: Program, apres: string): string {
  let d = addDays(apres, 1);
  for (let i = 0; i < 14; i++, d = addDays(d, 1)) if (p.joursDisponibles.includes(parseISO(d).getDay())) return d;
  return addDays(apres, 1);
}

/**
 * Reprend là où on en était : les séances en retard sont replacées à partir
 * d'aujourd'hui sur les jours disponibles, et les suivantes ne sont décalées
 * que si nécessaire (une séance déjà assez tard garde sa date). On respecte le
 * nombre de séances par semaine et la date de la compétition. S'il n'y a pas
 * assez de place avant la course, on saute les dernières séances prévues avant
 * l'affûtage : la progression reprend là où on s'était arrêté et l'affûtage
 * reste intact juste avant le jour J.
 * Renvoie le programme et le nombre de séances sautées.
 */
export function replanifier(p: Program, today = todayISO()): { program: Program; sautees: number } {
  const aFaire = p.sessions.filter(estAFaire).sort((a, b) => a.date.localeCompare(b.date));
  const limite = addDays(p.dateCompetition.slice(0, 10), -1);
  const parSemaineFaites = new Map<string, number>();
  for (const s of p.sessions)
    if (s.status === "faite") {
      const k = weekStart(s.dateRealisation ?? s.date);
      parSemaineFaites.set(k, (parSemaineFaites.get(k) ?? 0) + 1);
    }

  const placer = (liste: Session[]): Map<string, string> | null => {
    const charge = new Map(parSemaineFaites);
    const dates = new Map<string, string>();
    let dernier = addDays(today, -1);
    const libre = (d: string) => (charge.get(weekStart(d)) ?? 0) < p.seancesParSemaine;
    for (const s of liste) {
      let d: string;
      if (s.date > dernier && s.date >= today && libre(s.date)) d = s.date;
      else {
        d = dernier;
        do {
          d = addDays(d, 1);
          if (d > limite) return null;
        } while (!p.joursDisponibles.includes(parseISO(d).getDay()) || !libre(d));
      }
      if (d > limite) return null;
      dates.set(s.id, d);
      charge.set(weekStart(d), (charge.get(weekStart(d)) ?? 0) + 1);
      dernier = d;
    }
    return dates;
  };

  const sautes = new Set<string>();
  let restantes = aFaire;
  let dates = placer(restantes);
  while (!dates && restantes.length) {
    // On garde la progression (on reprend aux séances en retard) et l'affûtage :
    // on retire la dernière séance à venir avant la phase d'affûtage.
    const victime =
      [...restantes].reverse().find((s) => s.phase !== "affutage" && s.date >= today) ?? restantes.find((s) => s.date < today) ?? restantes[0];
    sautes.add(victime.id);
    restantes = restantes.filter((s) => s.id !== victime.id);
    dates = placer(restantes);
  }

  const program: Program = {
    ...p,
    sessions: p.sessions.map((s) => {
      if (sautes.has(s.id)) return { ...s, status: "manquee" as const };
      const d = dates?.get(s.id);
      return d ? deplacer(s, d) : s;
    }),
  };
  return { program, sautees: sautes.size };
}
