// Dates "YYYY-MM-DD" lues à midi heure locale : évite qu'un fuseau décale le jour affiché.
const jour = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`);

export function formatDateLong(iso: string): string {
  return jour(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

export function formatDateShort(iso: string): string {
  return jour(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export const JOURS_SEMAINE_COURT = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
