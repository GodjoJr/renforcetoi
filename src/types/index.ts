export type Objectif = "5km" | "10km" | "semi" | "marathon";
export type Niveau = "debutant" | "intermediaire" | "avance";
export type Intensite = "legere" | "moderee" | "intense";

export type ExerciseType =
  | "renforcement_bas"
  | "renforcement_haut"
  | "gainage"
  | "mobilite"
  | "pliometrie"
  | "proprioception";

/** Note de 1 (très peu) à 5 (beaucoup) par catégorie d'exercices ; absente = 3. */
export type Ponderation = Partial<Record<ExerciseType, number>>;

export const EXERCISE_TYPE_LABELS: Record<ExerciseType, string> = {
  renforcement_bas: "Bas du corps",
  renforcement_haut: "Haut du corps",
  gainage: "Gainage",
  mobilite: "Mobilité",
  pliometrie: "Pliométrie",
  proprioception: "Proprioception",
};

// Couleurs utilisées pour distinguer visuellement les types d'exercices/séances
export const EXERCISE_TYPE_COLORS: Record<ExerciseType, { bg: string; text: string; ring: string; dot: string }> = {
  renforcement_bas: { bg: "bg-orange-100", text: "text-orange-700", ring: "ring-orange-300", dot: "bg-orange-500" },
  renforcement_haut: { bg: "bg-sky-100", text: "text-sky-700", ring: "ring-sky-300", dot: "bg-sky-500" },
  gainage: { bg: "bg-violet-100", text: "text-violet-700", ring: "ring-violet-300", dot: "bg-violet-500" },
  mobilite: { bg: "bg-emerald-100", text: "text-emerald-700", ring: "ring-emerald-300", dot: "bg-emerald-500" },
  pliometrie: { bg: "bg-rose-100", text: "text-rose-700", ring: "ring-rose-300", dot: "bg-rose-500" },
  proprioception: { bg: "bg-amber-100", text: "text-amber-700", ring: "ring-amber-300", dot: "bg-amber-500" },
};

// Rôle d'un exercice dans une séance (sert à construire des séances équilibrées).
export type RoleExercice =
  | "genou" // dominante genou bilatérale (squat…)
  | "hanche" // dominante hanche, chaîne postérieure (soulevé de terre, pont…)
  | "unilateral" // travail sur une jambe (fentes, montée sur marche…)
  | "mollets" // mollets, tendon d'Achille, pied
  | "gainage"
  | "pliometrie"
  | "stabilite" // fessiers moyens, chevilles, proprioception
  | "haut" // haut du corps
  | "mobilite";

export interface Exercise {
  id: string;
  nom: string;
  type: ExerciseType;
  description: string;
  conseils?: string;
  muscles: string[];
  niveauMin: Niveau;
  role: RoleExercice;
  mesure?: "reps" | "duree"; // défaut : durée pour gainage/proprioception/mobilité, sinon répétitions
  impact?: "faible" | "fort"; // pliométrie : intensité des réceptions
  materiel?: "elastique" | "chaise"; // matériel simple nécessaire
}

export interface SetSpec {
  id: string;
  repetitions?: number;
  dureeSecondes?: number;
  charge?: string; // ex: "poids du corps", "5 kg", "élastique rouge"
  reposSecondes: number;
}

export interface SessionExercise {
  id: string;
  exerciseId: string;
  series: SetSpec[];
  notes?: string;
}

export type SessionStatus = "a_venir" | "faite" | "manquee" | "deplacee";

export interface FeedbackAvant {
  fatigue: number; // 1-5
  sommeil: number; // 1-5
  motivation: number; // 1-5
  courbatures: number; // 1-5
}

export type RessentiPerformance = "en_dessous" | "comme_prevu" | "au_dessus";

export interface FeedbackApres {
  difficulte: number; // 1-5
  satisfaction: number; // 1-5
  douleur: number; // 1-5
  performance: RessentiPerformance;
  commentaire?: string;
}

export interface Session {
  id: string;
  programId: string;
  date: string; // ISO date
  titre: string;
  typesPrincipaux: ExerciseType[];
  dureeEstimeeMinutes: number;
  semaine: number;
  phase: "base" | "developpement" | "affutage";
  exercises: SessionExercise[];
  status: SessionStatus;
  feedbackAvant?: FeedbackAvant;
  feedbackApres?: FeedbackApres;
  dateInitiale?: string; // si déplacée, conserve la date d'origine
  dateRealisation?: string;
  notesAdaptation?: string;
  repartition?: Partial<Record<ExerciseType, number>>; // personnalisation : poids de chaque catégorie (0-100)
  maj?: string; // date de dernière modification (fusion de la synchronisation) // ajustement automatique décidé après la séance précédente
  // Ajustement selon le ressenti d'avant séance : la version prévue est conservée
  // pour pouvoir y revenir ou recalculer si le ressenti est saisi à nouveau.
  exercisesPrevus?: SessionExercise[];
  dureePrevueMinutes?: number;
  ajustementJour?: { niveau: "allegee" | "legere" | "normale" | "boostee"; messages: string[] }; // date (YYYY-MM-DD, locale) à laquelle la séance a été validée
}

export interface Program {
  id: string;
  nom: string;
  objectif: Objectif;
  dateCompetition: string; // ISO date
  dateDebut: string; // ISO date
  niveau: Niveau;
  vma?: number;
  seancesParSemaine: number;
  joursDisponibles: number[]; // 0 = dimanche ... 6 = samedi
  intensite: Intensite;
  dureeMaxMinutes?: number; // durée visée par séance (minutes, échauffement compris)
  ponderation?: Ponderation; // fréquence voulue de chaque catégorie (1 à 5, 3 = normal) ; absente = équilibre par défaut
  maj?: string; // date de dernière modification (fusion de la synchronisation)
  statut: "actif" | "termine" | "archive";
  sessions: Session[];
  createdAt: string;
}


export interface CodeActive {
  code: string;
  recompenses: string[]; // ex. "avatar:renne", "xp:200" (voir src/lib/recompenses.ts)
  date: string;
}

export type Genre = "femme" | "homme" | "non_renseigne";

export interface UserProfile {
  id: string;
  prenom: string;
  dateInscription: string;
  notificationsActivees: boolean;
  heureRappel: string; // "HH:mm"
  chargeActivee: boolean; // utiliser des charges additionnelles (haltères, élastiques...) ou rester au poids du corps
  genre?: Genre; // pour accorder les textes (titres de niveau, bilans…) ; absent = non renseigné
  codesActives?: CodeActive[]; // codes secrets déjà utilisés
  statsMasquees?: string[];
  masquerPersonnages?: boolean; // Club : cacher les personnages fictifs
  exercicesBloques?: string[]; // exercices que la personne ne veut plus faire (remplacés par des équivalents)
  tutoFait?: boolean; // tutoriel de première connexion terminé ou passé (récompenses reçues)
  consentementSante?: boolean; // RGPD art. 9 : accord pour enregistrer les ressentis (données de santé) ; absent = pas encore demandé
  compagnon?: import("@/lib/compagnon").EtatCompagnon; // jeu annexe : compagnon, objets achetés et équipés
  maj?: string; // date de dernière modification du profil (fusion de la synchronisation) // identifiants des blocs masqués sur la page Statistiques
  cadreId?: string; // cadre décoratif autour de l'avatar (voir src/lib/cadres.ts)
  avatarId: string; // identifiant d'avatar choisi dans AVATAR_OPTIONS (voir src/lib/avatars.ts)
}

export interface AppState {
  profile: UserProfile;
  programs: Program[];
  programActifId: string | null;
}
