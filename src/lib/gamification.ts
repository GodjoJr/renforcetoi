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
// Progression volontairement rapide : un niveau tous les 500 XP, une séance
// faite rapporte 300 XP, +100 XP à chaque série de 3 séances d'affilée, et
// des jalons rapportent des bonus (voir JALONS).
export const XP = { seance: 300, serie: 100, serieTous: 3 };
export const XP_PAR_NIVEAU = 500;

export function sessionXp(s: Session): number {
  return isDone(s) ? XP.seance : 0;
}

// Titres par paliers de niveaux : [niveau minimum, [femme, homme, neutre]]
const TITRES: [number, [string, string, string]][] = [
  [1, ["Débutante motivée", "Débutant motivé", "Motivation au top"]],
  [3, ["Apprentie coureuse", "Apprenti coureur", "En plein apprentissage"]],
  [5, ["Coureuse régulière", "Coureur régulier", "Régularité en marche"]],
  [7, ["Coureuse assidue", "Coureur assidu", "Assiduité exemplaire"]],
  [9, ["Athlète en progrès", "Athlète en progrès", "Athlète en progrès"]],
  [12, ["Machine à renfo", "Machine à renfo", "Machine à renfo"]],
  [15, ["Guerrière du bitume", "Guerrier du bitume", "Force du bitume"]],
  [18, ["Championne d'endurance", "Champion d'endurance", "Pro de l'endurance"]],
  [22, ["Légende du club", "Légende du club", "Légende du club"]],
  [26, ["Inarrêtable", "Inarrêtable", "Inarrêtable"]],
  [30, ["Icône du renfo", "Icône du renfo", "Icône du renfo"]],
];

/** Choisit la forme accordée d'un texte selon le genre du profil. */
export function accord(genre: Genre | undefined, femme: string, homme: string, neutre: string): string {
  return genre === "femme" ? femme : genre === "homme" ? homme : neutre;
}

export function titreNiveau(niveau: number, genre: Genre | undefined): string {
  const [f, h, n] = [...TITRES].reverse().find(([min]) => niveau >= min)![1];
  return accord(genre, f, h, n);
}

/** Niveau illimité : un niveau tous les XP_PAR_NIVEAU points. */
export function niveauPour(xp: number) {
  const niveau = Math.floor(Math.max(0, xp) / XP_PAR_NIVEAU) + 1;
  const min = (niveau - 1) * XP_PAR_NIVEAU;
  const suivant = niveau * XP_PAR_NIVEAU;
  return { niveau, xpNiveau: min, xpSuivant: suivant as number | null, progression: (xp - min) / XP_PAR_NIVEAU };
}

// ---------- Jalons (bonus d'XP ponctuels) ----------
export interface Jalon {
  id: string;
  emoji: string;
  titre: string;
  xp: number;
  atteint: (s: Omit<GamiStats, "xp" | "niveau" | "jalons">) => boolean;
}

export const JALONS: Jalon[] = [
  { id: "seances_1", emoji: "🥇", titre: "Première séance", xp: 200, atteint: (s) => s.total >= 1 },
  { id: "seances_5", emoji: "🔥", titre: "5 séances", xp: 250, atteint: (s) => s.total >= 5 },
  { id: "seances_10", emoji: "💪", titre: "10 séances", xp: 400, atteint: (s) => s.total >= 10 },
  { id: "seances_20", emoji: "🏆", titre: "20 séances", xp: 600, atteint: (s) => s.total >= 20 },
  { id: "seances_30", emoji: "⭐", titre: "30 séances", xp: 800, atteint: (s) => s.total >= 30 },
  { id: "seances_50", emoji: "🌟", titre: "50 séances", xp: 1000, atteint: (s) => s.total >= 50 },
  { id: "seances_100", emoji: "👑", titre: "100 séances", xp: 2000, atteint: (s) => s.total >= 100 },
  { id: "semaine_1", emoji: "📅", titre: "Première semaine complète", xp: 200, atteint: (s) => s.semainesCompletes >= 1 },
  { id: "semaines_4", emoji: "🗓️", titre: "4 semaines complètes", xp: 400, atteint: (s) => s.semainesCompletes >= 4 },
  { id: "semaines_8", emoji: "📆", titre: "8 semaines complètes", xp: 600, atteint: (s) => s.semainesCompletes >= 8 },
  { id: "serie_6", emoji: "⚡", titre: "Série de 6 séances", xp: 300, atteint: (s) => s.streakRecord >= 6 },
  { id: "serie_12", emoji: "🚀", titre: "Série de 12 séances", xp: 600, atteint: (s) => s.streakRecord >= 12 },
  { id: "programme", emoji: "🏁", titre: "Programme terminé", xp: 1000, atteint: (s) => s.programmeTermine },
];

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
  bonusSerie: number; // XP gagnés grâce aux séries de 3
  jalons: string[]; // identifiants des jalons atteints
}

