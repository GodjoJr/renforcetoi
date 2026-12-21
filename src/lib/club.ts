import type { Genre, Program, Session } from "@/types";
import { accord, addDays, computeStats, niveauPour, todayISO, XP, type GamiStats } from "./gamification";
import { titresDe } from "./titres";
import { getExercise } from "./exerciseLibrary";

// Club : membres (vrais comptes + personnages fictifs) et fil d'activité.
// Tout est calculé (aucun message libre) : les événements viennent des
// séances, les personnages sont simulés de façon déterministe à partir de la
// date, donc identiques pour tout le monde et sans rien stocker.

export const REACTIONS = ["👏", "💪", "🔥", "❤️", "😂"] as const;
export type EmojiReaction = (typeof REACTIONS)[number];

export interface Membre {
  id: string;
  prenom: string;
  avatarId: string;
  cadreId: string;
  niveau: number;
  titre: string | null; // titre honorifique principal
  titres: string[];
  fictif: boolean;
}


export interface Evenement {
  id: string;
  membreId: string;
  quand: string; // ISO date-heure
  emoji: string;
  texte: string; // sans le prénom (« a terminé sa séance … »)
  commentaire?: string; // commentaire de fin de séance, partagé avec les amis
  seance?: DetailSeance; // séances terminées : contenu, visible en dépliant le bandeau
  etapes?: string[]; // étapes marquantes atteintes avec cette séance (« 🔥 3 séances d'affilée »)
}

export interface DetailSeance {
  duree: number; // minutes estimées
  exercices: { nom: string; detail: string }[];
}

/** Message laissé par un ami sous une séance du fil. */
export interface MessageClub {
  id: string;
  evenement: string;
  membreId: string;
  texte: string;
  quand: string;
}

/** Contenu public d'une séance : noms des exercices et séries résumées (rien d'autre). */
export function detailSeance(s: Pick<Session, "exercises" | "dureeEstimeeMinutes">): DetailSeance {
  return {
    duree: s.dureeEstimeeMinutes,
    exercices: s.exercises.flatMap((se) => {
      const ex = getExercise(se.exerciseId);
      if (!ex || se.series.length === 0) return [];
      const effort = (x: (typeof se.series)[number]) => (x.repetitions ? `${x.repetitions} reps` : `${x.dureeSecondes} s`);
      const identiques = se.series.every((x) => effort(x) === effort(se.series[0]));
      return [{ nom: ex.nom, detail: identiques ? `${se.series.length} × ${effort(se.series[0])}` : se.series.map(effort).join(" / ") }];
    }),
  };
}

/**
 * Fil du Club : uniquement les séances terminées. Les étapes marquantes
 * (paliers, séries, niveaux) deviennent des pastilles de la séance qui les a
 * déclenchées ; les médailles du mois n'apparaissent plus dans le fil.
 */
export function filDesSeances(evenements: Evenement[]): Evenement[] {
  const seances = evenements.filter((e) => e.id.includes(":s:")).map((e) => ({ ...e, etapes: [] as string[] }));
  for (const e of evenements) {
    if (!/:[jrn]:/.test(e.id)) continue;
    const quand = e.quand.replace(/:01$/, ":00");
    const s = seances.find((x) => x.membreId === e.membreId && x.quand === quand);
    if (s) s.etapes.push(`${e.emoji} ${e.texte.replace(/^a /, "").replace(/^est /, "")}`);
  }
  return seances.map(({ etapes, ...e }) => (etapes.length ? { ...e, etapes } : e));
}

const COMMENTAIRE_MAX = 280;

/**
 * Nettoie un commentaire avant de le montrer aux autres : texte brut uniquement
 * (React l'affiche échappé, jamais comme du HTML), sans caractères de contrôle
 * ni balises, espaces resserrés, longueur limitée.
 */
export function nettoyerCommentaire(texte: string | undefined): string | undefined {
  if (!texte) return undefined;
  const propre = texte
    .normalize("NFC")
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, COMMENTAIRE_MAX);
  return propre || undefined;
}

const JOURS_FIL = 21;

// ---------- Petits outils déterministes ----------
function graine(texte: string): number {
  let h = 2166136261;
  for (const c of texte) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return Math.abs(h);
}
const hasard = (texte: string) => (graine(texte) % 10000) / 10000;
const heureDe = (cle: string, min = 7, max = 21) => {
  const minutes = min * 60 + (graine(cle) % ((max - min) * 60));
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};

/** Événements communs à tous : séance, niveau, déblocage, médaille. */
type Faite = { id: string; jour: string; titre?: string; commentaire?: string; manquee?: boolean; seance?: DetailSeance };

const PALIERS_SEANCES = [1, 5, 10, 15, 20, 24, 30, 40, 50, 75, 100, 150, 200];
const PALIER_SERIE = 3; // série annoncée tous les 3 (3, 6, 9…)

/**
 * Événements du fil : séances terminées (avec le commentaire éventuel) et
 * étapes marquantes : paliers de séances, séries d'affilée (remises à zéro
 * par une séance manquée, sans jeton de gel) et niveaux ronds (5, 10…).
 * Les déblocages d'avatars ou de cadres, trop fréquents, n'y figurent pas.
 * `suite` : séances faites et manquées, dans l'ordre chronologique.
 */
