import type { GamiStats } from "./gamification";
import type { Program } from "@/types";

// Compagnon façon Tamagotchi (jeu annexe) : sprites 16×16 en 4 gris, monnaie
// (« graines ») recalculée à partir des séances comme l'XP, boutique de
// vêtements, mobilier et décor. Tout est statique et léger : pas d'image, pas
// de boucle JavaScript (animations CSS), chargé seulement sur sa page.

export type Espece = "renard" | "lapin" | "chat";
export type Emplacement = "tete" | "cou" | "corps" | "murGauche" | "murCentre" | "murDroite" | "solGauche" | "solDroite" | "tapis";

export interface EtatCompagnon {
  espece: Espece;
  nom: string;
  possedes: string[];
  equipes: Partial<Record<Emplacement, string>>;
  eclos?: boolean; // l'éclosion a été vue (sinon : animation à la première visite)
  changements?: number; // nombre de changements de compagnon (payants)
  base?: number; // graines déjà « gagnées » avant l'adoption (non comptées : on démarre à 12)
}

/** Graines de départ à l'adoption : seulement celles de la séance qui a donné l'œuf. */
export const GRAINES_DEPART = 12;
export const baseAdoption = (gagnees: number) => Math.max(0, gagnees - GRAINES_DEPART);

export const PRIX_CHANGEMENT = 150;

export const PALETTE: Record<string, string> = { "1": "#f4f4ee", "2": "#9d9d97", "3": "#5c5c58", "4": "#1e1e1e" };

interface Sprite {
  a: string[]; // image 1
  b: Record<number, string>; // lignes qui changent sur l'image 2 (clignement, queue…)
  dodo: Record<number, string>; // yeux fermés
  tete: [number, number]; // ancre des chapeaux (x, y)
  cou: [number, number];
  corps: [number, number];
}

export const ESPECES: Record<Espece, Sprite & { nom: string }> = {
  renard: {
    nom: "Renard",
    a: ["..44........44..", "..424......424..", "..4224....4224..", "..422244442224..", ".42222222222224.", ".42242222224224.", ".42242222224224.", ".41122222222114.", "..411114411114..", "...4111111114...", "....44222244....", "...42222222244..", "..42221111222424", "..42221111222424", "...4224444224244", "...444....444..."],
    b: { 5: ".42222222222224.", 6: ".42442222224424.", 12: "..42221111222244", 13: "..422211112224.4" },
    dodo: { 5: ".42222222222224.", 6: ".42442222224424." },
    tete: [2, 3],
    cou: [3, 10],
    corps: [5, 12],
  },
  lapin: {
    nom: "Lapin",
    a: ["....44....44....", "...4114..4114...", "...4124..4214...", "...4124..4214...", "...4124..4214...", "....41444414....", "...4111111114...", "..411411114114..", "..411411114114..", "..4211114411124.", "...4111111114...", "....44111144....", "...4111111114...", "..411111111114..", "..411411114114..", "...44.4444.44..."],
    b: { 0: "................", 1: "....44....44....", 2: "...4114..4114...", 7: "..411111111114..", 8: "..414411114414.." },
    dodo: { 7: "..411111111114..", 8: "..414411114414.." },
    tete: [3, 5],
    cou: [3, 11],
    corps: [5, 12],
  },
  chat: {
    nom: "Chat",
    a: ["..4..........4..", "..44........44..", "..424......424..", "..422444444224..", ".42222222222224.", ".42141222214124.", ".42141222214124.", ".42222244222224.", "4442222112222444", "...4222222224...", "....44444444....", "...4222222224...", "..422211112224.4", "..42221111222424", "..42221111222244", "...4444..4444..."],
    b: { 5: ".42222222222224.", 6: ".42444222244424.", 12: "..4222111122244.", 13: "..422211112224.." },
    dodo: { 5: ".42222222222224.", 6: ".42444222244424." },
    tete: [2, 2],
    cou: [3, 10],
    corps: [5, 12],
  },
};

