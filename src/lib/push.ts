// Côté navigateur : abonnement de cet appareil aux rappels push.

function cleServeur(): Uint8Array<ArrayBuffer> | null {
  const b64 = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!b64) return null;
  const base = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const brut = atob(base);
  const out = new Uint8Array(new ArrayBuffer(brut.length));
  for (let i = 0; i < brut.length; i++) out[i] = brut.charCodeAt(i);
  return out;
}

export type EtatPush = "indisponible" | "installer" | "refuse" | "inactif" | "actif";

const estIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const estInstallee = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

export async function etatPush(): Promise<EtatPush> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !cleServeur()) {
    return estIOS() && !estInstallee() ? "installer" : "indisponible";
  }
  if (Notification.permission === "denied") return "refuse";
  const reg = await navigator.serviceWorker.ready;
  return (await reg.pushManager.getSubscription()) ? "actif" : "inactif";
}

async function enregistrer(abonnement: PushSubscription, heure: string) {
  const res = await fetch("/api/push/abonnement", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ abonnement: abonnement.toJSON(), heure, fuseau: Intl.DateTimeFormat().resolvedOptions().timeZone }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Enregistrement impossible.");
}

/** À appeler depuis un appui de l'utilisateur (exigence d'iOS). */
export async function activerPush(heure: string): Promise<EtatPush> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "refuse" : "inactif";
  const reg = await navigator.serviceWorker.ready;
  const abonnement =
    (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cleServeur()! }));
  await enregistrer(abonnement, heure);
  return "actif";
}

export async function desactiverPush(): Promise<void> {
  const reg = await navigator.serviceWorker.ready;
  const abonnement = await reg.pushManager.getSubscription();
  if (!abonnement) return;
  await fetch(`/api/push/abonnement?endpoint=${encodeURIComponent(abonnement.endpoint)}`, { method: "DELETE" }).catch(() => {});
  await abonnement.unsubscribe();
}

/** Met à jour l'heure de rappel de cet appareil s'il est abonné (heure modifiée ici ou sur un autre appareil). */
export async function majHeurePush(heure: string): Promise<void> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
  const reg = await navigator.serviceWorker.ready;
  const abonnement = await reg.pushManager.getSubscription();
  if (abonnement) await enregistrer(abonnement, heure).catch(() => {});
}
