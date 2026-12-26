/* 3.16.2: talning á útliti og deilingum, spurningin um þyngdarhjólið og hvernig það birtist á stjórnborðinu. Klukkan er fölsuð. */
import { JSDOM } from 'jsdom';
import fs from 'fs';
const RD = Date, at = s => RD.parse(s) - RD.now(); let shift = at('2026-12-28T12:00:00');
class FD extends RD { constructor(...a){ a.length ? super(...a) : super(RD.now() + shift); } static now(){ return RD.now() + shift; } }
globalThis.Date = FD;
const html = fs.readFileSync('./index.html','utf8').replace(/<link[^>]*fonts[^>]*>/g,'').replace(/<script type="module"[^>]*><\/script>/,'');
const dom = new JSDOM(html, { url: 'https://x.github.io/app/?vinur=VIN123', pretendToBeVisual: true }), w = dom.window; w.Date = FD;
for (const k of ['window','document','localStorage','location','history','navigator','URL','URLSearchParams','FileReader','Blob','MouseEvent','Event','MutationObserver','NodeFilter','getComputedStyle'])
  try { globalThis[k] = w[k]; } catch(e){ Object.defineProperty(globalThis, k, {value: w[k], configurable: true}); }
globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w); globalThis.cancelAnimationFrame = w.cancelAnimationFrame.bind(w); w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {}; w.confirm = globalThis.confirm = () => true;
w.ResizeObserver = globalThis.ResizeObserver = class { observe(){} disconnect(){} }; w.HTMLCanvasElement.prototype.getContext = () => null;
const errs = []; w.addEventListener('error', e => errs.push(e.message)); let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x)); };
let share = null; Object.defineProperty(w.navigator, 'share', { value: async () => { if (share) throw share; }, configurable: true });
const M = {}, merge = (t, s) => { for (const [k, v] of Object.entries(s)) typeof v === 'number' ? t[k] = (t[k] || 0) + v : merge(t[k] = t[k] || {}, v); }, fb = []; let stored = { news: '3.15', yearSeen: '2099', palette: 'aurora', theme: 'dark', weekStyle: 'bars' };
const Store = { configured: true, onAuthChange(cb){ setTimeout(() => cb({ uid: 'u1', name: 'Ari' }), 0); }, async loadMembership(){ return 'H1'; },
  subscribe(h, cb){ setTimeout(() => cb({ household: { owner: 'u1', members: ['u1'], profiles: { u1: { name: 'Ari' } } }, sessions: [], exercises: [] }), 0); return () => {}; },
  async getSettings(){ return stored; }, async saveSettings(u, s){ stored = JSON.parse(JSON.stringify(s)); }, async getAbout(){ return null; }, async putSession(){}, async getUserMeta(){ return {}; },
  async bump(doc, c){ merge(M[doc] = M[doc] || {}, c); }, async sendFeedback(f){ fb.push(f); }, async lookupCode(){ return 'u9'; }, async getPerson(){ return { name: 'Vinur' }; }, async ensurePerson(){ return { name: 'Ari', code: 'ARI777' }; },
  subscribeSocial(u, cb){ setTimeout(() => cb({ incoming: [], outgoing: [], friendships: [] }), 0); return () => {}; }, subscribeChallenges(){ return () => {}; }, subscribeShared(){ return () => {}; } };
