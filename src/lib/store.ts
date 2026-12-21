"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  AppState,
  Program,
  Session,
  FeedbackAvant,
  FeedbackApres,
  UserProfile,
} from "@/types";
import { generateProgram, adapterProchaineSeance, changerDureeMax, personnaliser, modifierReglages, definirExercicesExclus, remplacerExercicesBloques, type Repartition, type ReglagesProgramme } from "./programGenerator";
import { todayISO, parseISO } from "./gamification";
import { echanger, passerRetard, replanifier } from "./replanification";
import { ajusterSeance, ContexteSeance } from "./ajustementSeance";

/** Données synchronisées avec Supabase (voir src/lib/sync.ts). */
export type DonneesSynchronisees = Pick<AppState, "profile" | "programs" | "programActifId"> & {
  /** Programmes supprimés : id → date de suppression (pour propager la suppression aux autres appareils). */
  suppressions?: Record<string, string>;
};

interface Store extends AppState {
  hydrated: boolean;
  /** Date de la dernière modification locale des données (null : rien de local à conserver). */
  majLocale: string | null;
  suppressions: Record<string, string>;
  marquerModifie: () => void;
  /** Horodate le profil, les programmes et les séances modifiés depuis l'état `avant`. */
  horodaterChangements: (avant: DonneesSynchronisees) => void;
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
  /** Nouveaux réglages : recalcule les séances à venir, sans toucher aux passées. */
  modifierProgramme: (programId: string, reglages: ReglagesProgramme) => void;
  /** Recompose une seule séance selon une répartition ; null = contenu d'origine. */
  personnaliserSeance: (sessionId: string, repartition: Repartition | null) => void;
  /** Revient à la version prévue de la séance (annule l'ajustement du jour). */
  annulerAjustement: (sessionId: string) => void;
  skipSession: (sessionId: string) => void;
  /** Gère le retard : "replanifier" décale les séances, "passer" saute celles en retard. Renvoie le nombre de séances sautées. */
  rattraperRetard: (programId: string, mode: "replanifier" | "passer") => number;
  /** `conserver` faux (pas de consentement) : la séance est adaptée au ressenti, mais seules des valeurs neutres sont enregistrées. */
  saveFeedbackAvant: (sessionId: string, feedback: FeedbackAvant, conserver?: boolean) => void;
  completeSession: (sessionId: string, feedback: FeedbackApres) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  /** Bloque des exercices : remplacés dans les séances pas encore commencées, plus jamais proposés. */
  bloquerExercices: (ids: string[]) => void;
  debloquerExercice: (id: string) => void;
  /** Retrait du consentement : remplace tous les ressentis enregistrés par des valeurs neutres. */
  effacerDonneesSante: () => void;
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
    notificationsActivees: true,
    heureRappel: "18:00",
    chargeActivee: true,
    avatarId: "renard",
  };
}

