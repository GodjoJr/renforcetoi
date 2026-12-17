import type { ComponentType } from "react";
import { WifiOff } from "lucide-react";

// Modules chargés à la demande (pour alléger le premier affichage). Ils sont
// pré-chargés en arrière-plan une fois l'utilisateur connecté : le service
// worker les garde alors en cache et ils restent disponibles hors ligne.
export const chargerGraphiques = () => import("@/components/GraphiquesStats");
export const chargerBilan = () => import("@/components/RecordsEtBilan");
export const chargerActionsSeance = () => import("@/components/ActionsSeance");
export const chargerConfettis = () => import("@/components/Confettis");
export const chargerAdminCodes = () => import("@/components/AdminCodes");

export function prechargerModules() {
  for (const charger of [chargerGraphiques, chargerBilan, chargerActionsSeance, chargerConfettis]) charger().catch(() => {});
}

function Indisponible() {
  return (
    <p className="mb-6 flex items-center gap-2 rounded-xl bg-white p-4 text-sm text-neutral-500 shadow-sm">
      <WifiOff size={16} /> Indisponible hors ligne pour le moment : reviens avec du réseau une fois pour l&apos;activer.
    </p>
  );
}

/** Si le module ne peut pas être chargé (hors ligne, jamais en cache), affiche un message au lieu de planter la page. */
export function ouRepli<P>(promesse: Promise<ComponentType<P>>, repli: ComponentType<P> = (() => <Indisponible />) as ComponentType<P>) {
  return promesse.catch(() => repli);
}

/** Variante sans affichage (confettis, éléments décoratifs). */
export const Rien = () => null;
