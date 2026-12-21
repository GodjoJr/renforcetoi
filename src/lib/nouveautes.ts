import { create } from "zustand";

// « Quoi de neuf » : nouvelles fonctionnalités, regroupées par version mineure
// (1.9, 1.10…) : les versions 1.X.Y n'ont pas de note à elles, leurs nouveautés
// vont dans la note de la prochaine 1.X. Montrée une fois par appareil après la
// mise à jour, avec une visite guidée optionnelle.

/** Tests : la fenêtre s'affiche à chaque chargement de l'Accueil. Repasser à false avant la mise en ligne. */
export const TOUJOURS_AFFICHER = false;

export const CLE_VERSION_VUE = "renforcetoi-nouveautes-vues";

export interface Nouveaute {
  version: string;
  emoji: string;
  titre: string;
  texte: string;
}

export const NOUVEAUTES: Nouveaute[] = [
  { version: "1.9", emoji: "🏃", titre: "Le Club refait", texte: "Le fil montre les séances de tes amis : touche-en une pour voir ses exercices, réagir avec un émoji et laisser un message." },
  { version: "1.9", emoji: "🔔", titre: "Notifications du Club", texte: "Une pastille sur l'onglet Club quand un ami réagit ou t'écrit, et le détail en arrivant sur la page." },
  { version: "1.9", emoji: "💌", titre: "Inviter un ami", texte: "Envoie un lien d'inscription avec ton code depuis le Club : vous serez amis automatiquement." },
  { version: "1.9", emoji: "🎚️", titre: "Personnaliser mon programme", texte: "Note chaque catégorie d'exercices de 1 à 5 pour en faire plus ou moins." },
  { version: "1.9", emoji: "🚫", titre: "Exercices bloqués", texte: "En fin de séance, bloque un exercice : il est remplacé par un équivalent. Réactivable dans le Profil." },
];

/** « 1.9.3 » → « 1.9 » : seules les versions mineures comptent. */
export const mineure = (v: string) => v.split(".").slice(0, 2).join(".");
const num = (v: string) => mineure(v).split(".").map(Number).reduce((a, n) => a * 1000 + n, 0);

/** Nouveautés à montrer : celles des versions plus récentes que la dernière vue. */
export function nouveautesDepuis(vue: string | null): Nouveaute[] {
  if (!vue) return NOUVEAUTES;
  return NOUVEAUTES.filter((n) => num(n.version) > num(vue));
}

/** Version retenue comme « vue » : celle de l'app, ou la plus récente de la liste si elle est en avance. */
export const versionCourante = () => {
  const app = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0";
  const liste = NOUVEAUTES[0].version;
  return mineure(num(liste) > num(app) ? liste : app);
};

// ---------- Visite guidée ----------
export interface EtapeVisite {
  page: string;
  selecteur?: string;
  defiler?: boolean;
  titre: string;
  texte: string;
}

export const ETAPES_VISITE: EtapeVisite[] = [
  { page: "/club", selecteur: 'nav a[href="/club"]', titre: "Notifications du Club", texte: "Quand un ami réagit à une de tes séances ou t'écrit, une pastille apparaît ici (exemple ci-dessous : 2 nouveautés)." },
  { page: "/club", selecteur: '[data-visite="encart"]', defiler: true, titre: "Pourquoi la pastille ?", texte: "En arrivant sur le Club, cet encart te dit qui a réagi ou écrit, et sur quelle séance. Touche une ligne pour y aller." },
  { page: "/club", selecteur: '[data-visite="seance"] article > button', defiler: true, titre: "Les séances de tes amis", texte: "Chaque séance terminée d'un ami : son titre et son commentaire de fin. Touche-la pour la déplier et voir ses exercices." },
  { page: "/club", selecteur: '[data-visite="seance"] [data-zone="echanges"]', defiler: true, titre: "Réagir et écrire", texte: "Réagis avec un émoji et laisse un message à ton ami. Tu peux supprimer tes messages avec la corbeille." },
  { page: "/club", selecteur: '[data-visite="inviter"]', defiler: true, titre: "Inviter un ami", texte: "Copie ou partage ton lien d'inscription : ton ami arrive avec ton code déjà rempli." },
  { page: "/profil", selecteur: '[data-visite="reglages"]', defiler: true, titre: "Personnaliser mon programme", texte: "Touche ✏️ puis « Personnaliser mon programme » pour noter chaque catégorie d'exercices de 1 à 5." },
  { page: "/profil", selecteur: '[data-visite="exercices-bloques"]', defiler: true, titre: "Exercices bloqués", texte: "Les exercices que tu as bloqués en fin de séance sont ici : tu peux les réactiver à tout moment." },
];

/** Visite en cours (null = aucune) : le Club affiche alors des exemples simulés. */
export const useVisiteNouveautes = create<{ etape: number | null; set: (e: number | null) => void }>((set) => ({
  etape: null,
  set: (etape) => set({ etape }),
}));
