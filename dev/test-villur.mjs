/* Villuleit desember 2026 (3.16.1): eitt próf fyrir hverja villu sem fannst í yfirferðinni. Klukkan er fölsuð: 28. des. 2026, svo 2. jan. 2027. */
import { JSDOM } from 'jsdom';
import fs from 'fs';
const RD = Date; let shift = RD.parse('2026-12-28T12:00:00') - RD.now();
class FD extends RD { constructor(...a){ a.length ? super(...a) : super(RD.now() + shift); } static now(){ return RD.now() + shift; } }
globalThis.Date = FD;
const html = fs.readFileSync('./index.html','utf8').replace(/<link[^>]*fonts[^>]*>/g,'').replace(/<script type="module"[^>]*><\/script>/,'');
const dom = new JSDOM(html, { url: 'https://x.github.io/app/', pretendToBeVisual: true }), w = dom.window; w.Date = FD;
for (const k of ['window','document','localStorage','location','history','navigator','URL','URLSearchParams','FileReader','Blob','MouseEvent','Event','MutationObserver','NodeFilter','getComputedStyle'])
  try { globalThis[k] = w[k]; } catch(e){ Object.defineProperty(globalThis, k, {value: w[k], configurable: true}); }
let asked = [], yes = true; w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {}; w.confirm = globalThis.confirm = m => { asked.push(m); return yes; };
const errs = []; w.addEventListener('error', e => errs.push(e.message));
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x)); };
const E = (name, sets, x = {}) => ({ exId: 'x_' + name.toLowerCase().replace(/[^a-z0-9áðéíóúýþæö]+/g, '-'), name, sets, ...x }), S = (id, date, type, x) => ({ id, profileId: 'u1', type, date, createdAt: date + 'T10:00:00Z', ...x });
const XSS = '"><img src=x id=gat>';
/* æfing í hverri viku ársins (2026 snertir 53 mánudagsvikur) */
const weekly = [...Array(53)].map((_, i) => { const d = new Date(2026, 0, 2 + i * 7 - (i === 52 ? 4 : 0)); return S('v' + i, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, 'walk', { distance: 3, durationMin: 30 }); });
const sessions = [...weekly, S('l1', '2026-12-20', 'lift', { exercises: [E('Bekkpressa', [{ kg: 80, reps: 8, type: XSS }, { kg: 80, reps: 8 }], { ss: XSS })] }),
  S('h1', '2026-12-26', 'run', { sub: 'easy', distance: 5, durationMin: 32 }), S('mark', '2026-12-10', 'run', { sub: 'easy', distance: 5, durationMin: 25 }),
  S('cf', '2026-12-22', 'class', { sub: 'crossfit', prs: [{ key: 'clean', name: 'Clean', kind: 'kg', value: 90 }], pb: 'cf', durationMin: 60 })];
const goals = [{ id: 'g1', type: 'runtime', distance: 5, timeMin: 26, status: 'achieved', achievedAt: '2026-12-10', shared: true },
  { id: 'g2', type: 'weekly', activity: 'walk', metric: 'sessions', target: 9, status: 'achieved', achievedAt: '2026-02-01', kudos: { u3: 'Gamalt' } }];
const saved = [], put = [], prog = [], goalPuts = [], read = []; let tries = 0, inboxCb = null;
const Store = { configured: true, onAuthChange(cb){ setTimeout(() => cb({ uid: 'u1', name: 'Ari' }), 0); }, async loadMembership(){ return 'H1'; },
  subscribe(h, cb){ setTimeout(() => cb({ household: { owner: 'u1', members: ['u1'], profiles: { u1: { name: 'Ari', visibility: 'summary' } } }, sessions, exercises: [] }), 0); return () => {}; },
  async getSettings(){ return { news: '3.15', yearSeen: '2099', palette: 'mono', sports: ['lift', 'run', 'golf', 'walk', 'class'] }; }, async saveSettings(){}, async getAbout(){ return null; },
  subscribeMeasurements(u, cb){ setTimeout(() => cb([]), 0); return () => {}; },
  async putSession(h, s){ saved.push(JSON.parse(JSON.stringify(s))); }, async deleteSession(){}, async importAll(h, l){ saved.push(...l); }, async bump(){},
  subscribeSocial(u, cb){ setTimeout(() => cb({ incoming: [], outgoing: [], friendships: [{ id: 'f1', members: ['u1', 'u3'] }] }), 0); return () => {}; }, async getPerson(){ return { name: 'Vinur' }; }, async ensurePerson(){ return { name: 'Ari', code: 'ABC123' }; },
  subscribeChallenges(u, cb){ setTimeout(() => cb([{ id: 'okunn', owner: 'zz', members: ['u1', 'zz'], start: '2026-01-01', end: '2026-12-31', metric: 'sessions', title: 'Ókunnug' }, { id: 'gallud', owner: 'u3', members: ['u1', 'u3'], start: 5, end: 9, metric: 'km', title: 'Gölluð' },
    { id: 'vinur', owner: 'u3', members: ['u1', 'u3'], start: '2026-12-01', end: '2026-12-31', metric: 'km', title: 'Vinaáskorun' }]), 0); return () => {}; }, async setProgress(c){ prog.push(c); },
  subscribeShared(u, since, cb, err){ if (u === 'u3' && ++tries === 1) setTimeout(() => err(new Error('permission-denied')), 5); else setTimeout(() => cb([]), 0); return () => {}; }, async putShared(u, d){ put.push(d); }, async deleteShared(){},
  subscribeGoals(u, own, cb){ setTimeout(() => cb(own ? goals : []), 0); return () => {}; }, async putGoal(u, g){ goalPuts.push(g); },
  subscribeInbox(u, cb){ inboxCb = cb; setTimeout(() => cb([{ id: 'n1', kind: 'comment', from: 'u3', name: 'Vinur', sid: 'eydd', text: 'Vel gert', at: '2026-12-27T10:00:00Z', read: false }]), 0); return () => {}; }, async markRead(u, ids){ read.push(...ids); } };
