"use strict";

const CACHE_NAME = "naqaa-shell-v6";
const APP_FILES = ["./", "./index.html", "./download.html", "./logo.png"];
const LOGO_PATH = new URL("./logo.png", self.location.href).pathname;
const LIVE_SERVICE_HOSTS = new Set(["unshorten.me", "urlhaus-api.abuse.ch", "www.virustotal.com"]);
const AD_HOST = /(^|\.)(doubleclick\.net|googlesyndication\.com|googleadservices\.com|unityads\.unity3d\.com)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("naqaa-shell-") && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);

  // Cloud lookups and ad-network requests must always bypass the application cache.
  if (LIVE_SERVICE_HOSTS.has(requestUrl.hostname) || AD_HOST.test(requestUrl.hostname)) return;
  if (request.method !== "GET") return;
  if (requestUrl.origin !== self.location.origin) return;

  if (requestUrl.pathname === LOGO_PATH) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request))
    );
    return;
  }
  if (request.mode !== "navigate") return;

  event.respondWith(
    fetch(request)
      .then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        const shell = await caches.match("./index.html");
        if (shell) return shell;
        return new Response("اتصال غير متاح، ولم تُخزّن نسخة التطبيق بعد.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      })
  );
});
