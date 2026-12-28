/* Slíta tengingu við maka og eyða aðgangi (3.17): viðmótið. Store-föllin sjálf og reglurnar eru prófuð í hermi (dev/reglur/). */
import { JSDOM } from 'jsdom';
import fs from 'fs';
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x)); };
const dom = new JSDOM(fs.readFileSync('./index.html', 'utf8').replace(/<link[^>]*fonts[^>]*>/g, '').replace(/<script type="module"[^>]*><\/script>/, ''), { url: 'https://x.github.io/app/', pretendToBeVisual: true }), w = dom.window;
for (const k of ['window','document','localStorage','sessionStorage','location','history','navigator','URL','URLSearchParams','FileReader','Blob','MouseEvent','Event','MutationObserver','NodeFilter','getComputedStyle'])
  try { globalThis[k] = w[k]; } catch(e){ Object.defineProperty(globalThis, k, { value: w[k], configurable: true }); }
w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {}; w.confirm = globalThis.confirm = () => true; let online = true, shared = null; Object.defineProperty(w.navigator, 'onLine', { get: () => online, configurable: true });
Object.defineProperty(w.navigator, 'share', { value: async o => { shared = o.url; }, configurable: true });
const errs = []; w.addEventListener('error', e => errs.push(e.message));
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const S = (id, pid, n) => ({ id, profileId: pid, type: 'run', date: day(n), distance: 5, durationMin: 30, createdAt: day(n) + 'T10:00:00Z' });
const db = { H1: { household: { owner: 'u2', members: ['u2', 'u1'], profiles: { u1: { name: 'Ari', visibility: 'summary' }, u2: { name: 'Bára' } } }, sessions: [S('a1', 'u1', 1), S('a2', 'u1', 2), S('b1', 'u2', 1)], exercises: [] } };
let member = 'H1', authCb, subs = [], fail = null, provider = 'google.com', reErr = null; const log = [], delShared = [];
const share = [{ id: 'a1', ownerId: 'u1', type: 'run', date: day(1), kudos: { u3: { n: 'Vinur', r: 'fire' } } }];
const Store = { configured: true, onAuthChange(cb){ authCb = cb; setTimeout(() => cb({ uid: 'u1', name: 'Ari', email: 'ari@daemi.is', provider }), 0); }, async loadMembership(){ return member; },
  subscribe(h, cb, err){ const s = { h, cb, err }; subs.push(s); setTimeout(() => cb(structuredClone(db[h])), 0); return () => { subs = subs.filter(x => x !== s); }; },
  async getSettings(){ return { news: '3.16', yearSeen: '2099', sports: ['run'] }; }, async saveSettings(){}, async getAbout(){ return null; }, subscribeMeasurements(u, cb){ setTimeout(() => cb([]), 0); return () => {}; }, async putSession(){}, async bump(){},
  subscribeSocial(u, cb){ setTimeout(() => cb({ incoming: [], outgoing: [], friendships: [{ id: 'u1_u2', members: ['u1', 'u2'] }] }), 0); return () => {}; }, async removeFriend(f){ log.push('removeFriend ' + f); }, async getPerson(){ return { name: 'Bára' }; }, async ensurePerson(){ return { name: 'Ari', code: 'ABC123' }; },
  subscribeChallenges(u, cb){ setTimeout(() => cb([]), 0); return () => {}; }, subscribeShared(u, since, cb){ setTimeout(() => cb(u === 'u1' ? share : []), 0); return () => {}; }, async putShared(){}, async deleteShared(u, id){ delShared.push(id); }, subscribeGoals(u, o, cb){ setTimeout(() => cb([]), 0); return () => {}; }, subscribeInbox(u, cb){ setTimeout(() => cb([]), 0); return () => {}; },
  async leaveHousehold(u, from){ log.push(`leave ${u} ${from} virkar áskriftir ${subs.length}`); await new Promise(r => setTimeout(r, 40)); if (fail) throw fail;
    db.H2 = { household: { split: true, owner: 'u1', members: ['u1'], profiles: { u1: { name: 'Ari', visibility: 'summary' } } }, sessions: db.H1.sessions.filter(s => s.profileId === 'u1'), exercises: [] }; member = 'H2'; return 'H2'; },
  newKey(){ return 'KODIKODIKODIKODIKODIKODI'; }, async setInvite(h, k){ log.push(`invite ${h} ${k}`); }, async refreshUser(){ log.push('refresh'); },
  async reauth(pw){ log.push('reauth ' + pw); if (reErr) throw Object.assign(new Error(reErr), { code: reErr }); }, async deleteAccount(u, step){ log.push('delete ' + u); await new Promise(r => setTimeout(r, 40)); if (fail) throw fail; step('last'); log.push('lyklar ' + Object.keys(localStorage).filter(k => k.startsWith('aefingabokin.')).join()); }, async signOut(){} };
