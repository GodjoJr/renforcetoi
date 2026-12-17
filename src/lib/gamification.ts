import { Genre, Program, Session } from "@/types";
import { idAvatar, AVATAR_TROPHEE, AVATAR_OPTIONS, AvatarOption } from "./avatars";
import { ExtrasCodes } from "./recompenses";
import { PARCOURS, libelleNiveau, niveauRequis } from "./parcours";
import { defisDeLaSemaine, missionDuMois, XP_DEFI, type Defi, type Mission, type Medaille } from "./defis";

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
export const XP = { seance: 300, serie: 100, serieTous: 3, jourPrevu: 50, ressenti: 25, commentaire: 25 };

/** XP d'une séance faite : 300, +50 le jour prévu, +25 ressenti noté, +25 commentaire (jusqu'à 400). */
export function sessionXp(s: Session): number {
  if (!isDone(s)) return 0;
  return (
    XP.seance +
    (onPlannedDay(s) ? XP.jourPrevu : 0) +
    (s.feedbackAvant ? XP.ressenti : 0) +
    (s.feedbackApres?.commentaire?.trim() ? XP.commentaire : 0)
  );
}

/**
 * XP pour passer du niveau n au suivant : 300, puis +25 par niveau, plafonné à 900.
 * Une séance de base rapporte 300 XP : un niveau (donc une récompense du
 * parcours) toutes les 1 à 3 séances, plus vite avec les défis et jalons.
 */
export const coutNiveau = (n: number) => Math.min(900, 275 + 25 * n);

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

/** Niveau illimité (300 XP pour le niveau 2, 325 pour le 3…, puis 900 par niveau). */
export function niveauPour(xp: number) {
  let niveau = 1;
  let min = 0;
  while (xp >= min + coutNiveau(niveau)) {
    min += coutNiveau(niveau);
    niveau++;
  }
  const cout = coutNiveau(niveau);
  return { niveau, xpNiveau: min, xpSuivant: (min + cout) as number | null, progression: (Math.max(0, xp) - min) / cout };
}

// ---------- Jalons (bonus d'XP ponctuels) ----------
// Tous atteignables en 8 semaines à 3 séances par semaine (24 séances), sauf « Programme terminé ».
export interface Jalon {
  id: string;
  emoji: string;
  titre: string;
  xp: number;
  atteint: (s: Omit<GamiStats, "xp" | "niveau" | "jalons" | "defisReussis" | "xpDefis" | "defisCourants" | "missionCourante" | "medailles" | "saisonsReussies">) => boolean;
}