/** Ressenti neutre, enregistré quand l'utilisateur refuse le stockage de ses données de santé. */
export const RESSENTI_NEUTRE = { sommeil: 3, motivation: 3, fatigue: 3, courbatures: 3 };

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      profile: defaultProfile(),
      programs: [],
      programActifId: null,
      hydrated: false,
      setHydrated: () => set({ hydrated: true }),
      majLocale: null,
      suppressions: {},
      marquerModifie: () => set({ majLocale: new Date().toISOString() }),
      horodaterChangements: (avant) =>
        set((state) => {
          const maintenant = new Date().toISOString();
          const programs = state.programs.map((p) => {
            const ancien = avant.programs.find((x) => x.id === p.id);
            if (ancien === p) return p;
            const sessions = p.sessions.map((s) => (ancien?.sessions.find((x) => x.id === s.id) === s ? s : { ...s, maj: maintenant }));
            return { ...p, sessions, maj: maintenant };
          });
          const profile = state.profile === avant.profile ? state.profile : { ...state.profile, maj: maintenant };
          // Séances retirées d'un programme encore présent (réglages modifiés, retard
          // passé…) : notées comme supprimées, sinon la synchro les ferait revenir
          // depuis le serveur à côté des nouvelles (plusieurs séances le même jour).
          let suppressions = state.suppressions;
          for (const ancien of avant.programs) {
            const p = state.programs.find((x) => x.id === ancien.id);
            if (!p || p.sessions === ancien.sessions) continue;
            const ids = new Set(p.sessions.map((s) => s.id));
            for (const s of ancien.sessions) if (!ids.has(s.id)) suppressions = { ...suppressions, [s.id]: maintenant };
          }
          return { programs, profile, suppressions };
        }),
      appliquerDonneesDistantes: (d, modifieLe) =>
        set({
          profile: { ...defaultProfile(), ...d.profile },
          programs: d.programs ?? [],
          programActifId: d.programActifId ?? null,
          suppressions: d.suppressions ?? {},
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
          const suppressions = { ...state.suppressions, [id]: new Date().toISOString() };
          let programs = state.programs.filter((p) => p.id !== id);
          let programActifId = state.programActifId === id ? null : state.programActifId;
          if (supprime?.statut === "actif" && programs.length > 0) {
            const suivant = [...programs].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
            programs = programs.map((p) => (p.id === suivant.id ? { ...p, statut: "actif" as const } : p));
            programActifId = suivant.id;
          }
          return { programs, programActifId, suppressions };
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

      personnaliserSeance: (sessionId, repartition) =>
        set((state) => ({
          programs: state.programs.map((p) =>
            p.sessions.some((s) => s.id === sessionId) ? personnaliser(p, sessionId, repartition, state.profile.chargeActivee) : p
          ),
        })),
      modifierProgramme: (programId, reglages) =>
        set((state) => {
          const aujourdhui = new Date().toLocaleDateString("fr-CA");
          return { programs: state.programs.map((p) => (p.id === programId ? modifierReglages(p, reglages, state.profile.chargeActivee, aujourdhui) : p)) };
        }),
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

      saveFeedbackAvant: (sessionId, feedback, conserver = true) =>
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
                feedbackAvant: conserver ? feedback : { ...RESSENTI_NEUTRE },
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
          // Série, total, badges : calculés à partir des séances (gamification.ts, badges.ts).
          return { programs };
        });
      },

      updateProfile: (patch) => set((state) => ({ profile: { ...state.profile, ...patch } })),
      bloquerExercices: (ids) =>
        set((state) => {
          const bloques = Array.from(new Set([...(state.profile.exercicesBloques ?? []), ...ids]));
          definirExercicesExclus(bloques);
          return {
            profile: { ...state.profile, exercicesBloques: bloques },
            programs: state.programs.map((p) => remplacerExercicesBloques(p, bloques, state.profile.chargeActivee)),
          };
        }),
      debloquerExercice: (id) =>
        set((state) => {
          const bloques = (state.profile.exercicesBloques ?? []).filter((x) => x !== id);
          definirExercicesExclus(bloques);
          return { profile: { ...state.profile, exercicesBloques: bloques } };
        }),
      effacerDonneesSante: () =>
        set((state) => ({
          profile: { ...state.profile, consentementSante: false },
          programs: state.programs.map((p) => ({
            ...p,
            sessions: p.sessions.map((s) =>
              s.feedbackAvant || s.feedbackApres
                ? {
                    ...s,
                    feedbackAvant: s.feedbackAvant ? { ...RESSENTI_NEUTRE } : undefined,
                    feedbackApres: s.feedbackApres ? { ...s.feedbackApres, douleur: 1 } : undefined,
                  }
                : s
            ),
          })),
        })),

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
            suppressions: {},
          });
        } else if (prenom && current.prenom !== prenom) {
          set({ profile: { ...current, prenom } });
        }
      },

      resetToGuest: () => set({ profile: defaultProfile(), programs: [], programActifId: null, majLocale: null, suppressions: {} }),
    }),
    { name: "renforcetoi-storage" }
  )
);

// Le générateur exclut les exercices bloqués du profil (y compris ceux reçus par la synchro).
definirExercicesExclus(useStore.getState().profile.exercicesBloques);
useStore.subscribe((s, avant) => {
  if (s.profile.exercicesBloques !== avant.profile.exercicesBloques) definirExercicesExclus(s.profile.exercicesBloques);
});

export function getProchaineSession(programs: Program[]): Session | null {
  const today = todayISO();
  const toutes = programs
    .filter((p) => p.statut === "actif")
    .flatMap((p) => p.sessions)
    .filter((s) => s.status === "a_venir" || s.status === "deplacee")
    .sort((a, b) => a.date.localeCompare(b.date));
  return toutes.find((s) => s.date >= today) ?? toutes[0] ?? null;
}
