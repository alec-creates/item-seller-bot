// Minimal PWA service worker: enables "Add to Home Screen" installability
// while intentionally never caching private item photos or API responses.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Always use network for fresh inventory state and private photo safety.
});