function allSessions(programs: Program[]): Session[] {
  // Programme mis de côté (archivé) : ses séances faites comptent toujours, ses séances restantes non.
  return programs.flatMap((p) => (p.statut === "archive" ? p.sessions.filter((s) => s.status === "faite") : p.sessions));
}

export function computeStats(programs: Program[], extras?: ExtrasCodes, today = todayISO()): GamiStats {
  const sessions = allSessions(programs).slice().sort((a, b) => a.date.localeCompare(b.date));

  // Série : séances faites d'affilée ; une séance manquée consomme un jeton de gel s'il y en a un.
  let streak = 0, streakRecord = 0, freezes = 0, freezesGagnes = 0, freezesUtilises = 0, total = 0, bonusSerie = 0;
  for (const s of sessions) {
    if (isDone(s)) {
      total++;
      streak++;
      if (streak % XP.serieTous === 0) bonusSerie += XP.serie;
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

  const base = {
    total,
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
    avatarsOfferts: extras?.avatars ?? new Set<string>(),
    bonusSerie,
  };
  const jalons = JALONS.filter((j) => j.atteint(base));
  const xp =
    sessions.reduce((acc, s) => acc + sessionXp(s), 0) + bonusSerie + jalons.reduce((a, j) => a + j.xp, 0) + (extras?.bonusXp ?? 0);
  return { ...base, xp, niveau: niveauPour(xp), jalons: jalons.map((j) => j.id) };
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

// Tous les avatars s'obtiennent en moins de 3 mois avec 2 séances par semaine
// (~24 séances), classés du plus rapide au plus long à obtenir.
export const AVATAR_DEBLOCAGES: Record<string, Deblocage> = {
  lion: { label: "3 séances complétées", test: (s) => s.total >= 3 },
  singe: { label: "Série de 3 séances", test: (s) => s.streakRecord >= 3 },
  pieuvre: { label: "Atteindre le niveau 3", test: (s) => s.niveau.niveau >= 3 },
  grenouille: { label: "1 semaine complète", test: (s) => s.semainesCompletes >= 1 },
  pingouin: { label: "Gagner un jeton de gel", test: (s) => s.freezesGagnes >= 1 },
  tortue: { label: "2 semaines complètes d'affilée", test: (s) => s.semainesCompletesConsecutivesMax >= 2 },
  hibou: { label: "Série de 6 séances", test: (s) => s.streakRecord >= 6 },
  loup: { label: "Atteindre le niveau 8", test: (s) => s.niveau.niveau >= 8 },
  tigre: { label: "12 séances complétées", test: (s) => s.total >= 12 },
  ours: { label: "4 semaines complètes", test: (s) => s.semainesCompletes >= 4 },
  dauphin: { label: "Atteindre le niveau 12", test: (s) => s.niveau.niveau >= 12 },
  licorne: { label: "20 séances complétées", test: (s) => s.total >= 20 },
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
  if (apres.bonusSerie > avant.bonusSerie)
    out.push({ emoji: "🔥", texte: `${XP.serieTous} séances d'affilée : +${apres.bonusSerie - avant.bonusSerie} XP bonus` });
  for (const j of JALONS)
    if (apres.jalons.includes(j.id) && !avant.jalons.includes(j.id)) out.push({ emoji: j.emoji, texte: `Jalon « ${j.titre} » : +${j.xp} XP` });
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
