import { Genre, Program, Session } from "@/types";
import { AVATAR_OPTIONS, AvatarOption } from "./avatars";
import { ExtrasCodes } from "./recompenses";

// Toute la gamification est dérivée des séances (pas d'état stocké en plus) :
// XP, niveau, série avec jetons de gel, défis, records et avatars débloqués
// se recalculent toujours à l'identique à partir des programmes.

// ---------- Dates (en heure locale, format "YYYY-MM-DD") ----------
export function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function parseISO(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function todayISO(): string {
  return toISO(new Date());
}
export function addDays(iso: string, n: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}
/** Lundi de la semaine contenant `iso`. */
export function weekStart(iso: string): string {
  const d = parseISO(iso);
  return addDays(iso, -((d.getDay() + 6) % 7));
}

const isDone = (s: Session) => s.status === "faite";
const isPending = (s: Session) => s.status === "a_venir" || s.status === "deplacee";
const isMissed = (s: Session, today: string) => s.status === "manquee" || (isPending(s) && s.date < today);
const onPlannedDay = (s: Session) => !s.dateInitiale && (!s.dateRealisation || s.dateRealisation === s.date);

// ---------- XP & niveaux ----------
export const XP = { seance: 100, feedbackAvant: 20, commentaire: 15, jourPrevu: 25, semaineComplete: 50 };

export function sessionXp(s: Session): number {
  if (!isDone(s)) return 0;
  let xp = XP.seance;
  if (s.feedbackAvant) xp += XP.feedbackAvant;
  if (s.feedbackApres?.commentaire?.trim()) xp += XP.commentaire;
  if (onPlannedDay(s)) xp += XP.jourPrevu;
  return xp;
}

// Titres : [femme, homme, non renseigné (formulation neutre)]
const NIVEAUX: [number, [string, string, string]][] = [
  [0, ["Débutante motivée", "Débutant motivé", "Motivation au top"]],
  [300, ["Apprentie coureuse", "Apprenti coureur", "En plein apprentissage"]],
  [700, ["Coureuse régulière", "Coureur régulier", "Régularité en marche"]],
  [1200, ["Coureuse assidue", "Coureur assidu", "Assiduité exemplaire"]],
  [1900, ["Athlète en progrès", "Athlète en progrès", "Athlète en progrès"]],
  [2800, ["Machine à renfo", "Machine à renfo", "Machine à renfo"]],
  [3900, ["Guerrière du bitume", "Guerrier du bitume", "Force du bitume"]],
  [5200, ["Championne d'endurance", "Champion d'endurance", "Pro de l'endurance"]],
  [6800, ["Légende du club", "Légende du club", "Légende du club"]],
  [8700, ["Inarrêtable", "Inarrêtable", "Inarrêtable"]],
];

/** Choisit la forme accordée d'un texte selon le genre du profil. */
export function accord(genre: Genre | undefined, femme: string, homme: string, neutre: string): string {
  return genre === "femme" ? femme : genre === "homme" ? homme : neutre;
}

export function titreNiveau(niveau: number, genre: Genre | undefined): string {
  const [f, h, n] = NIVEAUX[Math.min(Math.max(niveau, 1), NIVEAUX.length) - 1][1];
  return accord(genre, f, h, n);
}

export function niveauPour(xp: number) {
  let i = 0;
  while (i + 1 < NIVEAUX.length && xp >= NIVEAUX[i + 1][0]) i++;
  const min = NIVEAUX[i][0];
  const suivant = NIVEAUX[i + 1]?.[0] ?? null;
  return { niveau: i + 1, xpNiveau: min, xpSuivant: suivant, progression: suivant ? (xp - min) / (suivant - min) : 1 };
}

// ---------- Statistiques globales ----------
export const FREEZE_TOUTES_LES = 5; // un jeton de gel toutes les 5 séances
export const FREEZE_MAX = 2;

export interface SemaineStat {
  debut: string;
  prevues: number;
  faites: number;
  manquees: number;
  aLHeure: number;
}

export interface GamiStats {
  total: number;
  xp: number;
  niveau: ReturnType<typeof niveauPour>;
  streak: number;
  streakRecord: number;
  freezes: number;
  freezesGagnes: number;
  freezesUtilises: number;
  meilleureSemaine: number;
  semainesCompletes: number;
  semainesCompletesConsecutivesMax: number;
  programmeTermine: boolean;
  semaines: Map<string, SemaineStat>;
  avatarsOfferts: Set<string>; // débloqués par code secret
}

function allSessions(programs: Program[]): Session[] {
  // Programme mis de côté (archivé) : ses séances faites comptent toujours, ses séances restantes non.
  return programs.flatMap((p) => (p.statut === "archive" ? p.sessions.filter((s) => s.status === "faite") : p.sessions));
}

export function computeStats(programs: Program[], extras?: ExtrasCodes, today = todayISO()): GamiStats {
  const sessions = allSessions(programs).slice().sort((a, b) => a.date.localeCompare(b.date));

  // Série : séances faites d'affilée ; une séance manquée consomme un jeton de gel s'il y en a un.
  let streak = 0, streakRecord = 0, freezes = 0, freezesGagnes = 0, freezesUtilises = 0, total = 0;
  for (const s of sessions) {
    if (isDone(s)) {
      total++;
      streak++;
      streakRecord = Math.max(streakRecord, streak);
      if (total % FREEZE_TOUTES_LES === 0 && freezes < FREEZE_MAX) {
        freezes++;
        freezesGagnes++;
      }
    } else if (isMissed(s, today)) {
      if (freezes > 0) {
        freezes--;
        freezesUtilises++;
      } else streak = 0;
    }
  }

  const semaines = new Map<string, SemaineStat>();
  for (const s of sessions) {
    const k = weekStart(s.date);
    const w = semaines.get(k) ?? { debut: k, prevues: 0, faites: 0, manquees: 0, aLHeure: 0 };
    w.prevues++;
    if (isDone(s)) w.faites++;
    if (isDone(s) && onPlannedDay(s)) w.aLHeure++;
    if (isMissed(s, today)) w.manquees++;
    semaines.set(k, w);
  }

  let meilleureSemaine = 0, semainesCompletes = 0, consec = 0, consecMax = 0;
  for (const w of [...semaines.values()].sort((a, b) => a.debut.localeCompare(b.debut))) {
    meilleureSemaine = Math.max(meilleureSemaine, w.faites);
    if (w.faites === w.prevues) {
      semainesCompletes++;
      consecMax = Math.max(consecMax, ++consec);
    } else if (w.debut < weekStart(today)) consec = 0;
  }

  const programmeTermine = programs.some(
    (p) => p.statut === "termine" || (p.sessions.some(isDone) && p.sessions.every((s) => isDone(s) || isMissed(s, today)))
  );

  const xp = sessions.reduce((acc, s) => acc + sessionXp(s), 0) + semainesCompletes * XP.semaineComplete + (extras?.bonusXp ?? 0);

  return {
    total,
    xp,
    niveau: niveauPour(xp),
    streak,
    streakRecord,
    freezes,
    freezesGagnes,
    freezesUtilises,
    meilleureSemaine,
    semainesCompletes,
    semainesCompletesConsecutivesMax: consecMax,
    programmeTermine,
    semaines,
    avatarsOfferts: extras?.avatars ?? new Set(),
  };
}

// ---------- Défis hebdomadaires ----------
export interface Defi {
  id: string;
  emoji: string;
  titre: string;
  actuel: number;
  objectif: number;
  reussi: boolean;
}

export function defisSemaine(stats: GamiStats, today = todayISO()): Defi[] {
  const debut = weekStart(today);
  const w = stats.semaines.get(debut);
  const defis: Defi[] = [];
  if (w && w.prevues > 0) {
    defis.push({
      id: "complete",
      emoji: "🎯",
      titre: `Complète tes ${w.prevues} séance${w.prevues > 1 ? "s" : ""} cette semaine`,
      actuel: w.faites,
      objectif: w.prevues,
      reussi: w.faites === w.prevues,
    });
    defis.push({
      id: "jour_prevu",
      emoji: "📅",
      titre: "Fais chaque séance le jour prévu",
      actuel: w.aLHeure,
      objectif: w.prevues,
      reussi: w.aLHeure === w.prevues,
    });
  }
  // Semaines consécutives sans séance manquée, en remontant depuis la semaine en cours.
  let propres = 0;
  const premiere = [...stats.semaines.keys()].sort()[0];
  for (let k = debut; premiere && k >= premiere; k = addDays(k, -7)) {
    const s = stats.semaines.get(k);
    if (!s) continue; // semaine sans séance prévue : ne casse pas la série
    if (s.manquees > 0) break;
    propres++;
    if (propres >= 3) break;
  }
  defis.push({ id: "regularite", emoji: "🛡️", titre: "3 semaines d'affilée sans séance manquée", actuel: propres, objectif: 3, reussi: propres >= 3 });
  return defis;
}

// ---------- Avatars à débloquer ----------
interface Deblocage {
  label: string;
  test: (s: GamiStats) => boolean;
}

export const AVATAR_DEBLOCAGES: Record<string, Deblocage> = {
  lion: { label: "10 séances complétées", test: (s) => s.total >= 10 },
  singe: { label: "Série de 5 séances", test: (s) => s.streakRecord >= 5 },
  pingouin: { label: "Gagner un jeton de gel", test: (s) => s.freezesGagnes >= 1 },
  grenouille: { label: "4 séances dans une semaine", test: (s) => s.meilleureSemaine >= 4 },
  tortue: { label: "2 semaines complètes d'affilée", test: (s) => s.semainesCompletesConsecutivesMax >= 2 },
  pieuvre: { label: "Atteindre le niveau 3", test: (s) => s.niveau.niveau >= 3 },
  hibou: { label: "Série de 12 séances", test: (s) => s.streakRecord >= 12 },
  tigre: { label: "25 séances complétées", test: (s) => s.total >= 25 },
  licorne: { label: "Terminer un programme", test: (s) => s.programmeTermine },
  loup: { label: "Atteindre le niveau 5", test: (s) => s.niveau.niveau >= 5 },
  ours: { label: "50 séances complétées", test: (s) => s.total >= 50 },
  dauphin: { label: "Atteindre le niveau 8", test: (s) => s.niveau.niveau >= 8 },
};

export function avatarDebloque(id: string, stats: GamiStats): boolean {
  if (stats.avatarsOfferts.has(id)) return true;
  if (AVATAR_OPTIONS.find((a) => a.id === id)?.exclusif) return false;
  const d = AVATAR_DEBLOCAGES[id];
  return !d || d.test(stats);
}

export function avatarsDebloques(stats: GamiStats): AvatarOption[] {
  return AVATAR_OPTIONS.filter((a) => avatarDebloque(a.id, stats));
}

// ---------- Célébrations (différence avant / après une séance) ----------
export interface Celebration {
  emoji: string;
  texte: string;
}

export function celebrations(avant: GamiStats, apres: GamiStats, genre?: Genre, today = todayISO()): Celebration[] {
  const out: Celebration[] = [];
  if (apres.niveau.niveau > avant.niveau.niveau)
    out.push({ emoji: "⬆️", texte: `Niveau ${apres.niveau.niveau} atteint : ${titreNiveau(apres.niveau.niveau, genre)} !` });
  const defisAvant = new Set(defisSemaine(avant, today).filter((d) => d.reussi).map((d) => d.id));
  for (const d of defisSemaine(apres, today))
    if (d.reussi && !defisAvant.has(d.id)) out.push({ emoji: d.emoji, texte: `Défi réussi : ${d.titre}` });
  if (apres.meilleureSemaine > avant.meilleureSemaine && avant.meilleureSemaine > 0)
    out.push({ emoji: "🏅", texte: `Nouveau record : ${apres.meilleureSemaine} séances cette semaine !` });
  if (apres.streakRecord > avant.streakRecord && apres.streakRecord >= 3)
    out.push({ emoji: "🔥", texte: `Plus longue série : ${apres.streakRecord} séances !` });
  if (apres.freezesGagnes > avant.freezesGagnes)
    out.push({ emoji: "❄️", texte: "Jeton de gel gagné : ta série est protégée en cas d'imprévu." });
  for (const a of AVATAR_OPTIONS)
    if (!avatarDebloque(a.id, avant) && avatarDebloque(a.id, apres)) out.push({ emoji: a.emoji, texte: "Nouvel avatar débloqué !" });
  return out;
}

/** Avatars débloqués d'abord, puis les verrouillés du plus accessible au plus difficile. */
export function avatarsTries(stats: GamiStats): { avatar: AvatarOption; debloque: boolean }[] {
  const rang = Object.keys(AVATAR_DEBLOCAGES);
  const r = (id: string) => (AVATAR_OPTIONS.find((a) => a.id === id)?.exclusif ? 1000 : AVATAR_DEBLOCAGES[id] ? rang.indexOf(id) + 1 : 0);
  return AVATAR_OPTIONS.map((avatar) => ({ avatar, debloque: avatarDebloque(avatar.id, stats) })).sort(
    (a, b) => Number(b.debloque) - Number(a.debloque) || r(a.avatar.id) - r(b.avatar.id)
  );
}
