import type { Program, Session } from "@/types";
import type { DonneesSynchronisees } from "./store";

// Logique (sans réseau) des rappels push : quand envoyer, et quoi écrire.
// Règle : au plus une notification par jour et par appareil, uniquement les
// jours où une séance est prévue et pas encore faite, à partir de l'heure de
// rappel choisie (la tâche passe toutes les 30 min : précision ±30 min).

/** Date (YYYY-MM-DD) et heure (HH:MM) locales dans un fuseau donné. */
export function maintenantDans(fuseau: string, maintenant = new Date()): { date: string; heure: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("fr-CA", { timeZone: fuseau, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(maintenant)
      .map((p) => [p.type, p.value])
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, heure: `${parts.hour}:${parts.minute}` };
}

const enAttente = (s: Session) => s.status === "a_venir" || s.status === "deplacee";

/** Message du rappel, ou null s'il ne faut rien envoyer. */
export function messageRappel(
  donnees: DonneesSynchronisees | null,
  abonnement: { heure: string; dernier_envoi: string | null },
  local: { date: string; heure: string }
): { titre: string; corps: string; url: string } | null {
  if (!donnees) return null;
  if (abonnement.dernier_envoi === local.date) return null; // déjà envoyé aujourd'hui
  const minutes = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  const ecart = minutes(local.heure) - minutes(abonnement.heure);
  if (ecart < 0 || ecart > 180) return null; // pas encore l'heure, ou plus de 3 h après (évite un rappel tardif)
  const programme: Program | undefined = donnees.programs?.find((p) => p.statut === "actif");
  if (!programme) return null;
  const duJour = programme.sessions.find((s) => s.date === local.date && enAttente(s));
  if (!duJour) return null; // pas de séance aujourd'hui (ou déjà faite) : pas de notification

  // Infos complémentaires, dans la même notification (jamais une seconde).
  const enRetard = programme.sessions.filter((s) => s.date < local.date && enAttente(s)).length;
  const suite = enRetard ? ` · ${enRetard} séance${enRetard > 1 ? "s" : ""} en retard t'attend${enRetard > 1 ? "ent" : ""} aussi` : "";
  return {
    titre: "💪 C'est l'heure du renfo !",
    corps: `Séance du jour : ${duJour.titre} · ${duJour.dureeEstimeeMinutes} min${suite}`,
    url: `/entrainement/seance?id=${encodeURIComponent(duJour.id)}`,
  };
}
