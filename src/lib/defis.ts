import type { Session } from "@/types";
import { getExercise } from "./exerciseLibrary";
import { addDays, parseISO } from "./gamification";

// Défis hebdomadaires (3 par semaine, rapportent de l'XP) et mission mensuelle
// (récompensée par une médaille unique du mois). Tout est calculé à partir des
// séances : les défis passés comptent aussi, et un même historique donne
// toujours les mêmes défis (tirage déterministe à partir de la date).

export const XP_DEFI = 150;

export interface Defi {
  id: string;
  emoji: string;
  titre: string;
  actuel: number;
  objectif: number;
  reussi: boolean;
  xp: number;
}

export interface Mission {
  mois: string; // "YYYY-MM"
  emoji: string;
  titre: string;
  actuel: number;
  objectif: number;
  reussi: boolean;
  medaille: Medaille;
}

export interface Medaille {
  mois: string;
  emoji: string;
  titre: string;
}

const estFaite = (s: Session) => s.status === "faite";
const aLHeure = (s: Session) => !s.dateInitiale && (!s.dateRealisation || s.dateRealisation === s.date);

/** Volume d'une liste de séances par famille (sur les exercices réellement présents). */
function volume(sessions: Session[]) {
  const v = { fentes: 0, sauts: 0, mollets: 0, gainageSec: 0 };
  for (const s of sessions)
    for (const se of s.exercises) {
      const ex = getExercise(se.exerciseId);
      if (!ex) continue;
      for (const set of se.series) {
        if (ex.id.startsWith("fentes")) v.fentes += set.repetitions ?? 0;
        if (ex.role === "pliometrie") v.sauts += set.repetitions ?? 0;
        if (ex.role === "mollets") v.mollets += set.repetitions ?? 0;
        if (ex.role === "gainage") v.gainageSec += set.dureeSecondes ?? 0;
      }
    }
  return v;
}

/** Petit générateur pseudo-aléatoire déterministe (même semaine → mêmes défis). */
function graine(texte: string): number {
  let h = 2166136261;
  for (const c of texte) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return Math.abs(h);
}

function defi(id: string, emoji: string, titre: string, actuel: number, objectif: number): Defi {
  return { id, emoji, titre, actuel: Math.min(actuel, objectif), objectif, reussi: actuel >= objectif, xp: XP_DEFI };
}

/** Les 3 défis d'une semaine (lundi `debut`), adaptés aux séances prévues ce jour-là. */
export function defisDeLaSemaine(debut: string, toutes: Session[]): Defi[] {
  const fin = addDays(debut, 6);
  const semaine = toutes.filter((s) => s.date >= debut && s.date <= fin);
  if (semaine.length === 0) return [];
  const faites = semaine.filter(estFaite);
  const n = semaine.length;
  const prevu = volume(semaine);
  const fait = volume(faites);

  // Défi 1, toujours : les séances de la semaine.
  const defis: Defi[] = [defi("seances", "🎯", `Complète tes ${n} séance${n > 1 ? "s" : ""} de la semaine`, faites.length, n)];

  // Défis liés au contenu des séances de la semaine (objectif : ~60 % du volume prévu).
  const contenu: Defi[] = [];
  const cible = (x: number) => Math.max(1, Math.round(x * 0.6));
  if (prevu.gainageSec >= 120) {
    const min = cible(prevu.gainageSec / 60);
    contenu.push(defi("gainage", "🧱", `Cumule ${min} min de gainage`, Math.floor(fait.gainageSec / 60), min));
  }
  if (prevu.fentes >= 20) contenu.push(defi("fentes", "🦵", `Réalise ${cible(prevu.fentes)} fentes`, fait.fentes, cible(prevu.fentes)));
  if (prevu.sauts >= 20) contenu.push(defi("sauts", "🐇", `Enchaîne ${cible(prevu.sauts)} sauts`, fait.sauts, cible(prevu.sauts)));
  if (prevu.mollets >= 30) contenu.push(defi("mollets", "🦶", `Fais ${cible(prevu.mollets)} montées sur pointes`, fait.mollets, cible(prevu.mollets)));

  // Défis d'habitude.
  const habitudes: Defi[] = [
    defi("jour_prevu", "📅", "Fais une séance le jour prévu", faites.filter(aLHeure).length, 1),
    defi("ressenti", "📝", "Renseigne ton ressenti avant chaque séance", faites.filter((s) => s.feedbackAvant).length, n),
    defi("commentaire", "💬", "Laisse un commentaire après une séance", faites.filter((s) => s.feedbackApres?.commentaire?.trim()).length, 1),
  ];

  const g = graine(debut);
  if (contenu.length) defis.push(contenu[g % contenu.length]);
  const restantes = [...contenu.filter((d) => !defis.includes(d)), ...habitudes];
  while (defis.length < 3 && restantes.length) defis.push(restantes.splice((g >> 3) % restantes.length, 1)[0]);
  return defis;
}

const EMOJI_MOIS = ["❄️", "💘", "🌱", "🌸", "🌼", "☀️", "🏖️", "🌻", "🍂", "🎃", "🍁", "🎄"];

/** Mission du mois (accessible : ~60-70 % de ce qui est prévu), récompensée par une médaille unique. */
export function missionDuMois(mois: string, toutes: Session[]): Mission | null {
  const duMois = toutes.filter((s) => s.date.startsWith(mois));
  if (duMois.length === 0) return null;
  const faites = duMois.filter(estFaite);
  const n = duMois.length;
  const date = parseISO(`${mois}-01`);
  const nomMois = date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const medaille: Medaille = { mois, emoji: EMOJI_MOIS[date.getMonth()], titre: `Médaille de ${nomMois}` };

  const base = { mois, medaille };
  const type = date.getMonth() % 3;
  const gainagePrevu = volume(duMois).gainageSec / 60;
  if (type === 2 && gainagePrevu >= 6) {
    const objectif = Math.max(5, Math.round(gainagePrevu * 0.6));
    const actuel = Math.floor(volume(faites).gainageSec / 60);
    return { ...base, emoji: "🧱", titre: `Cumule ${objectif} min de gainage ce mois-ci`, actuel: Math.min(actuel, objectif), objectif, reussi: actuel >= objectif };
  }
  if (type === 1) {
    const objectif = Math.max(2, Math.round(n * 0.5));
    const actuel = faites.filter(aLHeure).length;
    return { ...base, emoji: "📅", titre: `Fais ${objectif} séances le jour prévu ce mois-ci`, actuel: Math.min(actuel, objectif), objectif, reussi: actuel >= objectif };
  }
  const objectif = Math.max(2, Math.round(n * 0.7));
  return { ...base, emoji: "🏅", titre: `Fais ${objectif} séances ce mois-ci`, actuel: Math.min(faites.length, objectif), objectif, reussi: faites.length >= objectif };
}
