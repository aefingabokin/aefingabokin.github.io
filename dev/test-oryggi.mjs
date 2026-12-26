/* Öryggi (3.16.5): gögn frá maka, vinum og afritum komast ekki sem HTML á skjáinn og gölluð gögn fella hann ekki; öryggisstefnan (CSP) passar við
   skriftuna í index.html; útskráning varar við ósendum gögnum; beiðni sem er orðin að vináttu situr ekki eftir. */
import { JSDOM } from 'jsdom';
import fs from 'fs';
import { createHash } from 'crypto';
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x)); };
const src = fs.readFileSync('./index.html', 'utf8');
/* ---------- Öryggisstefnan ---------- */
const csp = (src.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1] || '', inline = [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
ok('stefnan leyfir skriftuna í index.html (annars: settu þetta gildi í script-src)', inline.length === 1 && csp.includes(inline[0]), inline);
ok('engin önnur skrifta í HTML leyfð', !/script-src[^;]*'unsafe-(inline|eval)'/.test(csp) && /default-src 'none'/.test(csp) && /base-uri 'none'/.test(csp), csp);
const js = fs.readdirSync('./js').map(f => [f, fs.readFileSync('./js/' + f, 'utf8')]);
ok('enginn onclick eða álíka í HTML (stefnan lokar á það)', ![['index.html', src.replace(/<style[\s\S]*?<\/style>/g, '')], ...js].some(([, t]) => /<[a-z][^>`]*\son(click|error|load|input|change|submit)=/i.test(t)), js.filter(([, t]) => /<[a-z][^>`]*\son(click|error|load|input|change|submit)=/i.test(t)).map(x => x[0]));
const ext = [...new Set(js.flatMap(([, t]) => [...t.matchAll(/https:\/\/(www\.gstatic\.com|cdnjs\.cloudflare\.com)\/[a-z/]+/g)].map(m => m[0])))];
ok('kóði af öðrum lénum er í stefnunni', ext.length >= 2 && ext.every(u => (csp.match(/script-src ([^;]+)/) || [])[1].split(' ').some(a => a.startsWith('https') && u.startsWith(a))), ext);
ok('Excel-hlutinn er með heilleikapróf', /\[XLSX_SRC\]: 'sha512-/.test(js.find(x => x[0] === 'ui.js')[1]));

/* ---------- Gögn frá öðrum ---------- */
const dom = new JSDOM(src.replace(/<link[^>]*fonts[^>]*>/g, '').replace(/<script type="module"[^>]*><\/script>/, ''), { url: 'https://x.github.io/app/', pretendToBeVisual: true }), w = dom.window;
for (const k of ['window','document','localStorage','location','history','navigator','URL','URLSearchParams','FileReader','Blob','MouseEvent','Event','MutationObserver','NodeFilter','getComputedStyle'])
  try { globalThis[k] = w[k]; } catch(e){ Object.defineProperty(globalThis, k, { value: w[k], configurable: true }); }
let asked = [], yes = false; w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {}; w.confirm = globalThis.confirm = m => { asked.push(m); return yes; };
const errs = []; w.addEventListener('error', e => errs.push(e.message));
const X = '1"\'><img src=x class=gat>', day = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const S = (id, type, x) => ({ id, profileId: 'u1', type, date: day(1), createdAt: day(1) + 'T10:00:00Z', ...x });
const evil = p => [S(p + 'g', 'golf', { sub: 'h18', score: 101 + X, par: 71 + X, points: X, balls: X, longest: X, course: X, durationMin: 200 }), S(p + 'r', 'run', { distance: 5, durationMin: 30, effortAuto: X, effort: X, elevation: X }),
  S(p + 'l', 'lift', { exercises: [{ exId: X, name: X, ss: X, t: { sets: X, lo: X, hi: 9, rest: X, trend: X }, sets: [{ kg: X, reps: X, type: X }, { kg: 80, reps: 8 }] }, 'x', null], cardio: [{ when: X, machine: X, min: 5, kcal: X }], plan: { groups: [X, 'constructor', 'back'], goal: X } }),
  S(p + 'c', 'class', { sub: 'crossfit', wod: X, wodFormat: X, rx: X, resRounds: X, prs: [{ key: 'c:x', name: X, kind: 'rounds', value: X, rounds: X, reps: X }] }), S(p + 'p', 'class', { sub: 'crossfit', prs: 'ekki listi' }), S(p + 's', 'swim', { pool: X, spa: [{ kind: X, min: 5 }, { kind: 'hot', min: X }, { kind: 'constructor', min: 5 }], stretch: X }),
  S(p + 'o', 'constructor', { title: { a: 1 } }), S(p + 'd', 'run', { date: 5 })].map(s => ({ ...s, notes: s.id === p + 'g' ? '=HYPERLINK("https://njosn.is")' : s.id === p + 'r' ? '-2+3+cmd|x' : s.id === p + 's' ? '-2,5 kg' : s.notes }));
const out = [], cancelled = []; let sent = false;
const Store = { configured: true, onAuthChange(cb){ setTimeout(() => cb({ uid: 'u1', name: 'Ari' }), 0); }, async loadMembership(){ return 'H1'; },
  subscribe(h, cb){ setTimeout(() => cb({ household: { owner: 'u1', members: ['u1', 'u2'], profiles: { u1: { name: 7, visibility: 'summary' }, u2: { name: X } } }, sessions: [...evil('a'), ...evil('b').map(s => ({ ...s, profileId: 'u2' }))], exercises: [{ id: 'x_q', name: 5, g: X }, null] }), 0); return () => {}; },
  async getSettings(){ return { news: '3.16', yearSeen: '2099', sports: ['lift', 'run', 'golf', 'swim', 'class'] }; }, async saveSettings(){}, async getAbout(){ return null; }, subscribeMeasurements(u, cb){ setTimeout(() => cb([]), 0); return () => {}; }, async putSession(){}, async bump(){},
  subscribeSocial(u, cb){ setTimeout(() => cb({ incoming: [{ id: 'u1_u9', from: 'u9', to: 'u1', fromName: X }], outgoing: [{ id: 'u3_u1', from: 'u1', to: 'u3' }, { id: 'u8_u1', from: 'u1', to: 'u8' }], friendships: [{ id: 'u1_u3', members: ['u1', 'u3'] }] }), 0); return () => {}; },
  async cancelRequest(a, b){ cancelled.push(b); }, async getPerson(u){ return { name: X, code: X, photo: u === 'u3' ? 'data:image/png;base64,AAAA" onerror="x' : 'https://njosn.is/mynd.gif' }; }, async ensurePerson(){ return { name: 'Ari', code: 'ABC123' }; },
  subscribeChallenges(u, cb){ setTimeout(() => cb([{ id: 'c1' + X, owner: 'u3', members: ['u1', 'u3', 5, null], start: day(9), end: day(-9), metric: 'constructor', title: X, target: X, names: { u3: X }, progress: { u3: X } }]), 0); return () => {}; }, async setProgress(){},
  subscribeShared(u, since, cb){ setTimeout(() => cb(u === 'u3' ? evil('v').map(s => ({ ...s, ownerId: 'u3', kudos: { [X]: { n: X, r: X } }, detail: { exercises: s.exercises, notes: X } })) : []), 0); return () => {}; }, async putShared(){}, async deleteShared(){},
  subscribeGoals(u, own, cb){ setTimeout(() => cb(own ? [] : [{ id: 'm' + X, type: 'strength', exName: X, kg: X, reps: X, status: 'active', shared: true, tags: [X, 5], progress: { pct: X, valueText: X, sub: X, streak: X, weeks: X } }, { id: 'm2', type: 'constructor', status: 'achieved', achievedAt: day(1), shared: true }]), 0); return () => {}; },
  subscribeComments(o, s, cb){ setTimeout(() => cb([{ id: X, from: X, name: X, text: X, at: new Date().toISOString() }, { id: 'k2', from: 'u3', text: 'x', at: 5 }]), 0); return () => {}; }, subscribeInbox(u, cb){ setTimeout(() => cb([{ id: X, kind: 'comment', from: 'u3', name: X, sid: X, text: X, what: X, at: new Date().toISOString() }, { id: 'n2', from: 'u3', at: null }]), 0); return () => {}; }, async markRead(){},
  async allSent(){ return sent; }, async signOut(){ out.push(1); } };
const { startApp } = await import('./gh/js/ui.js'); const d = document, $ = s => d.querySelector(s), all = s => [...d.querySelectorAll(s)], wait = (ms = 50) => new Promise(r => setTimeout(r, ms));
const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })), tab = async t => { click($(`.tabs [data-tab="${t}"]`)); await wait(); };
const holes = [], crash = []; const look = n => { if ($('.gat') || $('[onerror]')) holes.push(n); if (/Eitthvað fór úrskeiðis/.test($('#view').textContent)) crash.push(n); };
startApp(Store); await wait(1800); look('forsíða');
await tab('friends'); look('vinir'); for (const k of ['board', 'ch', 'week']){ click($(`[data-fm="${k}"]`)); await wait(); look('vinir ' + k); }
for (let i = 0; i < all('#view [data-fdetail].item').length; i++){ click(all('#view [data-fdetail].item')[i]); await wait(60); look('æfing vinar ' + i); click($('#sheetClose')); }
click($('#view [data-profile="u3"]')); await wait(); look('prófíll'); click($('#sheetClose'));
for (const pid of ['u1', 'u2']){ click($(`[data-pid="${pid}"]`)); await wait();
  await tab('progress'); for (const k of ['goals', 'lift', 'cardio', 'body', 'badges']){ click($(`[data-pm="${k}"]`)); await wait(); look(pid + ' framfarir ' + k); if (k === 'cardio') for (const t of all('[data-pt]').map(b => b.dataset.pt)){ click($(`[data-pt="${t}"]`)); await wait(20); look(pid + ' ' + t); } }
  await tab('history'); look(pid + ' saga'); const ids = all('#view [data-edit]').map(b => b.dataset.edit); ok(`${pid}: gallaðar æfingar sjást í Sögu, sú án dagsetningar ekki`, ids.length === 7, ids);
  for (const id of ids){ await tab('history'); click(all('#view [data-edit]').find(b => b.dataset.edit === id)); await wait(40); look(pid + ' opna ' + id); yes = true; for (const p of all('[data-pbk]')){ click(p); await wait(20); look('PB'); click($('#sheetClose')); break; } click($('[data-act="cancel"]') || $('[data-act="logclose"]')); await wait(20); yes = false; } }
