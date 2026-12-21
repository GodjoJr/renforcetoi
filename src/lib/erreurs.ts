// Remontée automatique des erreurs du navigateur vers Admin → Erreurs.
// Même erreur envoyée une seule fois par session, 10 au plus, bruit ignoré.

const IGNOREES = [/ResizeObserver loop/i, /^Script error\.?$/i, /Load failed/i, /NetworkError/i, /Failed to fetch/i, /AbortError/i, /chrome-extension|safari-extension/i];
const deja = new Set<string>();

/**
 * Décrit une valeur levée qui n'est pas une Error (rejet de promesse avec un
 * événement, undefined, objet…). Sans ça, la pile pointerait vers ce fichier
 * et non vers la cause, et le message serait vide ou « {"isTrusted":true} ».
 */
export function decrireValeur(v: unknown): string {
  if (typeof v === "string") return v;
  if (v === undefined || v === null) return `Rejet sans motif (${String(v)})`;
  if (typeof Event !== "undefined" && v instanceof Event) {
    const cible = v.target as (Element & { src?: string; href?: string }) | null;
    const ou = cible && "tagName" in cible ? ` sur <${cible.tagName.toLowerCase()}>${cible.src || cible.href ? ` ${(cible.src || cible.href)!.slice(0, 200)}` : ""}` : "";
    return `Événement « ${v.type} »${ou}`;
  }
  const nom = (v as object)?.constructor?.name ?? typeof v;
  let contenu = "";
  try {
    contenu = JSON.stringify(v) ?? "";
  } catch {
    contenu = String(v);
  }
  return `Valeur non-Error (${nom}) : ${contenu}`.slice(0, 400);
}

export function signalerErreur(erreur: unknown, origine = "") {
  try {
    const vraie = erreur instanceof Error;
    const e = vraie ? erreur : new Error(decrireValeur(erreur));
    if (!vraie) e.stack = ""; // pile du suivi lui-même : inutile, on ne l'envoie pas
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
