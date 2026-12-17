// Échauffement rapide guidé, adapté à la durée de la séance : 1 min pour les
// séances très courtes, 2 min, ou 2 min 30 au maximum (voir echauffementPour
// dans programGenerator.ts). Il prépare articulations,
// hanches, chevilles et élève la fréquence cardiaque avant le renfo.

export interface MouvementEchauffement {
  nom: string;
  secondes: number;
  consigne: string;
}

const MOUVEMENTS: MouvementEchauffement[] = [
  { nom: "Montées de genoux sur place", secondes: 40, consigne: "Rythme tranquille, bras actifs." },
  { nom: "Cercles de hanches", secondes: 30, consigne: "Mains sur les hanches, grands cercles dans les deux sens." },
  { nom: "Balancés de jambe", secondes: 40, consigne: "Avant-arrière puis latéral, en se tenant à un mur." },
  { nom: "Squats lents", secondes: 30, consigne: "Amplitude progressive, sans charge." },
  { nom: "Fentes avant dynamiques", secondes: 40, consigne: "Alterner les jambes, buste droit." },
  { nom: "Rebonds sur la pointe des pieds", secondes: 30, consigne: "Petits rebonds souples pour réveiller chevilles et mollets." },
  { nom: "Rotations du buste et des bras", secondes: 30, consigne: "Grands cercles de bras, rotation du tronc." },
];

/** Mouvements de l'échauffement pour une durée cible (en minutes). */
export const ECHAUFFEMENT_MAX_SECONDES = 150;

export function echauffementPourDuree(minutes: number): MouvementEchauffement[] {
  if (minutes <= 1) return [MOUVEMENTS[0], MOUVEMENTS[1], MOUVEMENTS[5]].map((m) => ({ ...m, secondes: 20 })); // 1 min
  if (minutes <= 2) return [MOUVEMENTS[0], MOUVEMENTS[1], MOUVEMENTS[3], MOUVEMENTS[5]].map((m) => ({ ...m, secondes: 30 })); // 2 min
  return [MOUVEMENTS[0], MOUVEMENTS[1], MOUVEMENTS[2], MOUVEMENTS[4], MOUVEMENTS[5]].map((m) => ({ ...m, secondes: 30 })); // 2 min 30
}