const { startApp } = await import('./gh/js/ui.js'), { i18nTr, setLangActive } = await import('./gh/js/i18n.js');
const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)], wait = (ms = 60) => new Promise(r => setTimeout(r, ms)), click = s => { const el = typeof s === 'string' ? $(s) : s; if (!el) throw new Error('vantar ' + s); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const settings = async () => { click('#settingsBtn'); await wait(); }, sheet = () => $('#sheetBody').textContent.replace(/\s+/g, ' '), view = () => $('#view').textContent.replace(/\s+/g, ' ');
const texts = new Set(), collect = root => { const it = document.createNodeIterator(root, 4); let n; while ((n = it.nextNode())) if (n.nodeValue.trim() && !n.parentElement.closest('[translate="no"]')) texts.add(n.nodeValue.trim()); };
startApp(Store); await wait(1500);

/* ---------- Slíta tengingu ---------- */
await settings(); ok('maki sést með hnappi, ekkert boð', /Bára\. Þið sjáið allar/.test(view()) && $('[data-act="splitopen"]') && !$('[data-act="invite"]'), view().slice(0, 300));
click('[data-act="splitopen"]'); await wait(); collect($('#sheet')); ok('glugginn segir hvað gerist', /Ekki er hægt að tengjast aftur/.test(sheet()) && /fær enga tilkynningu/.test(sheet()) && $('#splitfr').checked, sheet());
online = false; click('[data-act="splitgo"]'); await wait(); ok('ekki hægt án nets', !log.length && $('#sheet').classList.contains('open')); online = true;
fail = Object.assign(new Error('x'), { code: 'unavailable' }); click('[data-act="splitgo"]'); await wait(10); ok('vinnuskjár á meðan, engin áskrift virk', document.body.dataset.gate === 'work' && /fluttar/.test(view()) && /áskriftir 0/.test(log[0]), log); collect($('#view')); await wait(300);
ok('villa: enn tengd og sagt frá því', /enn tengd/.test(sheet()) && document.body.dataset.gate === 'app' && !log.some(x => /removeFriend/.test(x)), [sheet(), log]); collect($('#sheet')); click('#sheetClose'); fail = null; log.length = 0;
await settings(); click('[data-act="splitopen"]'); await wait(); click('[data-act="splitgo"]'); await wait(500);
ok('komin í nýtt heimili með eigin æfingar', subs.length === 1 && subs[0].h === 'H2' && document.body.dataset.gate === 'app', [subs.map(s => s.h), document.body.dataset.gate]); ok('forsíðan hvetur ekki til að bjóða maka', !$('.hp-invite')); ok('vináttan fer líka', log.includes('removeFriend u1_u2'), log);
await wait(1400); ok('yfirlitum vina er ekki eytt við flutninginn', !delShared.length, delShared);
await settings(); ok('hægt að bjóða nýjum maka', !!$('[data-act="invite"]') && !$('[data-act="splitopen"]')); click('[data-act="invite"]'); await wait(); ok('venjulegt boð án kóða', /\?join=H2$/.test(shared), shared);
/* Sá sem varð eftir: læst heimili */
subs[0].cb({ ...structuredClone(db.H2), household: { ...db.H2.household, locked: true } }); await wait(); click('[data-act="invite"]'); await wait(); ok('læst heimili: boðið er með kóða', /\?join=H2\.KODI/.test(shared) && log.some(x => /^invite H2 KODI/.test(x)), [shared, log]);
/* Tengingunni slitið í öðru tæki */
db.H3 = structuredClone(db.H2); member = 'H3'; const s0 = subs[0]; ['a', 'b', 'c'].forEach(() => s0.err(Object.assign(new Error('nei'), { code: 'permission-denied' }))); await wait(400);
ok('annað tæki færist sjálft í nýja heimilið, einu sinni', subs.length === 1 && subs[0].h === 'H3', subs.map(s => s.h));
db.H4 = structuredClone(db.H2); member = 'H4'; subs[0].cb({ ...structuredClone(db.H3), household: { ...db.H3.household, profiles: { u1: { name: 'Ari', gone: true } } }, sessions: [] }); await wait(1700);
ok('merkið „gone“ færir það líka og engu yfirliti er eytt', subs.length === 1 && subs[0].h === 'H4' && !delShared.length, [subs.map(s => s.h), delShared]);

/* ---------- Eyða aðgangi ---------- */
log.length = 0; await settings(); click('[data-act="delopen"]'); await wait(); collect($('#sheet')); ok('Google: enginn lykilorðareitur, hnappur óvirkur þar til hakað er við', !$('#delpw') && $('#delgo').disabled && /Google/.test($('#delgo').textContent));
const tick = () => { const c = $('#delok'); c.checked = true; c.dispatchEvent(new w.Event('change', { bubbles: true })); }; tick(); ok('hakað: virkur', !$('#delgo').disabled);
reErr = 'auth/popup-closed-by-user'; click('#delgo'); await wait(); ok('hætt við í Google-glugganum: engu eytt', !log.some(x => /^delete/.test(x)) && !$('#delgo').disabled && $('#delerr').hidden, log);
reErr = 'auth/user-mismatch'; click('#delgo'); await wait(); ok('rangur reikningur: engu eytt og sagt frá', /ekki sami Google/.test($('#delerr').textContent) && !log.some(x => /^delete/.test(x))); collect($('#sheet')); reErr = null;
fail = new Error('net'); click('#delgo'); await wait(300); ok('eyðing stöðvast: hægt að halda áfram', document.body.dataset.gate === 'delfail' && /kláraðist ekki/.test(view()), view()); collect($('#view')); fail = null; log.length = 0;
click('[data-act="delagain"]'); await wait(10); collect($('#view')); await wait(300); ok('haldið áfram: eytt og skilaboð á upphafsskjá', log[0] === 'delete u1' && document.body.dataset.gate === 'login' && /hefur verið eytt/.test(view()), [log, view().slice(0, 200)]); collect($('#view'));
ok('stillingar og drög farin úr tækinu', log.includes('lyklar '), log);
provider = 'password'; member = 'H1'; authCb({ uid: 'u1', name: 'Ari', email: 'ari@daemi.is', provider }); await wait(700); await settings(); click('[data-act="delopen"]'); await wait(); collect($('#sheet')); tick(); log.length = 0; click('#delgo'); await wait(); ok('lykilorð vantar', !log.length && /lykilorðið/.test($('#delerr').textContent), log); collect($('#sheet'));
$('#delpw').value = 'rangt'; reErr = 'auth/invalid-credential'; click('#delgo'); await wait(); ok('rangt lykilorð: engu eytt', log.join() === 'reauth rangt' && /rangt/.test($('#delerr').textContent), log); collect($('#sheet')); reErr = null; ok('maki heldur sínu', /Bára heldur sínum æfingum/.test(sheet()));
setLangActive(true); const isl = [...texts].filter(t => /[þðáéíóúýæöÞÐÁÉÍÓÚÝÆÖ]/.test(i18nTr(t).replace(/Bára|Æfingabókin/g, ''))); ok('allt þýtt á ensku', !isl.length, isl);
ok('engar villur', !errs.length, errs); console.log(bad ? `BAD: ${bad}` : 'ALL OK', 'errors', errs); process.exit(bad ? 1 : 0);
