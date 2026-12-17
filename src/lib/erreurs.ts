// Remontée automatique des erreurs du navigateur vers Admin → Erreurs.
// Même erreur envoyée une seule fois par session, 10 au plus, bruit ignoré.

const IGNOREES = [/ResizeObserver loop/i, /^Script error\.?$/i, /Load failed/i, /NetworkError/i, /Failed to fetch/i, /AbortError/i, /chrome-extension|safari-extension/i];
const deja = new Set<string>();

export function signalerErreur(erreur: unknown, origine = "") {
  try {
    const e = erreur instanceof Error ? erreur : new Error(typeof erreur === "string" ? erreur : JSON.stringify(erreur));
    const message = `${origine ? `[${origine}] ` : ""}${e.message || e.name}`.slice(0, 500);
    if (IGNOREES.some((r) => r.test(message) || r.test(e.stack ?? ""))) return;
    if (deja.has(message) || deja.size >= 10 || !navigator.onLine) return;
    deja.add(message);
    const corps = JSON.stringify({
      message,
      pile: (e.stack ?? "").slice(0, 4000),
      page: window.location.pathname,
      appareil: navigator.userAgent,
      version: process.env.NEXT_PUBLIC_APP_VERSION,
    });
    // keepalive : part même si la page se ferme juste après.
    fetch("/api/erreurs", { method: "POST", headers: { "Content-Type": "application/json" }, body: corps, keepalive: true }).catch(() => {});
  } catch {
    // le suivi des erreurs ne doit jamais en provoquer
  }
}
