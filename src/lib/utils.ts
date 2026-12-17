import { ExerciseType } from "@/types";

export function formatDateLong(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export function isToday(iso: string): boolean {
  return iso === new Date().toISOString().slice(0, 10);
}

export function isPast(iso: string): boolean {
  return iso < new Date().toISOString().slice(0, 10);
}

export const JOURS_SEMAINE = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
export const JOURS_SEMAINE_COURT = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];

export function typeLabel(t: ExerciseType): string {
  const labels: Record<ExerciseType, string> = {
    renforcement_bas: "Bas du corps",
    renforcement_haut: "Haut du corps",
    gainage: "Gainage",
    mobilite: "Mobilité",
    pliometrie: "Pliométrie",
    proprioception: "Proprioception",
  };
  return labels[t];
}
