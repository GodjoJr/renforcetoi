// Services de notification autorisés (Apple, Google, Mozilla, Microsoft) : le
// serveur n'envoie jamais de requête vers une autre adresse.
const HOTES = ["push.apple.com", "fcm.googleapis.com", "push.services.mozilla.com", "notify.windows.com"];

export function adressePushAutorisee(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && HOTES.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
}
