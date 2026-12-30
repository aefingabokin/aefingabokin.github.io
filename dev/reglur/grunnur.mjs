/* Sameiginlegt fyrir prófin í dev/reglur/: raunverulegt store.js og Firebase-kóðinn í Chrome á móti Firestore-hermi á þessari tölvu. Engin gögn fara í Firebase.
   Herminn þarf að ræsa fyrst, sjá LESTU.md. Innskráning er gervi (auth-einingunni er skipt út), hver notandi fær sinn vafraglugga. */
import http from 'http'; import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { fileURLToPath } from 'url'; import { execFileSync } from 'child_process';
const { chromium } = createRequire(process.env.PLAYWRIGHT || import.meta.url)('playwright-core');
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const PORT = +(process.env.HERMIR || 8181), API = `http://127.0.0.1:${PORT}`, DOCS = '/v1/projects/aefingabokin/databases/(default)/documents', EIG = { authorization: 'Bearer owner', 'content-type': 'application/json' };
const AUTH = `const q = new URLSearchParams(location.search), uid = q.get('u'), user = uid ? { uid, email: uid + '@daemi.is', emailVerified: true, displayName: uid, providerData: [{ providerId: 'password' }], metadata: { lastSignInTime: new Date().toUTCString() } } : null, auth = { currentUser: user, authStateReady: async () => {} };
export const getAuth = () => auth, onAuthStateChanged = (a, cb) => { setTimeout(() => cb(auth.currentUser)); return () => {}; }, signOut = async () => { auth.currentUser = null; }, deleteUser = async () => { if (window.__authFail){ window.__authFail = false; throw Object.assign(new Error('x'), { code: 'auth/network-request-failed' }); } auth.currentUser = null; window.__deleted = true; };
export class GoogleAuthProvider { setCustomParameters(){} } export class EmailAuthProvider { static credential(e, p){ return [e, p]; } } export const reauthenticateWithCredential = async () => {};`;
/* `__n` telur öll skrif; `__failAt` lætur skrif nr. n mistakast svo hægt sé að stöðva verkið í hverju skrefi. Með `__late` kemst skrifið á netþjóninn en
   staðfestingin ekki til baka (netið datt út á milli). */
const patch = src => src.replace('import(`${CDN}/firebase-auth.js`)', "import('/auth.js')").replace('A, F] = await', 'A, F0] = await').replace('const app = initializeApp', `const hit = f => (...a) => { window.__n = (window.__n || 0) + 1; const net = () => { throw Object.assign(new Error('net'), { code: 'unavailable' }); }; if (window.__failAt === window.__n) return window.__late ? f(...a).then(net) : net(); return f(...a); };
  const F = { ...F0, setDoc: hit(F0.setDoc), updateDoc: hit(F0.updateDoc), deleteDoc: hit(F0.deleteDoc), writeBatch: d => { const b = F0.writeBatch(d), c = b.commit.bind(b); b.commit = hit(c); return b; } }; window.F = F0;
  const app = initializeApp`).replace('  if (flag.get()){', `  F0.connectFirestoreEmulator(db, '127.0.0.1', ${PORT}, { mockUserToken: { sub: new URLSearchParams(location.search).get('u') || 'enginn', email: new URLSearchParams(location.search).get('u') + '@daemi.is', email_verified: true } }); window.db = db;\n  if (flag.get()){`);
