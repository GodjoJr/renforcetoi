/**
 * Navigation complète (rechargement) après une connexion, une inscription ou
 * une déconnexion.
 *
 * Sur iPhone, dans l'app installée sur l'écran d'accueil, une navigation
 * interne déclenchée alors que le clavier est ouvert laisse la page décalée :
 * les zones tactiles ne correspondent plus à l'affichage et plus rien ne
 * répond jusqu'au redémarrage de l'app. On ferme donc le clavier, on remet la
 * page en haut, puis on recharge : l'état de l'app (session, profil) repart
 * aussi proprement.
 */
export function naviguerEnRechargeant(url: string) {
  (document.activeElement as HTMLElement | null)?.blur?.();
  window.scrollTo(0, 0);
  // Laisse au clavier le temps de se refermer avant de changer de page.
  setTimeout(() => window.location.replace(url), 50);
}
