/* Uppsetning nýrra notenda (3.15): skrefin, val sem vistast, til baka, sleppa, framhald eftir endurræsingu og sjálfgefið þema */
import { JSDOM } from 'jsdom';
import fs from 'fs';
const html = fs.readFileSync('./index.html','utf8').replace(/<link[^>]*fonts[^>]*>/g,'').replace(/<script type="module"[^>]*><\/script>/,'');
const dom = new JSDOM(html, { url: 'https://aron.github.io/aefingabokin/', pretendToBeVisual: true });
const w = dom.window;
for (const k of ['window','document','localStorage','location','history','navigator','URL','URLSearchParams','FileReader','Blob','MouseEvent','Event'])
  try { globalThis[k] = w[k]; } catch(e){ Object.defineProperty(globalThis, k, {value: w[k], configurable: true}); }
w.scrollTo = () => {}; w.confirm = () => true; globalThis.confirm = () => true;
const errs = []; w.addEventListener('error', e => errs.push(e.message));
const db = { users: {}, households: {} }; let auth, bumps = [];
const Store = {
  configured: true, onAuthChange(cb){ auth = cb; setTimeout(() => cb({ uid: 'n1', name: 'Nýr Notandi' }), 0); },
  async loadMembership(uid){ return (db.users[uid] || {}).householdId || null; },
  async createHousehold(u, name){ const h = 'H' + u.uid; db.households[h] = { owner: u.uid, members: [u.uid], profiles: { [u.uid]: { name } } }; db.users[u.uid] = { householdId: h }; return h; },
  subscribe(hid, cb){ setTimeout(() => cb({ household: db.households[hid], sessions: [], exercises: [] }), 0); return () => {}; },
  async getSettings(uid){ return (db.users[uid] || {}).settings || null; }, async saveSettings(uid, s){ db.users[uid].settings = JSON.parse(JSON.stringify(s)); },
  async getAbout(){ return null; }, async saveAbout(){}, bump(d, c){ bumps.push([d, c]); return Promise.resolve(); }
};
const { startApp } = await import('./gh/js/ui.js'); const { normalize } = await import('./gh/js/settings.js');
const d = document, wait = (ms = 50) => new Promise(r => setTimeout(r, ms)), gate = () => d.body.dataset.gate;
const click = s => { const el = d.querySelector(s); if (!el) throw new Error('missing ' + s); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const next = async () => { click('[data-act="setupnext"]'); await wait(20); };
let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n); };
try {
  ok('ný stilling fær Hreint', normalize(null).palette === 'mono');
  ok('eldri stilling án þema heldur Jökli', normalize({ theme: 'dark' }).palette === 'glacier');
  ok('valið þema helst', normalize({ palette: 'lava' }).palette === 'lava' && normalize({ palette: 'glacier' }).palette === 'glacier');
  startApp(Store); await wait(100); click('[data-act="create"]'); await wait(80);
  ok('fyrst útlitið', gate() === 'look' && d.querySelector('.lk[aria-pressed="true"]').dataset.val === 'mono');
  ok('ekkert til baka í fyrsta skrefi', !d.querySelector('[data-act="setupback"]'));
  click('.lk[data-val="aurora"]'); click('[data-set="theme"][data-val="dark"]'); await wait(20);
  ok('þemað gildir strax', d.documentElement.dataset.palette === 'aurora' && d.documentElement.dataset.theme === 'dark' && gate() === 'look');
  ok('val í uppsetningu fer ekki í tölfræði', !bumps.length);
  await next(); ok('forsíðan', gate() === 'front'); click('[data-set="weekStyle"][data-val="rings"]');
  const c = d.querySelector('[data-homecard="muscles"]'); c.checked = false; c.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(700);
  ok('vistað í Firebase á leiðinni', db.users.n1.settings.weekStyle === 'rings' && db.users.n1.settings.homeHidden.includes('muscles') && db.users.n1.settings.setup === 'front');
  auth({ uid: 'n1', name: 'Nýr Notandi' }); await wait(80); ok('heldur áfram eftir endurræsingu', gate() === 'front');
  await next(); ok('íþróttir', gate() === 'sports'); click('.spick[data-k="golf"]'); click('[data-act="setupback"]'); await wait(20); await next();
  ok('íþróttir haldast þegar farið er til baka', d.querySelector('.spick[data-k="golf"]').getAttribute('aria-pressed') === 'true');
  click('[data-act="sportsnext"]'); await wait(20); ok('ræktin þegar lyftingar eru valdar', gate() === 'gym'); click('[data-set="barKg"][data-val="15"]'); click('[data-plate="25"]'); await wait(20);
  click('[data-act="setupback"]'); await wait(20); click('.spick[data-k="lift"]'); click('[data-act="sportsnext"]'); await wait(20); ok('engin rækt án lyftinga', gate() === 'about');
  click('[data-act="aboutskip"]'); await wait(20); ok('allt klárt', gate() === 'done' && /Nýr/.test(d.querySelector('h1').textContent));
  ok('nýskráning talin einu sinni', bumps.filter(b => b[1].newUsers).length === 1);
  click('[data-act="setupgo"][data-v="log"]'); await wait(700);
  const s = db.users.n1.settings; ok('fer beint í skráningu', gate() === 'app' && d.body.dataset.tab === 'log');
  ok('allt vistað', s.setup === '' && s.palette === 'aurora' && s.theme === 'dark' && s.barKg === '15' && !s.plates.includes(25) && s.sports.includes('golf') && !s.sports.includes('lift'));
  auth({ uid: 'n1', name: 'Nýr Notandi' }); await wait(80); ok('kemur ekki aftur', gate() === 'app');
  auth({ uid: 'n2', name: 'Annar' }); await wait(80); click('[data-act="create"]'); await wait(80); click('[data-act="setupskip"]'); await wait(100); ok('Sleppa fer beint í appið', gate() === 'app');
  db.users.n3 = { householdId: 'Hn3', settings: { palette: 'glacier', theme: 'light' } }; db.households.Hn3 = { owner: 'n3', members: ['n3'], profiles: { n3: { name: 'Gamall' } } };
  auth({ uid: 'n3', name: 'Gamall' }); await wait(100); ok('eldri notandi fer beint inn og heldur þemanu', gate() === 'app' && d.documentElement.dataset.palette === 'glacier');
} catch (e){ bad++; console.log('FAIL', e.stack); }
console.log(bad ? `${bad} FELLU` : 'allt stenst'); console.log('errors', errs); process.exit(0);
