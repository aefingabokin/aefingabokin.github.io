/* Mánuðurinn (js/manudur.js) og uppröðun spjalda á forsíðunni. Reikningarnir beint, viðmótið í jsdom á sýnishorninu. */
import fs from 'fs'; import { createRequire } from 'module'; import path from 'path';
const js = fs.existsSync('./app/js/manudur.js') ? './app/js/' : './js/';
const { monthData, monthHtml, monthPreview, MONTH_STYLES } = await import(path.resolve(js + 'manudur.js')), { normalize, DEFAULTS } = await import(path.resolve(js + 'settings.js'));
let n = 0, bad = 0; const ok = (h, v, x) => { n++; if (!v){ bad++; console.log('FAIL', h, x === undefined ? '' : JSON.stringify(x)); } };
const S = (...d) => d.map(date => ({ date, type: 'lift', min: 50, title: 'Lyftingar' })), H = { esc: s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), color: k => `var(--c-${k})`, title: 'Desember', label: x => `${x.date}: ${x.list.map(s => s.title).join(', ')}`, pid: 'u1', weeks: 3,
  unit: (k, u) => u, range: r => `${r.from}..${r.to}`, of: k => `af ${k}`, wd: [...'MÞMFFLS'], icons: { l: '<', r: '>' } };

/* ---- röð daga ---- */
let M = monthData([], 2026, 11, '2026-12-30'); ok('tómur mánuður', M.days === 0 && M.best === null && M.cur === 0 && M.n === 31 && M.past === 30 && !M.older);
M = monthData(S('2026-12-28', '2026-12-29', '2026-12-30'), 2026, 11, '2026-12-30'); ok('röð sem nær til dagsins í dag', M.cur === 3 && M.best.n === 3);
M = monthData(S('2026-12-28', '2026-12-29'), 2026, 11, '2026-12-30'); ok('dagurinn í dag rýfur ekki röðina', M.cur === 2);
M = monthData(S('2026-12-27', '2026-12-28'), 2026, 11, '2026-12-30'); ok('gærdagurinn sleppti úr: röðin er búin', M.cur === 0 && M.best.n === 2);
const ar = S('2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02');
M = monthData(ar, 2027, 0, '2027-01-02'); ok('röð yfir áramót talin í heild', M.cur === 6 && M.best.n === 6 && M.days === 2 && M.older, [M.cur, M.best]); ok('band nær inn í mánuðinn', M.D[0].prev && M.D[0].next && !M.D[1].next);
M = monthData(ar, 2026, 11, '2027-01-02'); ok('liðinn mánuður: engin röð í gangi', !M.now && M.cur === 0 && M.past === 31 && M.best.n === 6 && M.days === 4);
M = monthData(S('2026-12-01', '2026-12-02', '2026-12-10', '2026-12-11'), 2026, 11, '2026-12-30'); ok('jafn langar raðir: sú nýjasta', M.best.from === '2026-12-10');
M = monthData([...S('2026-12-05', '2026-12-05'), { date: '2026-12-05', type: 'run', min: 30 }], 2026, 11, '2026-12-30'); ok('margar æfingar á einum degi', M.days === 1 && M.sessions === 3 && M.D[4].min === 130);
M = monthData(S('2026-12-31'), 2026, 11, '2026-12-30'); ok('æfing skráð fram í tímann telst ekki í röð', M.cur === 0 && M.best === null && M.days === 1 && M.D[30].on);
M = monthData(S('2028-02-29'), 2028, 1, '2028-02-29'); ok('hlaupár', M.n === 29 && M.D[28].today && M.D[28].on); ok('fyrsti dagur vikunnar er mánudagur', monthData([], 2026, 5, '2026-06-01').lead === 0 && monthData([], 2026, 10, '2026-11-30').lead === 6);
/* Samanburður við einfalda talningu: 400 tilviljanakenndir mánuðir */
{ let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; let v = 0;
  for (let k = 0; k < 400; k++){ const y = 2024 + Math.floor(rnd() * 4), m = Math.floor(rnd() * 12), td = new Date(y, m, 1 + Math.floor(rnd() * 28)), has = new Set(), p = .2 + rnd() * .75;
    for (let i = -45; i <= 0; i++) if (rnd() < p) has.add(iso(new Date(td.getFullYear(), td.getMonth(), td.getDate() + i)));
    const q = monthData([...has].map(date => ({ date, type: 'run', min: 30 })), y, m, iso(td)); let c = 0, d = new Date(td); if (!has.has(iso(d))) d.setDate(d.getDate() - 1); while (has.has(iso(d))){ c++; d.setDate(d.getDate() - 1); }
    let mx = 0; for (let i = 1; i <= q.n; i++){ let a = 0, e = new Date(y, m, i); if (!has.has(iso(e))) continue; while (has.has(iso(new Date(e.getFullYear(), e.getMonth(), e.getDate() - 1)))) e.setDate(e.getDate() - 1); while (has.has(iso(e))){ a++; e.setDate(e.getDate() + 1); } mx = Math.max(mx, a); }
    if (q.cur !== c || (q.best ? q.best.n : 0) !== mx) v++; } ok('raðir stemma við einfalda talningu', v === 0, v); }