ok('ekkert innskot á neinum skjá', !holes.length, holes); ok('enginn skjár hrynur', !crash.length, crash); ok('engar villur', !errs.length, errs.slice(0, 3));
ok('myndir annars staðar frá eru ekki sóttar', !all('img.av').length, all('img.av').map(i => i.outerHTML.slice(0, 80)));
ok('beiðni sem er orðin að vináttu er eytt, hin situr', cancelled.includes('u3') && !cancelled.includes('u8'), cancelled);

/* ---------- CSV: texti má ekki verða að formúlu í Excel ---------- */
const files = []; w.URL.createObjectURL = globalThis.URL.createObjectURL = b => { files.push(b); return 'blob:x'; }; w.URL.revokeObjectURL = globalThis.URL.revokeObjectURL = () => {}; w.HTMLAnchorElement.prototype.click = () => {};
click($('#settingsBtn')); await wait(); click($('[data-act="exportopen"]')); await wait(); click($('[data-act="excsv"][data-t="sessions"]')); await wait(80);
const csv = files.length ? await new Promise(r => { const f = new w.FileReader(); f.onload = () => r(f.result); f.readAsText(files.at(-1)); }) : '';
ok('formúlur í athugasemdum verða að texta', csv.includes("'=HYPERLINK") && csv.includes("'-2+3+cmd") && !/(^|[;,"\n])(=HYPER|-2\+3)/.test(csv), csv.slice(0, 500)); ok('venjuleg mínustala er óbreytt', /[;,"]-2,5 kg/.test(csv)); click($('#sheetClose'));

/* ---------- Útskráning ---------- */
const so = async () => { asked = []; click($('#settingsBtn')); await wait(); click($('[data-act="signout"]')); await wait(60); };
yes = false; localStorage.setItem('aefingabokin.draft.u1', '{}'); await so(); ok('varað við ósendum gögnum og hægt að hætta við', asked.some(m => /ekki náð að sendast/.test(m)) && !out.length, asked);
sent = true; await so(); ok('engin spurning þegar allt er sent', out.length === 1 && !asked.some(m => /sendast/.test(m)), asked); ok('óvistuð skráning hverfur úr símanum', !localStorage.getItem('aefingabokin.draft.u1'));
console.log(bad ? `BAD: ${bad}` : 'ALL OK', 'errors', errs); process.exit(bad ? 1 : 0);
