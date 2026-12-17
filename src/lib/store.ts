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
import { generateProgram, adapterProchaineSeance } from "./programGenerator";

interface Store extends AppState {
  hydrated: boolean;
  setHydrated: () => void;
  createProgram: (params: Parameters<typeof generateProgram>[0], nom?: string) => Program;
  setProgramActif: (id: string) => void;
  moveSession: (sessionId: string, newDate: string) => void;
  saveFeedbackAvant: (sessionId: string, feedback: FeedbackAvant) => void;
  completeSession: (sessionId: string, feedback: FeedbackApres) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  syncWithAuthUser: (userId: string, prenom?: string) => void;
  resetToGuest: () => void;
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

      createProgram: (params, nom) => {
        const program = generateProgram({ avecCharge: get().profile.chargeActivee, ...params });
        if (nom) program.nom = nom;
        set((state) => ({
          programs: [...state.programs, program],
          programActifId: program.id,
        }));
        return program;
      },

      setProgramActif: (id) => set({ programActifId: id }),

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

      saveFeedbackAvant: (sessionId, feedback) =>
        set((state) => ({
          programs: state.programs.map((p) => ({
            ...p,
            sessions: p.sessions.map((s) => (s.id === sessionId ? { ...s, feedbackAvant: feedback } : s)),
          })),
        })),

      completeSession: (sessionId, feedback) => {
        set((state) => {
          const programs = state.programs.map((p) => {
            if (!p.sessions.some((s) => s.id === sessionId)) return p;
            const updated: Program = {
              ...p,
              sessions: p.sessions.map((s) => (s.id === sessionId ? { ...s, status: "faite" as const, feedbackApres: feedback } : s)),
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
          });
        } else if (prenom && current.prenom !== prenom) {
          set({ profile: { ...current, prenom } });
        }
      },

      resetToGuest: () => set({ profile: defaultProfile(), programs: [], programActifId: null }),
    }),
    { name: "renforcetoi-storage" }
  )
);

export function getProchaineSession(programs: Program[]): Session | null {
  const today = new Date().toISOString().slice(0, 10);
  const toutes = programs
    .filter((p) => p.statut === "actif")
    .flatMap((p) => p.sessions)
    .filter((s) => s.status === "a_venir" || s.status === "deplacee")
    .sort((a, b) => a.date.localeCompare(b.date));
  return toutes.find((s) => s.date >= today) ?? toutes[0] ?? null;
}
