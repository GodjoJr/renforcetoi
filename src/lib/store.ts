"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  AppState,
  Program,
  Session,
  FeedbackAvant,
  FeedbackApres,
  Badge,
  UserProfile,
} from "@/types";
import { generateProgram, adapterProchaineSeance, changerDureeMax } from "./programGenerator";
import { todayISO, parseISO } from "./gamification";
import { echanger, passerRetard, replanifier } from "./replanification";
import { ajusterSeance, ContexteSeance } from "./ajustementSeance";

/** Données synchronisées avec Supabase (voir src/lib/sync.ts). */
export type DonneesSynchronisees = Pick<AppState, "profile" | "programs" | "programActifId">;

interface Store extends AppState {
  hydrated: boolean;
  /** Date de la dernière modification locale des données (null : rien de local à conserver). */
  majLocale: string | null;
  marquerModifie: () => void;
  /** Remplace les données locales par celles du serveur, plus récentes. */
  appliquerDonneesDistantes: (donnees: DonneesSynchronisees, modifieLe: string) => void;
  setHydrated: () => void;
  createProgram: (params: Parameters<typeof generateProgram>[0], nom?: string) => Program;
  setProgramActif: (id: string) => void;
  /** Supprime un programme et ses séances ; si c'était le programme actif, le plus récent restant le devient. */
  deleteProgram: (id: string) => void;
  moveSession: (sessionId: string, newDate: string) => void;
  swapSessions: (idA: string, idB: string) => void;
  /** Change la durée visée des séances et recalcule celles qui restent à faire. */
  setDureeMax: (programId: string, minutes: number) => void;
  /** Revient à la version prévue de la séance (annule l'ajustement du jour). */
  annulerAjustement: (sessionId: string) => void;
  skipSession: (sessionId: string) => void;
  /** Gère le retard : "replanifier" décale les séances, "passer" saute celles en retard. Renvoie le nombre de séances sautées. */
  rattraperRetard: (programId: string, mode: "replanifier" | "passer") => number;
  saveFeedbackAvant: (sessionId: string, feedback: FeedbackAvant) => void;
  completeSession: (sessionId: string, feedback: FeedbackApres) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  syncWithAuthUser: (userId: string, prenom?: string) => void;
  resetToGuest: () => void;
}

// Contexte d'une séance au moment de la démarrer : temps de récupération depuis
// la dernière séance faite et séances manquées depuis.
function contexteSeance(programs: Program[], programme: Program, seance: Session): ContexteSeance {
  const aujourdhui = todayISO();
  const faites = programs
    .flatMap((p) => p.sessions)
    .filter((s) => s.status === "faite" && s.id !== seance.id)
    .map((s) => s.dateRealisation ?? s.date)
    .sort();
  const derniere = faites[faites.length - 1] ?? null;
  const jours = derniere ? Math.round((parseISO(aujourdhui).getTime() - parseISO(derniere).getTime()) / 86400000) : null;
  const seancesManquees = derniere
    ? programme.sessions.filter(
        (s) =>
          s.id !== seance.id &&
          s.date > derniere &&
          s.date <= aujourdhui &&
          (s.status === "manquee" || ((s.status === "a_venir" || s.status === "deplacee") && s.date < aujourdhui))
      ).length
    : 0;
  return { joursDepuisDerniere: jours, seancesManquees };
}

function defaultProfile(): UserProfile {
  return {
    id: "anais",
    prenom: "Anaïs",
    dateInscription: new Date().toISOString(),
    streakActuelle: 0,
    streakRecord: 0,
    totalSeancesCompletees: 0,
    badges: [],
    notificationsActivees: true,
    heureRappel: "18:00",
    chargeActivee: true,
    avatarId: "renard",
  };
}

