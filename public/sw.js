// Service worker de RenforceToi : rend l'app utilisable hors ligne.
//
// - Pages de l'app pré-chargées (installation + à chaque ouverture connectée) ;
// - fichiers JS/CSS/icônes servis depuis le cache (noms immuables) ;
// - pages : réseau d'abord (contenu à jour), cache si le réseau ne répond pas
//   en 3 s ou est absent ;
// - les données (programmes, séances…) sont déjà stockées sur l'appareil et
//   synchronisées au retour du réseau (voir SyncManager).

const CACHE_NAME = "renforcetoi-cache-v6";
const PAGES = ["/", "/planning", "/entrainement", "/entrainement/seance", "/statistiques", "/club", "/compagnon", "/profil", "/programmes/nouveau", "/login"];
const DELAI_RESEAU_MS = 3000;

const estStatique = (url) =>
  url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname === "/icon.png" || url.pathname === "/manifest.json";

// Met une page en cache avec les fichiers JS/CSS qu'elle référence. Une page
// redirigée (vers /login si non connecté) n'est pas conservée.
async function precharger(cache, chemin) {
  try {
    const rep = await fetch(chemin, { credentials: "same-origin", cache: "no-store" });
    if (!rep.ok || rep.redirected) return;
    const html = await rep.clone().text();
    await cache.put(chemin, rep);
    const fichiers = [...new Set(html.match(/\/_next\/static\/[^"'\s)]+/g) || [])];
    await Promise.all(
      fichiers.map(async (f) => {
        if (await cache.match(f)) return;
        const r = await fetch(f).catch(() => null);
        if (r && r.ok) await cache.put(f, r);
      })
    );
  } catch {
    // hors ligne pendant le pré-chargement : on réessaiera
  }
}

async function prechargerTout() {
  const cache = await caches.open(CACHE_NAME);
  await precharger(cache, "/manifest.json");
  for (const p of PAGES) await precharger(cache, p);
}

self.addEventListener("install", (event) => {
  event.waitUntil(prechargerTout());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

// L'app demande un pré-chargement une fois l'utilisateur connecté.
self.addEventListener("message", (event) => {
  if (event.data === "precharger") event.waitUntil(prechargerTout());
});

function avecDelai(promesse, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("délai")), ms);
    promesse.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase… : pas d'interception
  if (url.pathname.startsWith("/api/")) return;

  // JS, CSS, icônes : cache d'abord.
  if (estStatique(url)) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((rep) => {
            if (rep.ok) {
              const copie = rep.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copie));
            }
            return rep;
          })
      )
    );
    return;
  }

  // Navigation entre pages : réseau d'abord (3 s max), puis cache.
  if (req.mode === "navigate") {
    const chemin = url.pathname;
    event.respondWith(
      avecDelai(fetch(req), DELAI_RESEAU_MS)
        .then((rep) => {
          if (rep.ok && !rep.redirected) {
            const copie = rep.clone();
            caches.open(CACHE_NAME).then((c) => c.put(chemin, copie));
          }
          return rep;
        })
        .catch(async () => {
          // La page de séance est la même pour toutes les séances (id dans l'adresse).
          const cle = chemin.startsWith("/entrainement/") && chemin !== "/entrainement/seance" ? "/entrainement/seance" : chemin;
          return (await caches.match(cle)) || (await caches.match("/")) || Response.error();
        })
    );
    return;
  }

  // Autres requêtes de l'app (données de navigation Next.js…) : réseau, sinon cache.
  event.respondWith(fetch(req).catch(() => caches.match(req).then((c) => c || Response.error())));
});

// ---- Rappels push (envoyés par /api/rappels, même app fermée) ----
self.addEventListener("push", (event) => {
  let message = { titre: "RenforceToi", corps: "C'est l'heure de ta séance !", url: "/" };
  try {
    message = { ...message, ...event.data.json() };
  } catch {
    // message non JSON : texte par défaut
  }
  event.waitUntil(
    self.registration.showNotification(message.titre, {
      body: message.corps,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-96.png",
      tag: "rappel-seance", // une seule notification visible à la fois
      data: { url: message.url },
    })
  );
});

// Appui sur la notification : ouvre (ou ramène au premier plan) l'app sur la séance.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((fenetres) => {
      const ouverte = fenetres.find((f) => f.url.startsWith(self.location.origin));
      if (ouverte) return ouverte.navigate(url).then((f) => (f || ouverte).focus());
      return self.clients.openWindow(url);
    })
  );
});