export const JALONS: Jalon[] = [
  { id: "seances_1", emoji: "🥇", titre: "Première séance", xp: 200, atteint: (s) => s.total >= 1 },
  { id: "seances_2", emoji: "✌️", titre: "2 séances", xp: 100, atteint: (s) => s.total >= 2 },
  { id: "seances_3", emoji: "🥉", titre: "3 séances", xp: 150, atteint: (s) => s.total >= 3 },
  { id: "serie_3", emoji: "🔗", titre: "Première série de 3", xp: 150, atteint: (s) => s.streakRecord >= 3 },
  { id: "seances_5", emoji: "🔥", titre: "5 séances", xp: 250, atteint: (s) => s.total >= 5 },
  { id: "seances_7", emoji: "🎲", titre: "7 séances", xp: 250, atteint: (s) => s.total >= 7 },
  { id: "seances_10", emoji: "💪", titre: "10 séances", xp: 400, atteint: (s) => s.total >= 10 },
  { id: "seances_15", emoji: "🎖️", titre: "15 séances", xp: 500, atteint: (s) => s.total >= 15 },
  { id: "seances_20", emoji: "🏆", titre: "20 séances", xp: 600, atteint: (s) => s.total >= 20 },
  { id: "seances_24", emoji: "👑", titre: "24 séances", xp: 1000, atteint: (s) => s.total >= 24 },
  { id: "semaine_1", emoji: "📅", titre: "Première semaine complète", xp: 200, atteint: (s) => s.semainesCompletes >= 1 },
  { id: "semaines_2", emoji: "🗒️", titre: "2 semaines complètes", xp: 250, atteint: (s) => s.semainesCompletes >= 2 },
  { id: "semaines_4", emoji: "🗓️", titre: "4 semaines complètes", xp: 400, atteint: (s) => s.semainesCompletes >= 4 },
  { id: "semaines_8", emoji: "📆", titre: "8 semaines complètes", xp: 600, atteint: (s) => s.semainesCompletes >= 8 },
  { id: "serie_6", emoji: "⚡", titre: "Série de 6 séances", xp: 300, atteint: (s) => s.streakRecord >= 6 },
  { id: "serie_12", emoji: "🚀", titre: "Série de 12 séances", xp: 600, atteint: (s) => s.streakRecord >= 12 },
  { id: "programme", emoji: "🏁", titre: "Programme terminé", xp: 500, atteint: (s) => s.programmeTermine },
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
  defisReussis: number; // défis de semaine réussis (toutes semaines)
  xpDefis: number;
  defisCourants: Defi[]; // défis de la semaine en cours
  missionCourante: Mission | null; // mission du mois en cours
  medailles: Medaille[]; // médailles des missions mensuelles réussies
  saisonsReussies: number; // blocs de 6 semaines à au moins 80 % des séances (cadre et titre de saison)
}

/** Saison = 6 semaines consécutives (terminées) avec au moins 80 % des séances prévues faites. */
export const SAISON_SEMAINES = 6;
export const SAISON_SEUIL = 0.8;
export const SAISON_MIN_SEANCES = 6;

function allSessions(programs: Program[]): Session[] {
  // Programme mis de côté (archivé) : ses séances faites comptent toujours, ses séances restantes non.
  return programs.flatMap((p) => (p.statut === "archive" ? p.sessions.filter((s) => s.status === "faite") : p.sessions));
}

// Cache : le store remplace le tableau `programs` à chaque modification (immuable).
// Tant qu'il ne change pas, le résultat est réutilisé entre les écrans et les rendus,
// ce qui garde l'app fluide même avec des années d'historique.
const cacheStats = new WeakMap<Program[], Map<string, GamiStats>>();

export function computeStats(programs: Program[], extras?: ExtrasCodes, today = todayISO()): GamiStats {
  const cle = `${today}|${extras?.bonusXp ?? 0}|${[...(extras?.avatars ?? [])].join()}|${[...(extras?.cadres ?? [])].join()}`;
  let parCle = cacheStats.get(programs);
  const deja = parCle?.get(cle);
  if (deja) return deja;
  const stats = calculerStats(programs, extras, today);
  if (!parCle) cacheStats.set(programs, (parCle = new Map()));
  parCle.set(cle, stats);
  return stats;
}