/* `app`: allt appið í stað tómrar síðu (öryggisstefnan er tekin af svo það nái í herminn) */
export async function start({ old = false, app = false } = {}){
  const src = patch(old ? execFileSync('git', ['-C', R, 'show', `${process.env.ELDRI || '979e91b'}:app/js/store.js`], { encoding: 'utf8' }) : fs.readFileSync(path.join(R, 'app/js/store.js'), 'utf8'));
  if (!/connectFirestoreEmulator/.test(src) || !/'\/auth\.js'/.test(src)) throw new Error('store.js hefur breyst: prófið nær ekki að tengja hann við herminn');
  const s = http.createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname, js = { '/auth.js': AUTH, '/js/store.js': src, '/js/firebase-config.js': fs.readFileSync(path.join(R, 'app/js/firebase-config.js'), 'utf8') }[u];
    if (app && !js){ const f = path.join(R, 'app', u === '/' ? 'index.html' : u.slice(1)), t = { html: 'text/html', js: 'text/javascript', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg' }[f.split('.').pop()] || 'application/octet-stream';
      return fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': t }); r.end(e ? '' : u === '/' ? b.toString().replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '') : b); }); }
    r.writeHead(200, { 'content-type': js ? 'text/javascript' : 'text/html' }); r.end(js || `<!DOCTYPE html><meta charset="utf-8"><script type="module">import { createFirebaseStore } from '/js/store.js'; window.S = await createFirebaseStore(); window.ready = 1;</script>`); }).listen(0);
  const b = await chromium.launch({ channel: 'chrome' }), pages = {};
  /* `a`, `b` … eða `a#2` fyrir annað tæki sama notanda */
  const as = async k => { const u = k.split('#')[0]; if (pages[k]) return pages[k]; const c = await b.newContext(app ? { viewport: { width: 412, height: 915 }, serviceWorkers: 'block' } : {}), p = await c.newPage(); p.er = []; p.on('pageerror', e => p.er.push(e.message));
    await c.route(x => !/^(127\.0\.0\.1|localhost|www\.gstatic\.com)$/.test(x.hostname), r => r.abort());   /* ekkert fer í raunverulegan Firebase */
    if (process.env.SJA) p.on('console', m => console.log(`  [${u}]`, m.text().slice(0, 300)));
    await p.goto(`http://localhost:${s.address().port}/?u=${u}`); if (!app) await p.waitForFunction(() => window.ready, null, { timeout: 20000 }); return pages[k] = p; };
  const drop = async u => { if (pages[u]){ await pages[u].context().close(); delete pages[u]; } };
  return { as, drop, close: async () => { await b.close(); s.close(); } };
}
/* ---------- Gögn fram hjá reglunum ---------- */
const enc = v => v === null ? { nullValue: null } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
const dec = v => 'nullValue' in v ? null : 'integerValue' in v ? +v.integerValue : 'arrayValue' in v ? (v.arrayValue.values || []).map(dec) : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)])) : Object.values(v)[0];
export const clear = () => fetch(`${API}/emulator${DOCS}`, { method: 'DELETE' });
/* Skiptir um reglur í herminum á meðan prófið keyrir. `breyta` fær textann úr firestore.rules og skilar nýjum; án þess fara venjulegu reglurnar aftur inn. */
export async function rules(breyta = x => x){ const content = breyta(fs.readFileSync(path.join(R, 'firestore.rules'), 'utf8').replaceAll('NETFANG_STJORNANDA', 'stjori@daemi.is'));
  const r = await fetch(`${API}/emulator/v1/projects/aefingabokin:securityRules`, { method: 'PUT', headers: EIG, body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content }] } }) }); if (!r.ok) throw new Error(await r.text()); }
export async function seed(docs){ const w = Object.entries(docs).map(([p, d]) => ({ update: { name: DOCS.slice(4) + '/' + p, fields: enc(d).mapValue.fields } }));
  for (let i = 0; i < w.length; i += 400){ const r = await fetch(`${API}${DOCS}:commit`, { method: 'POST', headers: EIG, body: JSON.stringify({ writes: w.slice(i, i + 400) }) }); if (!r.ok) throw new Error(await r.text()); } }
export async function dump(at = ''){ const out = {}, url = API + DOCS + (at ? '/' + at : ''), ids = (await (await fetch(url + ':listCollectionIds', { method: 'POST', headers: EIG, body: '{}' })).json()).collectionIds || [];
  for (const c of ids){ let t = ''; do { const j = await (await fetch(`${url}/${c}?pageSize=300&showMissing=true${t ? '&pageToken=' + encodeURIComponent(t) : ''}`, { headers: EIG })).json(); t = j.nextPageToken;
    await Promise.all((j.documents || []).map(async d => { const p = d.name.split('/documents/')[1]; if (d.createTime) out[p] = dec({ mapValue: { fields: d.fields } }); if (/^(users|households)$/.test(c) || /\/shared$/.test(p.split('/').slice(0, -1).join('/'))) Object.assign(out, await dump(p)); })); } while (t); }
  return out; }
export function tally(){ let bad = 0, n = 0; return { ok(t, v, x = ''){ n++; if (!v) bad++; if (!v || process.env.ALLT) console.log(v ? 'ok  ' : 'FAIL', t, v ? '' : JSON.stringify(x).slice(0, 600)); }, end(nafn){ console.log(bad ? `BAD: ${bad} af ${n} (${nafn})` : `ALL OK ${n} atriði (${nafn})`); process.exitCode = bad ? 1 : 0; } }; }