export interface Objet {
  id: string;
  nom: string;
  emplacement: Emplacement;
  prix: number;
  sprite: string[];
  cache?: boolean; // exclusif : absent de la boutique, obtenu par code secret (récompense "objet:<id>")
}

const T: Record<Emplacement, string> = {
  tete: "Tête",
  cou: "Cou",
  corps: "Tenue",
  murGauche: "Mur",
  murCentre: "Mur",
  murDroite: "Mur",
  solGauche: "Sol",
  solDroite: "Sol",
  tapis: "Sol",
};
export const libelleEmplacement = (e: Emplacement) => T[e];
export const CATEGORIES: { id: string; nom: string; emplacements: Emplacement[] }[] = [
  { id: "vetements", nom: "Vêtements", emplacements: ["tete", "cou", "corps"] },
  { id: "mobilier", nom: "Mobilier", emplacements: ["solGauche", "solDroite", "tapis"] },
  { id: "decor", nom: "Décor", emplacements: ["murGauche", "murCentre", "murDroite"] },
];

export const CATALOGUE: Objet[] = [
  // Vêtements (dessinés par-dessus le compagnon)
  { id: "bandeau", nom: "Bandeau de course", emplacement: "tete", prix: 30, sprite: ["............", "333333333333"] },
  { id: "casquette", nom: "Casquette", emplacement: "tete", prix: 60, sprite: ["...444444...", "..43333334..", "..4444444444"] },
  { id: "couronne", nom: "Couronne", emplacement: "tete", prix: 120, sprite: ["..4..44..4..", "..41414141..", "..44444444.."] },
  { id: "echarpe", nom: "Écharpe", emplacement: "cou", prix: 40, sprite: ["..44444444..", "..43434343..", "........434.", "........44.."] },
  { id: "medaille", nom: "Médaille", emplacement: "cou", prix: 80, sprite: ["...4....4...", "....4..4....", ".....44.....", "....4114....", "....4114....", ".....44....."] },
  { id: "dossard", nom: "Dossard", emplacement: "corps", prix: 50, sprite: ["444444", "411114", "414414", "444444"] },
  // Mobilier
  { id: "plante", nom: "Plante", emplacement: "solGauche", prix: 30, sprite: ["..44.44..", ".4224224.", ".4222224.", "..42224..", "...424...", "..44444..", "..43334..", "..43334..", "...444..."] },
  { id: "halteres", nom: "Haltères", emplacement: "solDroite", prix: 40, sprite: ["44......44", "4344444434", "4344444434", "44......44"] },
  { id: "coupe", nom: "Coupe", emplacement: "solDroite", prix: 100, sprite: ["4.4444.4", "4.4114.4", ".441144.", "..4114..", "...44...", "...44...", "..4444..", ".444444."] },
  { id: "tapis", nom: "Tapis", emplacement: "tapis", prix: 50, sprite: ["44444444444444444444", "42323232323232323234", "44444444444444444444"] },
  { id: "coussin", nom: "Coussin", emplacement: "solGauche", prix: 35, sprite: ["..444444..", ".42222224.", "4222222224", "4444444444"] },
  // Décor
  { id: "cadre", nom: "Tableau", emplacement: "murGauche", prix: 30, sprite: ["4444444444", "4111111114", "4122222214", "4123332214", "4122332214", "4122222214", "4111111114", "4444444444"] },
  { id: "fenetre", nom: "Fenêtre", emplacement: "murCentre", prix: 60, sprite: ["444444444444", "411114411114", "411114411114", "411114411114", "444444444444", "411114411114", "411114411114", "444444444444"] },
  { id: "etagere", nom: "Étagère", emplacement: "murDroite", prix: 45, sprite: ["..4343.34...", ".44343434...", "444444444444", ".4........4."] },
  { id: "guirlande", nom: "Guirlande", emplacement: "murCentre", prix: 40, sprite: ["4..........4", ".4..4..4..4.", "..44.44.44..", "..2..1..2..."] },
  // Exclusifs (codes secrets uniquement) : un par catégorie
  { id: "lunettes", nom: "Lunettes de star", emplacement: "tete", prix: 0, cache: true, sprite: ["............", ".4444..4444.", ".4334444334.", "..44....44..", "............"] },
  { id: "arcade", nom: "Borne d'arcade", emplacement: "solDroite", prix: 0, cache: true, sprite: ["44444444", "41111114", "41444414", "41422414", "41444414", "41111114", "44444444", "42424224", "44444444", "4......4"] },
  { id: "etoile", nom: "Étoile dorée", emplacement: "murCentre", prix: 0, cache: true, sprite: ["....44....", "...4114...", "4444114444", ".41111114.", "..411114..", ".4114114..", ".44....44."] },
];

