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
const val = id => d.querySelector(id).value, pace = () => d.querySelector('#pace .v').textContent;
const change = el => el.dispatchEvent(new w.Event('change', { bubbles: true }));
try {
  const app = startApp(Store); await wait(1500);
  click('[data-tab="log"]'); click('[data-newtype="run"]'); await wait();
  ok('þrír reitir', !!d.querySelector('#durh') && !!d.querySelector('#dur') && !!d.querySelector('#durs'));
  type(d.querySelector('#dist'), '12');
  type(d.querySelector('#durh'), '1'); type(d.querySelector('#dur'), '36');
  ok('1 klst 36 mín á 12 km = 8:00/km', pace() === '8:00', pace());
  type(d.querySelector('#durs'), '30'); ok('með sekúndum (96,5 mín)', /^8:0[23]$/.test(pace()), pace());
  type(d.querySelector('#durs'), ''); type(d.querySelector('#durh'), ''); type(d.querySelector('#dur'), '96');
  ok('96 mín eins og áður', pace() === '8:00', pace());
  type(d.querySelector('#dur'), '1:36:00'); ok('tvípunktur gildir sem allur tíminn', pace() === '8:00', pace());
  change(d.querySelector('#dur')); ok('dreifist á reitina', val('#durh') === '1' && val('#dur') === '36' && val('#durs') === '', `${val('#durh')}|${val('#dur')}|${val('#durs')}`);
  type(d.querySelector('#dist'), '5'); type(d.querySelector('#dur'), '25:00'); change(d.querySelector('#dur'));
  ok('mm:ss eins og áður', val('#durh') === '' && val('#dur') === '25' && pace() === '5:00', `${val('#durh')}|${val('#dur')}|${val('#durs')} ${pace()}`);
  type(d.querySelector('#dist'), '21,1'); type(d.querySelector('#durh'), '2'); type(d.querySelector('#dur'), '5'); type(d.querySelector('#durs'), '');
  click('[data-act="savelog"]'); await wait(200);
  const saved = Object.values(db.sessions).find(x => x.distance === 21.1);
  ok('vistað sem 125 mín', saved && Math.abs(saved.durationMin - 125) < 1e-9, saved && saved.durationMin);
  // breyta vistaða hlaupinu: reitirnir fyllast rétt
  click('[data-tab="history"]'); await wait();
  const row = [...d.querySelectorAll('[data-edit]')].find(b => b.dataset.edit === saved.id) || d.querySelector(`[data-edit="${saved.id}"]`);
  if (row){ click(row); await wait(); ok('breyting sýnir 2 klst 05 mín', val('#durh') === '2' && val('#dur') === '05', `${val('#durh')}|${val('#dur')}|${val('#durs')}`); }
  else console.log('(enginn breytingarhnappur fannst í sögu, sleppt)');
  app.stop(); console.log('errors', errs);
} catch (e) { console.log('FAIL', e.stack, errs); }
process.exit(0);