const BADGE_DEFS: { id: string; nom: string; description: string; emoji: string; seuil: number }[] = [
  { id: "premiere_seance", nom: "Premier pas", description: "1ère séance complétée", emoji: "🥇", seuil: 1 },
  { id: "cinq_seances", nom: "Sur la lancée", description: "5 séances complétées", emoji: "🔥", seuil: 5 },
  { id: "dix_seances", nom: "Régularité", description: "10 séances complétées", emoji: "💪", seuil: 10 },
  { id: "vingtcinq_seances", nom: "Pilier", description: "25 séances complétées", emoji: "🏆", seuil: 25 },
  { id: "cinquante_seances", nom: "Inarrêtable", description: "50 séances complétées", emoji: "⭐", seuil: 50 },
];

function computeNewBadges(totalSeances: number, existing: Badge[]): Badge[] {
  const existingIds = new Set(existing.map((b) => b.id));
  const nouveaux: Badge[] = [];
  for (const def of BADGE_DEFS) {
    if (totalSeances >= def.seuil && !existingIds.has(def.id)) {
      nouveaux.push({ id: def.id, nom: def.nom, description: def.description, emoji: def.emoji, dateObtention: new Date().toISOString() });
    }
  }
  return nouveaux;
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      profile: defaultProfile(),
      programs: [],
      programActifId: null,
      hydrated: false,
      setHydrated: () => set({ hydrated: true }),
      majLocale: null,
      marquerModifie: () => set({ majLocale: new Date().toISOString() }),
      appliquerDonneesDistantes: (d, modifieLe) =>
        set({
          profile: { ...defaultProfile(), ...d.profile },
          programs: d.programs ?? [],
          programActifId: d.programActifId ?? null,
          majLocale: modifieLe,
        }),

      createProgram: (params, nom) => {
        const program = generateProgram({ avecCharge: get().profile.chargeActivee, ...params });
        if (nom) program.nom = nom;
        set((state) => ({
          // Un seul programme actif : les autres sont mis de côté (leurs séances faites restent dans les stats).
          programs: [...state.programs.map((p) => (p.statut === "actif" ? { ...p, statut: "archive" as const } : p)), program],
          programActifId: program.id,
        }));
        return program;
      },

      setProgramActif: (id) =>
        set((state) => ({
          programActifId: id,
          programs: state.programs.map((p) =>
            p.id === id ? { ...p, statut: "actif" as const } : p.statut === "actif" ? { ...p, statut: "archive" as const } : p
          ),
        })),

      deleteProgram: (id) =>
        set((state) => {
          const supprime = state.programs.find((p) => p.id === id);
          let programs = state.programs.filter((p) => p.id !== id);
          let programActifId = state.programActifId === id ? null : state.programActifId;
          if (supprime?.statut === "actif" && programs.length > 0) {
            const suivant = [...programs].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
            programs = programs.map((p) => (p.id === suivant.id ? { ...p, statut: "actif" as const } : p));
            programActifId = suivant.id;
          }
          return { programs, programActifId };
        }),

      moveSession: (sessionId, newDate) =>
        set((state) => ({
          programs: state.programs.map((p) => ({
            ...p,
            sessions: p.sessions.map((s) =>
              s.id === sessionId
                ? { ...s, dateInitiale: s.dateInitiale ?? s.date, date: newDate, status: "deplacee" as const }
                : s
            ),
          })),
        })),

      annulerAjustement: (sessionId) =>
        set((state) => ({
          programs: state.programs.map((p) => ({
            ...p,
            sessions: p.sessions.map((s) =>
              s.id === sessionId && s.exercisesPrevus
                ? {
                    ...s,
                    exercises: s.exercisesPrevus,
                    dureeEstimeeMinutes: s.dureePrevueMinutes ?? s.dureeEstimeeMinutes,
                    ajustementJour: { niveau: "normale" as const, messages: ["Tu as choisi de garder la séance prévue."] },
                  }
                : s
            ),
          })),
        })),

      setDureeMax: (programId, minutes) =>
        set((state) => ({
          programs: state.programs.map((p) => (p.id === programId ? changerDureeMax(p, minutes, state.profile.chargeActivee) : p)),
        })),

      swapSessions: (idA, idB) =>
        set((state) => ({
          programs: state.programs.map((p) => (p.sessions.some((s) => s.id === idA) ? echanger(p, idA, idB) : p)),
        })),

      skipSession: (sessionId) =>
        set((state) => ({
          programs: state.programs.map((p) => ({
            ...p,
            sessions: p.sessions.map((s) => (s.id === sessionId ? { ...s, status: "manquee" as const } : s)),
          })),
        })),

      rattraperRetard: (programId, mode) => {
        let sautees = 0;
        set((state) => ({
          programs: state.programs.map((p) => {
            if (p.id !== programId) return p;
            if (mode === "passer") return passerRetard(p);
            const res = replanifier(p);
            sautees = res.sautees;
            return res.program;
          }),
        }));
        return sautees;
      },

      saveFeedbackAvant: (sessionId, feedback) =>
        set((state) => ({
          programs: state.programs.map((p) => ({
            ...p,
            sessions: p.sessions.map((s) => {
              if (s.id !== sessionId) return s;
              const exercisesPrevus = s.exercisesPrevus ?? s.exercises;
              const dureePrevueMinutes = s.dureePrevueMinutes ?? s.dureeEstimeeMinutes;
              const r = ajusterSeance(exercisesPrevus, dureePrevueMinutes, feedback, contexteSeance(state.programs, p, s));
              return {
                ...s,
                feedbackAvant: feedback,
                exercisesPrevus,
                dureePrevueMinutes,
                exercises: r.exercises,
                dureeEstimeeMinutes: r.dureeEstimeeMinutes,
                ajustementJour: r.ajustement,
              };
            }),
          })),
        })),

      completeSession: (sessionId, feedback) => {
        set((state) => {
          const programs = state.programs.map((p) => {
            if (!p.sessions.some((s) => s.id === sessionId)) return p;
            const updated: Program = {
              ...p,
              sessions: p.sessions.map((s) => (s.id === sessionId ? { ...s, status: "faite" as const, feedbackApres: feedback, dateRealisation: todayISO() } : s)),
            };
            return adapterProchaineSeance(updated);
          });

          const totalSeances = state.profile.totalSeancesCompletees + 1;
          const nouveauxBadges = computeNewBadges(totalSeances, state.profile.badges);
          const nouvelleStreak = state.profile.streakActuelle + 1;

          return {
            programs,
            profile: {
              ...state.profile,
              totalSeancesCompletees: totalSeances,
              streakActuelle: nouvelleStreak,
              streakRecord: Math.max(state.profile.streakRecord, nouvelleStreak),
              badges: [...state.profile.badges, ...nouveauxBadges],
            },
          };
        });
      },

      updateProfile: (patch) => set((state) => ({ profile: { ...state.profile, ...patch } })),

      // Appelé à chaque changement de session Supabase. Si l'identifiant de
      // compte diffère de celui déjà stocké localement (appareil partagé par
      // plusieurs des 10-15 utilisatrices/utilisateurs de l'appli), on repart
      // d'un état vierge pour ne jamais mélanger les données de deux comptes.
      syncWithAuthUser: (userId, prenom) => {
        const current = get().profile;
        if (current.id !== userId) {
          set({
            profile: { ...defaultProfile(), id: userId, ...(prenom ? { prenom } : {}) },
            programs: [],
            programActifId: null,
            majLocale: null, // nouveau compte sur cet appareil : les données du serveur feront foi
          });
        } else if (prenom && current.prenom !== prenom) {
          set({ profile: { ...current, prenom } });
        }
      },

      resetToGuest: () => set({ profile: defaultProfile(), programs: [], programActifId: null, majLocale: null }),
    }),
    { name: "renforcetoi-storage" }
  )
);

export function getProchaineSession(programs: Program[]): Session | null {
  const today = todayISO();
  const toutes = programs
    .filter((p) => p.statut === "actif")
    .flatMap((p) => p.sessions)
    .filter((s) => s.status === "a_venir" || s.status === "deplacee")
    .sort((a, b) => a.date.localeCompare(b.date));
  return toutes.find((s) => s.date >= today) ?? toutes[0] ?? null;
}
