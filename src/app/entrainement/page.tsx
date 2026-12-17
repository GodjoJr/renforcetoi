import { redirect } from "next/navigation";

// Ancien onglet « Séance » : la prochaine séance est sur l'Accueil et
// l'historique dans Planning.
export default function EntrainementIndexPage() {
  redirect("/planning?vue=historique");
}
