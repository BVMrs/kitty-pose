// Offline after the first visit: app shell + vendored MediaPipe runtime, models and fonts, all same-origin (vendor/).
// On the first visit the page is not controlled by this worker yet, so its own requests for the ~28 MB of
// vendored files never reach the fetch handler: they are precached here, at install, atomically (addAll).
const V = "kitty-v9";
const VENDOR = ["vision_bundle.mjs", "wasm/vision_wasm_internal.js", "wasm/vision_wasm_internal.wasm",
  "wasm/vision_wasm_nosimd_internal.js", "wasm/vision_wasm_nosimd_internal.wasm",   // the bundle picks SIMD or not at run time
  "models/face_landmarker.task", "models/hand_landmarker.task", "fonts/anton-latin.woff2", "fonts/inter-latin.woff2"];
const SHELL = ["./", "index.html", "style.css", "app.js", "memes.js", "cats.js", "crop.js", "manifest.webmanifest", "icon.svg",
  ...["pop.jpg", "shocked.jpg", "close-stare.jpg", "hiss.jpg", "crying.jpg", "smile.jpg", "smug.jpg", "side-eye.jpg", "lookaway.jpg",
      "think.jpg", "laugh-point.gif", "point.jpg", "fistbump.jpg", "angry-fist.jpg", "shaka.jpg", "wizard.jpg", "stare.jpg"].map((f) => "assets/" + f),
  ...VENDOR.map((f) => "vendor/" + f)];
const NET_TIMEOUT_MS = 3000;   // own files: wait this long for the network before serving the cached copy

self.addEventListener("install", (e) => e.waitUntil(
  caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

function networkFirst(e) {
  const req = e.request;
  const cached = () => caches.match(req, { ignoreSearch: req.mode === "navigate" });   // "./?cpu" -> "./"
  let settle;
  // waitUntil is only legal while the event is still alive: after the timeout fallback answers the page it would throw
  // InvalidStateError and the late fresh copy would never be stored. So extend the lifetime once, up front, over the whole
  // fetch-and-put (the browser still caps how long a worker may stay alive).
  e.waitUntil(new Promise((r) => { settle = r; }));
  return new Promise((resolve, reject) => {
    let done = false;
    const finish = (r) => { if (!done) { done = true; resolve(r); } };
    const timer = setTimeout(() => cached().then((c) => c && finish(c)).catch(() => {}), NET_TIMEOUT_MS);
    fetch(req).then(async (r) => {
      clearTimeout(timer);
      if (r.ok) { const cl = r.clone(); finish(r); await caches.open(V).then((c) => c.put(req, cl)); return; }
      finish((await cached()) || r);       // a 404/500 (deploy gap) never replaces or hides the good copy
    }, async (err) => {
      clearTimeout(timer);
      const c = await cached();
      if (c) finish(c); else if (!done) { done = true; reject(err); }
    }).catch(() => {}).then(settle);       // a failed put must not leave the event pending forever
  });
}

self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.includes("/vendor/")) {      // pinned, hash-checked files: cache first (changing one bumps V)
    e.respondWith(caches.open(V).then(async (c) => (await c.match(e.request)) ||
      fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; })));
  } else {                                    // own files: network first so updates land, cache as fallback
    e.respondWith(networkFirst(e));
  }
});
