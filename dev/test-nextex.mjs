import { JSDOM } from 'jsdom';
import fs from 'fs';
const html = fs.readFileSync('./index.html','utf8').replace(/<link[^>]*fonts[^>]*>/g,'').replace(/<script type="module"[^>]*><\/script>/,'');
const dom = new JSDOM(html, { url: 'https://aron.github.io/aefingabokin/', pretendToBeVisual: true });
const w = dom.window;
for (const k of ['window','document','localStorage','location','history','navigator','URL','URLSearchParams','FileReader','Blob','MouseEvent','Event'])
  try { globalThis[k] = w[k]; } catch(e){ Object.defineProperty(globalThis, k, {value: w[k], configurable: true}); }
w.scrollTo = () => {}; w.confirm = () => true; globalThis.confirm = () => true;
const errs = []; w.addEventListener('error', e => errs.push(e.message));
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
// 5 eldri hlaup: 5:00, 5:10, 5:20, 6:00, 6:10 mín/km  + eitt gamalt án effortAuto
const runs = [[5.0,25]].map(([km,min],i) => ({ id:'r'+i, profileId:'u1', type:'run', date: day(20-i*3), distance: km, durationMin: min, effortAuto: null }));
const db = { sessions: Object.fromEntries(runs.map(r => [r.id, r])) };
let puts = [];
const Store = {
  configured: true,
  onAuthChange(cb){ setTimeout(() => cb({ uid: 'u1', name: 'Aron' }), 0); },
  async loadMembership(){ return 'H1'; },
  subscribe(hid, cb){ const emit = () => cb({ household: { owner:'u1', members:['u1'], profiles:{ u1:{ name:'Aron' } } }, sessions: Object.values(db.sessions).map(x => ({...x})), exercises: [] }); setTimeout(emit, 0); Store._emit = emit; return () => {}; },
  async putSession(h, s){ db.sessions[s.id] = JSON.parse(JSON.stringify(s)); puts.push(s.id); setTimeout(Store._emit, 0); },
  async getSettings(){ return null; }, async saveSettings(){},
  subscribeShared(uid, since, cb){ setTimeout(() => cb([]), 0); return () => {}; }, async putShared(){}, async deleteShared(){},
  subscribeSocial(uid, cb){ setTimeout(() => cb({ incoming: [], outgoing: [], friendships: [] }), 0); return () => {}; },
  subscribeChallenges(uid, cb){ setTimeout(() => cb([]), 0); return () => {}; },
  async ensurePerson(){ return { name: 'Aron', code: 'ARON12' }; }, async getPerson(){ return null; }
};
const { startApp } = await import('./gh/js/ui.js');
const d = document, wait = (ms = 40) => new Promise(r => setTimeout(r, ms));
const click = s => { const el = typeof s === 'string' ? d.querySelector(s) : s; if (!el) throw new Error('missing ' + s); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
const ok = (name, cond, extra = '') => { console.log((cond ? 'ok  ' : 'FAIL') + ' ' + name + (extra ? '  ' + extra : '')); if (!cond) errs.push('check: ' + name); };
const dr = () => { for (let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if (/draft/i.test(k)){ try { const v = JSON.parse(localStorage.getItem(k)); if (v && v.exercises) return v; } catch(e){} } } return null; };
const sets = i => (dr().exercises[i] || {}).sets.length;
const pick = q => { type(d.querySelector('#exq'), q); click('[data-pickex]'); };
try {
  const app = startApp(Store); await wait(1500);
  click('[data-tab="log"]'); click('[data-newtype="lift"]'); pick('bekk'); await wait();
  // bæta niðurtogi við strax svo „Næsta æfing“ hafi næstu æfingu
  type(d.querySelector('[data-cur="kg"]'), '60'); type(d.querySelector('[data-cur="reps"]'), '10');
  click('[data-act="doneset"]'); click('[data-act="doneset"]'); click('[data-act="doneset"]'); await wait();
  ok('þrjú sett skráð', sets(0) === 3, sets(0));
  click('[data-act="donelast"]'); await wait();
  ok('„Næsta æfing“ eftir skráð sett skráir ekki fjórða settið', sets(0) === 3, sets(0));
  pick('niðurtog'); await wait();
  ok('komin í aðra æfingu', dr().cur === 1, dr().cur);
  // fyrsta sett skráð beint með „Næsta æfing“ (engin sett komin): skráist eins og áður
  type(d.querySelector('[data-cur="kg"]'), '50'); type(d.querySelector('[data-cur="reps"]'), '12');
  click('[data-act="donelast"]'); await wait();
  ok('ekkert sett komið: „Næsta æfing“ skráir tölurnar', sets(1) === 1, sets(1));
  pick('fótapress'); await wait();
  // eitt sett, svo breyttar tölur og „Næsta æfing“: breytta settið skráist
  type(d.querySelector('[data-cur="kg"]'), '100'); type(d.querySelector('[data-cur="reps"]'), '10'); click('[data-act="doneset"]'); await wait();
  type(d.querySelector('[data-cur="reps"]'), '8'); click('[data-act="donelast"]'); await wait();
  ok('breyttar tölur eftir sett: skráist', sets(2) === 2 && dr().exercises[2].sets[1].reps == 8, JSON.stringify(dr().exercises[2].sets));
  pick('hnébeygj'); await wait();
  // + takki telst breyting
  type(d.querySelector('[data-cur="kg"]'), '80'); type(d.querySelector('[data-cur="reps"]'), '5'); click('[data-act="doneset"]'); await wait();
  const plus = [...d.querySelectorAll('[data-act="step"]')].find(b => b.dataset.k === 'kg' && +b.dataset.d > 0);
  if (plus){ click(plus); click('[data-act="donelast"]'); await wait(); ok('+ á þyngd og „Næsta æfing“: skráist', sets(3) === 2, sets(3)); }
  else console.log('(enginn + takki fannst, sleppt)');
  app.stop(); console.log('errors', errs);
} catch (e) { console.log('FAIL', e.stack, errs); }
process.exit(0);
