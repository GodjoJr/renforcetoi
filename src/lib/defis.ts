import type { Session } from "@/types";
import { getExercise } from "./exerciseLibrary";
import { addDays, parseISO } from "./gamification";

// Défis hebdomadaires (3 par semaine, rapportent de l'XP) et mission mensuelle
// (récompensée par une médaille unique du mois, seuil caché entre 50 et 70 %). Tout est calculé à partir des
// séances : les défis passés comptent aussi, et un même historique donne
// toujours les mêmes défis (tirage déterministe à partir de la date).

export const XP_DEFI = 100;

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
  const v = { fentes: 0, sauts: 0, mollets: 0, gainageSec: 0, squats: 0 };
  for (const s of sessions)
    for (const se of s.exercises) {
      const ex = getExercise(se.exerciseId);
      if (!ex) continue;
      for (const set of se.series) {
        if (ex.id.startsWith("fentes")) v.fentes += set.repetitions ?? 0;
        if (ex.id.startsWith("squat")) v.squats += set.repetitions ?? 0;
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
  const defis: Defi[] = [defi("seances", "🎯", n > 1 ? `Complète tes ${n} séances de la semaine` : "Complète ta séance de la semaine", faites.length, n)];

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

/**
 * Mission du mois : l'objectif affiché correspond à tout ce qui est prévu dans
 * le mois (séances, squats, gainage…), mais la médaille est accordée avant :
 * à un seuil caché, propre à chaque mois, entre 50 % et 70 % de l'objectif.
 */
export function seuilMission(mois: string): number {
  return 0.5 + (graine(`mission:${mois}`) % 21) / 100; // 0,50 à 0,70
}

export function missionDuMois(mois: string, toutes: Session[]): Mission | null {
  const duMois = toutes.filter((s) => s.date.startsWith(mois));
  if (duMois.length === 0) return null;
  const faites = duMois.filter(estFaite);
  const n = duMois.length;
  const date = parseISO(`${mois}-01`);
  const nomMois = date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const medaille: Medaille = { mois, emoji: EMOJI_MOIS[date.getMonth()], titre: `Médaille de ${nomMois}` };
  const seuil = seuilMission(mois);
  const prevu = volume(duMois);
  const fait = volume(faites);

  const mission = (emoji: string, titre: string, actuel: number, objectif: number): Mission => {
    const reussi = actuel >= Math.max(1, Math.ceil(objectif * seuil));
    // Une fois la médaille obtenue, la barre est pleine : le seuil n'est jamais visible.
    return { mois, medaille, emoji, titre, actuel: reussi ? objectif : Math.min(actuel, objectif), objectif, reussi };
  };

  const candidates: Mission[] = [mission("🏅", `Fais tes ${n} séances du mois`, faites.length, n)];
  if (n >= 4) candidates.push(mission("📅", `Fais tes ${n} séances le jour prévu`, faites.filter(aLHeure).length, n));
  if (prevu.squats >= 60) candidates.push(mission("🏋️", `Réalise ${prevu.squats} squats ce mois-ci`, fait.squats, prevu.squats));
  if (prevu.gainageSec >= 360) {
    const min = Math.round(prevu.gainageSec / 60);
    candidates.push(mission("🧱", `Cumule ${min} min de gainage ce mois-ci`, Math.floor(fait.gainageSec / 60), min));
  }
  if (prevu.sauts >= 60) candidates.push(mission("🐇", `Enchaîne ${prevu.sauts} sauts ce mois-ci`, fait.sauts, prevu.sauts));
  if (prevu.mollets >= 80) candidates.push(mission("🦶", `Fais ${prevu.mollets} montées sur pointes ce mois-ci`, fait.mollets, prevu.mollets));
  if (n >= 4) candidates.push(mission("📝", `Note ton ressenti avant tes ${n} séances du mois`, faites.filter((s) => s.feedbackAvant).length, n));
  if (prevu.fentes >= 60) candidates.push(mission("🦵", `Réalise ${prevu.fentes} fentes ce mois-ci`, fait.fentes, prevu.fentes));
  return candidates[graine(`type:${mois}`) % candidates.length];
}