const { startApp } = await import('./gh/js/ui.js'), { renderDashboard } = await import('./gh/js/admin-view.js'), { I18N_EN } = await import('./gh/js/i18n.js');
const d = document, $ = s => d.querySelector(s), wait = (ms = 60) => new Promise(r => setTimeout(r, ms)), click = s => { const el = typeof s === 'string' ? $(s) : s; if (!el) throw new Error('vantar ' + s); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const act = async a => { const b = d.createElement('button'); b.dataset.act = a; $('#view').append(b); click(b); await wait(30); }, wake = async t => { shift = at(t); d.dispatchEvent(new w.Event('visibilitychange')); await wait(1750); }, title = () => $('#sheet').classList.contains('open') ? $('#sheetTitle').textContent : '', Q = 'Hvernig finnst þér þyngdarhjólið?';
try {
  startApp(Store); await wait(2700); const wk = M['week-2026-W53'], day = () => M['day-2026-12-28'] || {};
  ok('útlit virks notanda talið', wk && wk.look && wk.look.palette_aurora === 1 && wk.look.theme_dark === 1 && wk.look.weekStyle_bars === 1, M); ok('koma um vinahlekk talin', (day().arrivals || {}).friend_old === 1, day()); if (title()) click('#sheetClose'); await wait(50);
  await act('sharecode'); await act('invite'); ok('deilingar taldar', day().shares.friend === 1 && day().shares.partner === 1, day().shares); share = Object.assign(new Error('x'), { name: 'AbortError' }); await act('sharecode'); ok('hætt við deilingu telst ekki', day().shares.friend === 1, day().shares); share = null;
  await wake('2027-01-09T12:00:00'); ok('engin spurning án notkunar', title() !== Q, title()); const wk2 = Object.keys(M).filter(k => k.startsWith('week-')); ok('útlit aðeins talið einu sinni í viku', wk.look.palette_aurora === 1, wk2);
  localStorage.setItem('aefingabokin.whused.u1', '2026-12-25'); await wake('2027-01-10T12:00:00'); ok('ekki ef notkunin er eldri en tvær vikur', title() !== Q);
  localStorage.setItem('aefingabokin.whused.u1', '2027-01-07'); shift = at('2027-01-08T12:00:00'); await wake('2027-01-08T13:00:00'); ok('ekki fyrir 9. janúar', title() !== Q); await wake('2027-01-11T12:00:00'); ok('birtist hjá þeim sem hafa notað hjólið', title() === Q, title());
  ok('merkt sem séð', M.totals.poll.wheel_shown === 1); ok('ekki hægt að senda án svars', $('[data-act="pollsend"]').disabled); click('[data-act="pollpick"][data-v="good"]'); $('#polltext').value = 'Mætti vera hraðara'; click('[data-act="pollsend"]'); await wait(700);
  ok('svarið talið', M.totals.poll.wheel_good === 1, M.totals.poll); ok('textinn nafnlaus með ábendingum', fb.length === 1 && fb[0].text === 'Mætti vera hraðara' && !('uid' in fb[0]) && !('email' in fb[0]) && fb[0].type === 'other', fb); ok('geymt með stillingunum', stored.asked && stored.asked.includes('wheel'), stored.asked);
  click('[data-act="sheetclose"]'); await wait(50); await wake('2027-01-12T12:00:00'); ok('birtist aðeins einu sinni', title() !== Q && M.totals.poll.wheel_shown === 1);
  /* notkun hjólsins skráist */
  localStorage.removeItem('aefingabokin.whused.u1'); click('.tabs [data-tab="log"]'); await wait(); click('[data-newtype="lift"]'); await wait(80); click('#exlist [data-pickex="x_bekkpressa"]'); await wait(150); const dial = $('.whdial'); if (dial){ dial.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); dial.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); await wait(400); } ok('notkun hjólsins skráist á daginn', localStorage.getItem('aefingabokin.whused.u1') === '2027-01-12', [!!dial, localStorage.getItem('aefingabokin.whused.u1')]);
  /* stjórnborðið */
  const el = d.createElement('div'), docs = Object.entries(M).map(([id, v]) => ({ id, ...v })), dash = m => { renderDashboard(el, { totals: M.totals || {}, days: docs.filter(x => x.id.startsWith('day-')), weeks: docs.filter(x => x.id.startsWith('week-')), custom: {}, cohorts: {}, feedback: fb.map((f, i) => ({ id: 'f' + i, at: '2027-01-11T12:00:00Z', status: 'new', ...f })), ...m }, { range: 30 }); return el.textContent.replace(/\s+/g, ' '); }, t = dash({});
  ok('stjórnborð: þema, birta og vikurit', /Útlit í notkun/.test(t) && /Norðurljós/.test(t) && /Dökkt/.test(t) && /Súlurit/.test(t)); ok('stjórnborð: deilingar', /Appinu deilt/.test(t) && /Vinahlekkur/.test(t) && /Boð til maka/.test(t) && /Áttu þegar aðgang/.test(t)); ok('stjórnborð: svörin', /1 svar, spurningin birtist hjá 1/.test(t) && /Mætti vera hraðara/.test(t), t.slice(-900));
  const t0 = dash({ totals: { appearance: { palette_glacier: 4, theme_light: 2 } }, weeks: [], days: [], feedback: [] }); ok('stjórnborð: eldri tölur þar til nýjar koma', /frá upphafi/.test(t0) && /Jökull/.test(t0) && /Birtist frá 9\. janúar/.test(t0));
  ok('spurningin er til á ensku', [Q, 'Mjög gott', 'Gott', 'Í lagi', 'Vil frekar − og + takkana', 'Senda svar', 'Takk fyrir!'].every(k => I18N_EN[k]));
} catch (e){ bad++; console.log('FAIL', e.stack.slice(0, 500)); }
console.log(bad ? `${bad} FELLU` : 'allt stenst'); console.log('errors', errs); process.exit(0);