function evenementsProgression(membreId: string, genre: Genre | undefined, suite: Faite[], niveauApres: (k: number) => number, depuis: string): Evenement[] {
  const out: Evenement[] = [];
  let k = 0;
  let serie = 0;
  for (const f of suite) {
    if (f.manquee) {
      serie = 0;
      continue;
    }
    k++;
    serie++;
    if (f.jour < depuis) continue;
    const quand = `${f.jour}T${heureDe(`${membreId}:${f.id}`)}:00`;
    out.push({
      id: `${membreId}:s:${f.id}`,
      membreId,
      quand,
      emoji: "✅",
      texte: f.titre ? `a terminé sa séance « ${f.titre} »` : "a terminé sa séance",
      commentaire: nettoyerCommentaire(f.commentaire),
      ...(f.seance ? { seance: f.seance } : {}),
    });
    // Étapes : affichées juste après la séance (une seconde plus tard pour l'ordre du fil).
    const apres = quand.replace(/:00$/, ":01");
    if (PALIERS_SEANCES.includes(k))
      out.push({ id: `${membreId}:j:${k}`, membreId, quand: apres, emoji: k === 1 ? "🐣" : "🏆", texte: k === 1 ? "a fait sa toute première séance" : `a atteint ${k} séances` });
    if (serie >= PALIER_SERIE && serie % PALIER_SERIE === 0)
      out.push({ id: `${membreId}:r:${f.id}`, membreId, quand: apres, emoji: "🔥", texte: `enchaîne ${serie} séances d'affilée` });
    const niv = niveauApres(k);
    if (niv > niveauApres(k - 1) && niv % 5 === 0)
      out.push({ id: `${membreId}:n:${niv}`, membreId, quand: apres, emoji: "🎉", texte: `${accord(genre, "est passée", "est passé", "est passé·e")} au niveau ${niv}` });
  }
  return out;
}

// ---------- Personnages fictifs ----------
// Trois personnages calés sur TON programme : ils suivent les mêmes séances,
// mais avec une assiduité plus faible. Si le programme suivi à la lettre vaut
// 1500 « elo », ils valent environ 400, 800 et 1200 : à toi de rester devant.
interface Personnage {
  id: string;
  prenom: string;
  genre: Genre;
  avatarId: string;
  cadreId: string;
  elo: number;
}

export const ELO_PROGRAMME = 1500;

export const PERSONNAGES: Personnage[] = [
  { id: "bot-noe", prenom: "Noé", genre: "homme", avatarId: "robot", cadreId: "bronze", elo: 400 },
  { id: "bot-lena", prenom: "Léna", genre: "femme", avatarId: "robot", cadreId: "argent", elo: 800 },
  { id: "bot-hugo", prenom: "Hugo", genre: "homme", avatarId: "robot", cadreId: "or", elo: 1200 },
];

const COMMENTAIRES_PERSONNAGES = [
  "Dur aujourd'hui mais fait 💪",
  "Les fentes piquent toujours autant 😅",
  "Super séance, je me sens en forme !",
  "Gainage validé, prochaine fois je tiens plus longtemps",
  "Séance rapide entre midi et deux",
  "Les mollets s'en souviendront demain",
  "Pas motivé au début, content de l'avoir faite",
  "Bonne séance, la sortie de dimanche va être meilleure",
];

/** Assiduité d'un personnage : part des séances du programme qu'il réalise. */
export const assiduite = (p: Personnage) => p.elo / ELO_PROGRAMME;

/** Séances simulées d'un personnage sur les dates du programme de référence. */
function seancesPersonnage(p: Personnage, reference: Session[], today: string, maintenant: string): Session[] {
  const out: Session[] = [];
  for (const ref of reference) {
    if (ref.date > today) continue;
    if (ref.date === today && `${today}T${heureDe(`${p.id}:${p.id}-${ref.id}`)}` > maintenant) continue; // pas encore « son » heure
    out.push({ ...ref, id: `${p.id}-${ref.id}`, status: hasard(`${p.id}:${ref.id}`) < assiduite(p) ? "faite" : "manquee", dateRealisation: undefined, dateInitiale: undefined, feedbackAvant: undefined, feedbackApres: undefined } as Session);
  }
  return out;
}

/** Programme de référence par défaut (pas de programme actif) : 2 séances par semaine depuis 8 semaines. */
export function referenceParDefaut(today: string): Session[] {
  const out: Session[] = [];
  for (let j = addDays(today, -56); j <= today; j = addDays(j, 1)) {
    const d = new Date(`${j}T12:00:00`).getDay();
    if (d === 2 || d === 5) out.push({ id: `def-${j}`, date: j, titre: "Séance de renfo", exercises: [], status: "a_venir", dureeEstimeeMinutes: 20 } as unknown as Session);
  }
  return out;
}