/* ---- teikningin ---- */
ok('fjögur útlit', MONTH_STYLES.map(x => x[0]).join() === 'calendar,pulse,ring,count');
for (const [st] of MONTH_STYLES){
  const full = monthHtml(monthData(ar, 2026, 11, '2026-12-31'), st, H); ok(st + ': einn smellur á hvern æfingadag', ['28', '29', '30', '31'].every(d => full.includes(`data-wday="u1|2026-12-${d}"`))); ok(st + ': engin undefined eða NaN', !/undefined|NaN|null/.test(full), full.match(/.{30}(undefined|NaN|null).{20}/));
  const none = monthHtml(monthData([], 2027, 0, '2027-01-01'), st, { ...H, weeks: 0 }); ok(st + ': tómur mánuður', /Fyrsti punkturinn/.test(none) && !/undefined|NaN|null/.test(none)); ok(st + ': ekki flett út fyrir gögnin', (none.match(/disabled/g) || []).length === 2);
  ok(st + ': texti er varinn', !/<img/.test(monthHtml(monthData([{ date: '2026-12-30', type: 'lift', min: 1, title: '<img src=x>' }], 2026, 11, '2026-12-30'), st, { ...H, title: '<img src=y>', pid: '"><img>' }))); ok(st + ': smámynd', /<svg/.test(monthPreview(st, ['a', 'b', 'c'])));
}
ok('dagatal: 31 dagur', (monthHtml(monthData(ar, 2026, 11, '2026-12-31'), 'calendar', H).match(/<em/g) || []).length === 31);
ok('óþekkt útlit verður dagatal', /mo-cal/.test(monthHtml(monthData([], 2026, 11, '2026-12-31'), 'x', H)));

/* ---- stillingar ---- */
ok('ný stilling', normalize({}).monthStyle === 'calendar' && normalize({ monthStyle: 'ring' }).monthStyle === 'ring' && normalize({ monthStyle: '<b>' }).monthStyle === 'calendar');
ok('eldri röð heldur sér, ný spjöld á eftir vikunni', normalize({ homeCards: ['prs', 'week', 'stats', 'goals', 'summary', 'muscles', 'kudos', 'recent'] }).homeCards.join() === 'prs,week,food,month,stats,goals,summary,muscles,kudos,recent', normalize({ homeCards: ['prs', 'week', 'stats', 'goals', 'summary', 'muscles', 'kudos', 'recent'] }).homeCards);
ok('sjálfgefna eldri röðin', normalize({ homeCards: ['week', 'summary', 'goals', 'stats', 'muscles', 'kudos', 'recent', 'prs'] }).homeCards.join() === DEFAULTS.homeCards.join()); ok('vistuð röð breytist ekki', normalize({ homeCards: DEFAULTS.homeCards.slice().reverse() }).homeCards.join() === DEFAULTS.homeCards.slice().reverse().join());

