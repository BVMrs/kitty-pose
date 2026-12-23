// sw.js as on master, and two candidate fixes applied as text edits (each edit must match, or the run stops).
const sub = (s, a, b) => { if (!s.includes(a)) throw new Error("sw.js changed, cannot apply: " + a); return s.replace(a, b); };

// 1. every worker fetch revalidates with the server instead of trusting the HTTP cache for max-age
const nocache = (s) => {
  s = sub(s, "c.addAll(SHELL))", 'c.addAll(SHELL.map((u) => new Request(u, { cache: "no-cache" }))))');
  return sub(s, "fetch(req).then(async", 'fetch(req, { cache: "no-cache" }).then(async');
};

// 2. as 1, plus the pinned vendor files live in their own cache that survives V bumps (renamed only when vendor/ changes)
const vendorcache = (s) => {
  s = nocache(s);
  s = sub(s, "const NET_TIMEOUT_MS", `const VC = "kitty-vendor-1";
const isVendor = (u) => u.startsWith("vendor/");
async function addVendor() {
  const c = await caches.open(VC);
  await Promise.all(SHELL.filter(isVendor).map(async (u) => {
    if (await c.match(u)) return;
    const old = VC === "kitty-vendor-1" && await caches.match(u);   // one-time move out of the pre-split cache
    if (old) await c.put(u, old); else await c.add(new Request(u, { cache: "no-cache" }));
  }));
}
const NET_TIMEOUT_MS`);
  s = sub(s, 'caches.open(V).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "no-cache" })))).then(',
    'caches.open(V).then((c) => c.addAll(SHELL.filter((u) => !isVendor(u)).map((u) => new Request(u, { cache: "no-cache" })))).then(addVendor).then(');
  s = sub(s, "ks.filter((k) => k !== V)", "ks.filter((k) => k !== V && k !== VC)");
  return sub(s, "e.respondWith(caches.open(V).then(async (c)", "e.respondWith(caches.open(VC).then(async (c)");
};

export const VARIANTS = { master: (s) => s, nocache, vendorcache };