export function membrePersonnage(
  p: Personnage,
  reference: Session[],
  today = todayISO(),
  maintenant = new Date().toISOString().slice(0, 16)
): { membre: Membre; evenements: Evenement[] } {
  const sessions = seancesPersonnage(p, reference, today, maintenant);
  const stats = computeStats([{ id: p.id, createdAt: "", statut: "actif", sessions } as unknown as Program], undefined, today);
  const titres = titresDe(stats, p.genre, today).map((t) => `${t.emoji} ${t.nom}`);
  const faites = sessions.map((s) => ({ id: s.id, jour: s.date, titre: s.titre, manquee: s.status !== "faite", seance: detailSeance(s), commentaire: hasard(`${p.id}:c:${s.id}`) < 0.3 ? COMMENTAIRES_PERSONNAGES[graine(`${p.id}:cc:${s.id}`) % COMMENTAIRES_PERSONNAGES.length] : undefined }));
  const niveauApres = (k: number) => niveauPour(k * (XP.seance + XP.jourPrevu) + Math.floor(k / XP.serieTous) * XP.serie).niveau;
  return {
    // Niveau affiché borné selon l'elo : environ 3-4 (400), 5-7 (800), 8-10 (1200).
    membre: { id: p.id, prenom: p.prenom, avatarId: p.avatarId, cadreId: p.cadreId, niveau: Math.max(Math.round(p.elo / 160) + 1, Math.min(Math.round(p.elo / 120), stats.niveau.niveau)), titre: titres[0] ?? null, titres, fictif: true },
    evenements: evenementsProgression(p.id, p.genre, faites, niveauApres, addDays(today, -JOURS_FIL)).filter((e) => e.quand.slice(0, 16) <= maintenant.replace("Z", "")),
  };
}

// ---------- Vrais comptes ----------

/**
 * Anti-triche : ne garde que des séances plausibles avant tout calcul public.
 * - une séance « faite » dans le futur ne compte pas ;
 * - au plus 2 séances comptées par jour de réalisation.
 */
export function assainir(programs: Program[], today = todayISO()): Program[] {
  const parJour = new Map<string, number>();
  return programs.map((p) => ({
    ...p,
    sessions: [...p.sessions]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((s) => {
        if (s.status !== "faite") return s;
        const jour = s.dateRealisation ?? s.date;
        const n = parJour.get(jour) ?? 0;
        if (s.date > today || jour > today || n >= 2) return { ...s, status: "a_venir" as const };
        parJour.set(jour, n + 1);
        return s;
      }),
  }));
}

/** Membre public + événements d'un vrai compte (calculés côté serveur à partir de ses données assainies). */
export function membreReel(
  user: { id: string; prenom: string },
  donnees: { programs: Program[]; genre?: Genre; avatarId?: string; cadreId?: string },
  stats: GamiStats,
  autorise: { avatar: (id: string) => boolean; cadre: (id: string) => boolean },
  today = todayISO()
): { membre: Membre; evenements: Evenement[] } {
  const titres = titresDe(stats, donnees.genre, today).map((t) => `${t.emoji} ${t.nom}`);
  // Faites et manquées (une séance passée non faite casse la série).
  const faites = donnees.programs
    .flatMap((p) => p.sessions)
    .filter((s) => s.status === "faite" || s.status === "manquee" || s.date < today)
    .map((s) => ({ id: s.id, jour: s.status === "faite" ? (s.dateRealisation ?? s.date) : s.date, titre: s.titre, manquee: s.status !== "faite", seance: s.status === "faite" ? detailSeance(s) : undefined, commentaire: s.feedbackApres?.commentaire }))
    .sort((a, b) => a.jour.localeCompare(b.jour));
  const niveauApres = (k: number) => niveauPour(k * (XP.seance + XP.jourPrevu) + Math.floor(k / XP.serieTous) * XP.serie).niveau;
  const evenements = evenementsProgression(user.id, donnees.genre, faites, niveauApres, addDays(today, -JOURS_FIL));
  for (const m of stats.medailles)
    if (`${m.mois}-28` >= addDays(today, -JOURS_FIL))
      evenements.push({ id: `${user.id}:m:${m.mois}`, membreId: user.id, quand: `${m.mois}-28T20:00:00`, emoji: m.emoji, texte: `a gagné la ${m.titre}` });
  return {
    membre: {
      id: user.id,
      prenom: user.prenom,
      avatarId: donnees.avatarId && autorise.avatar(donnees.avatarId) ? donnees.avatarId : "renard",
      cadreId: donnees.cadreId && autorise.cadre(donnees.cadreId) ? donnees.cadreId : "aucun",
      niveau: stats.niveau.niveau,
      titre: titres[0] ?? null,
      titres,
      fictif: false,
    },
    evenements,
  };
}

/** Réactions automatiques des personnages aux événements des vrais comptes (déterministes). */
export function reactionsPersonnages(e: Evenement): { membreId: string; emoji: EmojiReaction }[] {
  if (e.membreId.startsWith("bot-")) return [];
  return PERSONNAGES.filter((p) => hasard(`${p.id}:r:${e.id}`) < 0.45).map((p) => ({
    membreId: p.id,
    emoji: REACTIONS[graine(`${p.id}:e:${e.id}`) % REACTIONS.length],
  }));
}
