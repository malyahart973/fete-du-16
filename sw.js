// Sans reseau, l'application marche quand meme : tout est mis de cote au premier passage. Une nouvelle version des fichiers change « V », et le telephone reprend tout.
const V = "fete-2d3ea29cd3", LETTRES = "lettres-1", FICHIERS = ["icone-180.png", "icone-192.png", "icone-512.png", "icone-masque-512.png", "./", "manifest.webmanifest"], FEUILLE = "https://fonts.googleapis.com/css2?family=Caprasimo&family=Grandstander:wght@500;600;700;800&display=fallback";
const propre = async r => r.redirected ? new Response(await r.blob(), {status: 200, headers: r.headers}) : r;      // une page passee par une redirection ne peut pas servir telle quelle
async function lettres() {                                                                                        // les deux polices : la feuille, puis les fichiers de l'alphabet latin
  const c = await caches.open(LETTRES), f = await fetch(FEUILLE, {signal: AbortSignal.timeout(6000)}); if (!f.ok) return;
  const t = await f.clone().text(); await c.put(FEUILLE, f);
  await Promise.all([...new Set([...t.matchAll(/\/\* latin \*\/[^}]*?url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => m[1]))].map(async u => { if (await c.match(u, {ignoreVary: true})) return; const r = await fetch(u); if (r.ok) await c.put(u, r); }));
}
// une copie de secours, hors des caches : les autres applications rangees sous la meme adresse (celles du meme compte GitHub) effacent tous les caches qui ne sont pas les leurs
async function secours(mode, faire) {
  const d = await new Promise((a, b) => { const r = indexedDB.open("fete", 1); r.onupgradeneeded = () => r.result.createObjectStore("fichiers"); r.onsuccess = () => a(r.result); r.onerror = () => b(r.error); setTimeout(() => b(Error("trop long")), 3000); });
  try { return await new Promise((a, b) => { const t = d.transaction("fichiers", mode), q = faire(t.objectStore("fichiers")); t.oncomplete = () => a(q?.result); t.onerror = t.onabort = () => b(t.error); }); } finally { d.close(); }
}
async function copier() {
  const L = []; for (const n of [V, LETTRES]) { const c = await caches.open(n); for (const q of await c.keys()) { const r = await c.match(q, {ignoreVary: true}); L.push({n, u: q.url, type: r.headers.get("content-type") || "", corps: await r.arrayBuffer()}); } }
  await secours("readwrite", s => { s.clear(); L.forEach((f, i) => s.put(f, i)); });
}
async function retablir() { for (const f of await secours("readonly", s => s.getAll())) await (await caches.open(f.n)).put(f.u, new Response(f.corps, {headers: {"content-type": f.type}})); }
async function lettre(q) {
  const c = await caches.open(LETTRES), r = await c.match(q, {ignoreVary: true}); if (r) return r; const feuille = q.url.startsWith("https://fonts.googleapis.com/");
  try { const n = await fetch(q, feuille ? {signal: AbortSignal.timeout(2500)} : {}); if (n.ok) await c.put(q, n.clone()); return n; } catch (err) { if (feuille) return new Response("", {headers: {"content-type": "text/css"}}); throw err; }
}
self.addEventListener("install", e => e.waitUntil((async () => {
  const c = await caches.open(V); await Promise.all(FICHIERS.map(async u => { const r = await fetch(new Request(u, {cache: "reload"})); if (!r.ok) throw Error(u + " " + r.status); if (u === "./" && !(await r.clone().text()).includes(V)) throw Error("la page n'est pas encore a jour"); await c.put(u, await propre(r)); }));      // une mise a jour arrivee a moitie : on garde l'ancienne version entiere, et on reessaie plus tard
  try { await lettres(); } catch {} try { await copier(); } catch {} await self.skipWaiting();
})()));
self.addEventListener("activate", e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith("fete-") && k !== V) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener("fetch", e => {
  const q = e.request; if (q.method !== "GET") return; const u = new URL(q.url);
  if (u.host === "fonts.googleapis.com" || u.host === "fonts.gstatic.com") return e.respondWith(lettre(q));
  if (u.origin !== location.origin) return; const ici = new URL("./", location).pathname;
  e.respondWith((async () => { const c = await caches.open(V), voir = () => c.match(q.mode === "navigate" && (u.pathname === ici || u.pathname === ici + "index.html") ? "./" : q, {ignoreSearch: true}); let r = await voir(); if (!r && !await c.match("./")) { try { await retablir(); } catch {} r = await voir(); } if (r) return r; try { return await fetch(q); } catch (err) { if (q.mode === "navigate") return await c.match("./"); throw err; } })());
});
