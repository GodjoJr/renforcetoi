import { Ponderation, Program, Session, SessionExercise, SetSpec, Objectif, Niveau, Intensite, Exercise, ExerciseType, RoleExercice } from "@/types";
import { EXERCISES } from "./exerciseLibrary";
import { EXERCISE_TYPE_LABELS } from "@/types";

// =====================================================================
// Générateur de programmes de renforcement pour coureurs.
//
// Principes :
//  - Chaque séance est construite par « rôles » (genou, hanche, unilatéral,
//    mollets, gainage, pliométrie, stabilité…) selon un gabarit, pour couvrir
//    les besoins du coureur au lieu d'empiler des exercices.
//  - Les variantes tournent toutes les 4 semaines (assez de répétition pour
//    progresser, assez de variété pour ne pas stagner).
//  - Périodisation : cycles de 3 semaines progressives + 1 semaine allégée ;
//    phase de base (technique, endurance musculaire) puis développement
//    (force, pliométrie) puis affûtage (volume réduit, intensité maintenue,
//    pas de séance dans les 2 jours avant la course).
//  - L'objectif oriente le contenu : 5/10 km → puissance et pliométrie ;
//    semi/marathon → endurance musculaire, mollets, stabilité, affûtage plus long.
// =====================================================================

type Phase = "base" | "developpement" | "affutage";