/* ---- viðmótið ---- */
const { JSDOM } = createRequire(import.meta.url)('jsdom');
const html = fs.readFileSync('./dev/out/aefingabokin-synishorn.html', 'utf8').replace(/<link[^>]*fonts[^>]*>/g, '').replace('<script type="module">', '<script>');
const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://x.test/', pretendToBeVisual: true, beforeParse(w){ w.scrollTo = () => {}; w.confirm = () => true; w.Element.prototype.scrollIntoView = () => {}; } });
const w = dom.window, d = w.document, errs = []; w.addEventListener('error', e => errs.push(e.message)); const wait = ms => new Promise(r => setTimeout(r, ms)), $ = s => d.querySelector(s), saved = () => JSON.parse(w.localStorage.getItem('aefingabokin.settings')), act = a => $(`[data-act="${a}"]`).click();
await wait(3200); if ($('.yr')) d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); if ($('#sheet.open')) $('#sheetClose').click(); await wait(200);
ok('spjaldið er á forsíðunni', !!$('.hp-month .mos-calendar')); ok('næsti mánuður er læstur', $('[data-act="mnext"]').disabled); const t0 = $('.mo .week-head b').textContent;
act('mprev'); await wait(50); ok('fyrri mánuður', $('.mo .week-head b').textContent !== t0 && !$('[data-act="mnext"]').disabled && $('#view').classList.contains('mop')); act('mnext'); await wait(50); ok('og til baka', $('.mo .week-head b').textContent === t0);
{ const b = [...d.querySelectorAll('.mo-d:not(.on)')].find(x => x.dataset.wday); if (b){ b.click(); await wait(50); ok('hvíldardagur opnar daginn', $('#sheet').classList.contains('open') && /Engin æfing skráð þennan dag/.test($('#sheetBody').textContent)); $('#sheetClose').click(); } }
{ const u = d.querySelectorAll('#who button')[1]; if (u){ u.click(); await wait(50); ok('makinn: nafnið í fyrirsögn og hans dagar', / hjá /.test($('.mo .week-head b').textContent) && [...d.querySelectorAll('.mo [data-wday]')].every(x => x.dataset.wday.startsWith(u.dataset.pid + '|'))); d.querySelectorAll('#who button')[0].click(); await wait(50); } }
act('homeedit'); await wait(50); const rows = () => [...d.querySelectorAll('#sheet .orow')], ids = () => rows().map(r => r.dataset.hc).join();
ok('glugginn sýnir öll spjöldin', rows().length === 9 && !ids().includes('food'), ids()); ok('rofi og handfang á hverri röð', rows().every(r => r.querySelector('.handle') && r.querySelector('.switch')));
rows()[1].querySelector('.handle').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); ok('örvatakki færir spjald', ids().startsWith('week,summary,month,')); ok('röðin vistast og næringin heldur sínu sæti', saved().homeCards.join() === 'week,food,summary,month,goals,stats,muscles,kudos,recent,prs', saved().homeCards);
{ const s = $('#sheet [data-homecard="month"]'); s.checked = false; s.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(50); ok('falið af forsíðunni um leið', !$('.hp-month') && saved().homeHidden.includes('month') && s.closest('.orow').classList.contains('off')); }
act('cardstyle'); await wait(100); ok('hvert auðkenni er til einu sinni', (x => x.length === new Set(x).size)([...d.querySelectorAll('[id]')].map(x => x.id))); ok('„Breyta útliti spjalda“ opnar stillingar', d.body.dataset.tab === 'settings' && !$('#sheet').classList.contains('open') && /falið núna/.test($('.mo-off').textContent));
$('[data-set="monthStyle"][data-val="ring"]').click(); await wait(50); ok('útlit valið', saved().monthStyle === 'ring' && $('[data-set="monthStyle"][data-val="ring"]').getAttribute('aria-pressed') === 'true');
{ const s = $('#homeorder [data-homecard="month"]'); s.checked = true; s.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(50); act('setback'); await wait(50); ok('aftur á forsíðuna í nýja útlitinu', !!$('.hp-month .mos-ring')); }
$('#settingsBtn').click(); await wait(50); $('[data-set="lang"][data-val="en"]').click(); await wait(100); act('setback'); await wait(150);
{ const t = $('.mo').textContent; ok('enska', !/[áðéíóúýþæö]/i.test(t.replace(/Þ/g, '')) && /in a row|longest streak/.test(t), t.replace(/\s+/g, ' ')); ok('enskir vikudagar og hnappur', $('.hedit').textContent.trim() === 'Arrange cards'); }
ok('engar villur', !errs.length, errs);
console.log(bad ? `BAD: ${bad} af ${n}` : `ALL OK ${n} atriði`); console.log('errors', JSON.stringify(errs)); process.exit(bad ? 1 : 0);
