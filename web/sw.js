// Service worker: tiene l'app disponibile senza rete.
// Prima la rete, poi la copia salvata: online si vede sempre l'ultima versione pubblicata, offline
// l'ultima usata. In cache finiscono solo i file dell'app: i dati finanziari restano nel localStorage.
const CACHE = "family-finance-app";
const APP_FILES = ["./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];
const NETWORK_TIMEOUT_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(APP_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

async function networkFirst(request, key) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(key, { ignoreSearch: true });
  const network = fetch(request).then((response) => {
    if (response.ok) cache.put(key, response.clone());
    return response;
  });
  if (!cached) return network;
  // Con una rete lentissima non si resta davanti a una pagina bianca: dopo qualche secondo si usa la copia.
  const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), NETWORK_TIMEOUT_MS));
  return Promise.race([network.catch(() => cached), timeout]);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  const path = new URL(request.url).pathname;
  const scope = new URL(self.registration.scope).pathname;
  const isAppPage = path === scope || path === scope + "index.html";
  if (isAppPage) event.respondWith(networkFirst(request, "./index.html"));
  else if (APP_FILES.some((f) => path === scope + f.slice(2))) event.respondWith(networkFirst(request, request));
});