function uid(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// Calcul en UTC : évite qu'un passage à l'heure d'été/hiver décale une date d'un jour.
function addDays(dateIso: string, days: number): string {
  const d = new Date(`${dateIso.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function diffWeeks(startIso: string, endIso: string): number {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  return Math.max(1, Math.round((end - start) / (7 * 24 * 3600 * 1000)));
}

function niveauRank(n: Niveau): number {
  return n === "debutant" ? 0 : n === "intermediaire" ? 1 : 2;
}

const estCourt = (o: Objectif) => o === "5km" || o === "10km";

interface GenerationParams {
  objectif: Objectif;
  dateDebut: string;
  dateCompetition: string;
  niveau: Niveau;
  vma?: number;
  seancesParSemaine: number;
  joursDisponibles: number[]; // 0=dimanche..6=samedi
  intensite: Intensite;
  avecCharge?: boolean; // false = toutes les séries restent au poids du corps
  dureeMaxMinutes?: number; // durée visée par séance, échauffement compris (défaut 25)
  ponderation?: Ponderation; // fréquence de chaque catégorie, 1 à 5 (3 = normal)
}

export const DUREE_MAX_DEFAUT = 25;
export const DUREES_POSSIBLES = [5, 10, 15, 20, 25, 30];

/** Minutes d'échauffement comptées dans la durée (échauffement guidé de 2 min 30 au maximum). */
export function echauffementPour(dureeMax: number): number {
  return dureeMax <= 10 ? 1 : dureeMax <= 15 ? 2 : 3;
}

/** Durée estimée d'une séance en minutes : échauffement + temps d'effort + récupération. */
export function estimerDureeMinutes(exercises: SessionExercise[], echauffement = 5): number {
  const secondes = exercises.reduce(
    (t, se) => t + se.series.reduce((u, set) => u + (set.dureeSecondes ?? (set.repetitions ?? 10) * 3) + set.reposSecondes, 0),
    0
  );
  return Math.round(echauffement + secondes / 60);
}

/**
 * Raccourcit une séance jusqu'à tenir dans la durée visée, par paliers :
 * 3 séries max → 3 exercices → 2 séries → 2 exercices → 1 série → 1 exercice.
 * La liste reçue est triée par priorité : les exercices retirés sont les derniers
 * (les moins importants pour la phase), en gardant le gainage tant que possible.
 */
export function tenirDansDuree(exercises: SessionExercise[], dureeMax: number): SessionExercise[] {
  let exs = exercises;
  const echauffement = echauffementPour(dureeMax);
  const trop = () => estimerDureeMinutes(exs, echauffement) > dureeMax;
  const estGainage = (e: SessionExercise) => EXERCISES.find((x) => x.id === e.exerciseId)?.role === "gainage";
  const limiterSeries = (n: number) => (exs = exs.map((e) => ({ ...e, series: e.series.slice(0, n) })));
  const limiterExercices = (n: number) => {
    while (trop() && exs.length > n) {
      let i = exs.length - 1;
      if (estGainage(exs[i]) && exs.filter(estGainage).length === 1 && exs.length > 1) i--;
      exs = exs.filter((_, j) => j !== i);
    }
  };
  for (const [series, exercices] of [[3, 3], [2, 2], [1, 1]]) {
    if (trop()) limiterSeries(series);
    limiterExercices(exercices);
  }
  return exs;
}

// ---------------------------------------------------------------------
// Périodisation
// ---------------------------------------------------------------------

export interface SemainePlan {
  phase: Phase;
  allegee: boolean; // semaine de récupération (volume réduit)
  bloc: number; // numéro du cycle de 4 semaines (sert à la rotation des variantes)
  progression: number; // 0, 1, 2 : avancée dans le cycle
  derniere: boolean; // semaine de la course
}

export function planifierSemaines(total: number, objectif: Objectif): SemainePlan[] {
  const affutage = total <= 3 ? 1 : objectif === "marathon" && total >= 14 ? 3 : estCourt(objectif) ? 1 : 2;
  const entrainement = Math.max(0, total - affutage);
  const base = Math.max(1, Math.round(entrainement * 0.45));
  const plans: SemainePlan[] = [];
  for (let w = 0; w < total; w++) {
    const derniere = w === total - 1;
    if (w >= entrainement) {
      plans.push({ phase: "affutage", allegee: false, bloc: Math.floor(w / 4), progression: 2, derniere });
      continue;
    }
    const k = w % 4;
    // Pas de semaine allégée juste avant l'affûtage (l'affûtage joue déjà ce rôle).
    const allegee = k === 3 && w < entrainement - 1;
    // En semaine allégée, on revient à la prescription du début de cycle (progression 0).
    plans.push({ phase: w < base ? "base" : "developpement", allegee, bloc: Math.floor(w / 4), progression: allegee ? 0 : Math.min(k, 2), derniere });
  }
  return plans;
}

// ---------------------------------------------------------------------
// Gabarits de séance (rôles par ordre de priorité)
// ---------------------------------------------------------------------

interface Gabarit {
  nom: string;
  roles: RoleExercice[];
}

function gabaritsSemaine(n: number, plan: SemainePlan, objectif: Objectif): Gabarit[] {
  const court = estCourt(objectif);
  if (plan.derniere) return [{ nom: "Activation d'avant-course", roles: ["genou", "gainage", "stabilite", "mobilite"] }];

  // Pliométrie : dès la base pour 5/10 km (sauts légers hors développement), en développement pour semi/marathon.
  const plio = plan.phase === "developpement" || court;

  if (plan.phase === "affutage") {
    const force: Gabarit = { nom: "Entretien force", roles: ["genou", "hanche", "mollets", "gainage", ...(plio ? (["pliometrie"] as RoleExercice[]) : [])] };
    const stab: Gabarit = { nom: "Stabilité", roles: ["unilateral", "stabilite", "gainage", "mobilite"] };
    return n === 1 ? [force] : [force, stab];
  }

  // En développement pour 5/10 km, la pliométrie fait partie des priorités (économie de course) :
  // elle n'est pas la première retirée quand il faut raccourcir la séance.
  const force: Gabarit = {
    nom: "Force",
    roles:
      court && plan.phase === "developpement"
        ? ["genou", "pliometrie", "hanche", "mollets", "unilateral", "gainage"]
        : court
          ? ["genou", "hanche", "unilateral", "mollets", "gainage", ...(plio ? (["pliometrie"] as RoleExercice[]) : [])]
          : ["genou", "mollets", "hanche", "unilateral", "gainage", ...(plio ? (["pliometrie"] as RoleExercice[]) : [])],
  };
  const stabilite: Gabarit = { nom: "Unilatéral & stabilité", roles: ["unilateral", "hanche", "stabilite", "gainage", "mollets", "haut", "mobilite"] };
  const puissance: Gabarit = {
    nom: plio ? "Puissance & prévention" : "Prévention",
    roles: [plio ? "pliometrie" : "stabilite", "unilateral", "gainage", "mollets", "stabilite", "haut", "mobilite"],
  };
  const complete: Gabarit = { nom: "Séance complète", roles: ["genou", "hanche", "unilateral", "mollets", "gainage", plio ? "pliometrie" : "stabilite"] };

  if (n === 1) return [complete];
  if (n === 2) return [force, stabilite];
  return [force, puissance, stabilite];
}

// ---------------------------------------------------------------------
// Choix des exercices (rotation des variantes)
// ---------------------------------------------------------------------

// Exercices bloqués par la personne : jamais proposés à la génération.
// Tenu à jour par le store (voir store.ts) ; le générateur reste sans dépendance au store.
let EXCLUS: ReadonlySet<string> = new Set();
export function definirExercicesExclus(ids: string[] | undefined) {
  EXCLUS = new Set(ids ?? []);
}

function candidats(role: RoleExercice, niveau: Niveau, plan: SemainePlan, avecMateriel: boolean): Exercise[] {
  return EXERCISES.filter((e) => {
    if (EXCLUS.has(e.id)) return false;
    if (e.role !== role || niveauRank(e.niveauMin) > niveauRank(niveau)) return false;
    if (!avecMateriel && e.materiel === "elastique") return false;
    if (role === "pliometrie") {
      // Sauts à fort impact : seulement en développement et hors débutant.
      if (e.impact === "fort" && (plan.phase !== "developpement" || niveau === "debutant")) return false;
    }
    return true;
  });
}

const ORDRE_EXECUTION: RoleExercice[] = ["pliometrie", "genou", "hanche", "unilateral", "mollets", "haut", "gainage", "stabilite", "mobilite"];

function choisirExercices(gabarit: Gabarit, niveau: Niveau, plan: SemainePlan, indexSeance: number, avecMateriel: boolean): Exercise[] {
  const choisis: Exercise[] = [];
  gabarit.roles.forEach((role, r) => {
    const liste = candidats(role, niveau, plan, avecMateriel).filter((e) => !choisis.some((c) => c.id === e.id));
    if (liste.length === 0) return;
    const sel = role.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    choisis.push(liste[(plan.bloc + indexSeance * 2 + r + sel) % liste.length]);
  });
  return choisis;
}

// ---------------------------------------------------------------------
// Prescription des séries
// ---------------------------------------------------------------------

const INTENSITE_FACTOR: Record<Intensite, number> = { legere: 0.85, moderee: 1, intense: 1.15 };

interface Contexte {
  plan: SemainePlan;
  niveau: Niveau;
  intensite: Intensite;
  objectif: Objectif;
  avecCharge: boolean;
}

function mesureDe(e: Exercise): "reps" | "duree" {
  return e.mesure ?? (e.type === "gainage" || e.type === "proprioception" || e.type === "mobilite" ? "duree" : "reps");
}

function prescrire(e: Exercise, c: Contexte): { series: SetSpec[]; notes?: string } {
  const { plan, niveau } = c;
  const rang = niveauRank(niveau);
  const f = INTENSITE_FACTOR[c.intensite];
  const p = plan.progression;
  const endurance = !estCourt(c.objectif);
  const charge = c.avecCharge && rang >= 1;
  const mesure = mesureDe(e);
  let nb = niveau === "debutant" ? 2 : 3;
  let reps = 10;
  let duree = 30;
  let repos = 45;
  let chargeTexte = "poids du corps";
  let notes: string | undefined;

  switch (e.role) {
    case "genou":
    case "hanche":
    case "unilateral":
      if (mesure === "duree") duree = 30 + 10 * rang + 5 * p + 5 * Math.min(plan.bloc, 3);
      else if (plan.phase === "base") reps = (niveau === "debutant" ? 10 : 12) + 2 * p;
      else if (charge) {
        reps = endurance ? 10 - p : 8 - p;
        repos = 90;
        chargeTexte = "lourde (2 répétitions en réserve)";
      } else {
        reps = (endurance ? 15 : 12) + 2 * p;
        chargeTexte = "poids du corps, descente lente (3 s)";
      }
      if (e.role === "unilateral" || e.id === "pont_ischio_unipodal" || e.id === "souleve_terre_roumain_unilateral") notes = "Répétitions par jambe.";
      break;
    case "mollets":
      reps = plan.phase === "developpement" && !endurance && charge ? 12 - p : (endurance ? 18 : 15) + 2 * p;
      if (plan.phase === "developpement" && !endurance && charge) chargeTexte = "lourde (2 répétitions en réserve)";
      if (e.id === "mollets_unipodal") notes = "Répétitions par jambe, descente lente.";
      break;
    case "gainage":
      duree = 20 + 10 * rang + 5 * p + 5 * Math.min(plan.bloc, 3) + (endurance ? 10 : 0);
      repos = 30;
      if (mesure === "reps") reps = 8 + 2 * p;
      break;
    case "stabilite":
      repos = 30;
      reps = 12 + 2 * p;
      duree = 25 + 10 * rang + 5 * p;
      notes = "Par côté.";
      break;
    case "pliometrie":
      repos = 75;
      reps = e.impact === "fort" ? 6 + 2 * p + rang : 15 + 5 * p;
      if (endurance) reps = Math.round(reps * 0.7);
      notes = "Contacts au sol courts et dynamiques ; arrête si la qualité baisse.";
      break;
    case "haut":
      nb = 2;
      reps = 10 + 2 * p;
      break;
    case "mobilite":
      nb = 2;
      repos = 15;
      reps = 10;
      duree = 40;
      notes = "Par côté, amplitude progressive.";
      break;
  }

  // Semaine allégée : une série de moins et volume réduit d'environ 20 %.
  // Affûtage : une série de moins, intensité conservée.
  if (plan.allegee || plan.phase === "affutage") nb = Math.max(1, nb - 1);
  const volume = plan.allegee ? 0.8 : 1;
  if (plan.derniere) nb = 1;

  const series: SetSpec[] = Array.from({ length: nb }, () =>
    mesure === "duree"
      ? { id: uid("set"), dureeSecondes: Math.round((duree * f * volume) / 5) * 5, reposSecondes: repos, charge: chargeTexte }
      : { id: uid("set"), repetitions: Math.max(4, Math.round(reps * f * volume)), reposSecondes: repos, charge: chargeTexte }
  );
  return { series, notes };
}

/** Exercices et séries d'une séance, ajustés à la durée visée puis remis dans l'ordre d'exécution. */
function construireSeance(gabarit: Gabarit, indexSeance: number, c: Contexte, dureeMax: number): SessionExercise[] {
  // L'élastique fait partie du matériel « charges additionnelles » du profil.
  const exercices = choisirExercices(gabarit, c.niveau, c.plan, indexSeance, c.avecCharge);
  const prioritaires = exercices.map((ex) => {
    const { series, notes } = prescrire(ex, c);
    return { id: uid("sex"), exerciseId: ex.id, series, notes } as SessionExercise;
  });
  const role = (se: SessionExercise) => EXERCISES.find((e) => e.id === se.exerciseId)!.role;
  return tenirDansDuree(prioritaires, dureeMax).sort((a, b) => ORDRE_EXECUTION.indexOf(role(a)) - ORDRE_EXECUTION.indexOf(role(b)));
}

function titreSeance(gabarit: Gabarit, plan: SemainePlan, semaine: number): string {
  if (plan.derniere) return "Activation d'avant-course";
  if (plan.phase === "affutage") return `Affûtage · ${gabarit.nom}`;
  if (plan.allegee) return `Semaine allégée · ${gabarit.nom}`;
  return `${gabarit.nom} · Semaine ${semaine}`;
}

export function generateProgram(params: GenerationParams): Program {
  const programId = uid("prog");
  const totalWeeks = diffWeeks(params.dateDebut, params.dateCompetition);
  const plans = planifierSemaines(totalWeeks, params.objectif);
  const dureeMax = params.dureeMaxMinutes ?? DUREE_MAX_DEFAUT;
  const derniereDate = addDays(params.dateCompetition, -3); // aucune séance dans les 2 jours avant la course
  const jours = [...params.joursDisponibles].sort((a, b) => a - b);
  const sessions: Session[] = [];

  plans.forEach((plan, week) => {
    const gabarits = gabaritsSemaine(params.seancesParSemaine, plan, params.objectif);
    const nb = plan.derniere ? 1 : params.seancesParSemaine;
    const lundiSemaine = addDays(params.dateDebut, week * 7 - ((new Date(`${params.dateDebut.slice(0, 10)}T00:00:00Z`).getUTCDay() + 6) % 7));
    const c: Contexte = { plan, niveau: params.niveau, intensite: params.intensite, objectif: params.objectif, avecCharge: params.avecCharge ?? true };

    for (let s = 0; s < nb; s++) {
      const jourSemaine = jours.length > 0 ? jours[s % jours.length] : (1 + s * 2) % 7;
      const dateSeance = addDays(lundiSemaine, (jourSemaine + 6) % 7);
      if (dateSeance < params.dateDebut || dateSeance > derniereDate) continue;

      const gabarit = gabarits[s % gabarits.length];
      let exercises = construireSeance(gabarit, s, c, dureeMax);
      const id = uid("sess");
      const repartition = ponderer(repartitionDe(exercises), params.ponderation);
      if (repartition) {
        exercises = composerSeance(
          { ...params, dureeMaxMinutes: dureeMax } as Program,
          { id, semaine: week + 1, exercises } as Session,
          repartition,
          c.avecCharge
        ).exercises;
      }
      sessions.push({
        id,
        programId,
        date: dateSeance,
        titre: titreSeance(gabarit, plan, week + 1),
        typesPrincipaux: Array.from(new Set(exercises.map((se) => EXERCISES.find((e) => e.id === se.exerciseId)!.type))),
        dureeEstimeeMinutes: estimerDureeMinutes(exercises, echauffementPour(dureeMax)),
        semaine: week + 1,
        phase: plan.phase,
        exercises,
        status: "a_venir",
      });
    }
  });

  return {
    id: programId,
    nom: `Programme ${labelObjectif(params.objectif)}`,
    objectif: params.objectif,
    dateCompetition: params.dateCompetition,
    dateDebut: params.dateDebut,
    niveau: params.niveau,
    vma: params.vma,
    seancesParSemaine: params.seancesParSemaine,
    joursDisponibles: params.joursDisponibles,
    intensite: params.intensite,
    dureeMaxMinutes: dureeMax,
    ...(estNeutre(params.ponderation) ? {} : { ponderation: params.ponderation }),
    statut: "actif",
    sessions,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Applique une nouvelle durée visée aux séances encore à faire d'un programme.
 * Le programme est régénéré avec les mêmes paramètres, et chaque séance à venir
 * reprend le contenu de la séance correspondante (même semaine, même rang).
 * Les séances faites, sautées ou déjà commencées ne changent pas.
 */
export function changerDureeMax(program: Program, dureeMax: number, avecCharge: boolean): Program {
  const neuf = generateProgram({ ...program, avecCharge, dureeMaxMinutes: dureeMax });
  const cle = (s: Session, liste: Session[]) => `${s.semaine}-${liste.filter((x) => x.semaine === s.semaine).sort((a, b) => a.date.localeCompare(b.date)).indexOf(s)}`;
  const parCle = new Map(neuf.sessions.map((s) => [cle(s, neuf.sessions), s]));
  return {
    ...program,
    dureeMaxMinutes: dureeMax,
    sessions: program.sessions.map((s) => {
      if ((s.status !== "a_venir" && s.status !== "deplacee") || s.feedbackAvant) return s;
      const modele = parCle.get(cle(s, program.sessions));
      if (!modele) return s;
      return { ...s, titre: modele.titre, exercises: modele.exercises, dureeEstimeeMinutes: modele.dureeEstimeeMinutes, typesPrincipaux: modele.typesPrincipaux };
    }),
  };
}

/**
 * Remplace les exercices bloqués dans les séances pas encore commencées par
 * un exercice équivalent (même rôle, sinon même type), adapté au niveau et au
 * matériel. Les séries sont gardées, converties si la mesure change
 * (répétitions ↔ durée). Sans équivalent possible, l'exercice est retiré.
 */
export function remplacerExercicesBloques(program: Program, bloques: string[], avecCharge: boolean): Program {
  if (bloques.length === 0) return program;
  const interdits = new Set(bloques);
  const autorise = (e: Exercise) =>
    !interdits.has(e.id) && niveauRank(e.niveauMin) <= niveauRank(program.niveau) && (avecCharge || e.materiel !== "elastique");
  let change = false;
  const sessions = program.sessions.map((s) => {
    if ((s.status !== "a_venir" && s.status !== "deplacee") || s.feedbackAvant) return s;
    if (!s.exercises.some((se) => interdits.has(se.exerciseId))) return s;
    change = true;
    const graine = s.id.split("").reduce((a, ch) => a + ch.charCodeAt(0), 0);
    const exercises: SessionExercise[] = [];
    for (const se of s.exercises) {
      if (!interdits.has(se.exerciseId)) {
        exercises.push(se);
        continue;
      }
      const ancien = EXERCISES.find((e) => e.id === se.exerciseId);
      const libre = (e: Exercise) => autorise(e) && !s.exercises.some((x) => x.exerciseId === e.id) && !exercises.some((x) => x.exerciseId === e.id);
      const memeRole = EXERCISES.filter((e) => libre(e) && e.role === ancien?.role);
      const liste = memeRole.length ? memeRole : EXERCISES.filter((e) => libre(e) && e.type === ancien?.type);
      if (liste.length === 0) continue;
      const nouveau = liste[graine % liste.length];
      const enDuree = mesureDe(nouveau) === "duree";
      const series = se.series.map((st) =>
        enDuree === !!st.dureeSecondes
          ? st
          : enDuree
            ? { id: st.id, dureeSecondes: 30, reposSecondes: st.reposSecondes, charge: st.charge }
            : { id: st.id, repetitions: 12, reposSecondes: st.reposSecondes, charge: st.charge }
      );
      exercises.push({ id: uid("sex"), exerciseId: nouveau.id, series });
    }
    const dureeMax = program.dureeMaxMinutes ?? DUREE_MAX_DEFAUT;
    return {
      ...s,
      exercises,
      dureeEstimeeMinutes: estimerDureeMinutes(exercises, echauffementPour(dureeMax)),
      typesPrincipaux: Array.from(new Set(exercises.map((x) => EXERCISES.find((e) => e.id === x.exerciseId)!.type))),
    };
  });
  return change ? { ...program, sessions } : program;
}

export function labelObjectif(o: Objectif): string {
  return { "5km": "5 km", "10km": "10 km", semi: "Semi-marathon", marathon: "Marathon" }[o];
}

// Adapte la prochaine séance à faire (même déplacée) d'après les 3 derniers ressentis :
//  - fatigue / difficulté / douleur élevées → 2 répétitions (ou 5 s) de moins ;
//  - séances bien maîtrisées → 2 de plus ;
//  - douleur à 4/5 ou en hausse → sauts retirés et une série de moins.
export function adapterProchaineSeance(program: Program): Program {
  const parDate = (a: Session, b: Session) => (a.dateRealisation ?? a.date).localeCompare(b.dateRealisation ?? b.date);
  const recent = program.sessions.filter((s) => s.status === "faite" && s.feedbackApres).sort(parDate).slice(-3);
  if (recent.length === 0) return program;

  const moyenne = (f: (s: Session) => number) => recent.reduce((t, s) => t + f(s), 0) / recent.length;
  const avgDifficulte = moyenne((s) => s.feedbackApres?.difficulte ?? 3);
  const avgDouleur = moyenne((s) => s.feedbackApres?.douleur ?? 1);
  const avgFatigueAvant = moyenne((s) => s.feedbackAvant?.fatigue ?? 2);

  const douleurs = recent.map((s) => s.feedbackApres!.douleur);
  const derniere = douleurs[douleurs.length - 1];
  const douleurEnHausse = douleurs.length >= 2 && douleurs.every((d, i) => i === 0 || d >= douleurs[i - 1]) && derniere > douleurs[0] && derniere >= 3;
  const alerteDouleur = derniere >= 4 || douleurEnHausse;

  const shouldReduce = avgDifficulte >= 4.3 || avgDouleur >= 3.5 || avgFatigueAvant >= 4 || alerteDouleur;
  const shouldIncrease = !shouldReduce && avgDifficulte <= 2.2 && avgDouleur <= 1.5 && avgFatigueAvant <= 2.5;

  // Prochaine séance à faire, y compris déplacée, pas encore commencée.
  const next = program.sessions
    .filter((s) => (s.status === "a_venir" || s.status === "deplacee") && !s.feedbackAvant)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!next || (!shouldReduce && !shouldIncrease)) return program;

  const notes: string[] = [];
  let exercises = next.exercises;
  if (alerteDouleur) {
    const sansSauts = exercises.filter((se) => EXERCISES.find((e) => e.id === se.exerciseId)?.role !== "pliometrie");
    if (sansSauts.length >= 2) exercises = sansSauts;
    exercises = exercises.map((se) => ({ ...se, series: se.series.slice(0, Math.max(1, se.series.length - 1)) }));
    notes.push("Douleur élevée ou en hausse : sauts retirés et une série de moins. Si la douleur persiste, consulte un professionnel de santé.");
  } else notes.push(shouldReduce ? "Volume légèrement réduit : fatigue ou difficulté élevée sur les dernières séances." : "Volume légèrement augmenté : les dernières séances semblaient bien maîtrisées.");

  const adjust = shouldReduce ? -1 : 1;
  exercises = exercises.map((se) => ({
    ...se,
    series: se.series.map((set) => ({
      ...set,
      repetitions: set.repetitions ? Math.max(6, set.repetitions + adjust * 2) : set.repetitions,
      dureeSecondes: set.dureeSecondes ? Math.max(15, set.dureeSecondes + adjust * 5) : set.dureeSecondes,
    })),
  }));

  const echauffement = echauffementPour(program.dureeMaxMinutes ?? DUREE_MAX_DEFAUT);
  return {
    ...program,
    sessions: program.sessions.map((s) =>
      s.id === next.id
        ? {
            ...s,
            exercises,
            dureeEstimeeMinutes: estimerDureeMinutes(exercises, echauffement),
            typesPrincipaux: Array.from(new Set(exercises.map((se) => EXERCISES.find((e) => e.id === se.exerciseId)!.type))),
            notesAdaptation: notes.join(" "),
          }
        : s
    ),
  };
}


// ---------- Personnalisation d'une séance ----------
export type Repartition = Partial<Record<ExerciseType, number>>;

/** Répartition actuelle d'une séance (part de chaque catégorie, en %). */
export const PONDERATION_NEUTRE = 3;
const estNeutre = (p?: Ponderation) => !p || Object.values(p).every((v) => v === undefined || v === PONDERATION_NEUTRE);
// Note → multiplicateur de la place d'une catégorie dans chaque séance.
const FACTEUR_NOTE: Record<number, number> = { 1: 0.15, 2: 0.55, 3: 1, 4: 1.6, 5: 2.4 };

/**
 * Applique les notes du programme à la répartition d'une séance générée.
 * Note 4-5 : la catégorie prend plus de place, et apparaît même si la séance
 * n'en prévoyait pas. Note 1-2 : moins de place, voire aucune. Les catégories
 * ne sont jamais toutes retirées. null = rien à changer.
 */
export function ponderer(base: Repartition, ponderation?: Ponderation): Repartition | null {
  if (estNeutre(ponderation)) return null;
  const r: Repartition = {};
  for (const t of Object.keys(EXERCISE_TYPE_LABELS) as ExerciseType[]) {
    const note = ponderation?.[t] ?? PONDERATION_NEUTRE;
    const v = (base[t] ?? 0) * FACTEUR_NOTE[note] + (note >= 4 && !base[t] ? (note - 3) * 12 : 0);
    if (v >= 10) r[t] = Math.round(v);
  }
  return Object.keys(r).length ? r : base;
}

export function repartitionDe(exercises: SessionExercise[]): Repartition {
  const r: Repartition = {};
  for (const se of exercises) {
    const t = EXERCISES.find((e) => e.id === se.exerciseId)?.type;
    if (t) r[t] = (r[t] ?? 0) + 1;
  }
  const total = exercises.length || 1;
  for (const k of Object.keys(r) as ExerciseType[]) r[k] = Math.round((r[k]! / total) * 100);
  return r;
}

/** Nombre d'exercices par catégorie (plus forts restes), au moins 1 pour toute catégorie demandée. */
function quotas(repartition: Repartition, places: number): [ExerciseType, number][] {
  const actifs = (Object.entries(repartition) as [ExerciseType, number][]).filter(([, v]) => v > 0);
  const somme = actifs.reduce((t, [, v]) => t + v, 0) || 1;
  const bruts = actifs.map(([t, v]) => [t, (v / somme) * places] as const);
  const q = new Map(bruts.map(([t, x]) => [t, Math.max(1, Math.floor(x))]));
  let reste = places - [...q.values()].reduce((a, b) => a + b, 0);
  for (const [t] of [...bruts].sort((a, b) => (b[1] % 1) - (a[1] % 1))) {
    if (reste <= 0) break;
    q.set(t, q.get(t)! + 1);
    reste--;
  }
  return [...q.entries()];
}

/**
 * Recompose une séance selon une répartition par catégorie (ex. 100 % gainage).
 * Mêmes règles que le générateur : niveau, matériel, impacts des sauts, phase
 * du programme, prescription des séries et durée maximale.
 */
export function composerSeance(program: Program, session: Session, repartition: Repartition, avecCharge: boolean): Session {
  const plans = planifierSemaines(diffWeeks(program.dateDebut, program.dateCompetition), program.objectif);
  const plan = plans[Math.min(plans.length - 1, Math.max(0, session.semaine - 1))];
  const c: Contexte = { plan, niveau: program.niveau, intensite: program.intensite, objectif: program.objectif, avecCharge };
  const dureeMax = program.dureeMaxMinutes ?? DUREE_MAX_DEFAUT;
  const places = Math.max(3, Math.min(8, session.exercises.length || 5));
  const graine = session.id.split("").reduce((a, ch) => a + ch.charCodeAt(0), 0);

  const choisis: SessionExercise[] = [];
  for (const [type, n] of quotas(repartition, places)) {
    const liste = EXERCISES.filter(
      (e) =>
        !EXCLUS.has(e.id) &&
        e.type === type &&
        niveauRank(e.niveauMin) <= niveauRank(program.niveau) &&
        (avecCharge || e.materiel !== "elastique") &&
        !(e.impact === "fort" && (plan.phase !== "developpement" || program.niveau === "debutant"))
    );
    if (liste.length === 0) continue;
    const pris: SessionExercise[] = [];
    for (let i = 0; i < n; i++) {
      const ex = liste[(graine + i) % liste.length];
      const deja = pris.find((p) => p.exerciseId === ex.id);
      if (deja) {
        // Plus de places que d'exercices différents : une série de plus.
        deja.series = [...deja.series, { ...deja.series[0], id: uid("set") }];
        continue;
      }
      const { series, notes } = prescrire(ex, c);
      pris.push({ id: uid("sex"), exerciseId: ex.id, series, notes });
    }
    choisis.push(...pris);
  }
  const role = (se: SessionExercise) => EXERCISES.find((e) => e.id === se.exerciseId)!.role;
  const exercises = tenirDansDuree(choisis, dureeMax).sort((a, b) => ORDRE_EXECUTION.indexOf(role(a)) - ORDRE_EXECUTION.indexOf(role(b)));
  return {
    ...session,
    exercises,
    repartition,
    dureeEstimeeMinutes: estimerDureeMinutes(exercises, echauffementPour(dureeMax)),
    typesPrincipaux: Array.from(new Set(exercises.map((se) => EXERCISES.find((e) => e.id === se.exerciseId)!.type))),
  };
}

/** Personnalise une seule séance (le reste du programme ne change pas) ; repartition null = contenu prévu. */
export function personnaliser(program: Program, sessionId: string, repartition: Repartition | null, avecCharge: boolean): Program {
  const cible = program.sessions.find((s) => s.id === sessionId);
  if (!cible) return program;
  let nouvelle: Session;
  if (repartition) nouvelle = composerSeance(program, cible, repartition, avecCharge);
  else {
    const origine = generateProgram({ ...program, avecCharge, dureeMaxMinutes: program.dureeMaxMinutes });
    const cle = (s: Session, liste: Session[]) => `${s.semaine}-${liste.filter((x) => x.semaine === s.semaine).sort((a, b) => a.date.localeCompare(b.date)).indexOf(s)}`;
    const m = origine.sessions.find((s) => cle(s, origine.sessions) === cle(cible, program.sessions));
    const { repartition: _ancienne, ...sans } = cible;
    void _ancienne;
    nouvelle = m ? { ...sans, exercises: m.exercises, dureeEstimeeMinutes: m.dureeEstimeeMinutes, typesPrincipaux: m.typesPrincipaux } : sans;
  }
  return { ...program, sessions: program.sessions.map((s) => (s.id === sessionId ? nouvelle : s)) };
}

// ---------- Modification des réglages d'un programme en cours ----------
export type ReglagesProgramme = Pick<Program, "intensite" | "seancesParSemaine" | "joursDisponibles" | "dureeMaxMinutes" | "ponderation">;

/**
 * Applique de nouveaux réglages (intensité, séances par semaine, jours, durée)
 * à la suite du programme. Les séances passées, faites, sautées ou commencées
 * ne sont jamais modifiées ; les séances à venir sont recalculées.
 */
export function modifierReglages(program: Program, reglages: ReglagesProgramme, avecCharge: boolean, aujourdhui: string): Program {
  const neuf = generateProgram({ ...program, ...reglages, avecCharge });
  const conservees = program.sessions.filter((s) => s.date < aujourdhui || s.status === "faite" || s.status === "manquee" || !!s.feedbackAvant);
  const futures = neuf.sessions.filter((s) => s.date >= aujourdhui && !conservees.some((c) => c.date === s.date));
  return { ...program, ...reglages, sessions: [...conservees, ...futures].sort((a, b) => a.date.localeCompare(b.date)) };
}