export const getObjet = (id: string | undefined) => CATALOGUE.find((o) => o.id === id);

/** Graines gagnées : recalculées à partir des séances (comme l'XP), rien n'est stocké. */
export function grainesGagnees(stats: GamiStats): number {
  return stats.total * 12 + stats.defisReussis * 5 + stats.medailles.length * 25 + stats.jalons.length * 15;
}

/** Objets possédés : achetés + offerts par code secret. */
export function objetsPossedes(c: EtatCompagnon | undefined, offerts: Set<string>): Set<string> {
  return new Set([...(c?.possedes ?? []), ...offerts]);
}

export function grainesDepensees(c: EtatCompagnon | undefined): number {
  return (c?.possedes ?? []).reduce((t, id) => t + (getObjet(id)?.prix ?? 0), 0) + (c?.changements ?? 0) * PRIX_CHANGEMENT;
}

export type Humeur = "joyeux" | "normal" | "fatigue";

/** Joyeux le jour d'une séance faite, fatigué après 2 séances manquées d'affilée. Jamais puni plus. */
export function humeur(programs: Program[], today: string): Humeur {
  const passees = programs
    .flatMap((p) => p.sessions)
    .filter((s) => s.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (passees.some((s) => s.status === "faite" && (s.dateRealisation ?? s.date) === today)) return "joyeux";
  let manquees = 0;
  for (const s of passees) {
    if (s.status === "faite") break;
    if (s.date < today) manquees++;
  }
  return manquees >= 2 ? "fatigue" : "normal";
}

export const PHRASES: Record<Humeur, string[]> = {
  joyeux: ["Quelle séance ! 💪", "On est des machines !", "Je suis fier·e de toi !"],
  normal: ["On s'entraîne bientôt ?", "Prêt·e pour la prochaine séance ?", "Tes jambes vont adorer."],
  fatigue: ["Zzz… une petite séance pour me réveiller ?", "Je t'attends pour bouger…"],
};

// ---------- Œufs (choix à la fin de la première séance) ----------
const OEUF = [
  "......4444......",
  ".....411114.....",
  "....41111114....",
  "...4111111114...",
  "...4111111114...",
  "..411111111114..",
  "..411111111114..",
  ".41111111111114.",
  ".41111111111114.",
  ".41111111111114.",
  ".41111111111114.",
  "..411111111114..",
  "..421111111124..",
  "...4222222224...",
  "....44444444....",
  "................",
];

/** Motif propre à chaque œuf (lignes remplacées). */
const MOTIFS: Record<Espece, Record<number, string>> = {
  renard: { 7: ".41311113111314.", 8: ".43331133311334.", 9: ".41311113111314." },
  lapin: { 4: "...4112111121...", 6: "..412111121114..", 9: ".41112111121114.", 11: "..411211112114.." },
  chat: { 5: "..413111311134..", 6: "..413111311134..", 8: ".41131113111314.", 9: ".41131113111314." },
};

const FISSURE: Record<number, string> = { 6: "..411141111114..", 7: ".41114141411114.", 8: ".41141111141114." };

export function spriteOeuf(espece: Espece, fissure = false): string[] {
  return OEUF.map((r, i) => (fissure && FISSURE[i]) || MOTIFS[espece][i] || r);
}
