/* Glemfri service worker: appen åpnes uten nett, nye versjoner hentes når det er nett, og påminnelser vises som varsler.
   Bare appens egne filer mellomlagres her. Spørsmålene lagres av gate.js, og bare for godkjente brukere. */
const VER = "glemfri-__VER__";
const SHELL = __SHELL__;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("glemfri-") && k !== VER && k !== "glemfri-innhold").map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase og andre adresser går rett på nett
  // Sidene: nett først, så en ny versjon kommer med en gang. Uten nett brukes den lagrede.
  if (req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html")) {
    e.respondWith(fetch(req).then(r => { const copy = r.clone(); caches.open(VER).then(c => c.put("index.html", copy)); return r; })
      .catch(() => caches.match("index.html").then(r => r || caches.match("./"))));
    return;
  }
  // Øvrige filer har versjon i adressen: lagret først, ellers nett.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok && (url.search.includes("v=") || url.pathname.includes("/icons/"))) { const copy = r.clone(); caches.open(VER).then(c => c.put(req, copy)); }
    return r;
  })));
});

// Påminnelser fra funksjonen paminnelser i Supabase. Innholdet er kryptert på veien og pakkes ut av nettleseren.
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Glemfri", {
    body: d.body || "", tag: d.tag || "glemfri", lang: "nb", icon: "icons/icon-192.png", badge: "icons/badge-96.png",
    data: { url: d.url || "./" }
  }));
});

// Trykk på varselet: åpne appen, eller hent fram vinduet som allerede er åpent.
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  const survey = /[?&]undersokelse=1/.test(url);
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    const c = list.find(w => w.url.startsWith(self.registration.scope));
    if (c) { if (survey) c.postMessage({ glemfri: "undersokelse" }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