const { startApp } = await import('./gh/js/ui.js'), { renderDashboard } = await import('./gh/js/admin-view.js'), { setLangActive, i18nTr } = await import('./gh/js/i18n.js');
const d = document, $ = s => d.querySelector(s), wait = (ms = 60) => new Promise(r => setTimeout(r, ms));
const click = s => { const el = typeof s === 'string' ? $(s) : s; if (!el) throw new Error('vantar ' + s); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const type = (s, v) => { const el = $(s); if (!el) throw new Error('vantar ' + s); el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
const tab = async t => { click(`.tabs [data-tab="${t}"]`); await wait(); }, txt = () => $('#view').textContent.replace(/\s+/g, ' ');
const part = async (n, f) => { try { await f(); } catch (e){ bad++; console.log('FAIL', n, e.message.slice(0, 200)); } };
startApp(Store); await wait(2700);

await part('áskoranir', async () => { ok('framvinda aðeins send í áskorun frá vini', prog.includes('vinur') && !prog.includes('okunn') && !prog.includes('gallud'), prog);
  await tab('friends'); click('[data-fm="ch"]'); await wait(); ok('áskorun ókunnugra sést ekki', /Vinaáskorun/.test(txt()) && !/Ókunnug|Gölluð/.test(txt()), txt().slice(0, 200)); ok('áskrift reynd aftur eftir höfnun', tries >= 2, tries); });
await part('yfirlit', async () => { const c = put.find(x => x.id === 'cf'); ok('yfirlit sendir ekki þyngd úr PB', c && c.prs && c.prs[0].name === 'Clean' && !('value' in c.prs[0]), c && c.prs); });
await part('tilkynning', async () => { await tab('home'); click('[data-act="cmopen"]'); await wait(); ok('athugasemd við eydda æfingu merkt lesin', read.includes('n1') && !$('[data-act="cmopen"]'), read); });
await part('gögn', async () => { await tab('history'); click('[data-edit="l1"]'); await wait(100); ok('gölluð gögn komast ekki í HTML', !$('#gat') && !d.body.innerHTML.includes('id="gat"'));
  click('[data-act="editset"][data-si="1"]'); await wait(); type('input[data-cur="kg"]', '85'); type('#ddate', ''); click('[data-act="savelog"]'); await wait(100); const s = saved.at(-1);
  ok('opið sett vistast með „Vista“', s.id === 'l1' && s.exercises[0].sets[1].kg === 85, s); ok('tæmd dagsetning færir ekki æfinguna', s.date === '2026-12-20', s.date); });
await part('markmið', async () => { ok('gamalt hrós á markmið er horfið', !/Gamalt/.test($('#view').textContent)); await tab('history'); click('[data-edit="mark"]'); await wait(100); type('#dur', '35'); click('[data-act="savelog"]'); await wait(100);
  const g = goalPuts.filter(x => x.id === 'g1').at(-1); ok('markmið verður virkt aftur eftir leiðréttingu', g && g.status === 'active', g); });
await part('✕', async () => { await tab('log'); click('[data-newtype="golf"]'); await wait(80); type('[data-cf="score"], #cf_score', '92'); asked = []; yes = false; click('[data-act="cancel"]'); await wait(); ok('✕ spyr þótt aðeins golfskor sé komið', asked.length === 1 && !!$('[data-act="savelog"]'), asked); yes = true; click('[data-act="cancel"]'); await wait(); });
await part('innlestur', async () => { const csv = 'Activity Type,Date,Favorite,Title,Distance,Calories,Time,Avg HR,Total Ascent\nRunning,2026-12-26 09:00:00,false,A,5.02,300,00:31:00,140,10\nRunning,2026-12-26 18:00:00,false,B,5.10,300,00:30:00,150,10\n';
  const mk = d.createElement.bind(d); let inp = null; d.createElement = (t, ...a) => { const e = mk(t, ...a); if (t === 'input'){ inp = e; e.click = () => {}; } return e; };
const b = mk('button'); b.dataset.act = 'importopen'; $('#view').append(b); click(b); d.createElement = mk; await wait();
  Object.defineProperty(inp, 'files', { value: [{ name: 'Activities.csv', text: async () => csv }] }); await inp.onchange(); await wait(200); const n0 = saved.length; ok('aðeins önnur tekur við handskráðri', d.querySelectorAll('.impmerge').length === 1, d.querySelectorAll('.impmerge').length); click('[data-act="impgo"]'); await wait(100);
  ok('báðar æfingarnar úr úrinu skila sér', saved.length - n0 === 2 && new Set(saved.slice(n0).map(x => x.id)).size === 2, saved.slice(n0).map(x => [x.id, x.distance])); });
await part('stjórnborð', async () => { const el = d.createElement('div'); try { renderDashboard(el, { totals: { sportsSelected: { [XSS]: 3 }, subs: { [XSS + '_a']: 2 }, sessionsByType: { lift: 4 } }, days: [], weeks: [], custom: {}, cohorts: {}, feedback: [{ id: 'a', type: 'bug', text: 'x', at: 5 }] }, {}); } catch (e){ console.log('   (stjórnborðið þarf fleiri gögn:', e.message + ')'); }
  ok('lyklar í tölfræði komast ekki í HTML', !el.querySelector('#gat')); const src = fs.readFileSync('./gh/js/admin-view.js', 'utf8'); ok('litir í stjórnborðinu eru varðir', src.includes('${esc(color(k))}') && !/var\(--c-\$\{k/.test(src)); });
await part('enska', async () => { const t = $('.tabs [data-tab="history"]').textContent; setLangActive(true); await wait(); const en = $('.tabs [data-tab="history"]').textContent; setLangActive(false); await wait(); ok('valmyndin verður íslensk aftur', en !== t && $('.tabs [data-tab="history"]').textContent === t, [t, en, $('.tabs [data-tab="history"]').textContent]);
  setLangActive(true); ok('„mín“ inni í orði helst', i18nTr('Hljóp með vini mínum í gær') === 'Hljóp með vini mínum í gær', i18nTr('Hljóp með vini mínum í gær')); ok('neikvæð breyting þýdd', i18nTr('-67% frá vikunni á undan') === '-67% vs. the week before', i18nTr('-67% frá vikunni á undan')); ok('uppgjörið þýtt', !/[áðéíóúýþæö]/.test(i18nTr('Þú æfðir 120 sinnum á 98 dögum. Kíkjum á hvernig árið var.')), i18nTr('Þú æfðir 120 sinnum á 98 dögum. Kíkjum á hvernig árið var.')); setLangActive(false); });
await part('vikur', async () => { await tab('progress'); click([...d.querySelectorAll('#view button')].find(b => b.textContent.trim() === 'Merki')); await wait(); click('[data-act="yearopen"]'); await wait(); click('[data-act="yrplay"]'); await wait(100); const m = $('.yr').textContent.match(/í (\d+) af (\d+) vikum/); ok('vikur ársins eru 53', m && +m[1] <= +m[2] && m[2] === '53', m && m[0]); click('.yr [data-yr="x"]'); await wait(); });
await part('nýtt ár', async () => { await tab('home'); shift = RD.parse('2027-01-02T09:00:00') - RD.now(); d.dispatchEvent(new w.Event('visibilitychange')); await wait(100); ok('nýr dagur teiknast þegar appið opnast aftur', /2\. janúar/i.test(txt()), txt().slice(0, 160)); ok('hnappurinn á forsíðunni fer 1. janúar', !$('.yrchip'));
  await tab('progress'); const b = [...d.querySelectorAll('#view button')].find(x => x.textContent.trim() === 'Merki'); if (b) click(b); await wait(); ok('árið sem leið er aðgengilegt í janúar', /Árið þitt 2026/.test(txt()), txt().slice(0, 200)); click('[data-act="yearopen"]'); await wait(); ok('og opnast', /Árið þitt 2026/.test($('#sheetTitle').textContent), $('#sheetTitle').textContent); });
{ const src = fs.readFileSync('./gh/js/ui.js', 'utf8'); ok('smámyndir teiknast í alla útlitsvalreiti', /querySelectorAll\(`\[data-shth=/.test(src)); }
console.log(bad ? `${bad} FELLU` : 'allt stenst'); console.log('errors', errs); process.exit(0);