function calculerStats(programs: Program[], extras: ExtrasCodes | undefined, today: string): GamiStats {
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

  // Défis de chaque semaine passée ou en cours : chaque défi réussi rapporte de l'XP.
  const semaineCourante = weekStart(today);
  let defisReussis = 0;
  let defisCourants: Defi[] = [];
  for (const debut of semaines.keys()) {
    if (debut > semaineCourante) continue;
    const defis = defisDeLaSemaine(debut, sessions);
    defisReussis += defis.filter((d) => d.reussi).length;
    if (debut === semaineCourante) defisCourants = defis;
  }
  const xpDefis = defisReussis * XP_DEFI;

  // Missions mensuelles : une médaille par mois réussi.
  const moisCourant = today.slice(0, 7);
  const lesMois = [...new Set(sessions.map((s) => s.date.slice(0, 7)))].filter((m) => m <= moisCourant).sort();
  const medailles: Medaille[] = [];
  let missionCourante: Mission | null = null;
  for (const m of lesMois) {
    const mission = missionDuMois(m, sessions);
    if (mission?.reussi) medailles.push(mission.medaille);
    if (m === moisCourant) missionCourante = mission;
  }

  // Saisons : blocs successifs de 6 semaines terminées, réussis à 80 % des séances prévues.
  const semainesFinies = [...semaines.values()].filter((w) => w.debut < weekStart(today)).sort((a, b) => a.debut.localeCompare(b.debut));
  let saisonsReussies = 0;
  for (let i = 0; i + SAISON_SEMAINES <= semainesFinies.length; ) {
    const bloc = semainesFinies.slice(i, i + SAISON_SEMAINES);
    const prevues = bloc.reduce((t, w) => t + w.prevues, 0);
    const faites = bloc.reduce((t, w) => t + w.faites, 0);
    if (prevues >= SAISON_MIN_SEANCES && faites >= prevues * SAISON_SEUIL) {
      saisonsReussies++;
      i += SAISON_SEMAINES; // blocs distincts
    } else i++;
  }

  const xp =
    sessions.reduce((acc, s) => acc + sessionXp(s), 0) + bonusSerie + jalons.reduce((a, j) => a + j.xp, 0) + xpDefis + (extras?.bonusXp ?? 0);
  return {
    ...base,
    xp,
    niveau: niveauPour(xp),
    jalons: jalons.map((j) => j.id),
    defisReussis,
    xpDefis,
    defisCourants,
    missionCourante,
    medailles,
    saisonsReussies,
  };
}

// ---------- Défis hebdomadaires et mission du mois (voir defis.ts) ----------
export type { Defi, Mission, Medaille } from "./defis";

export function defisSemaine(stats: GamiStats): Defi[] {
  return stats.defisCourants;
}

// ---------- Avatars à débloquer ----------
interface Deblocage {
  label: string;
  test: (s: GamiStats) => boolean;
}

// Avatars à débloquer : suivent le parcours commun avatars / cadres (voir parcours.ts).
export const AVATAR_DEBLOCAGES: Record<string, Deblocage> = Object.fromEntries(
  PARCOURS.filter((e) => e.type === "avatar").map((e) => {
    const n = niveauRequis("avatar", e.id)!;
    return [e.id, { label: libelleNiveau(n), test: (s: GamiStats) => s.niveau.niveau >= n }];
  })
);
AVATAR_DEBLOCAGES[AVATAR_TROPHEE] = { label: "Terminer un programme complet", test: (s: GamiStats) => s.programmeTermine };

export function avatarDebloque(idBrut: string, stats: GamiStats): boolean {
  const id = idAvatar(idBrut) ?? idBrut;
  if (id === AVATAR_TROPHEE) return stats.programmeTermine || stats.avatarsOfferts.has(id);
  if (stats.avatarsOfferts.has(id)) return true;
  if (AVATAR_OPTIONS.find((a) => a.id === id)?.exclusif) return false;
  const d = AVATAR_DEBLOCAGES[id];
  return !d || d.test(stats);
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
  const defisAvant = new Set(defisSemaine(avant).filter((d) => d.reussi).map((d) => d.id));
  for (const d of defisSemaine(apres))
    if (d.reussi && !defisAvant.has(d.id)) out.push({ emoji: d.emoji, texte: `Défi réussi : ${d.titre} (+${d.xp} XP)` });
  for (const m of apres.medailles)
    if (!avant.medailles.some((x) => x.mois === m.mois)) out.push({ emoji: m.emoji, texte: `Mission du mois accomplie : ${m.titre} !` });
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
  const r = (id: string) => AVATAR_OPTIONS.findIndex((a) => a.id === id); // ordre de progression du tableau
  return AVATAR_OPTIONS.map((avatar) => ({ avatar, debloque: avatarDebloque(avatar.id, stats) }))
    .filter((a) => a.debloque || !a.avatar.cache)
    .sort(
    (a, b) => Number(b.debloque) - Number(a.debloque) || r(a.avatar.id) - r(b.avatar.id)
  );
}
