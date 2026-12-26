/* Ketilbjöllur (3.16): flokkurinn, þyngdirnar, búnaðurinn og vistun */
import { JSDOM } from 'jsdom';
import fs from 'fs';
const html = fs.readFileSync('./index.html','utf8').replace(/<link[^>]*fonts[^>]*>/g,'').replace(/<script type="module"[^>]*><\/script>/,'');
const dom = new JSDOM(html, { url: 'https://aron.github.io/aefingabokin/', pretendToBeVisual: true });
const w = dom.window;
for (const k of ['window','document','localStorage','location','history','navigator','URL','URLSearchParams','FileReader','Blob','MouseEvent','Event'])
  try { globalThis[k] = w[k]; } catch(e){ Object.defineProperty(globalThis, k, {value: w[k], configurable: true}); }
w.scrollTo = () => {}; w.confirm = () => true; globalThis.confirm = () => true;
const errs = []; w.addEventListener('error', e => errs.push(e.message));
const prev = [{ id: 's0', profileId: 'n1', type: 'lift', date: '2026-01-05', exercises: [{ exId: 'x_ketilbjöllusveifla', name: 'Ketilbjöllusveifla', sets: [{ kg: 32, reps: 15 }] }] }]; let saved = null;
const Store = { configured: true, onAuthChange(cb){ setTimeout(() => cb({ uid: 'n1', name: 'Prófun' }), 0); }, async loadMembership(){ return 'H1'; },
  subscribe(h, cb){ setTimeout(() => cb({ household: { owner: 'n1', members: ['n1'], profiles: { n1: { name: 'Prófun' } } }, sessions: prev, exercises: [] }), 0); return () => {}; },
  async getSettings(){ return { news: '3.15', yearSeen: '2099', kgStep: '2.5' }; }, async saveSettings(){}, async getAbout(){ return null; }, async putSession(h, s){ saved = s; } };
const { startApp } = await import('./gh/js/ui.js'); const { KB_LIST, kbStep, kbNear, EXMETA, exId, prescribe } = await import('./gh/js/coach.js'); const { I18N_EN } = await import('./gh/js/i18n.js');
const d = document, wait = (ms = 50) => new Promise(r => setTimeout(r, ms));
const click = s => { const el = typeof s === 'string' ? d.querySelector(s) : s; if (!el) throw new Error('missing ' + s); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : x); };
try {
  ok('upp', [0, 16, 17, 32, 48].map(v => kbStep(v, 1)).join() === '2,18,18,36,52'); ok('niður', [2, 16, 17, 36, 52, 56].map(v => kbStep(v, -1)).join() === '0,14,16,32,48,52', [2, 16, 17, 36, 52, 56].map(v => kbStep(v, -1)).join()); ok('næsta bjalla', kbNear(12.8) === 12 && kbNear(35) === 36);
  const sw = prescribe(exId('Ketilbjöllusveifla'), [1, 10, 12, 60], [{ date: 'x', sets: [{ kg: 32, reps: 12 }], t: { lo: 10, hi: 12 } }]); ok('æfingaplan hækkar í næstu bjöllu', sw.kg === 36 && sw.trend === '+4 kg', JSON.stringify(sw));
  startApp(Store); await wait(150); click('.tabs [data-tab="log"]'); await wait(); click('[data-newtype="lift"]'); await wait(80); if (!d.querySelector('#exlist')){ click('[data-act="pickex"]'); await wait(); }
  const h = [...d.querySelectorAll('#exlist [data-grp]')].find(x => x.dataset.grp === 'Ketilbjöllur'), items = [...h.nextElementSibling.querySelectorAll('[data-pickex]')], ids = items.map(b => b.dataset.pickex);
  ok('25 æfingar í flokknum', ids.length === 25, ids.length); ok('allar með vöðva og búnað', ids.every(i => EXMETA[i] && EXMETA[i].eq === 'kb'), ids.filter(i => !EXMETA[i]).join()); ok('allar með enskt heiti', items.every(b => I18N_EN[b.firstChild.textContent.trim()]), items.map(b => b.firstChild.textContent.trim()).filter(n => !I18N_EN[n]).join());
  ok('eldri sveiflur fylgja', /32/.test(items[0].textContent) && ids[0] === 'x_ketilbjöllusveifla', items[0].textContent); ok('flýtihnappur á flokkinn', !!d.querySelector('[data-act="exjump"][data-g="Ketilbjöllur"]')); click('[data-act="exjump"][data-g="Ketilbjöllur"]');
  const q = d.querySelector('#exq'); q.value = 'turkish'; q.dispatchEvent(new w.Event('input', { bubbles: true })); ok('finnst á ensku', d.querySelectorAll('#exlist [data-pickex]').length === 1 && d.querySelector('#exjump').hidden); q.value = ''; q.dispatchEvent(new w.Event('input', { bubbles: true }));
  click('#exlist [data-pickex="x_ketilbjöllusveifla"]'); await wait(80); const v = () => d.querySelector('input[data-cur="kg"]').value; ok('byrjar á síðustu þyngd', v() === '32', v());
  const st = dir => click(`[data-act="step"][data-k="kg"][data-d="${dir}"]`);
  st(1); ok('+ fer í 36', v() === '36', v()); st(-1); st(-1); ok('− fer í 30', v() === '30', v());
} catch (e){ bad++; console.log('FAIL', e.stack); }
console.log(bad ? `${bad} FELLU` : 'allt stenst'); console.log('errors', errs); process.exit(0);
