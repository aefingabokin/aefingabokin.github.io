/* =====================================================================
   Æfingabókin — viðmót (útgáfa 0.3, Firebase)
   startApp(Store) tekur við gagnalaginu úr store.js.
   ===================================================================== */
import { readImportFile } from './importers.js';
import { POOLS } from './pools.js';
import { setLangActive, i18nTr } from './i18n.js';
import { GROUPS, COMBOS, GOALS, LEVELS, EXMETA, buildPlan, prescribe, alternatives, estMinutes, restTxt, ROLE_NAME, rxFor, KB_LIST, kbStep, kbNear } from './coach.js';
import { PALETTES, HOME_CARDS, OPTIONAL_TABS, SCHEMA, PLATE_KG, normalize, readLocal, writeLocal, applyAppearance, prefersDark } from './settings.js';
import { createKeypad, barHtml, plateColor, platesFor, plateText } from './keypad.js';
import { createWheel, wheelTour } from './wheel.js';
import { inApp, outsideUrl } from './vafri.js';
import { MONTH_STYLES, monthData, monthHtml, monthPreview } from './manudur.js';

export function startApp(Store){

/* ---------- Grunnföll ---------- */
const $ = (s, el = document) => el.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
/* Staðfestingargluggar vafrans fara ekki um þýðinguna á síðunni; þýddir hér þegar enska er valin */
const confirm = msg => window.confirm(i18nTr(msg));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(/\s/g,'').replace(',', '.')); return isFinite(n) ? n : null; };
/* Chrome (og þar með Android) hefur ekki íslenskt talnasnið og féll áður í enskt („1,000 m“, „97.5 kg“).
   Danskt snið er eins og það íslenska (1.000 og 97,5), svo það er notað þegar íslenska vantar. */
const numLocale = loc => { try { return Intl.NumberFormat.supportedLocalesOf(loc === 'is-IS' ? ['is-IS', 'da-DK', 'de-DE'] : [loc])[0] || loc; } catch(e){ return loc; } };
let NUM_LOCALE = numLocale('is-IS');
const nf = (n, d = 0) => { if (n == null || !isFinite(n)) return '–'; try { return new Intl.NumberFormat(NUM_LOCALE, {maximumFractionDigits: d}).format(n); } catch(e) { return String(Math.round(n * 10**d) / 10**d); } };
const fmtIn = v => (v == null || v === '') ? '' : String(v).replace('.', ',');
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseYmd = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const today = () => ymd(new Date());
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const weekStart = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const DAYS = ['sun','mán','þri','mið','fim','fös','lau'];
const DAYSFULL = ['Sunnudagur','Mánudagur','Þriðjudagur','Miðvikudagur','Fimmtudagur','Föstudagur','Laugardagur'];
const MON = ['jan.','feb.','mars','apr.','maí','júní','júlí','ágú.','sep.','okt.','nóv.','des.'];
const MONFULL = ['janúar','febrúar','mars','apríl','maí','júní','júlí','ágúst','september','október','nóvember','desember'];
/* Tungumál: dagar, mánuðir og tölusnið skipta um mál; annar texti er þýddur í i18n.js */
const LANG_DATA = { is: [DAYS.slice(), DAYSFULL.slice(), MON.slice(), MONFULL.slice(), 'is-IS'],
  en: [['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],
       ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], ['January','February','March','April','May','June','July','August','September','October','November','December'], 'en-GB'] };
let curLang = 'is';
function applyLang(l){
  l = l === 'en' ? 'en' : 'is'; if (l === curLang) return; curLang = l;
  const [d, df, m, mf, loc] = LANG_DATA[l];
  DAYS.splice(0, 7, ...d); DAYSFULL.splice(0, 7, ...df); MON.splice(0, 12, ...m); MONFULL.splice(0, 12, ...mf); NUM_LOCALE = numLocale(loc);
  document.documentElement.lang = l; setLangActive(l === 'en');
}
const langSwitch = () => `<button class="langsw" data-act="langtoggle" aria-label="${curLang === 'en' ? 'Skipta yfir á íslensku' : 'Switch to English'}">${curLang === 'en' ? 'Íslenska' : 'English'}</button>`;
const fmtDate = s => { const d = parseYmd(s); return `${DAYS[d.getDay()]} ${d.getDate()}. ${MON[d.getMonth()]}`; };
const fmtShort = s => { const d = parseYmd(s); return `${d.getDate()}/${d.getMonth()+1}`; };
const fmtClock = ms => { const t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t/3600), m = Math.floor((t%3600)/60), s = t%60; return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`; };
function parseDur(v){
  if (v == null || String(v).trim() === '') return null;
  const s = String(v).trim().replace(',', '.');
  if (s.includes(':')){ const p = s.split(':').map(x => parseFloat(x) || 0);
    if (p.length === 2) return p[0] + p[1]/60; if (p.length === 3) return p[0]*60 + p[1] + p[2]/60; return null; }
  const n = parseFloat(s); return isFinite(n) ? n : null;
}
const fmtDur = min => min == null ? '' : fmtClock(Math.round(min * 60) * 1000);
/* Tími í þremur reitum (klst, mín, sek). Reitirnir eru geymdir í draft.durParts ásamt durRaw sem þeir mynda,
   svo þeir lesist aftur óbreyttir; ef durRaw breytist annars staðar (Sama og síðast, innlestur) eru þeir reiknaðir upp á nýtt. */
function durSplit(raw){
  const min = parseDur(raw); if (!(min > 0)) return { h: '', m: '', s: '' };
  const t = Math.round(min * 60), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), sec = t % 60;
  return { h: h ? String(h) : '', m: h ? pad(m) : (m ? String(m) : (sec ? '0' : '')), s: sec ? pad(sec) : '' };
}
function durJoin(p){
  if (![p.h, p.m, p.s].some(v => String(v ?? '').trim() !== '')) return '';
  const n = v => Math.max(0, parseFloat(String(v ?? '').replace(',', '.')) || 0);
  return fmtClock(Math.round(n(p.h) * 3600 + n(p.m) * 60 + n(p.s)) * 1000);
}
const durParts = () => draft.durParts && draft.durParts.raw === (draft.durRaw ?? '') ? draft.durParts : durSplit(draft.durRaw);
const LS = {
  get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
  set(k, v){ try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch(e){} }
};

/* ---------- Tegundir og æfingasafn ---------- */
/* ---------- Íþróttir ----------
   Hver íþrótt skilgreinir hvaða reitir eiga við hana. Undirtegundir (subs) geta haft sína eigin reiti, einingu og hraðamælingu.
   Reitir: distance, dur, hr, elev, runs, intensity, result, course, score, points, balls, grade, rounds, title
   Hraði (pace): km = mín/km, swim = mín/100 m, speed = km/klst, 500 = mín/500 m */
const TYPES = {
  lift:   { name: 'Lyftingar', hint: 'Eitt sett í einu', unit: null },
  run:    { name: 'Hlaup', hint: 'Vegalengd, tími og púls', unit: 'km', fields: ['distance', 'dur', 'hr'], pace: 'km' },
  walk:   { name: 'Ganga', hint: 'Göngutúr í hverfinu', unit: 'km', fields: ['distance', 'dur'], pace: 'km' },
  hike:   { name: 'Fjallganga', hint: 'Vegalengd, tími og hækkun', unit: 'km', fields: ['title', 'distance', 'dur', 'elev', 'hr'], pace: 'km',
            titleLabel: 'Fjall eða leið', titlePh: 't.d. Esjan að Steini' },
  swim:   { name: 'Sund', hint: 'Laug, metrar, gufa og pottar', unit: 'm', fields: ['pool', 'distance', 'dur'], pace: 'swim' },
  bike:   { name: 'Hjól', hint: 'Götuhjól, fjallahjól eða innanhúss', unit: 'km', fields: ['distance', 'dur', 'elev', 'hr'], pace: 'speed' },
  ski:    { name: 'Skíði', hint: 'Göngu-, svig- eða fjallaskíði', unit: 'km', subs: {
            xc:      { name: 'Gönguskíði', fields: ['distance', 'dur', 'hr'], pace: 'km' },
            alpine:  { name: 'Svigskíði', fields: ['dur', 'runs'] },
            touring: { name: 'Fjallaskíði', fields: ['distance', 'dur', 'elev'], pace: 'km' } } },
  class:  { name: 'Hóptími', hint: 'Spinning, CrossFit, HIIT og fleira', subs: {
            spin: 'Spinning', crossfit: { name: 'CrossFit', fields: ['box', 'wodline', 'pbs', 'dur', 'intensity', 'hr'] }, hiit: 'HIIT', pump: 'Body Pump', circuit: 'Hringþjálfun', zumba: 'Zumba', boxfit: 'Boxfit' },
            fields: ['dur', 'intensity', 'hr'], customSub: 'Annar tími' },
  yoga:   { name: 'Jóga og teygjur', hint: 'Jóga, teygjur og liðleiki', subs: { yoga: 'Jóga', hot: 'Heitt jóga', stretch: 'Teygjur', mobility: 'Liðleiki' },
            fields: ['dur'] },
  pilates: { name: 'Pilates', hint: 'Á dýnu eða í reformer', subs: { pilates: 'Pilates', mat: 'Pilates á dýnu', reformer: 'Reformer pilates' }, fields: ['dur', 'intensity', 'hr'] },
  ball:   { name: 'Boltaíþróttir', hint: 'Fótbolti, körfubolti og fleira', subs: { football: 'Fótbolti', basketball: 'Körfubolti', handball: 'Handbolti', volleyball: 'Blak' },
            fields: ['dur', 'intensity', 'result'] },
  racket: { name: 'Spaðaíþróttir', hint: 'Padel, tennis, badminton', subs: { padel: 'Padel', tennis: 'Tennis', badminton: 'Badminton', squash: 'Squash', tabletennis: 'Borðtennis' },
            fields: ['dur', 'intensity', 'result'] },
  golf:   { name: 'Golf', hint: '9 eða 18 holur, eða æfingasvæðið', subs: {
            h9:    { name: '9 holur', fields: ['course', 'par', 'score', 'points', 'dur', 'distance'], pace: null },
            h18:   { name: '18 holur', fields: ['course', 'par', 'score', 'points', 'dur', 'distance'], pace: null },
            range: { name: 'Driving range', fields: ['balls', 'longest', 'dur'] },
            short: { name: 'Stutta spilið', fields: ['dur'] } }, unit: 'km' },
  row:    { name: 'Róður', hint: 'Róðravél eða kajak', subs: {
            erg:   { name: 'Róðravél', fields: ['distance', 'dur', 'hr'], unit: 'm', pace: '500' },
            kayak: { name: 'Kajak', fields: ['distance', 'dur'], unit: 'km', pace: 'km' } } },
  climb:  { name: 'Klifur', hint: 'Grjótglíma eða línuklifur', subs: { boulder: 'Grjótglíma', rope: 'Línuklifur' }, fields: ['dur', 'grade'] },
  combat: { name: 'Bardagaíþróttir', hint: 'Box, kickbox, BJJ, júdó…', subs: { box: 'Box', kickbox: 'Kickbox', bjj: 'BJJ', judo: 'Júdó', karate: 'Karate', mma: 'MMA' },
            fields: ['dur', 'rounds', 'intensity'] },
  dance:  { name: 'Dans', hint: 'Tími og álag', fields: ['dur', 'intensity'] },
  other:  { name: 'Annað', hint: 'Allt sem passar ekki annars staðar', unit: 'km', fields: ['title', 'distance', 'dur'], pace: null, titleLabel: 'Hvað var gert?', titlePh: 't.d. skautar eða sjósund' }
};
const GOOGLE_G = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
const CHECKC = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M7.8 12.3l2.9 2.9 5.6-6.1"/></svg>';
const CHECK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
const PENCIL = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M14 6l4 4"/></svg>';
const GRIP = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg>';
const MAIL = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/></svg>';
/* Íslensk villuboð fyrir innskráningu */
function authErrorText(e){
  const c = String((e && e.code) || '');
  if (/popup-closed|cancelled-popup|user-cancelled/.test(c)) return '';
  const map = {
    'auth/email-already-in-use': 'Þetta netfang er þegar skráð. Prófaðu að skrá þig inn eða notaðu „Gleymt lykilorð?“.',
    'auth/invalid-email': 'Netfangið lítur ekki út fyrir að vera rétt.',
    'auth/weak-password': 'Lykilorðið er of veikt. Notaðu minnst 8 stafi.',
    'auth/missing-password': 'Sláðu inn lykilorð.',
    'auth/user-not-found': 'Netfang eða lykilorð er rangt.',
    'auth/wrong-password': 'Netfang eða lykilorð er rangt.',
    'auth/invalid-credential': 'Netfang eða lykilorð er rangt.',
    'auth/invalid-login-credentials': 'Netfang eða lykilorð er rangt.',
    'auth/too-many-requests': 'Of margar tilraunir. Bíddu aðeins og reyndu aftur, eða veldu „Gleymt lykilorð?“.',
    'auth/network-request-failed': 'Ekkert netsamband. Athugaðu tenginguna og reyndu aftur.',
    'auth/popup-blocked': 'Vafrinn lokaði á innskráningargluggann. Leyfðu sprettiglugga og reyndu aftur.',
    'auth/account-exists-with-different-credential': 'Þetta netfang er þegar tengt annarri innskráningarleið. Prófaðu hina leiðina.',
    'auth/unauthorized-domain': 'Þetta lén hefur ekki verið leyft í Firebase. Sjá skref 6 í README.',
    'auth/operation-not-allowed': 'Þessi innskráningarleið er ekki virk í Firebase. Sjá README.'
  };
  return map[c] || 'Það tókst ekki. Reyndu aftur.';
}
/* Tákn íþrótta (einfaldar línuteikningar, 24×24) */
const SPORT_ICONS = {
  lift:   '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  run:    '<circle cx="14.5" cy="4.5" r="1.8"/><path d="M6 12.5l3.5-3.5h4l2.5 3.5 3 1M13.5 9l-1.8 6.5 3.3 2.5V22M11.7 15.5L9 21.5"/>',
  walk:   '<circle cx="12" cy="4.2" r="1.8"/><path d="M12 8v6.5l-3 7M12 14.5l3 7M8 12.5l4-4 4 3.5"/>',
  hike:   '<path d="M2.5 20.5l6.5-11 4 6.5 2.5-3.5 6 8z"/><path d="M9 9.5l1.6 2.7"/>',
  swim:   '<circle cx="16" cy="6" r="1.8"/><path d="M5 12.5l4.5-4.5 4 2.5M2 17c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M2 21c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/>',
  bike:   '<circle cx="6" cy="16" r="3.8"/><circle cx="18" cy="16" r="3.8"/><path d="M6 16l4-7.5h5.5L18 16M10 8.5l3 7.5M8.5 6h3"/>',
  ski:    '<path d="M12 2.5v19M3.8 7.3l16.4 9.4M20.2 7.3L3.8 16.7M9.5 4l2.5 2 2.5-2M9.5 20l2.5-2 2.5 2"/>',
  class:  '<path d="M13.5 2L4.5 13.5h7L10.5 22l9-11.5h-7z"/>',
  yoga:   '<circle cx="12" cy="4.5" r="1.8"/><path d="M12 8v5.5M5.5 11.5l6.5 2 6.5-2M4 20c3-.8 4.6-3.5 8-3.5s5 2.7 8 3.5"/>',
  pilates: '<circle cx="4.8" cy="10.2" r="1.8"/><path d="M7.2 13.2L12 18l8.5-9.5M9.6 15.6l6.4-3.6M3 21.5h18"/>',
  ball:   '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l4 2.9-1.5 4.6h-5L8 10.4zM12 3v4.5M16 10.4l4.5-1.4M14.5 15l2.8 4M9.5 15l-2.8 4M8 10.4L3.5 9"/>',
  racket: '<ellipse cx="14" cy="9" rx="6" ry="6.5" transform="rotate(35 14 9)"/><path d="M9.7 13.8L4 19.5M3 21.5l2.5-2.5M11 6.5l6 5M12.8 4.6l5.4 4.6"/>',
  golf:   '<path d="M8 21.5V3l9.5 4L8 11"/><path d="M4 21.5h9"/>',
  row:    '<path d="M4 20L18.5 5.5M15.5 2.5l6 6-2.2 2.2-6-6zM2.5 21.5l2.2-2.2"/><path d="M2 16c3 1.8 6 1.8 9 0"/>',
  climb:  '<rect x="6" y="2.5" width="12" height="19" rx="6"/><path d="M14 7v8"/>',
  combat: '<path d="M7 11V7.5a4.5 4.5 0 0 1 4.5-4.5h2A4.5 4.5 0 0 1 18 7.5V12a5 5 0 0 1-5 5H9.5A2.5 2.5 0 0 1 7 14.5V13h4.5"/><path d="M8.5 21h9v-4"/>',
  dance:  '<path d="M9 18V5.5l11-2.5v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  other:  '<path d="M12 3l2.6 5.8 6.4.6-4.8 4.3 1.4 6.3L12 16.8 6.4 20l1.4-6.3L3 9.4l6.4-.6z"/>'
};
const sportIcon = (type, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SPORT_ICONS[type] || SPORT_ICONS.other}</svg>`;
/* Stuttur merkimiði fyrir útgáfu D: högg í golfi, annars mínútur, annars vegalengd */
function cellLabel(list){
  if (list.length === 1){ const a = list[0];
    if (a.type === 'golf' && a.score) return `${a.score}`;
    if (a.durationMin) return `${Math.round(a.durationMin)}′`;
    if (a.distance){ const u = typeCfg(a.type, a.sub).unit; return u === 'm' ? `${nf(a.distance)}m` : `${nf(a.distance, 1)}k`; }
    return ''; }
  const m = list.reduce((v, a) => v + (a.durationMin || 0), 0);
  return m ? `${Math.round(m)}′` : `${list.length}×`;
}
/* Reitur í vikuriti: fjórar útfærslur (A–D) sem notandinn velur í Stillingum → Útlit */
function weekCell(list, isToday, who, day, pid){
  if (pid) return weekCellBase(list, isToday, who, day).replace(/^<div class="/, `<button type="button" data-wday="${esc(pid)}|${day}" class="wbtn `).replace(/<\/div>$/, '</button>');
  return weekCellBase(list, isToday, who, day);
}
/* Útlit vikurits: dots (sjálfgefið), bars, tiles og rings. Súluritið er teiknað í renderHome; annars staðar birtist það sem punktar. */
const weekStyleOf = () => ['dots', 'bars', 'tiles', 'rings'].includes(settings.weekStyle) ? settings.weekStyle : 'dots';
const cellStyleOf = () => weekStyleOf() === 'bars' ? 'dots' : weekStyleOf();
const sessSets = a => (a.exercises || []).reduce((n, e) => n + (e.sets || []).length, 0);
const minsOf = a => a.durationMin || (a.type === 'lift' ? Math.min(90, 15 + sessSets(a) * 3) + cardioMin(a) : kmOf(a) ? kmOf(a) * 6 : 30);
function weekCellBase(list, isToday, who, day){
  const st = cellStyleOf();
  const cls = `wc wc-${st}${isToday ? ' today' : ''}${list.length ? '' : ' none'}${list.length > 1 ? ' multi' : ''}`;
  const tip = `${who}, ${fmtDate(day)}${list.length ? ': ' + list.map(a => titleOf(a)).join(', ') : ''}`;
  if (!list.length) return `<div class="${cls}" title="${esc(tip)}"></div>`;
  const k = a => TYPES[a.type] ? a.type : 'other', items = list.slice(0, 2), more = list.length - items.length;
  const extra = more > 0 ? `<em>+${more}</em>` : '';
  if (st === 'dots') return `<div class="${cls}" title="${esc(tip)}">${items.map(a => `<span class="dot" style="--k:${tc(k(a))}">${sportIcon(k(a), list.length > 1 ? 13 : 16)}</span>`).join('')}${extra}</div>`;
  if (st === 'tiles') return `<div class="${cls}" title="${esc(tip)}">${items.map(a => `<span class="tl" style="--k:${tc(k(a))}">${sportIcon(k(a), list.length > 1 ? 12 : 15)}<b>${esc(cellLabel([a]))}</b></span>`).join('')}${extra}</div>`;
  /* rings: hringur sem fyllist upp í 60 mínútur, tveir hringir ef tvær æfingar */
  const R = [20, 12.5], C = r => 2 * Math.PI * r;
  const svg = `<svg viewBox="0 0 48 48" aria-hidden="true">${items.map((a, i) => { const r = R[i], L = C(r), f = Math.min(1, minsOf(a) / 60);
    return `<circle cx="24" cy="24" r="${r}" class="trk"/><circle cx="24" cy="24" r="${r}" class="arc" style="stroke:${tc(k(a))}" stroke-dasharray="${(L * f).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 24 24)"/>`; }).join('')}</svg>`;
  return `<div class="${cls}" title="${esc(tip)}">${svg}${list.length === 1 ? `<span class="ri" style="color:${tc(k(items[0]))}">${sportIcon(k(items[0]), 13)}</span>` : ''}${extra}</div>`;
}
/* Súlurit: ein súla á mann á dag, hæð eftir mínútum, lituð eftir íþróttum */
function weekBars(days, t){
  const per = days.map(d => state.profiles.map(p => state.sessions.filter(x => x.profileId === p.id && x.date === d)));
  const maxM = Math.max(60, ...per.flat().map(l => l.reduce((a, x) => a + minsOf(x), 0)));
  const H = 120, k = a => TYPES[a.type] ? a.type : 'other';
  return `<div class="wbars"><div></div>${days.map((d, di) => `<div class="wbcol ${d === t ? 'today' : ''}">${state.profiles.map((p, pi) => {
    const l = per[di][pi], tot = Math.round(l.reduce((a, x) => a + minsOf(x), 0));
    return `<button type="button" class="wbar" data-wday="${esc(p.id)}|${d}" aria-label="${esc(pname(p.id))}, ${fmtDate(d)}: ${l.length ? esc(l.map(x => titleOf(x)).join(', ')) : 'engin æfing'}">
      <span class="wbt">${tot ? `${tot}′` : ''}</span>
      <span class="wbb" style="height:${Math.max(6, Math.round(tot / maxM * H))}px">${l.slice().reverse().map(x => `<i style="flex:${Math.max(1, Math.round(minsOf(x)))};background:${tc(k(x))}"></i>`).join('')}</span>
      ${avatar(p.id, 18, pname(p.id))}</button>`; }).join('')}</div>`).join('')}</div>`;
}
const legendHtml = types => `<div class="legend">${types.map(k => `<span class="lg"><b style="color:${tc(k)}">${sportIcon(k, 14)}</b>${TYPES[k].name}</span>`).join('')}</div>`;
const INTENSITY = { light: 'Létt', mod: 'Miðlungs', hard: 'Erfitt' };
const subsOf = type => (TYPES[type] || {}).subs || null;
const subName = (type, sub) => { const s = subsOf(type); if (!s || !s[sub]) return null; return typeof s[sub] === 'string' ? s[sub] : s[sub].name; };
const firstSub = type => { const s = subsOf(type); return s ? Object.keys(s)[0] : null; };
function typeCfg(type, sub){
  const T = TYPES[type] || TYPES.other, s = (T.subs && sub && typeof T.subs[sub] === 'object') ? T.subs[sub] : {};
  return { name: T.name, fields: s.fields || T.fields || ['dur'], unit: s.unit || T.unit || 'km', pace: 'pace' in s ? s.pace : (T.pace || null) };
}
/* Km sem teljast í vegalengd vikunnar, stigatöflum og markmiðum */
function kmOf(s){
  if (!s || !s.distance) return 0;
  if (['run', 'walk', 'hike', 'bike'].includes(s.type)) return s.distance;
  if (s.type === 'ski' && s.sub !== 'alpine') return s.distance;
  if (s.type === 'row' && s.sub === 'kayak') return s.distance;
  return 0;
}
function titleOf(s){
  if (s.title && ['other', 'hike', 'class'].includes(s.type)) return s.title;
  if (s.type === 'swim' && !s.distance && (s.spa || []).length) return 'Pottaferð';
  const sn = subName(s.type, s.sub);
  if (s.type === 'golf') return sn ? `Golf, ${sn.toLowerCase()}` : 'Golf';
  if (isWod(s) && s.wod) return `CrossFit: ${s.wod}`;
  return sn || (TYPES[s.type] || TYPES.other).name;
}
/* Samantekt sem á við hverja íþrótt (sama fall fyrir eigin æfingar og yfirlit vina) */
function sessionParts(s){
  const cfg = typeCfg(s.type, s.sub), parts = [];
  if (s.type === 'golf'){
    if (s.score) parts.push(`${s.score} högg${s.par ? ` (${golfRel(s.score - s.par)})` : ''}`);
    if (s.points) parts.push(`${s.points} punktar`);
    if (s.balls) parts.push(`${s.balls} boltar`);
    if (s.longest) parts.push(`lengst ${nf(s.longest)} m`);
  }
  if (isWod(s) && wodResult(s)) parts.push(`${s.wodFormat === 'fortime' ? 'tími' : WOD_FORMATS[s.wodFormat] || ''} ${wodResult(s)} ${s.rx === 'scaled' ? 'Scaled' : 'Rx'}`.trim());
  if (s.distance) parts.push(`${nf(s.distance, cfg.unit === 'm' ? 0 : 2)} ${cfg.unit}`);
  if (s.durationMin) parts.push(fmtDur(s.durationMin));
  if ((s.prs || []).length) parts.push(`PB: ${s.prs.map(p => p.kind === 'kg' && p.value == null ? p.name : `${p.name} ${pbText(p)}`).join(', ')}`);
  if ((s.exercises || []).length && s.type !== 'lift') parts.push(`styrkur: ${s.exercises.map(e => e.name || exName(e.exId)).join(', ')}`);
  const p = paceText(s.type, s.distance, s.durationMin, s.sub); if (p) parts.push(`${p.v} ${p.l}`);
  if (s.elevation) parts.push(`hækkun ${nf(s.elevation)} m`);
  if (s.runs) parts.push(`${s.runs} ${plural(s.runs, 'ferð', 'ferðir')}`);
  if (s.rounds) parts.push(`${s.rounds} ${plural(s.rounds, 'lota', 'lotur')}`);
  if (s.grade) parts.push(`erfiðast ${s.grade}`);
  if (s.intensity && INTENSITY[s.intensity]) parts.push(INTENSITY[s.intensity].toLowerCase());
  if (s.result) parts.push(s.result);
  return parts;
}
const sportOn = k => settings.sports.includes(k);
/* Golf: árangur miðað við par, t.d. +18, á pari eða −2 */
const golfRel = r => r === 0 ? 'á pari' : r > 0 ? `+${r}` : `−${Math.abs(r)}`;
const pbPill = s => s && s.pb ? `<span class="pbpill">${s.pb === 'long' ? 'Lengsti bolti!' : s.pb === 'cf' ? 'PB!' : s.pb === 'wod' ? 'WOD-met!' : 'Met!'}</span>` : '';
const tc = t => `var(--c-${String(t).replace(/[^\w-]/g, '')})`;
/* Gufa og pottar. Hver ferð getur haft margar lotur, t.d. sauna, kalt, sauna, kalt. */
const SPA = {
  hot:      { name: 'Heiti potturinn', short: 'Heitur pottur', color: '#14A39A', def: '15' },
  steam:    { name: 'Gufa',            short: 'Gufa',          color: '#8DA2B8', def: '10' },
  sauna:    { name: 'Sauna',           short: 'Sauna',         color: '#C9772B', def: '12' },
  infrared: { name: 'Infrarauð sauna', short: 'Infrarauð',     color: '#C2410C', def: '20' },
  cold:     { name: 'Kaldi potturinn', short: 'Kalt',          color: '#3BA7E0', def: '2' }
};
const HEAT = ['steam', 'sauna', 'infrared'];
const spaTime = m => m == null ? '' : (Math.abs(m - Math.round(m)) > 0.01 ? `${fmtDur(m)} mín` : `${Math.round(m)} mín`);
/* Samtölur eftir tegund, í þeirri röð sem fyrst var farið í */
function spaTotals(list){
  const out = [];
  (list || []).forEach(x => { if (!SPA[x.kind] || !(x.min > 0)) return; let t = out.find(o => o.kind === x.kind);
    if (!t){ t = { kind: x.kind, min: 0, n: 0 }; out.push(t); } t.min = Math.round((t.min + x.min) * 100) / 100; t.n++; });
  return out;
}
/* Teygjur eftir æfingu (3.10): s.stretch = { min } (min null ef tíminn var ekki skráður). Birtast fremst með gufu og pottum. */
const STRETCH_C = 'var(--c-yoga)';
const stretchTxt = st => `Teygjur${st && st.min > 0 ? ` ${spaTime(st.min)}` : ''}`;
const spaPills = (totals, st) => { totals = (totals || []).filter(t => t && SPA[t.kind]); if (!totals.length && !st) return '';
  return `<div class="spa">${st ? `<span class="sp"><i style="background:${STRETCH_C}"></i>${stretchTxt(st)}</span>` : ''}${totals.map(t => `<span class="sp"><i style="background:${SPA[t.kind].color}"></i>${SPA[t.kind].short} ${spaTime(t.min)}${t.n > 1 ? ` <small>${t.n}×</small>` : ''}</span>`).join('')}</div>`; };
/* Þrektæki í lyftingaæfingu: upphitun á undan og niðurlag á eftir. Hluti af æfingunni, telst ekki sem sér æfing
   og ekki í sett, magn eða met. Vistað sem s.cardio = [{ when: 'pre' | 'post', machine, min, dist?, kcal? }]. */
const MACHINES = {
  bike:   { name: 'Þrekhjól',       color: 'var(--c-bike)',  unit: 'km', def: '10' },
  tread:  { name: 'Hlaupabretti',   color: 'var(--c-run)',   unit: 'km', def: '10' },
  stairs: { name: 'Stigavél',       color: 'var(--c-hike)',  unit: null, def: '10' },
  skierg: { name: 'Skíðavél',       color: 'var(--c-ski)',   unit: 'm',  def: '5' },
  row:    { name: 'Róðravél',       color: 'var(--c-swim)',  unit: 'm',  def: '5' },
  xtrain: { name: 'Skíðagöngutæki', color: 'var(--c-walk)',  unit: 'km', def: '10' },
  other:  { name: 'Annað tæki',     color: 'var(--c-other)', unit: null, def: '10' }
};
const CARDIO_WHEN = { pre: 'Upphitun', post: 'Niðurlag' };
const LONG_WARMUP = 20;   /* mín: lengri upphitun er líklega sér æfing */
const cardioMin = s => ((s && s.cardio) || []).reduce((a, x) => a + (x.min || 0), 0);
const cardioTxt = x => `${(MACHINES[x.machine] || MACHINES.other).name} ${spaTime(x.min)}`;
const cardioPills = list => (list && list.length) ? `<div class="spa">${list.filter(x => MACHINES[x.machine] && x.min > 0).map(x => { const u = MACHINES[x.machine].unit;
  return `<span class="sp"><i style="background:${MACHINES[x.machine].color}"></i>${CARDIO_WHEN[x.when] || CARDIO_WHEN.pre}: ${cardioTxt(x)}${x.dist && u ? ` <small>${nf(x.dist, u === 'm' ? 0 : 1)} ${u}</small>` : ''}${x.kcal ? ` <small>${nf(x.kcal)} kcal</small>` : ''}</span>`; }).join('')}</div>` : '';
/* Álag hlaups */
const EFFORT = { easy: {name: 'Rólegt', c: 'var(--c-walk)'}, mod: {name: 'Miðlungs', c: 'var(--c-bike)'}, hard: {name: 'Hratt', c: 'var(--c-run)'} };
const effPill = lvl => EFFORT[lvl] ? `<span class="eff" style="--ec:${EFFORT[lvl].c}">${EFFORT[lvl].name}</span>` : '';
const effortOf = s => (s && s.type === 'run') ? (s.effort || s.effortAuto || null) : null;
/* Æfingasafnið. Heitin á fyrstu 31 æfingunum mega ekki breytast, því auðkennið er dregið af heitinu.
   Ensku heitin á eftir | eru aðeins notuð í leit. */
const LIB = [
  ['Brjóst', [
    'Bekkpressa|bench press', 'Hallandi bekkpressa|incline bench press', 'Handlóðapressa|dumbbell press db bench',
    'Brjóstpressa í vél|chest press machine', 'Flugur (fly)|fly flyes dumbbell fly', 'Hallandi handlóðapressa|incline dumbbell press db',
    'Niðurhallandi bekkpressa|decline bench press', 'Kapalkross|cable crossover cable fly', 'Flugur í vél (pec deck)|pec deck machine fly pectoral',
    'Armbeygjur|push up pushups', 'Breið brjóstpressa í vél|wide chest press machine wide grip chest press iso lateral',
    'Hallandi brjóstpressa í vél|incline chest press machine']],
  ['Bak', [
    'Niðurtog (pull down)|lat pulldown', 'Kapalróður|seated cable row', 'Handlóðaróður|dumbbell row one arm row',
    'Upphífingar|pull up pullups', 'Réttstöðulyfta|deadlift', 'Bakfettur|back extension hyperextension',
    'Stangaróður|barbell row bent over row', 'T-stangarróður|t-bar row chest supported', 'Róður í vél|machine row low row seated row', 'Hökulyftur (chin-up)|chin up chinups',
    'Upphífingar með aðstoð|assisted pull up easy chin dip', 'Niðurtog, mjótt grip|close grip pulldown', 'Beinarma niðurtog|straight arm pulldown',
    'Axlayppingar (shrugs)|shrug shrugs', 'Niðurtog í vél|pulldown machine vertical traction iso lateral',
    'Róður fyrir efra bak í vél|upper back row high row machine', 'Yfirtog í vél (pullover)|pullover machine',
    'Mjóbaksrétta í vél|lower back machine back extension machine', 'Dauðahang (dead hang)|dead hang bar hang grip']],
  ['Fætur', [
    'Fótapressa|leg press linear leg press 45', 'Hnébeygja|squat back squat', 'Fótarétta|leg extension', 'Fótakreppa|leg curl lying leg curl prone leg curl',
    'Framstig|lunge lunges walking lunge', 'Kálfalyfta|calf raise standing', 'Rúmensk réttstöðulyfta (RDL)|romanian deadlift rdl',
    'Hack squat|hack squat', 'Framhnébeygja|front squat', 'Bikarhnébeygja (goblet)|goblet squat', 'Búlgarskt framstig|bulgarian split squat',
    'Hnébeygja í Smith-vél|smith machine squat', 'Uppstig (step-up)|step up', 'Fótakreppa sitjandi|seated leg curl',
    'Kálfalyfta sitjandi|seated calf raise', 'Súmó-réttstöðulyfta|sumo deadlift', 'Fótakreppa standandi|standing leg curl',
    'Beltishnébeygja|belt squat', 'Veggseta (wall sit)|wall sit']],
  ['Rass og mjaðmir', [
    'Mjaðmalyfta (hip thrust)|hip thrust', 'Mjaðmabrú (glute bridge)|glute bridge', 'Mjaðmaútfærsla í vél|hip abduction machine abductor standing abductor',
    'Mjaðmaaðfærsla í vél|hip adduction machine adductor', 'Rassspyrna í kapli|cable kickback glute kickback',
    'Rassspyrna í vél|glute machine glute kickback machine rear kick glute press', 'Mjaðmalyfta í vél|hip thrust machine glute drive',
    'Mjaðmatæki (multi hip)|multi hip machine']],
  ['Axlir', [
    'Axlapressa|overhead press ohp shoulder press military press', 'Hliðarlyftur|lateral raise side raise', 'Face pull|face pull',
    'Axlarpressa í vél|shoulder press machine', 'Handlóðaaxlapressa|dumbbell shoulder press', 'Arnold-pressa|arnold press',
    'Framlyftur|front raise', 'Afturaxlaflugur|rear delt fly reverse fly machine', 'Uppréttur róður|upright row', 'Hliðarlyftur í kapli|cable lateral raise',
    'Hliðarlyftur í vél|lateral raise machine delts machine']],
  ['Hendur', [
    'Curl (tvíhöfði)|bicep curl dumbbell curl', 'Hammer curl|hammer curl', 'Þríhöfðapressa (pushdown)|triceps pushdown',
    'Dýfur|dips', 'Franskar pressur|skull crusher lying triceps extension', 'Stangarkrulla|barbell curl ez bar curl',
    'Preacher curl|preacher curl', 'Kapalkrulla|cable curl', 'Einbeitingarkrulla|concentration curl',
    'Þríhöfðalenging yfir höfuð|overhead triceps extension', 'Bekkpressa, mjótt grip|close grip bench press',
    'Þríhöfðaspyrna (kickback)|triceps kickback', 'Úlnliðskreppur|wrist curl forearm', 'Tvíhöfðakrulla í vél|arm curl machine biceps machine',
    'Þríhöfðarétta í vél|arm extension machine triceps machine', 'Dýfur í vél|seated dip machine', 'Dýfur með aðstoð|assisted dip easy chin dip']],
  ['Kviður', [
    'Kviðkreppur|crunch crunches sit up', 'Fótalyftur|leg raise', 'Kapalkreppur|cable crunch', 'Rússneskur snúningur|russian twist',
    'Kviðhjól|ab wheel rollout', 'Hangandi fótalyftur|hanging leg raise', 'Kviðkreppur í vél|ab crunch machine abdominal crunch total abdominal',
    'Hliðarbeygjur|side bend oblique', 'Pallof-pressa|pallof press', 'Bolsnúningur í vél|rotary torso machine oblique twist',
    'Planki|plank front plank forearm plank', 'Hliðarplanki|side plank']],
  ['Ketilbjöllur', [
    'Ketilbjöllusveifla|kettlebell swing russian swing kb',
    'Ketilbjöllusveifla með annarri hendi|one arm kettlebell swing single arm swing kb',
    'Amerísk ketilbjöllusveifla|american kettlebell swing overhead swing kb',
    'Réttstöðulyfta með ketilbjöllu|kettlebell deadlift kb',
    'Réttstöðulyfta á öðrum fæti með ketilbjöllu|single leg kettlebell deadlift rdl kb',
    'Bikarhnébeygja með ketilbjöllu|kettlebell goblet squat kb',
    'Framhnébeygja með ketilbjöllum|double kettlebell front squat rack squat kb',
    'Framstig með ketilbjöllu|kettlebell lunge reverse lunge kb',
    'Thruster með ketilbjöllum|double kettlebell thruster kb',
    'Frívending með ketilbjöllu|kettlebell clean kb',
    'Frívending og pressa með ketilbjöllu|kettlebell clean and press kb',
    'Snörun með ketilbjöllu|kettlebell snatch kb',
    'Jafnhending með ketilbjöllum|kettlebell long cycle clean and jerk kb',
    'Ketilbjöllupressa|kettlebell press strict press overhead press kb',
    'Push press með ketilbjöllu|kettlebell push press kb',
    'Hátog með ketilbjöllu|sumo deadlift high pull kettlebell high pull kb',
    'Geislabaugur (halo)|kettlebell halo kb',
    'Gólfpressa með ketilbjöllu|kettlebell floor press kb',
    'Ketilbjölluróður|kettlebell row one arm bent over row kb',
    'Górilluróður með ketilbjöllum|gorilla row kettlebell kb',
    'Róður í plankastöðu (renegade row)|renegade row kettlebell plank row kb',
    'Tyrknesk upprisa (Turkish get-up)|turkish get up tgu kettlebell kb',
    'Vindmylla (windmill)|kettlebell windmill kb',
    'Átta milli fóta (figure 8)|kettlebell figure eight figure 8 kb',
    'Rússneskur snúningur með ketilbjöllu|kettlebell russian twist kb']],
  ['Alhliða', [
    'Frívending (power clean)|power clean', 'Thruster|thruster', 'Burpees|burpee burpees',
    'Snörun (snatch)|snatch power snatch squat snatch', 'Jafnhending (clean & jerk)|clean and jerk c&j', 'Clean|squat clean hang clean', 'Push press|push press',
    'Push jerk|push jerk split jerk', 'Overhead squat|overhead squat ohs', 'Wall ball|wall balls', 'Kassastökk (box jump)|box jump']]
].flatMap(([g, list]) => list.map(entry => { const [name, alias] = entry.split('|');
  return {id: 'x_' + name.toLowerCase().replace(/[^a-z0-9áðéíóúýþæö]+/g,'-'), name, g, alias: alias || ''}; }));
/* Leit án kommu og íslenskra sérstafa: „rettstodu“ finnur Réttstöðulyftu */
const fold = t => String(t || '').toLowerCase().replace(/þ/g, 'th').replace(/ð/g, 'd').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/* Hvernig æfing er skráð (3.9):
   'time' – haldið í tíma (planki o.fl.): settið er { sec }, með niðurtalningu eða skeiðklukku.
   'bw'   – eigin líkamsþyngd (upphífingar, dýfur): eigin þyngd, aukaþyngd (+) eða létting (−).
            Settið er { kg: heildarþyngd, reps, add: +/− kg, bw: líkamsþyngd }. Heildarþyngdin fer í met og línurit.
   'reps' – venjuleg þyngd og endurtekningar. Eigin æfingar fá tegund af heitinu (`kind`), sem má breyta. */
const libId = name => 'x_' + name.toLowerCase().replace(/[^a-z0-9áðéíóúýþæö]+/g, '-');
const KIND_TIME = new Set(['Planki', 'Hliðarplanki', 'Dauðahang (dead hang)', 'Veggseta (wall sit)'].map(libId));
const KIND_BW = new Set(['Upphífingar', 'Hökulyftur (chin-up)', 'Upphífingar með aðstoð', 'Dýfur', 'Dýfur með aðstoð'].map(libId));
const guessKind = name => /plank|planki|dead ?hang|dauðahang|wall ?sit|veggset|\bhold\b/i.test(name) ? 'time'
  : /upph[ií]f|hökulyft|chin.?up|pull.?up|dýfur|\bdips?\b/i.test(name) && !/vél|machine/i.test(name) ? 'bw' : 'reps';
const assistByDefault = ex => /aðstoð|assist/i.test((ex && (ex.name || exName(ex.exId))) || '');
function exKind(ex){
  if (!ex) return 'reps';
  const id = ex.exId || ex.id;
  if (KIND_TIME.has(id)) return 'time';
  if (KIND_BW.has(id)) return 'bw';
  const c = (state.customExercises || []).find(e => e.id === id);
  return (c && c.kind) || 'reps';
}

/* ---------- Ástand ---------- */
let gate = 'loading';           // config | login | loading | onboard | error | app
let gateMsg = '';
let me = null, hid = null, unsub = null, household = null, pendingRender = false;
let joinTarget = new URLSearchParams(location.search).get('join');
let state = { profiles: [], active: null, customExercises: [], sessions: [] };
let draft = null;
let ui = { tab: 'home', weekOffset: 0, monthOffset: 0, histFilter: 'all', histBoth: false, progMode: 'goals', progEx: null, progType: 'run', bodyMetric: null, bodyRange: '3m', exScope: 'mine', exFmt: 'is', fMode: 'week', fWeekOffset: 0, boardMetric: 'sessions' };
let settings = readLocal(), prevTab = 'home', setSaveT = null;
let whl = null;   /* þyngdarhjólið (wheel.js) */
let kp = null, kpLift = null;   /* talnaborð appsins (keypad.js) og samhengi núverandi setts */
let newSignup = false, freshUser = false;   /* freshUser: nýskráning í þessari lotu, líka eftir að uppsetningunni lýkur */
let authMode = 'start', authErr = '', authInfo = '', authBusy = false, authShowPw = false, authEmail = '', pendingName = '';
let about = null, measurements = [], measUnsub = null;
let friendParam = ((new URLSearchParams(location.search).get('vinur')) || '').toUpperCase() || null;
let social = { incoming: [], outgoing: [], friends: [] };
let shared = {}, people = {}, challenges = [], chAll = [], myPerson = null;
let socialUnsub = null, chUnsub = null, sharedUnsubs = {}, ownSharedLoaded = false, socialStarted = false;

const draftKey = () => 'aefingabokin.draft.' + (me ? me.uid : 'x');
const activeKey = () => 'aefingabokin.active.' + (me ? me.uid : 'x');
const saveDraft = () => LS.set(draftKey(), draft ? JSON.stringify(draft) : null);
const loadDraft = () => { try { return JSON.parse(LS.get(draftKey()) || 'null'); } catch(e){ return null; } };
const setActive = id => { state.active = id; LS.set(activeKey(), id); };
const allEx = () => LIB.concat(state.customExercises);
const exName = id => (allEx().find(e => e.id === id) || {}).name || 'Æfing';
const pname = id => ((state.profiles.find(p => p.id === id) || {}).name || '').trim() || (me && id === me.uid ? 'Ég' : 'Maki');
const mySessions = (pid = state.active) => state.sessions.filter(s => s.profileId === pid);
const byDateDesc = (a, b) => (b.date + (b.createdAt||'')).localeCompare(a.date + (a.createdAt||''));
const fail = what => e => { console.error(e); toast(`${what} tókst ekki${navigator.onLine === false ? ', vistast þegar net kemur' : ''}`); };
const inviteLink = () => `${location.origin}${location.pathname}?join=${hid}${household && household.locked && household.invite ? `.${household.invite}` : ''}`;

/* ---------- Útreikningar ---------- */
const setVol = st => st.type === 'warm' ? 0 : (num(st.kg) || 0) * (num(st.reps) || 0) + (st.drops || []).reduce((a, x) => a + (num(x.kg) || 0) * (num(x.reps) || 0), 0);
const e1rm = (kg, reps) => (!kg || !reps) ? 0 : (reps === 1 ? kg : kg * (1 + reps / 30));
const sessionVolume = s => (s.exercises || []).reduce((a, e) => a + e.sets.reduce((b, st) => b + setVol(st), 0), 0);
/* Vinnusett með einhverju skráðu (reps, eða tími í tímaæfingu) */
const realSet = st => !!st && st.type !== 'warm' && ((num(st.reps) || 0) > 0 || (num(st.sec) || 0) > 0);
const setCount = s => (s.exercises || []).reduce((a, e) => a + e.sets.filter(realSet).length, 0);
/* Tími í tímaæfingu: „45 sek“, „1:30 mín“. Í reitnum alltaf m:ss („0:45“). */
const fmtSec = v => { const t = Math.max(0, Math.round(num(v) || 0)); return t < 60 ? `${t} sek` : `${Math.floor(t / 60)}:${pad(t % 60)} mín`; };
const secRaw = v => { const t = Math.max(0, Math.round(v || 0)); return `${Math.floor(t / 60)}:${pad(t % 60)}`; };
/* „1:30“ og „1.30“ = 90 sek, „1,5“ = 1,5 mín, „45“ = 45 sek */
function parseSec(v){
  const t = String(v ?? '').trim(); if (!t) return null;
  let m = t.match(/^(\d+)\s*:\s*(\d{1,2})$/) || t.match(/^(\d+)[.,](\d{2})$/);
  if (m) return (+m[1]) * 60 + Math.min(59, +m[2]);
  m = t.match(/^(\d+)[.,](\d)$/); if (m) return Math.round((+m[1] + (+m[2]) / 10) * 60);
  const n = num(t); return n != null && n >= 0 ? Math.round(n) : null;
}
/* Eigin þyngd: „Eigin þyngd“, „+10 kg“, „−20 kg“ (létting) */
const addTxt = a => a > 0 ? `+${nf(a, 2)} kg` : a < 0 ? `−${nf(-a, 2)} kg` : 'Eigin þyngd';
const setTxt = st => st.sec != null ? fmtSec(st.sec)
  : st.add != null ? (num(st.add) ? `${addTxt(num(st.add))} × ${num(st.reps) ?? 0}` : `${num(st.reps) ?? 0} reps`)
  : `${nf(num(st.kg), 2)} kg × ${num(st.reps) ?? 0}`;
/* Aukaþyngd/létting setts. Eldri sett (fyrir 3.9) geymdu aðeins kg: aukaþyngd, eða léttingu í æfingum „með aðstoð“. */
const addOf = (ex, st) => st.add != null ? (num(st.add) || 0) : (assistByDefault(ex) ? -1 : 1) * (num(st.kg) || 0);
/* Líkamsþyngd: nýjasta mæling (Líkaminn) eða sú sem var síðast notuð í setti, hvort sem er nýrra */
function bwGuess(pid){
  let best = null;
  const see = (date, kg) => { if (kg > 0 && (!best || (date || '') >= best.date)) best = { date: date || '', kg }; };
  if (me && pid === me.uid) (measurements || []).forEach(m => see(m.date, num(m.weight)));
  state.sessions.forEach(s => { if (s.profileId === pid) (s.exercises || []).forEach(e => (e.sets || []).forEach(st => { if (st.bw) see(s.date, num(st.bw)); })); });
  return best ? best.kg : null;
}
/* Tölurnar í reitunum fyrir sett, eftir tegund æfingar */
function curOf(ex, st){
  const k = exKind(ex);
  if (k === 'time') return { sec: st && num(st.sec) ? secRaw(num(st.sec)) : '0:30' };
  if (k === 'bw'){
    if (!st) return { kg: '', reps: '', mode: assistByDefault(ex) ? 'assist' : 'body' };
    const a = addOf(ex, st); return { kg: a ? fmtIn(Math.abs(a)) : '', reps: String(st.reps ?? ''), mode: a > 0 ? 'plus' : a < 0 ? 'assist' : 'body' };
  }
  return st ? { kg: fmtIn(st.kg), reps: String(st.reps ?? '') } : { kg: '', reps: '' };
}
/* Sett með droppum: „80 kg × 8 ↘ 60 × 7 ↘ 45 × 8“ */
const setTxtFull = (st, html) => setTxt(st) + (st.drops || []).map(x => `${html ? ` <span class="dropar">${DROPI}</span> ` : ' ↘ '}${nf(num(x.kg), 2)} × ${num(x.reps) ?? 0}`).join('');
const setTag = (st, n) => st.type === 'warm' ? '<span class="tg w">U</span>' : st.type === 'drop' ? `<span class="tg d">D</span> ${n}` : st.type === 'fail' ? `<span class="tg f">Þ</span> ${n}` : `Sett ${n}`;
const LINKI = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';
const DROPI = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7l10 10M17 9v8H9"/></svg>';
/* Súpersett: æfingar í röð með sama staf (A, B, …) */
function ssGroup(exs, i){
  const e = exs[i]; if (!e || !e.ss) return null;
  const idx = exs.map((x, k) => x.ss === e.ss ? k : -1).filter(k => k >= 0);
  return idx.length > 1 ? { letter: e.ss, idx } : null;
}
function paceText(type, dist, min, sub){
  if (!dist || !min) return null;
  const p = typeCfg(type, sub).pace;
  if (p === 'swim') return {v: fmtDur(min / (dist / 100)), l: 'mín / 100 m'};
  if (p === 'speed') return {v: nf(dist / (min / 60), 1), l: 'km / klst'};
  if (p === '500') return {v: fmtDur(min / (dist / 500)), l: 'mín / 500 m'};
  if (p === 'km') return {v: fmtDur(min / dist), l: 'mín / km'};
  return null;
}
function summary(s){
  if (s.type === 'lift'){
    const vol = sessionVolume(s);
    if (!(s.exercises || []).length) return { title: 'Lyftingar', sub: s.durationMin ? fmtDur(s.durationMin) : 'Skráð', extra: s.source ? `Úr ${SOURCE_NAMES[s.source] || 'úri'}. Opnaðu til að bæta við settum.` : '' };
    return { title: s.title || 'Lyftingar', sub: `${(s.exercises || []).length} ${plural((s.exercises || []).length, 'æfing', 'æfingar')}, ${setCount(s)} sett${vol ? `, ${nf(vol)} kg` : ''}`,
      extra: (s.exercises || []).slice(0, 3).map(e => e.name || exName(e.exId)).join(', ') };
  }
  const parts = sessionParts(s), spaOnly = s.type === 'swim' && !s.distance && (s.spa || []).length;
  const extra = [s.type === 'golf' && s.course ? s.course : '', s.pool || '', s.box || '', isWod(s) && s.wodDesc ? s.wodDesc : '', s.source ? `Úr ${SOURCE_NAMES[s.source] || 'úri'}` : '', s.notes || ''].filter(Boolean).join('. ');
  return { title: titleOf(s), sub: parts.join(', ') || (spaOnly ? 'Gufa og pottar' : 'Skráð'), extra };
}
function lastPerformance(exId, excludeId, pid){
  const to = draft && excludeId === draft.id ? draft.date : null;   /* eldri æfingu breytt: „Síðast“ er það sem var á undan henni */
  const list = mySessions(pid).filter(s => (s.exercises || []).length && s.id !== excludeId && !(to && s.date > to)).sort(byDateDesc);
  for (const s of list){
    const e = (s.exercises || []).find(x => x.exId === exId);
    if (e && e.sets.some(realSet)) return {date: s.date, sets: e.sets.filter(realSet)};
  }
  return null;
}
const lastSetsOf = ex => (lastPerformance(ex.exId, draft && draft.id, draft && draft.profileId) || {sets: []}).sets;
function suggestion(ex, idx){
  const last = lastSetsOf(ex), work = ex.sets.filter(st => st.type !== 'warm'), i = idx ?? work.length;   /* upphitun telst ekki með, eins og í „Síðast“ */
  const s = last[i] || work[i - 1] || last[last.length - 1];
  return curOf(ex, s || null);
}
function compare(st, prev, ex){
  if (!prev) return null;
  if (st.sec != null){ if (prev.sec == null) return null; const a = num(st.sec) || 0, b = num(prev.sec) || 0;
    return a > b ? {t: `+${a - b} sek`, up: true} : a === b ? {t: 'Sama', up: false} : {t: `−${b - a} sek`, up: false}; }
  const bw = ex && exKind(ex) === 'bw';   /* eigin þyngd: borið saman eftir aukaþyngd/léttingu, ekki líkamsþyngd þann daginn */
  const k = bw ? addOf(ex, st) : num(st.kg) || 0, r = num(st.reps) || 0, pk = bw ? addOf(ex, prev) : num(prev.kg) || 0, pr = num(prev.reps) || 0;
  if (k > pk) return {t: `+${nf(k - pk, 2)} kg`, up: true};
  if (k === pk && r > pr) return {t: `+${r - pr} reps`, up: true};
  if (k === pk && r === pr) return {t: 'Sama', up: false};
  if (k < pk) return {t: `${nf(k - pk, 2)} kg`, up: false};
  return {t: `${r - pr} reps`, up: false};
}
/* Metur sjálfkrafa hvort hlaup var rólegt.
   1) Ef meðalpúls er skráður og hámarkspúls stilltur: undir 77% = rólegt, 77–87% = miðlungs, yfir = hratt.
   2) Annars borið saman við eigin hlaup síðustu 120 daga: miðað er við hraðari fjórðunginn.
      10% hægara eða meira = rólegt, innan við 3% = hratt. Þarf minnst 4 fyrri hlaup. */
function classifyRun(r, pool){
  if (!r || r.type !== 'run') return null;
  if (r.avgHr && maxHrOf() && me && r.profileId === me.uid){
    const p = r.avgHr / maxHrOf();
    return p < 0.77 ? 'easy' : p < 0.87 ? 'mod' : 'hard';
  }
  if (!r.distance || !r.durationMin) return null;
  const from = ymd(addDays(parseYmd(r.date), -120));
  const paces = pool.filter(x => x.type === 'run' && x.id !== r.id && x.distance >= 1 && x.durationMin && x.date >= from && x.date <= r.date)
    .map(x => x.durationMin / x.distance).filter(v => v > 2.5 && v < 15).sort((a, b) => a - b);
  if (paces.length < 4) return null;
  const ref = paces[Math.floor((paces.length - 1) * 0.25)], q = (r.durationMin / r.distance) / ref;
  return q >= 1.10 ? 'easy' : q <= 1.03 ? 'hard' : 'mod';
}
const runPool = pid => state.sessions.filter(x => x.profileId === pid && x.type === 'run');

/* Saga æfingar. Tímaæfing: `best` er lengsti tími (sek). Eigin þyngd: heildarþyngd; eldri sett án líkamsþyngdar
   fá núverandi líkamsþyngd svo línuritið hoppi ekki úr 0 í 80 kg. */
function liftHistory(exId, pid = state.active){
  const ex = { exId, name: exName(exId) }, kind = exKind(ex), timed = kind === 'time', bwNow = kind === 'bw' ? bwGuess(pid) : null;
  const load = st => kind !== 'bw' || st.bw ? num(st.kg) || 0 : bwNow != null ? Math.max(0, bwNow + addOf(ex, st)) : num(st.kg) || 0;
  return mySessions(pid).filter(s => (s.exercises || []).length).map(s => {
    const e = (s.exercises||[]).find(x => x.exId === exId); if (!e) return null;
    const sets = e.sets.filter(realSet); if (!sets.length) return null;
    if (timed) return {date: s.date, sets, timed, best: Math.max(...sets.map(st => num(st.sec) || 0)), rm: 0, vol: 0, maxReps: 0,
      totSec: sets.reduce((a, st) => a + (num(st.sec) || 0), 0)};
    return {date: s.date, sets, best: Math.max(...sets.map(load)),
      rm: Math.max(...sets.map(st => e1rm(load(st), num(st.reps)||0))),
      vol: sets.reduce((a, st) => a + setVol(st), 0), maxReps: Math.max(...sets.map(st => num(st.reps) || 0))};
  }).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
}

/* ---------- Teikning ---------- */
const view = $('#view');
/* Hleðsluskjárinn kemur úr index.html (merkið með súlum); geymdur til að sýna aftur ef hlaða þarf á ný */
const BOOT_HTML = view && view.querySelector('.boot') ? view.innerHTML : '<div class="gate"><p class="muted" style="text-align:center">Hleð…</p></div>';
/* Hreyfing við skjáskipti: `enter` þegar nýr skjár opnast, annars það sem `nextFx` biður um (`swap`, `wkn`, `wkp`, `mon`, `mop`).
   Aðrar teikningar (t.d. gögn sem berast rétt eftir að appið opnast) byrja ekki hreyfinguna upp á nýtt: `--fxd` er
   neikvæð töf svo nýju spjöldin halda áfram þar sem þau gömlu voru stödd. */
let lastView = '', nextFx = null, fxT = null, fxAt = 0;
const FX = ['enter', 'swap', 'wkn', 'wkp', 'mon', 'mop'];
function viewFx(key){
  const fx = key !== lastView ? 'enter' : nextFx;
  lastView = key; nextFx = null;
  if (!fx){ if (fxT) view.style.setProperty('--fxd', `${Math.round(fxAt - performance.now())}ms`); return; }
  clearTimeout(fxT); view.classList.remove(...FX); view.style.removeProperty('--fxd');
  view.classList.add(fx); fxAt = performance.now();
  fxT = setTimeout(() => { fxT = null; view.classList.remove(fx); view.style.removeProperty('--fxd'); }, 1400);
}
const ICON = {
  x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  l: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>',
  r: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>',
  up: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 15l6-6 6 6"/></svg>',
  down: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>'
};
let dayShown = '';
/* Appið var opið yfir miðnætti: dagsetning, vika og markmið eiga við nýja daginn */
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && gate === 'app' && dayShown && dayShown !== today()){ softRender(); setTimeout(maybePoll, 1500); } });
function render(){
  dayShown = today();
  applyLang(settings.lang);
  (window.requestAnimationFrame || setTimeout)(() => { if (typeof measureTabs === 'function') measureTabs(); });
  pendingRender = false;
  document.body.dataset.gate = gate;
  document.body.dataset.tab = ui.tab || 'home';
  document.body.dataset.editing = draft && ui.tab === 'log' ? '1' : '0';
  if (gate !== 'app'){ if (kp) kp.close(); viewFx(`gate:${gate}:${gate === 'login' ? authMode : ''}`); const tour = view.querySelector('.nwwh'); renderGate(); view.insertAdjacentHTML('afterbegin', langSwitch());
    const n = view.querySelector('.nwwh'); if (n){ if (tour) n.replaceWith(tour); else newsWheel(n); } return; }
  if (ui.tab !== ui.peek) ui.peek = null;   /* hnappar á borð við „Settu þér markmið“ opna flipann þótt hann sé falinn í valmyndinni */
  if (settings.tabsHidden.includes(ui.tab) && !ui.peek) ui.tab = 'home';
  if (ui.tab === 'naering' && !food) ui.tab = document.body.dataset.tab = 'home';
  viewFx(`app:${ui.tab}:${ui.tab === 'log' ? (draft ? 'd' : ui.planPreview ? 'p' : 'n') : ''}`);
  const who = $('#who');
  who.hidden = ui.tab === 'settings' || ui.tab === 'naering';
  $('#settingsBtn').hidden = ui.tab === 'settings';
  document.querySelectorAll('.tabs button').forEach(b => { b.hidden = settings.tabsHidden.includes(b.dataset.tab); });
  who.innerHTML = state.profiles.map(p => `<button data-pid="${esc(p.id)}" aria-pressed="${p.id === state.active}">${avatar(p.id, 28, pname(p.id))}${esc(pname(p.id))}</button>`).join('');
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === (ui.tab === 'naering' ? 'home' : ui.tab) ? 'page' : 'false'));
  { const tb = document.querySelector('.tabs'); if (tb) tabInd(tb); }
  try {
    if (ui.tab === 'home') renderHome();
    else if (ui.tab === 'log') renderLog();
    else if (ui.tab === 'history') renderHistory();
    else if (ui.tab === 'friends') renderFriends();
    else if (ui.tab === 'settings') renderSettings();
    else if (ui.tab === 'naering'){ view.innerHTML = food.screen(); food.mounted(); }
    else renderProgress();
  } catch (err){ renderCrash(err); }
  whMount();
  tick();
  if (kp) kp.sync();
}
/* Öryggisnet: ef skjár hrynur í teikningu sést skýring og leið út í stað þess að appið sitji fast (t.d. gölluð drög sem
   vistuðust í símanum og felldu „Skrá“ í hvert sinn). Villan fer áfram í stjórnborð vafrans og prófanir. */
function renderCrash(err){
  const inDraft = ui.tab === 'log' && !!draft;
  view.innerHTML = `<div class="gate glass"><h1>Eitthvað fór úrskeiðis</h1>
    <p>Þessi skjár náði ekki að opnast. Æfingarnar þínar eru óhreyfðar.</p>
    <p class="tiny">${esc(String((err && err.message) || err).slice(0, 160))}</p>
    <button class="cta" data-act="reload">Reyna aftur</button>
    ${inDraft ? `<button class="btn ghost block danger" style="margin-top:10px" data-act="dropdraft">Henda æfingunni sem var í vinnslu</button>`
      : ui.tab !== 'home' ? `<button class="btn ghost block" style="margin-top:10px" data-tab="home">Fara á forsíðu</button>` : ''}</div>`;
  console.error(err);
  try { window.dispatchEvent(new window.ErrorEvent('error', { error: err, message: String((err && err.message) || err) })); } catch(_){}
}
/* Ekki teikna upp á nýtt meðan verið er að skrifa í reit (gögn geta borist frá hinu tækinu) */
function softRender(){
  const a = document.activeElement;
  if (cardDrag || (a && view.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))){ pendingRender = true; return; }
  render();
}

function renderGate(){
  if (gate === 'config'){
    view.innerHTML = `<div class="gate glass"><h1>Æfingabókin</h1><p>Firebase er ekki tengt ennþá. Settu stillingarnar úr Firebase-verkefninu í <code>js/firebase-config.js</code>, eins og lýst er í README.</p></div>`;
  } else if (gate === 'login'){
    const invite = joinTarget ? 'Þér hefur verið boðið að æfa með maka. Búðu til aðgang eða skráðu þig inn til að halda áfram.'
      : friendParam ? 'Vinur bauð þér í Æfingabókina. Búðu til aðgang eða skráðu þig inn til að tengjast.' : '';
    const err = authErr ? `<div class="autherr" role="alert">${esc(authErr)}</div>` : '';
    const info = authInfo ? `<div class="authinfo" role="status">${esc(authInfo)}</div>` : '';
    const app = inApp();   /* inni í Instagram, Facebook o.fl.: Google lokar á innskráningu þar */
    const mailBtn = cls => `<button class="${cls}" data-act="authmode" data-m="signup">${MAIL}<span>Búa til aðgang með netfangi</span></button>`;
    const googleBtn = label => `<button class="gbtn" data-act="signin" ${authBusy ? 'disabled' : ''}>${GOOGLE_G}<span>${label}</span></button>`;
    if (authMode === 'start'){
      view.innerHTML = `<div class="welcome">
        <div class="wlogo" aria-hidden="true">${sportIcon('lift', 34)}</div>
        <h1 class="wtitle">Æfingabókin</h1>
        <p class="wsub">Skráðu æfingarnar, fylgstu með framförum og æfðu með þínu fólki.</p>
        ${invite ? `<div class="authinfo">${esc(invite)}</div>` : ''}
        ${app ? outCard(app, mailBtn('btn')) : ''}
        <ul class="wfeat">
          <li><span style="color:var(--c-lift)">${sportIcon('lift', 20)}</span><span><b>Allar æfingar á einum stað</b>Lyftingar, hlaup, sund, golf og fleira, með því sem þú tókst síðast.</span></li>
          <li><span style="color:var(--c-walk)">${TROPHY}</span><span><b>Markmið og framfarir</b>Settu þér markmið og sjáðu þróunina í línuritum.</span></li>
          <li><span style="color:var(--c-run)">${HAND}</span><span><b>Með maka og vinum</b>Deildu því sem þú vilt, hrósaðu og kepptu í áskorunum.</span></li>
        </ul>
        ${err}${info}
        ${app ? '' : `<div class="wbtns">
          ${googleBtn('Halda áfram með Google')}
          ${mailBtn('ebtn')}
        </div>`}
        <p class="wlink">Ertu þegar með aðgang? <button class="linkbtn" data-act="authmode" data-m="signin">Skrá inn</button></p>
        ${installCard('welcome')}
        <p class="tiny wpriv">${LOCK}<span>Gögnin þín eru aðeins sýnileg þér og þeim sem þú velur að deila með.</span></p>
      </div>`;
      return;
    }
    if (authMode === 'reset'){
      view.innerHTML = `<div class="gate glass authcard">
        <button class="linkbtn back" data-act="authmode" data-m="signin">${ICON.l}Til baka</button>
        <h1>Gleymt lykilorð</h1>
        <p class="muted">Sláðu inn netfangið þitt og við sendum þér hlekk til að velja nýtt lykilorð.</p>
        <form id="authform" data-mode="reset" novalidate>
          <div class="ff"><label for="au_email">Netfang</label><input class="in" id="au_email" type="email" autocomplete="email" inputmode="email" value="${esc(authEmail)}" required></div>
          ${err}${info}
          <button class="cta" type="submit" ${authBusy ? 'disabled' : ''}>${authBusy ? 'Sendi…' : 'Senda hlekk'}</button>
        </form></div>`;
      return;
    }
    const up = authMode === 'signup';
    view.innerHTML = `<div class="gate glass authcard">
      <button class="linkbtn back" data-act="authmode" data-m="start">${ICON.l}Til baka</button>
      <h1>${up ? 'Búa til aðgang' : 'Skrá inn'}</h1>
      <div class="seg glass" role="tablist" style="margin:4px 0 6px">
        <button role="tab" data-act="authmode" data-m="signup" aria-pressed="${up}" aria-selected="${up}">Nýr aðgangur</button>
        <button role="tab" data-act="authmode" data-m="signin" aria-pressed="${!up}" aria-selected="${!up}">Innskráning</button></div>
      <form id="authform" data-mode="${authMode}" novalidate>
        ${up ? `<div class="ff"><label for="au_name">Nafn</label><input class="in" id="au_name" autocomplete="name" value="${esc(pendingName)}" placeholder="t.d. Aron Jónsson" required></div>` : ''}
        <div class="ff"><label for="au_email">Netfang</label><input class="in" id="au_email" type="email" autocomplete="email" inputmode="email" value="${esc(authEmail)}" required></div>
        <div class="ff"><label for="au_pw">Lykilorð</label><div class="pwwrap">
          <input class="in" id="au_pw" type="${authShowPw ? 'text' : 'password'}" autocomplete="${up ? 'new-password' : 'current-password'}" ${up ? 'minlength="8"' : ''} required>
          <button type="button" class="linkbtn pwtoggle" data-act="pwtoggle" aria-label="${authShowPw ? 'Fela lykilorð' : 'Sýna lykilorð'}">${authShowPw ? 'Fela' : 'Sýna'}</button></div>
          ${up ? `<div class="tiny" style="margin-top:6px">Minnst 8 stafir.</div>` : ''}</div>
        ${err}${info}
        <button class="cta" type="submit" ${authBusy ? 'disabled' : ''}>${authBusy ? 'Augnablik…' : up ? 'Búa til aðgang' : 'Skrá inn'}</button>
      </form>
      ${up ? '' : `<p class="wlink" style="margin:12px 0 0"><button class="linkbtn" data-act="authmode" data-m="reset">Gleymt lykilorð?</button></p>`}
      ${app ? outCard(app) : `<div class="ordiv"><span>eða</span></div>
      ${googleBtn(up ? 'Búa til aðgang með Google' : 'Skrá inn með Google')}`}
    </div>`;
  } else if (gate === 'onboard'){
    const first = ((me && me.name) || pendingName || '').split(' ')[0];
    view.innerHTML = `<div class="gate glass"><h1>${joinTarget ? 'Ganga í heimilið' : 'Velkomin'}</h1>
      <label class="f" for="myname">Nafnið þitt í appinu</label><input class="in" id="myname" value="${esc(first)}" autocomplete="given-name">
      ${joinTarget
        ? `<button class="cta" data-act="join">Ganga í heimilið</button>`
        : `<button class="cta" data-act="create">Byrja</button>
           <p class="tiny" style="margin-top:12px">Þetta býr til þitt svæði í appinu. Maki getur bæst við seinna með boðshlekk. Ef makinn þinn er þegar byrjaður, biddu um boðshlekkinn og opnaðu hann í staðinn.</p>`}
      <button class="btn ghost block" style="margin-top:10px" data-act="signout">Skrá út</button></div>`;
  } else if (gate === 'look'){
    const dark = prefersDark(settings), wk = [['lift'], [], ['run'], ['lift'], [], ['swim', 'bike'], []].map(l => l.map(type => ({ type, durationMin: 45, distance: 5 }))), it = k => SCHEMA.appearance.find(x => x.key === k);
    view.innerHTML = `<div class="gate setup">${setupTop('Hvernig á appið að líta út?', 'Veldu það sem þér finnst þægilegast. Skjárinn breytist um leið.')}
      <div class="glass supv" aria-hidden="true"><b>Vikan</b><div class="supw">${wk.map((l, i) => weekCell(l, i === 3, '', today())).join('')}</div><div class="supb"><i></i></div></div>
      <div class="lkgrid" role="group" aria-label="Litaþema">${PALETTES.map(p => { const c = dark ? p.dark : p.light;
        return `<button type="button" class="lk${dark ? ' dk' : ''}" data-set="palette" data-val="${p.id}" aria-pressed="${settings.palette === p.id}"><span class="lkp" style="background:radial-gradient(circle at 15% 5%, ${c[1]}, transparent 62%), radial-gradient(circle at 100% 35%, ${c[2]}, transparent 60%), radial-gradient(circle at 30% 100%, ${c[3]}, transparent 65%), ${c[0]}" aria-hidden="true"><i></i><i></i><i></i></span><b>${p.name}</b></button>`; }).join('')}</div>
      <div class="glass sgroup">${settingItem(it('theme'))}${settingItem(it('textSize'))}</div>
      <button class="cta" data-act="setupnext">Áfram</button></div>`;
  } else if (gate === 'front'){
    view.innerHTML = `<div class="gate setup">${setupTop('Hvað viltu sjá á forsíðunni?', 'Þetta er það fyrsta sem þú sérð þegar þú opnar appið. Röðinni má breyta í Stillingum.')}
      <div class="glass sgroup">${settingItem(SCHEMA.appearance.find(x => x.key === 'weekStyle'))}</div>
      <div class="glass sgroup">${settings.homeCards.filter(id => id !== 'week' && id !== 'food').map(id => { const c = HOME_CARDS.find(x => x.id === id); return `<label class="srow"><span>${c.name}</span><input type="checkbox" class="switch" data-homecard="${id}" ${settings.homeHidden.includes(id) ? '' : 'checked'}></label>`; }).join('')}</div>
      <button class="cta" data-act="setupnext">Áfram</button></div>`;
  } else if (gate === 'gym'){
    const it = k => SCHEMA.logging.find(x => x.key === k);
    view.innerHTML = `<div class="gate setup">${setupTop('Ræktin þín', 'Appið reiknar hvaða plötur fara á stöngina. Segðu því hvað er til þar sem þú æfir.')}
      ${settings.wheel !== 'off' ? tourHtml() : ''}
      <div class="glass sgroup">${settingItem({ ...it('wheel'), hint: 'Þú snýrð hjóli til að velja þyngd. Án þess færðu − og + takka.' })}${settingItem({ ...it('barKg'), hint: '' })}${settingItem({ ...it('plates'), hint: '' })}</div>
      <button class="cta" data-act="setupnext">Áfram</button></div>`;
  } else if (gate === 'done'){
    const me_ = ((household && household.profiles && me && household.profiles[me.uid] && household.profiles[me.uid].name) || setupName || '').split(' ')[0];
    const row = (k, v) => `<div class="srow"><span>${k}</span><b>${v}</b></div>`;
    view.innerHTML = `<div class="gate setup sudone"><div class="sucheck" aria-hidden="true"><svg viewBox="0 0 52 52" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 27l9 9 16-19"/></svg></div>
      <h1>${me_ ? `Allt klárt, ${esc(me_)}` : 'Allt klárt'}</h1><p class="muted">Þú getur breytt þessu öllu í Stillingum hvenær sem er.</p>
      <div class="glass sgroup">${row('Litaþema', PALETTES.find(p => p.id === settings.palette).name)}${row('Íþróttir', settings.sports.length)}${settings.sports.includes('lift') ? row('Þyngdarhjól', settings.wheel === 'off' ? 'Slökkt' : 'Kveikt') : ''}</div>
      <button class="cta" data-act="setupgo" data-v="log">Skrá fyrstu æfinguna</button>
      <button class="btn ghost block" style="margin-top:8px" data-act="setupgo" data-v="home">Skoða forsíðuna</button>
      ${!canOfferInstall() ? '' : `<button class="btn ghost block" data-act="installhelp">Setja upp á heimaskjá</button>`}</div>`;
  } else if (gate === 'sports'){
    view.innerHTML = `<div class="gate glass setup">${setupTop('Hvaða íþróttir stundar þú?')}
      <p class="muted">Þær birtast sem flísar þegar þú skráir æfingu. Hinar eru alltaf aðgengilegar undir „Fleiri íþróttir“ og þú getur breytt þessu í Stillingum.</p>
      <div class="sportpick plain">${Object.keys(TYPES).map(k => `<button type="button" class="spick" data-act="sportpick" data-k="${k}" aria-pressed="${sportOn(k)}">
        <b>${TYPES[k].name}</b><span class="ck" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span></button>`).join('')}</div>
      <button class="cta" data-act="sportsnext">Áfram</button></div>`;
  } else if (gate === 'about'){
    view.innerHTML = `<div class="gate glass setup">${setupTop('Um þig')}
      <p class="muted">Allt valfrjálst. Með þessu getur appið reiknað BMI, áætlað hámarkspúls og sýnt þér framþróun.</p>
      ${privacyNote()}${aboutFields(null, true)}
      <button class="cta" data-act="aboutonboard">Vista</button>
      <button class="btn ghost block" style="margin-top:8px" data-act="aboutskip">Sleppa í bili</button>
      <p class="tiny" style="text-align:center">Þú getur alltaf breytt þessu í Stillingum eða undir Framfarir.</p></div>`;
  } else if (gate === 'work'){
    view.innerHTML = `<div class="gate glass" role="status" aria-live="polite"><div class="workdot" aria-hidden="true"></div><h1>Augnablik</h1><p>${esc(gateMsg)}</p></div>`;
  } else if (gate === 'delfail'){
    view.innerHTML = `<div class="gate glass"><h1>Eyðingin kláraðist ekki</h1><p>Hluta gagnanna gæti hafa verið eytt en aðgangurinn er enn til. Athugaðu netsambandið og reyndu aftur, þá heldur eyðingin áfram þar sem frá var horfið.</p>
      <button class="cta dangerbg" data-act="delagain">Halda áfram að eyða</button><button class="btn ghost block" style="margin-top:8px" data-act="reload">Hætta við og opna appið</button></div>`;
  } else if (gate === 'error'){
    view.innerHTML = `<div class="gate glass"><h1>Eitthvað fór úrskeiðis</h1><p>${esc(gateMsg)}</p>
      <button class="cta" data-act="reload">Reyna aftur</button><button class="btn ghost block" style="margin-top:10px" data-act="signout">Skrá út</button></div>`;
  } else {
    const b = view.querySelector(':scope > .boot');
    if (b) [...view.children].forEach(c => { if (c !== b) c.remove(); }); else view.innerHTML = BOOT_HTML;
  }
}

/* ---------- Uppsetning nýrra notenda (3.15) ----------
   look → front → sports → gym (aðeins ef lyftingar eru valdar) → about → done. Hvert val gildir strax og er sjálfgefið ef ekkert er valið.
   Skrefið geymist í settings.setup, svo uppsetningin heldur áfram þar sem frá var horfið ef appinu er lokað. */
let setupName = '';
const setupSteps = () => ['look', 'front', 'sports', ...(settings.sports.includes('lift') ? ['gym'] : []), 'about'];
function setupTop(title, lead){
  const L = setupSteps(), i = L.indexOf(gate);
  return `<div class="sutop">${i > 0 ? `<button type="button" class="roundbtn glass" data-act="setupback" aria-label="Til baka">${ICON.l}</button>` : ''}
      <div class="subar" role="img" aria-label="Skref ${i + 1} af ${L.length}">${L.map((_, k) => `<i class="${k < i ? 'on' : k === i ? 'on now' : ''}"></i>`).join('')}</div>
      <button type="button" class="linkbtn" data-act="setupskip">Sleppa</button></div>
    <h1>${title}</h1>${lead ? `<p class="muted">${lead}</p>` : ''}`;
}
function setupTo(g){ setSettingQuiet('setup', g === 'done' ? '' : g); gate = g; render(); window.scrollTo(0, 0); }
const setupSports = () => [...document.querySelectorAll('[data-act="sportpick"][aria-pressed="true"]')].map(x => x.dataset.k);
function setupEnd(tab){ trackSignup(); setSettingQuiet('setup', ''); attach(tab); window.scrollTo(0, 0); }

/* Næringarspjaldið (prufa) fylgir vikunni, aðeins hjá þeim sem hafa aðgang að því (sjá attachFood) */
const foodCard = () => food && state.active === me.uid ? food.card() : '';
/* Mánuðurinn (manudur.js): æfingadagar þess sem er valinn efst og dagar í röð */
const monthStyleOf = () => MONTH_STYLES.some(([v]) => v === settings.monthStyle) ? settings.monthStyle : 'calendar';
const MON_UNIT = { day: ['dagur', 'dagar', 'day', 'days'], week: ['vika', 'vikur', 'week', 'weeks'], sess: ['æfing', 'æfingar', 'workout', 'workouts'] };
function monthCard(){
  const now = new Date(), at = new Date(now.getFullYear(), now.getMonth() + ui.monthOffset, 1), en = curLang === 'en', full = MONFULL[at.getMonth()];
  const M = monthData(mySessions().map(s => ({ date: s.date, type: TYPES[s.type] ? s.type : 'other', min: minsOf(s), title: titleOf(s) })), at.getFullYear(), at.getMonth(), today());
  return monthHtml(M, monthStyleOf(), { esc, color: tc, icons: ICON, pid: state.active, weeks: M.now ? weekStreak() : 0, wd: en ? [...'MTWTFSS'] : [...'MÞMFFLS'],
    title: `${full[0].toUpperCase()}${full.slice(1)}${M.y === now.getFullYear() ? '' : ` ${M.y}`}${state.active === me.uid ? '' : ` hjá ${pname(state.active)}`}`,
    label: x => `${fmtDate(x.date)}: ${x.on ? x.list.map(s => s.title).join(', ') : 'engin æfing'}`,
    unit: (n, k) => en ? MON_UNIT[k][n === 1 ? 2 : 3] : plural(n, MON_UNIT[k][0], MON_UNIT[k][1]),
    of: n => `af ${n} ${plural(n, 'degi', 'dögum')}`,
    range: r => { const a = parseYmd(r.from), b = parseYmd(r.to), sm = a.getMonth() === b.getMonth(); return `Lengsta röðin: ${r.n} ${plural(r.n, 'dagur', 'dagar')}, ${sm ? `${a.getDate()}.–${b.getDate()}. ${MON[b.getMonth()]}` : `${a.getDate()}. ${MON[a.getMonth()]} – ${b.getDate()}. ${MON[b.getMonth()]}`}`; } });
}
/* Vikan */
function renderHome(){
  const now = new Date(), ws = addDays(weekStart(now), ui.weekOffset * 7), we = addDays(ws, 6);
  const days = [...Array(7)].map((_, i) => ymd(addDays(ws, i))), t = today();
  const title = ui.weekOffset === 0 ? (state.profiles.length > 1 ? 'Vikan okkar' : 'Vikan') : `${ws.getDate()}. ${MON[ws.getMonth()]} – ${we.getDate()}. ${MON[we.getMonth()]}`;
  const rows = state.profiles.map(p => `<button class="wname" data-profile="${esc(p.id)}">${avatar(p.id, 22, pname(p.id))}<span>${esc(pname(p.id))}</span></button>` + days.map(d => {
    const ss = state.sessions.filter(s => s.profileId === p.id && s.date === d);
    return weekCell(ss, d === t, pname(p.id), d, p.id);
  }).join('')).join('');
  const weekSess = mySessions().filter(s => s.date >= days[0] && s.date <= days[6]);
  const bothCount = state.sessions.filter(s => s.date >= days[0] && s.date <= days[6]).length;
  const km = weekSess.reduce((a, s) => a + kmOf(s), 0);
  const swimM = weekSess.filter(s => s.type === 'swim').reduce((a, s) => a + (s.distance || 0), 0);
  const vol = weekSess.reduce((a, s) => a + sessionVolume(s), 0);
  const mins = weekSess.reduce((a, s) => a + (s.durationMin || 0), 0);
  const recent = mySessions().sort(byDateDesc).slice(0, 5);
  const used = [...new Set(state.sessions.map(s => s.type))].filter(k => TYPES[k]);
  const counts = {};
  mySessions().forEach(s => (s.exercises||[]).forEach(e => counts[e.exId] = (counts[e.exId]||0) + 1));
  /* Met birtast fyrst þegar æfingin hefur verið tekin a.m.k. fjórum sinnum, svo fyrstu skráningar verði ekki allar „met“ */
  const prs = Object.keys(counts).filter(id => counts[id] >= PR_MIN).sort((a, b) => counts[b] - counts[a]).slice(0, 4).map(id => {
    const h = liftHistory(id); if (!h.length) return null; return {id, best: h.reduce((m, x) => x.best > m.best ? x : m, h[0])};
  }).filter(Boolean);

  const parts = {
    week: `<section class="glass week ws-${weekStyleOf()}">
      <div class="week-head"><b>${bothCount} ${plural(bothCount, 'æfing', 'æfingar')}${state.profiles.length > 1 ? ' hjá ykkur' : ''}</b>
        <div class="navbtns"><button data-act="wprev" aria-label="Fyrri vika">${ICON.l}</button><button data-act="wnext" aria-label="Næsta vika" ${ui.weekOffset >= 0 ? 'disabled' : ''}>${ICON.r}</button></div></div>
      ${weekStyleOf() === 'bars'
        ? `<div class="week-grid nobars"><div></div>${days.map(d => { const x = parseYmd(d); return `<div class="wd ${d === t ? 'today' : ''}">${DAYS[x.getDay()]}<b>${x.getDate()}</b></div>`; }).join('')}</div>${weekBars(days, t)}`
        : `<div class="week-grid homewk"><div></div>${days.map(d => { const x = parseYmd(d); return `<div class="wd ${d === t ? 'today' : ''}">${DAYS[x.getDay()]}<b>${x.getDate()}</b></div>`; }).join('')}${rows}</div>`}
      ${legendHtml(used.length ? used : Object.keys(TYPES).filter(k => sportOn(k)))}
    </section>`,
    stats: `<div class="sech"><b>${state.active === me.uid ? 'Vikan þín í tölum' : `Vikan hjá ${esc(pname(state.active))} í tölum`}</b>
      <span class="tiny">${DAYS[ws.getDay()]} ${ws.getDate()}. ${MON[ws.getMonth()]} – ${DAYS[we.getDay()]} ${we.getDate()}. ${MON[we.getMonth()]}${ui.weekOffset === 0 ? ', það sem af er' : ''}</span></div>
    <div class="stats">
      <div class="stat glass"><div class="l">Æfingar</div><div class="v">${weekSess.length}</div></div>
      <div class="stat glass"><div class="l">Vegalengd${swimM ? `, + ${nf(swimM)} m sund` : ''}</div><div class="v">${nf(km, 1)} <small>km</small></div></div>
      <div class="stat glass"><div class="l">Lyft</div><div class="v">${vol >= 10000 ? `${nf(vol/1000, 1)} <small>tonn</small>` : `${nf(vol)} <small>kg</small>`}</div></div>
      <div class="stat glass"><div class="l">Tími</div><div class="v">${nf(mins)} <small>mín</small></div></div>
    </div>`,
    food: foodCard(),
    month: settings.homeHidden.includes('month') ? '' : monthCard(),
    kudos: installCard('home') + commentCard() + kudosCard(),
    summary: summaryCard(),
    muscles: musclesCard(days),
    goals: state.active === me.uid ? homeGoalsCard() : '',
    recent: `<h2>Síðustu æfingar</h2>
    ${recent.length ? `<ul class="list glass">${recent.map(itemHtml).join('')}</ul>` : `<div class="glass empty">Ekkert skráð ennþá. Fyrsta æfingin birtist hér um leið og hún er vistuð.</div>`}`,
    prs: prs.length ? `<h2>Þyngstu settin</h2><div class="prs">${prs.map(p => `<div class="pr glass"><div class="n">${esc(exName(p.id))}</div><div class="k">${p.best.timed ? `${p.best.best < 60 ? p.best.best : secRaw(p.best.best)} <small>${p.best.best < 60 ? 'sek' : 'mín'}</small>` : `${nf(p.best.best, 1)} <small>kg</small>`}</div><div class="tiny">${fmtDate(p.best.date)}</div></div>`).join('')}</div>` : ''
  };
  /* Röð og sýnileiki spjalda kemur úr stillingum */
  /* Skráð er með hnappinum fyrir miðju í flipastikunni, svo enginn sér hnappur á forsíðunni */
  /* Á breiðum skjá (t.d. opinn Fold á hlið) fara stóru spjöldin í aðaldálk og hin í hliðardálk.
     order heldur röðinni sem notandinn valdi þegar allt er í einum dálki. */
  const SIDE = ['month', 'goals', 'kudos', 'prs', 'summary', 'muscles'];
  let mainHtml = '', sideHtml = '';
  settings.homeCards.filter(id => !settings.homeHidden.includes(id)).forEach((id, i) => {
    if (!parts[id]) return;
    const h = `<div class="hpart hp-${id}" style="order:${i}">${parts[id]}</div>`;
    if (SIDE.includes(id)) sideHtml += h; else mainHtml += h;
  });
  view.innerHTML = `
    ${verifyBanner()}
    <div class="hhead"><div class="eyebrow">${DAYSFULL[now.getDay()]} ${now.getDate()}. ${MONFULL[now.getMonth()]}</div>
    <h1>${title}</h1>${yearChip(now)}</div>
    <div class="homegrid"><div class="hmain">
    ${state.profiles.length < 2 && !(household && (household.locked || household.split)) ? `<div class="hpart hp-invite" style="order:-1"><div class="glass" style="padding:16px;margin-bottom:12px"><b>Bjóddu maka að vera með.</b>
      <p class="muted" style="margin:4px 0 10px">Makinn sér allt og getur skráð fyrir ykkur bæði. Vinum bætirðu við í Vinir-flipanum.</p>
      <button class="btn primary" data-act="invite">Senda boðshlekk</button></div></div>` : ''}
    ${mainHtml}</div><div class="hside">${sideHtml}</div></div>
    <button class="btn ghost block hedit" data-act="homeedit">${GRIP}<span>Raða spjöldum</span></button>`;
}
function kudosCard(){
  if (state.active !== me.uid) return '';
  const got = receivedKudos(7); if (!got.length) return '';
  const names = [...new Set(got.map(g => kName(g.v)))];
  const who = names.length > 2 ? `${names.slice(0, 2).join(', ')} og fleiri` : names.join(' og ');
  const emo = [...new Set(got.map(g => REACTS[kReact(g.v)].e))].slice(0, 4).join('');
  return `<button class="glass kcard" data-act="kudosopen"><span class="kemo">${emo}</span><span><b>${esc(who)}</b> ${got.length === 1 ? `hrósaði æfingunni þinni frá ${fmtDate(got[0].date)}` : `gáfu þér ${got.length} hrós í vikunni`}<span class="tiny" style="display:block">Ýttu til að sjá fyrir hvað</span></span>${ICON.r}</button>`;
}
function itemHtml(s){
  const m = summary(s);
  return `<li><button class="item" data-edit="${esc(s.id)}"><span class="bar" style="background:${tc(TYPES[s.type] ? s.type : 'other')}"></span>
    <span><div class="t">${esc(m.title)}${effPill(effortOf(s))}${pbPill(s)}</div><div class="s">${esc(m.sub)}</div>${cardioPills(s.cardio)}${spaPills(spaTotals(s.spa), s.stretch)}${m.extra ? `<div class="tiny">${esc(m.extra)}</div>` : ''}</span>
    <span class="d"><span class="edhint" aria-hidden="true">${PENCIL}</span>${fmtDate(s.date)}${ui.histBoth && ui.tab === 'history' ? `<br>${esc(pname(s.profileId))}` : ''}${(() => { const b = kudosBadge(kudosOf(s.profileId, s.id)); return b ? `<br>${b}` : ''; })()}</span></button></li>`;
}

/* Skrá */
function renderLog(){
  if (!draft && ui.planPreview) return renderPlanPreview();
  if (!draft){
    const mine = Object.keys(TYPES).filter(k => sportOn(k)), rest = Object.keys(TYPES).filter(k => !sportOn(k));
    view.innerHTML = `<div class="eyebrow">Skráð á ${esc(pname(state.active))}</div><h1>Hvað á að gera?</h1>
      ${state.active === me.uid ? `<div class="watchrow glass"><button class="watchbtn" data-act="importopen"><span class="wic">${WATCH}</span>
        <span><b>Sækja æfingar úr úri</b><span class="tiny">Samsung, Garmin, Strava og fleira</span></span></button>
        <button class="ibtn" data-act="importhelp" aria-label="Leiðbeiningar fyrir hvert úr">i</button></div>` : ''}
      ${sportOn('lift') && state.active === me.uid ? `<button class="plancard glass" data-act="planopen"><span class="pic">${sportIcon('lift', 22)}</span>
        <span><b>Æfingaplan</b><span class="tiny">Veldu vöðvaflokk og markmið, appið setur upp æfinguna fyrir þig</span></span>${ICON.r}</button>` : ''}
      ${state.active === me.uid ? quickSection() : ''}
      <div class="types">${mine.map(k => { const T = TYPES[k]; return `<button class="type glass" style="--tc:${tc(k)}" data-newtype="${k}"><i></i><b>${T.name}</b><span>${T.hint}</span></button>`; }).join('')}</div>
      ${rest.length ? `<details class="more"${ui.moreOpen ? ' open' : ''}><summary>Fleiri íþróttir</summary><div class="opts" style="padding:8px 0 0">${rest.map(k => `<button class="chip spachip" data-newtype="${k}"><i style="background:${tc(k)}"></i>${TYPES[k].name}</button>`).join('')}</div>
        <p class="tiny">Veldu í Stillingum hvaða íþróttir birtast sem flísar.</p></details>` : ''}`;
    return;
  }
  draft.type === 'lift' ? renderLift() : renderCardio();
}
const isNewDraft = () => !state.sessions.some(s => s.id === draft.id);
/* Ný æfing í vinnslu með gögnum hvarf áður þegjandi ef önnur æfing var opnuð (t.d. til að skoða síðustu æfingu). Nú er spurt fyrst. */
const draftHasData = () => !!draft && isNewDraft() && !!((draft.exercises || []).some(x => (x.sets || []).length)
  || ['cardio', 'spa', 'prs'].some(k => (draft[k] || []).length) || draft.stretchOn
  || ['distRaw', 'durRaw', 'hrRaw', 'notes', 'title', 'course', 'grade', 'result', 'score', 'points', 'balls', 'longest', 'rounds', 'runs', 'elevation', 'wod', 'wodDesc', 'intensity', 'resTime', 'resRounds'].some(k => String(draft[k] ?? '').trim()));
function okToDrop(){
  if (!draftHasData()) return true;
  if (!confirm('Þú ert með æfingu í gangi sem er ekki vistuð. Henda henni og halda áfram?')) return false;
  draft = null; saveDraft(); return true;
}
function edTop(){
  return `${draft.profileId !== me.uid ? `<div class="forwho">${avatar(draft.profileId, 22, pname(draft.profileId))}<span>Skráð á <b>${esc(pname(draft.profileId))}</b></span></div>` : ''}<div class="ed-top">
    <button class="roundbtn glass" data-act="cancel" aria-label="${isNewDraft() ? 'Hætta við' : 'Loka'}">${ICON.x}</button>
    ${draft.startedAt ? `<span class="timer" data-timer="session"></span>` : `<span class="timer">${fmtDate(draft.date)}</span>`}
    <button class="btn primary finishbtn" data-act="savelog">${draft.type === 'lift' && isNewDraft() ? `${CHECKC} Ljúka æfingu` : 'Vista'}</button></div>`;
}
function renderLift(){
  const exs = draft.exercises;
  if (draft.cur >= exs.length) draft.cur = Math.max(0, exs.length - 1);
  const ex = exs[draft.cur];
  let body;
  if (!ex){
    body = `${cardioEditor('pre')}<div class="glass" style="padding:22px;text-align:center;margin-top:12px"><b>Veldu fyrstu æfinguna</b><p class="muted" style="margin:6px 0 14px">Þú sérð hvað þú tókst síðast í hverju setti.</p>
      <button class="btn primary" data-act="pickex">Velja æfingu</button></div>
      ${draft.profileId === me.uid ? `<button class="plancard glass" style="margin-top:12px" data-act="planopen"><span class="pic">${sportIcon('lift', 22)}</span>
        <span><b>Eða láttu appið setja upp æfinguna</b><span class="tiny">Veldu vöðvaflokk og markmið: styrkur, pump eða þol</span></span>${ICON.r}</button>` : ''}`;
  } else {
    const last = lastSetsOf(ex), lp = lastPerformance(ex.exId, draft.id, draft.profileId);
    const editing = draft.editSet != null, si = editing ? draft.editSet : ex.sets.length;
    const dropping = !editing && draft.dropOf != null && ex.sets[draft.dropOf] ? ex.sets[draft.dropOf] : null, dropN = dropping ? (dropping.drops || []).length : 0;
    const stype = editing ? (ex.sets[si] && ex.sets[si].type) || 'normal' : dropping ? 'drop' : exKind(ex) !== 'reps' && draft.setType === 'drop' ? 'normal' : (draft.setType || 'normal');
    const workN = ex.sets.filter(st => st.type !== 'warm').length;     /* vinnusett (upphitun telst ekki með) */
    const wi = editing ? ex.sets.slice(0, si + 1).filter(st => st.type !== 'warm').length : workN + 1;
    const kind = exKind(ex), prevSame = last[wi - 1];
    if (!ex.cur || (kind === 'time') !== (ex.cur.sec != null) || (kind === 'bw' && !ex.cur.mode)) ex.cur = suggestion(ex);   /* tegund eigin æfingar breytt */
    const cur = ex.cur;
    if (kind === 'bw' && draft.bwRaw == null){ const g = bwGuess(draft.profileId); draft.bwRaw = g ? fmtIn(g) : ''; }
    const tm = !editing && draft.timed && draft.timed.ei === draft.cur ? draft.timed : null;
    const g = ssGroup(exs, draft.cur), gi = g ? g.idx.indexOf(draft.cur) : -1;
    const next = g ? exs[g.idx[g.idx.length - 1] + 1] : exs[draft.cur + 1];
    const round = g ? Math.min(...g.idx.map(i => exs[i].sets.filter(st => st.type !== 'warm').length)) + 1 : 0;
    const setLabel = editing ? `${PENCIL} Breyta ${stype === 'warm' ? 'upphitunarsetti' : `setti ${wi}`}` : stype === 'warm' ? 'Upphitunarsett' : dropping ? `Sett ${workN} · drop ${dropN + 1}` : `Sett ${wi}`;
    const btnLabel = dropping ? `Skrá drop ${dropN + 1}` : stype === 'warm' ? 'Skrá upphitun' : stype === 'drop' ? 'Skrá byrjun' : g ? `Skrá ${g.letter}${gi + 1}` : `Skrá sett ${wi}`;
    const jl = !editing && justLogged && justLogged.ei === draft.cur && Date.now() - justLogged.at < 1100;
    const lastWork = ex.sets.filter(st => st.type !== 'warm').slice(-1)[0] || prevSame;
    kpLift = { sub: setLabel.replace(PENCIL, '').trim(), editing, btnLabel: editing ? 'Uppfæra sett' : btnLabel,
      kgTitle: kind === 'bw' ? (cur.mode === 'assist' ? 'Létting' : 'Aukaþyngd') : null,
      prev: stype === 'warm' ? null : prevSame || last[last.length - 1] || null, stype,
      same: lastWork && num(lastWork.reps) ? String(num(lastWork.reps)) : '', last: prevSame && stype !== 'warm' ? setTxtFull(prevSame) : '' };
    body = `
      ${draft.plan ? `<div class="planbar"><span class="pill">${esc(draft.plan.name)}</span><span class="pill">${GOALS[draft.plan.goal] ? GOALS[draft.plan.goal].name : ''}</span></div>` : ''}
      <div class="exhead">
        <div class="k ${g ? 'ssk' : ''}">${g ? `${LINKI} Súpersett ${g.letter} · umferð ${round}` : `Æfing ${draft.cur + 1} af ${exs.length}`}</div>
        <div class="nm">${g ? `<span class="ssb">${g.letter}${gi + 1}</span>` : ''}${esc(ex.name || exName(ex.exId))}${guideBtn(ex.exId)}</div>
        <div class="last">${lp ? `Síðast ${fmtDate(lp.date)}: ${lp.sets.map(setTxtFull).join(', ')}` : 'Fyrsta skiptið, engar fyrri tölur'}</div>
        ${g ? `<div class="ssrow">${g.idx.map((i, k) => `<button class="ssmini ${i === draft.cur ? 'on' : ''}" data-act="curex" data-ei="${i}"><b>${g.letter}${k + 1}</b> ${esc(exs[i].name || exName(exs[i].exId))}</button>`).join(`<span aria-hidden="true">${LINKI}</span>`)}
            <button class="linkbtn" data-act="ssunpair">Losa</button></div>`
          : `<button class="linkbtn sslink" data-act="ssopen">${LINKI} Para í súpersett</button>`}
      </div>
      ${planTargetBox(ex)}
      ${kindRow(ex)}
      ${ex.t && ex.t.note && !ex.sets.length ? `<div class="tiny" style="margin:-4px 4px 10px">${esc(ex.t.note)}</div>` : ''}
      <section class="glass setcard ${stype !== 'normal' ? 'st-' + stype : ''}" aria-label="${stype === 'warm' ? 'Upphitunarsett' : `Sett ${wi}`}">
        <div class="row1"><b>${setLabel}</b>
          ${kind === 'reps' && whOn() && !tm ? `<button type="button" class="whgear" data-act="whgear"><span data-whgl></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>`
            : prevSame && stype !== 'warm' ? `<span class="lastpill"><span>Síðast </span>${setTxtFull(prevSame)}</span>` : (last.length && stype !== 'warm' ? `<span class="lastpill"><span>Síðast ${last.length} sett</span></span>` : '')}</div>
        ${!editing && !dropping && !tm ? `<div class="stypes ${kind !== 'reps' ? 'n3' : ''}" role="group" aria-label="Tegund setts">${[['normal', 'Venjulegt'], ['drop', 'Drop'], ['warm', 'Upphitun'], ['fail', 'Til þrots']].filter(([k]) => k !== 'drop' || kind === 'reps').map(([k, l]) =>
          `<button data-act="settype" data-v="${k}" aria-pressed="${stype === k}" class="sty-${k}">${l}</button>`).join('')}</div>` : ''}
        ${dropping ? `<ul class="droprows"><li class="dr done"><span class="tg d">1</span><span>Byrjun</span><b>${setTxt(dropping)}</b>${CHECK}</li>
          ${dropping.drops.map((x, k) => `<li class="dr done"><span class="tg d">${k + 2}</span><span>Drop ${k + 1}</span><b>${setTxt(x)}</b>${CHECK}</li>`).join('')}
          <li class="dr cur"><span class="tg d">${dropping.drops.length + 2}</span><span>Drop ${dropping.drops.length + 1}</span><span class="tiny">${DROPI} léttara, engin hvíld</span></li></ul>` : ''}
        ${tm ? timedBox() : setInputs(kind, cur)}
        ${tm ? '' : editing ? `<button class="bigbtn" data-act="doneset">Uppfæra sett</button>`
          : kind === 'time' ? timedBtns(cur, stype, btnLabel, jl, next)
          : `<div class="setbtns">${jl ? `<button class="bigbtn logged" data-act="doneset" data-lbl="${esc(btnLabel)}" aria-live="polite">${CHECK} ${esc(justLogged.label)}</button>` : `<button class="bigbtn" data-act="doneset">${btnLabel}</button>`}
            ${dropping ? `<button class="bigbtn alt" data-act="dropend">Ljúka setti<small>${dropping.drops.length + 1} ${dropping.drops.length ? 'þyngdir' : 'þyngd'}</small></button>`
              : `<button class="bigbtn alt" data-act="donelast" aria-label="Skrá síðasta settið og ${next ? `fara í ${esc(next.name || exName(next.exId))}` : 'velja næstu æfingu'}">Næsta æfing →<small>${next ? esc(next.name || exName(next.exId)) : 'Velja æfingu'}</small></button>`}</div>`}
        ${editing ? `<button class="btn ghost block" data-act="canceledit">Hætta við breytingu</button>` : ''}
        ${g && !editing && !dropping ? `<div class="tiny ssnote">${gi < g.idx.length - 1 ? `Engin hvíld: næst kemur ${g.letter}${gi + 2} ${esc(exs[g.idx[gi + 1]].name || exName(exs[g.idx[gi + 1]].exId))}` : 'Hvíld eftir þetta sett, svo aftur í ' + g.letter + '1'}</div>` : ''}
      </section>
      ${draft.lastSetAt && !dropping && !tm ? `<div class="rest glass" data-rest ${ex.t && ex.t.rest ? `data-target="${ex.t.rest}"` : ''}><span class="muted">Hvíld</span><b data-timer="rest"></b>${ex.t && ex.t.rest ? `<span class="tiny" data-resthint>af ${restTxt(ex.t.rest)}</span>` : ''}</div>` : ''}
      ${ex.sets.length ? `<div class="donehint tiny">${PENCIL} Ýttu á sett til að laga þyngd eða endurtekningar</div>
      <ul class="done glass list" aria-label="Skráð sett, nýjasta efst">${(() => { let wn = 0; return ex.sets.map((st, i) => { const work = st.type !== 'warm'; if (work) wn++;
        const c = work ? compare(st, last[wn - 1], ex) : null, tag = setTag(st, wn);
        return `<li class="${draft.editSet === i ? 'editing' : ''}${justLogged && justLogged.ei === draft.cur && justLogged.si === i && Date.now() - justLogged.at < 1100 ? ' fresh' : ''}${st.type ? ' t-' + st.type : ''}"><span class="sn">${tag}</span>
          <button class="sv" data-act="editset" data-si="${i}" aria-label="Breyta ${work ? `setti ${wn}` : 'upphitunarsetti'}: ${setTxtFull(st)}">${setTxtFull(st, true)}${st.add != null && num(st.bw) ? ` <span class="bwk">${nf(num(st.kg), 2)} kg</span>` : ''}<small>${draft.editSet === i ? 'Verið að breyta' : !work ? 'Upphitun, telst ekki í met' : st.type === 'fail' ? 'Til þrots' : last[wn - 1] ? `Síðast ${setTxtFull(last[wn - 1])}` : 'Ekkert sett síðast'}</small></button>
          <span class="svpen" aria-hidden="true">${PENCIL}</span>
          <span class="cmp ${c && !c.up ? 'down' : ''}">${c ? c.t : ''}</span>
          <button class="xbtn" data-act="rmset" data-si="${i}" aria-label="Eyða setti">${ICON.x}</button></li>`; }).reverse().join(''); })()}</ul>` : ''}
      <div style="display:flex;gap:10px;margin-top:12px">
        ${next ? `<button class="btn primary ${ex.t && workN >= ex.t.sets ? 'pulse' : ''}" style="flex:1" data-act="curex" data-ei="${exs.indexOf(next)}">Næst: ${esc(next.name || exName(next.exId))}</button>` : `<button class="btn primary" style="flex:1" data-act="pickex">Bæta við æfingu</button>`}
      </div>`;
  }
  view.innerHTML = `${edTop()}
    ${!isNewDraft() ? `<div class="editbar glass">${PENCIL}<span><b>Þú ert að breyta æfingu</b><span class="tiny">Breytingar vistast þegar þú ýtir á Vista.</span></span>
      <label class="edate"><span class="tiny">Dagsetning</span><input class="in" id="ddate" type="date" data-field="date" value="${esc(draft.date)}"></label></div>` : ''}
    <div class="lsplit"><div class="lmain">
    <div class="chips" role="group" aria-label="Æfingar í þessari lotu">
      ${exs.map((e, i) => `${e.ss && i > 0 && exs[i - 1].ss === e.ss ? `<span class="sschain" aria-hidden="true">${LINKI}</span>` : ''}<button class="chip ${e.ss ? 'ssc' : ''}" data-act="curex" data-ei="${i}" aria-pressed="${i === draft.cur}">${e.ss ? `<b class="ssl">${e.ss}${exs.slice(0, i + 1).filter(x => x.ss === e.ss).length}</b>` : ''}${esc(e.name || exName(e.exId))}<small>${e.sets.filter(st => st.type !== 'warm').length}</small></button>`).join('')}
      <button class="chip" data-act="pickex">+ Æfing</button>
    </div>
    ${body}
    </div><div class="lside">
    ${ex ? `${draft.cdPre || (draft.cardio || []).some(x => x.when === 'pre') ? cardioEditor('pre') : ''}${cardioEditor('post')}` : ''}
    <label class="f" for="notes">Athugasemd</label>
    <textarea class="in" id="notes" data-field="notes" placeholder="Hvernig gekk?">${esc(draft.notes ?? '')}</textarea>
    <div class="grid2">
      ${isNewDraft() ? `<div><label class="f" for="ddate">Dagsetning</label><input class="in" id="ddate" type="date" data-field="date" value="${esc(draft.date)}"></div>` : ''}
      <div><label class="f" for="dur">Heildartími</label><input class="in" id="dur" data-field="dur" ${kpf('dur', 'f-dur')} placeholder="${draft.startedAt ? 'Reiknast sjálfur' : 't.d. 55'}" value="${esc(draft.durRaw ?? '')}"></div>
    </div>
    ${spaEditor()}
    ${ex ? `<button class="btn ghost block" style="margin-top:12px" data-act="rmex">Fjarlægja ${esc(ex.name || exName(ex.exId))} úr lotunni</button>` : ''}
    <button class="cta savebottom" data-act="savelog">${isNewDraft() ? `${CHECKC} Ljúka æfingu` : 'Vista breytingar'}</button>
    <button class="btn ghost block" style="margin-top:8px" data-act="tplopen">Vista sem sniðmát</button>
    ${shareRow()}
    ${!isNewDraft() ? commentsBlock(draft.profileId, draft.id, draft.profileId === me.uid ? null : draft) : ''}
    ${!isNewDraft() ? `<button class="btn ghost danger block" data-act="dellog">Eyða þessari æfingu</button>` : ''}
    </div></div>`;
}
/* ---------- Reitir setts eftir tegund æfingar (3.9) ---------- */
const PLAYI = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6L19 12z" fill="currentColor"/></svg>';
const SWI = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M10 2.5h4"/></svg>';
const SEC_PRESETS = [20, 30, 45, 60, 90, 120];
function setInputs(kind, cur){
  const reps = `<div class="stepper">
          <button data-act="step" data-k="reps" data-d="-1" aria-label="Færri reps">−</button>
          <div class="val"><input data-cur="reps" data-kp="reps" data-kpid="c-reps" data-kpdock inputmode="${kpIm('numeric')}" autocomplete="off" aria-label="Endurtekningar" value="${esc(cur.reps)}" placeholder="0"><div class="u">reps</div></div>
          <button data-act="step" data-k="reps" data-d="1" aria-label="Fleiri reps">+</button>
        </div>`;
  if (kind === 'time'){ const v = parseSec(cur.sec);
    return `<div class="stepper">
          <button data-act="step" data-k="sec" data-d="-1" aria-label="Styttri tími">−</button>
          <div class="val"><input data-cur="sec" ${kpf('sec', 'c-sec')} aria-label="Tími í mínútum og sekúndum" value="${esc(cur.sec)}" placeholder="0:30"><div class="u">mín:sek</div></div>
          <button data-act="step" data-k="sec" data-d="1" aria-label="Lengri tími">+</button>
        </div>
        <div class="secpre" role="group" aria-label="Algengir tímar">${SEC_PRESETS.map(x => `<button data-act="secpre" data-v="${x}" aria-pressed="${v === x}">${secRaw(x)}</button>`).join('')}</div>`; }
  if (kind === 'bw'){ const mode = cur.mode || 'body', as = mode === 'assist';
    return `<div class="bwseg" role="group" aria-label="Eigin þyngd, aukaþyngd eða létting">${[['body', 'Eigin þyngd'], ['plus', '+ Aukaþyngd'], ['assist', '− Létting']].map(([k, l]) =>
        `<button data-act="bwmode" data-v="${k}" aria-pressed="${mode === k}">${l}</button>`).join('')}</div>
        ${mode !== 'body' ? `<div class="stepper">
          <button data-act="step" data-k="kg" data-d="-1" aria-label="${as ? 'Minni létting' : 'Minni aukaþyngd'}">−</button>
          <div class="val"><input data-cur="kg" data-kp="kg" data-kpid="c-kg" data-kpdock inputmode="${kpIm('decimal')}" autocomplete="off" aria-label="${as ? 'Létting í kg' : 'Aukaþyngd í kg'}" value="${esc(cur.kg)}" placeholder="0"><div class="u">${as ? 'kg létting' : 'kg aukalega'}</div></div>
          <button data-act="step" data-k="kg" data-d="1" aria-label="${as ? 'Meiri létting' : 'Meiri aukaþyngd'}">+</button>
        </div>` : ''}
        <div class="bwrow"><label for="bwin">Líkamsþyngd</label><span class="unitwrap"><input class="in" id="bwin" data-field="bwRaw" ${kpf('dec', 'f-bw')} placeholder="t.d. 80" value="${esc(draft.bwRaw || '')}"><span class="unit">kg</span></span>
          <span class="bwtot" data-bwtot aria-live="polite">${bwTotHtml()}</span></div>
        <div class="divider"></div>${reps}`; }
  if (whOn()) return whHtml(cur);
  return `<div class="stepper">
          <button data-act="step" data-k="kg" data-d="-1" aria-label="Minnka þyngd">−</button>
          <div class="val"><input data-cur="kg" data-kp="kg" data-kpid="c-kg" data-kpdock inputmode="${kpIm('decimal')}" autocomplete="off" aria-label="Þyngd í kg" value="${esc(cur.kg)}" placeholder="0"><div class="u">kg</div></div>
          <button data-act="step" data-k="kg" data-d="1" aria-label="Auka þyngd">+</button>
        </div>
        <div class="divider"></div>
        ${reps}`;
}
/* Aukaþyngd/létting í reitunum sem tala (+ eða −) */
const curAdd = c => { const m = (c && c.mode) || 'body'; return m === 'body' ? 0 : (num(c.kg) || 0) * (m === 'assist' ? -1 : 1); };
function bwTotHtml(){
  const ex = curEx(); if (!ex || !ex.cur) return '';
  const a = curAdd(ex.cur), bw = num(draft.bwRaw);
  if (!bw) return '<span class="tiny">Settu inn líkamsþyngd til að sjá heildarþyngdina</span>';
  return `<span class="tiny">Heildarþyngd${a ? ` (${nf(bw, 2)} ${a < 0 ? '−' : '+'} ${nf(Math.abs(a), 2)})` : ''}</span><b>${nf(Math.max(0, bw + a), 2)} kg</b>`;
}
function paintBwTot(){ const el = view.querySelector('[data-bwtot]'); if (el) el.innerHTML = bwTotHtml(); }
/* Eigin æfing: hvernig hún er skráð (þyngd og reps, eigin þyngd eða tími). Aðeins á meðan engin sett eru skráð. */
function kindRow(ex){
  const c = (state.customExercises || []).find(e => e.id === ex.exId);
  if (!c || ex.sets.length) return '';
  const k = exKind(ex);
  return `<div class="kindrow"><span class="tiny">Skráð sem</span><div class="bwseg" role="group" aria-label="Hvernig æfingin er skráð">${[['reps', 'Þyngd og reps'], ['bw', 'Eigin þyngd'], ['time', 'Tími']].map(([v, l]) =>
    `<button data-act="exkind" data-v="${v}" aria-pressed="${k === v}">${l}</button>`).join('')}</div></div>`;
}
function timedBtns(cur, stype, btnLabel, jl, next){
  const v = parseSec(cur.sec), sw = stype === 'fail';
  const go = sw ? `${SWI}<span class="gl">Taka tíma</span>` : `${PLAYI}<span class="gl">Telja niður${v ? ` ${secRaw(v)}` : ''}</span>`;
  return `${jl ? `<button class="bigbtn logged" data-act="timedgo" aria-live="polite">${CHECK} ${esc(justLogged.label)}</button>` : `<button class="bigbtn go" data-act="timedgo">${go}</button>`}
        ${sw ? '<div class="tiny tmhint">Skeiðklukka: haltu eins lengi og þú getur og ýttu á Stöðva þegar þú hættir.</div>' : ''}
        <div class="setbtns"><button class="bigbtn alt" data-act="doneset">${esc(btnLabel)}<small data-tmman>${v ? `${fmtSec(v)}, án tímatöku` : 'Settu inn tíma'}</small></button>
          <button class="bigbtn alt" data-act="donelast" aria-label="${next ? `Fara í ${esc(next.name || exName(next.exId))}` : 'Velja næstu æfingu'}">Næsta æfing →<small>${next ? esc(next.name || exName(next.exId)) : 'Velja æfingu'}</small></button></div>`;
}
function paintTimedLbl(){
  const ex = curEx(); if (!ex || !ex.cur) return; const v = parseSec(ex.cur.sec);
  const gl = view.querySelector('.bigbtn.go .gl'); if (gl && !/Taka/.test(gl.textContent)) gl.textContent = `Telja niður${v ? ` ${secRaw(v)}` : ''}`;
  const m = view.querySelector('[data-tmman]'); if (m) m.textContent = v ? `${fmtSec(v)}, án tímatöku` : 'Settu inn tíma';
  view.querySelectorAll('[data-act="secpre"]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v === v)));
}

/* ---------- Niðurtalning og skeiðklukka í tímaæfingum ----------
   draft.timed = { ei, at, lead, dur } (dur null = skeiðklukka). Tíminn er reiknaður út frá `at`, svo hann heldur
   rétt áfram þótt skjárinn sé teiknaður upp á nýtt, appið fari í bakgrunn eða síðan sé opnuð aftur. */
const TM_LEAD = 5;
let timedIv = null, timedCue = '', actx = null, wakeLock = null;
const soundOn = () => LS.get('aefingabokin.tmsound') !== 'off';
function beep(freq, ms, vol = 0.2){
  if (!soundOn()) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    actx = actx || new AC(); if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = 'sine'; o.frequency.value = freq; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000); o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + ms / 1000 + 0.03);
  } catch(e){}
}
const buzz = p => { if (navigator.vibrate) try { navigator.vibrate(p); } catch(e){} };
async function wakeOn(){ try { if ('wakeLock' in navigator && !wakeLock){ wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch(e){} }
function wakeOff(){ try { if (wakeLock) wakeLock.release(); } catch(e){} wakeLock = null; }
function timedNow(){
  const tm = draft && draft.timed; if (!tm) return null;
  const now = Date.now(), t0 = tm.at + tm.lead * 1000, lead = now < t0, el = Math.max(0, (now - t0) / 1000);
  return { tm, lead, leadLeft: (t0 - now) / 1000, el, left: tm.dur ? Math.max(0, tm.dur - el) : null };
}
function timedView(){
  const n = timedNow(); if (!n) return null; const { tm } = n;
  if (n.lead) return { cls: 'lead', lbl: 'Komdu þér í stöðu', t: String(Math.ceil(n.leadLeft)), sub: tm.dur ? `Svo ${fmtSec(tm.dur)}` : 'Svo fer skeiðklukkan af stað', p: (1 - n.leadLeft / tm.lead) * 100, btn: 'Byrja strax' };
  if (!tm.dur) return { cls: 'run sw', lbl: 'Tími', t: secRaw(Math.floor(n.el)), sub: 'Ýttu á Stöðva þegar þú hættir', p: (n.el % 60) / 60 * 100, btn: 'Stöðva og skrá' };
  const left = Math.ceil(n.left - 1e-6);
  return { cls: `run${left <= 3 ? ' last' : ''}`, lbl: 'Eftir', t: secRaw(left), sub: `af ${fmtSec(tm.dur)}`, p: Math.min(100, n.el / tm.dur * 100), btn: 'Stöðva og skrá' };
}
function timedBox(){
  const v = timedView() || { cls: '', lbl: '', t: '', sub: '', p: 0, btn: '' }, so = soundOn();
  return `<div class="tmbox ${v.cls}" data-tm>
          <div class="tmring" style="--p:${v.p.toFixed(1)}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="tr" cx="60" cy="60" r="53"/><circle class="tp" cx="60" cy="60" r="53" pathLength="100"/></svg>
            <div class="tmv" role="timer" aria-live="off"><span data-tml>${v.lbl}</span><b data-tmt>${v.t}</b><small data-tms>${v.sub}</small></div></div>
          <div class="setbtns"><button class="bigbtn" data-act="timedstop" data-tmb>${v.btn}</button><button class="bigbtn alt" data-act="timedcancel">Hætta við</button></div>
          <button class="linkbtn tmsnd" data-act="timedsound" aria-pressed="${so}">${so ? 'Hljóð á' : 'Hljóð af'}</button>
        </div>`;
}
function timedPaint(){
  const box = view.querySelector('[data-tm]'), v = timedView(); if (!box || !v) return;
  box.className = `tmbox ${v.cls}`;
  const set = (sel, txt) => { const el = box.querySelector(sel); if (el && el.textContent !== txt) el.textContent = txt; };
  set('[data-tml]', v.lbl); set('[data-tmt]', v.t); set('[data-tms]', v.sub); set('[data-tmb]', v.btn);
  const r = box.querySelector('.tmring'); if (r) r.style.setProperty('--p', v.p.toFixed(1));
}
function timedRun(){ if (!timedIv) timedIv = setInterval(timedTick, 100); }
function timedHalt(){ clearInterval(timedIv); timedIv = null; timedCue = ''; wakeOff(); }
function timedTick(){
  const n = timedNow(); if (!n){ timedHalt(); return; }
  const { tm } = n;
  if (!n.lead && !tm.go){ tm.go = true; saveDraft(); if (n.el < 2){ beep(1320, 280); buzz(90); } }
  const left = n.lead ? n.leadLeft : n.left, c = left != null ? Math.ceil(left - 1e-6) : 0, cue = `${n.lead ? 'l' : 'r'}${c}`;
  if (left != null && c >= 1 && c <= 3 && cue !== timedCue){ timedCue = cue; beep(n.lead ? 660 : 880, 120); if (!n.lead) buzz(30); }
  if (!n.lead && tm.dur && n.el >= tm.dur){ timedFinish(tm.dur, true); return; }
  timedPaint();
}
function timedStart(){
  const ex = curEx(); if (!ex || exKind(ex) !== 'time') return;
  const sw = (draft.setType || 'normal') === 'fail', dur = sw ? null : parseSec(ex.cur.sec);
  if (!sw && !dur) return toast('Settu inn tíma');
  dropEdit(); draft.timed = { ei: draft.cur, at: Date.now(), lead: TM_LEAD, dur };
  justLogged = null; beep(440, 1, 0.0002);   /* opnar hljóðið á meðan smellurinn er í gangi (vafrar leyfa ekki hljóð annars) */
  wakeOn(); saveDraft(); render(); timedRun();
}
/* Lokið: sjálfkrafa þegar niðurtalningin klárast, eða „Stöðva og skrá“ (tíminn sem náðist er skráður) */
function timedFinish(sec, auto){
  const tm = draft && draft.timed; if (!tm) return;
  draft.timed = null; timedHalt();
  if (auto){ beep(1320, 600, 0.25); buzz([220, 90, 220]); }
  if (!draft.exercises[tm.ei]){ saveDraft(); render(); return; }
  leaveEdit(); draft.cur = tm.ei;
  const s = auto ? Math.round(sec) : Math.floor(sec + 1e-6);   /* stöðvað: heilar sekúndur sem náðust, eins og skeiðklukkan sýnir */
  if (s < 1){ saveDraft(); render(); return toast('Of stutt til að skrá'); }
  const ex = curEx(), name = ex.name || exName(ex.exId);
  doneSet(s);
  if (ui.tab !== 'log') toast(`${name}: ${fmtSec(s)} skráð`);
}
function timedStop(){
  const n = timedNow(); if (!n) return;
  if (n.lead){ n.tm.at = Date.now() - n.tm.lead * 1000; n.tm.go = true; beep(1320, 280); buzz(90); saveDraft(); timedPaint(); return; }   /* „Byrja strax“ */
  timedFinish(n.tm.dur ? Math.min(n.el, n.tm.dur) : n.el, false);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && draft && draft.timed){ wakeOn(); timedTick(); } });

function renderCardio(){
  const T = TYPES[draft.type] || TYPES.other, cfg = typeCfg(draft.type, draft.sub), f = cfg.fields, unit = cfg.unit;
  const has = k => f.includes(k);
  const others = Object.keys(TYPES).filter(k => k !== 'lift' && (sportOn(k) || k === draft.type));
  const subs = T.subs ? Object.keys(T.subs) : [];
  const numF = (k, label, u, ph) => `<div class="ff"><label for="cf_${k}">${label}</label><div class="unitwrap"><input class="in" id="cf_${k}" data-field="${k}" ${kpf('int', `f-${k}`)} placeholder="${ph || ''}" value="${esc(draft[k] ?? '')}"><span class="unit">${u}</span></div></div>`;
  const txtF = (k, label, ph) => `<div class="ff"><label for="cf_${k}">${label}</label><input class="in" id="cf_${k}" data-field="${k}" placeholder="${ph || ''}" value="${esc(draft[k] ?? '')}"></div>`;
  const small = [];
  if (has('elev')) small.push(numF('elevation', 'Hækkun', 'm', 't.d. 600'));
  if (has('runs')) small.push(numF('runs', 'Ferðir', 'ferðir', 't.d. 12'));
  if (has('par')) small.push(numF('par', 'Par vallar', 'par', draft.sub === 'h9' ? 't.d. 36' : 't.d. 72'));
  if (has('score')) small.push(numF('score', 'Högg', 'högg', draft.sub === 'h9' ? 't.d. 45' : 't.d. 92'));
  if (has('points')) small.push(numF('points', 'Punktar', 'pkt', 'valfrjálst'));
  if (has('balls')) small.push(numF('balls', 'Fjöldi bolta', 'boltar', 't.d. 100'));
  if (has('longest')) small.push(numF('longest', 'Lengsti bolti', 'm', 't.d. 220'));
  if (has('rounds')) small.push(numF('rounds', 'Lotur', 'lotur', 't.d. 6'));
  if (has('hr') && draft.type !== 'run') small.push(numF('hrRaw', 'Meðalpúls', 'slög', 'valfrjálst'));
  view.innerHTML = `${edTop()}
    ${!isNewDraft() ? `<div class="editbar glass">${PENCIL}<span><b>Þú ert að breyta æfingu</b><span class="tiny">Dagsetninguna og allt annað má laga hér. Breytingar vistast þegar þú ýtir á Vista.</span></span></div>` : ''}
    <div class="lsplit"><div class="lmain">
    <div class="chips" role="group" aria-label="Íþrótt">${others.map(k => `<button class="chip" data-act="setsport" data-t="${k}" aria-pressed="${k === draft.type}">${TYPES[k].name}</button>`).join('')}</div>
    ${subs.length ? `<div class="opts" style="padding:0 0 4px" role="group" aria-label="Tegund">${subs.map(k => `<button class="chip" data-act="setsub" data-s="${k}" aria-pressed="${draft.sub === k}">${subName(draft.type, k)}</button>`).join('')}
      ${T.customSub ? `<button class="chip" data-act="setsub" data-s="" aria-pressed="${!draft.sub}">${T.customSub}</button>` : ''}</div>` : ''}
    ${has('title') || (T.customSub && !draft.sub) ? txtF('title', T.customSub && !draft.sub ? 'Heiti tímans' : (T.titleLabel || 'Heiti'), T.customSub && !draft.sub ? 't.d. Tabata' : (T.titlePh || '')) : ''}
    ${has('pool') ? `<div class="ff"><span class="flabel">Sundlaug</span><button class="poolbtn glass" data-act="poolpick"><span class="pic" aria-hidden="true">${sportIcon('swim', 20)}</span>
      <span><b>${draft.pool ? esc(draft.pool) : 'Veldu laug'}</b><span class="tiny">${draft.pool ? esc(poolRegion(draft.pool) || 'Þín laug') : 'Laugarnar þínar efst, svo allar í stafrófsröð'}</span></span>${ICON.r}</button></div>` : ''}
    ${has('box') ? txtF('box', 'Box / stöð', 't.d. CrossFit Reykjavík').replace('<input ', '<input list="boxes" ') + `<datalist id="boxes">${[...new Set(state.sessions.filter(x => x.box).map(x => x.box))].map(c => `<option value="${esc(c)}">`).join('')}</datalist>` : ''}
    ${has('wodline') ? txtF('wod', 'Æfing dagsins', 't.d. Fran, eða 5 umferðir af róðri og burpees').replace('<input ', '<input list="wodnames" ') + `<datalist id="wodnames">${[...new Set(state.sessions.filter(x => isWod(x) && x.wod).map(x => x.wod))].map(n => `<option value="${esc(n)}">`).join('')}</datalist>` : ''}
    ${has('pbs') ? `<div class="ff"><span class="flabel">Personal best</span>
      ${(draft.prs || []).map((p, i) => `<div class="pbchip"><span class="pbtro" aria-hidden="true">🏆</span><button class="pbedit" data-pbk="${esc(p.key)}"><b>${esc(p.name)}</b><span>${esc(pbText(p))}</span></button>
        <button class="xbtn" data-act="pbrm" data-i="${i}" aria-label="Fjarlægja ${esc(p.name)}">${ICON.x}</button></div>`).join('')}
      <button class="pbbtn" data-act="pbopen"><span aria-hidden="true">🏆</span>${(draft.prs || []).length ? 'Bæta við öðru PB' : 'Náðirðu personal best?'}</button></div>` : ''}
    ${has('course') ? txtF('course', 'Völlur', 't.d. Grafarholtsvöllur').replace('<input ', '<input list="golfcourses" ') + `<datalist id="golfcourses">${[...new Set(state.sessions.filter(x => x.profileId === draft.profileId && x.type === 'golf' && x.course).map(x => x.course))].map(c => `<option value="${esc(c)}">`).join('')}</datalist>` : ''}
    ${has('par') && has('score') ? `<div class="golfrel" id="golfrel"></div>` : ''}
    ${has('distance') ? `<div class="glass bigdist" style="margin-top:10px"><label for="dist" class="muted" style="font-size:14px">Vegalengd í ${unit === 'm' ? 'metrum' : 'km'}${draft.type === 'golf' ? ' (valfrjálst)' : ''}</label>
      <div class="diststep"><button class="stepbtn" data-act="diststep" data-dir="-1" aria-label="Minnka um ${distStep()} ${unit}">−</button>
      <input id="dist" data-field="distance" ${unit === 'm' ? kpf('int', 'f-dist') : kpf('km', 'f-dist')} placeholder="0" value="${esc(draft.distRaw ?? '')}">
      <button class="stepbtn" data-act="diststep" data-dir="1" aria-label="Auka um ${distStep()} ${unit}">+</button></div>
      ${distPresets().length ? `<div class="distpre" role="group" aria-label="Algengar vegalengdir">${distPresets().map(([v, l]) => `<button class="chip" data-act="distpre" data-v="${v}" aria-pressed="${num(draft.distRaw) === v}">${l}</button>`).join('')}</div>` : ''}</div>` : ''}
    ${has('dur') ? (cfg.pace ? `<div class="grid2">
      <div class="cell glass durcell"><label for="dur" class="tiny">Tími</label>${(dp => `<div class="dur3">
        <label><input id="durh" data-durp="h" ${kpf('int', 'f-durh', 2)} placeholder="0" aria-label="Klukkustundir" value="${esc(dp.h)}"><span>klst</span></label>
        <label><input id="dur" data-durp="m" ${kpf('int', 'f-durm', 3)} placeholder="${draft.type === 'swim' ? '26' : '28'}" aria-label="Mínútur" value="${esc(dp.m)}"><span>mín</span></label>
        <label><input id="durs" data-durp="s" ${kpf('int', 'f-durs', 2)} placeholder="${draft.type === 'swim' ? '30' : '30'}" aria-label="Sekúndur" value="${esc(dp.s)}"><span>sek</span></label></div>`)(durParts())}</div>
      <div class="cell glass pacecell" id="pace"></div></div>`
      : `<div class="glass bigdist" style="margin-top:10px"><label for="dur" class="muted" style="font-size:14px">Tími${draft.type === 'golf' ? ' (valfrjálst)' : ''}</label>
        <input id="dur" data-field="dur" ${kpf('dur', 'f-dur')} placeholder="${draft.type === 'golf' && draft.sub === 'h18' ? '4:10:00' : '60'}" value="${esc(draft.durRaw ?? '')}"><div class="tiny">mínútur, eða klst:mín:sek</div></div>`) : ''}
    ${small.length ? `<div class="fgrid">${small.join('')}</div>` : ''}
    ${has('grade') ? txtF('grade', 'Erfiðasta leið', 't.d. 6a eða V4') : ''}
    ${has('result') ? txtF('result', 'Úrslit (valfrjálst)', 't.d. 6–4, 6–3 eða 3–2 sigur') : ''}
    ${has('intensity') ? `<div class="ff"><span class="flabel">Álag</span><div class="opts" style="padding:0">${Object.entries(INTENSITY).map(([k, l]) => `<button class="chip" data-act="setint" data-v="${k}" aria-pressed="${draft.intensity === k}">${l}</button>`).join('')}</div></div>` : ''}
    ${draft.type === 'run' ? `<div class="glass" style="margin-top:10px;padding:14px 0 0">
      <div class="srow" style="padding-top:0;min-height:0"><label for="hr"><b>Meðalpúls</b><div class="tiny">Valfrjálst, t.d. af úrinu</div></label>
        <input class="in" id="hr" data-field="hr" ${kpf('int', 'f-hr', 3)} placeholder="slög/mín" value="${esc(draft.hrRaw ?? '')}" style="max-width:130px;text-align:center"></div>
      <div class="slabel" style="padding-top:6px">Álag</div><div class="opts" id="effchips" role="group" aria-label="Álag"></div></div>` : ''}
    </div><div class="lside">
    ${spaEditor()}
    <label class="f" for="ddate">Dagsetning</label><input class="in" id="ddate" type="date" data-field="date" value="${esc(draft.date)}">
    <label class="f" for="notes">Athugasemd</label>
    <textarea class="in" id="notes" data-field="notes" placeholder="Hvernig gekk?">${esc(draft.notes ?? '')}</textarea>
    <button class="cta savebottom" data-act="savelog">${isNewDraft() ? 'Vista æfingu' : 'Vista breytingar'}</button>
    <button class="btn ghost block" style="margin-top:8px" data-act="tplopen">Vista sem sniðmát</button>
    ${shareRow()}
    ${!isNewDraft() ? commentsBlock(draft.profileId, draft.id, draft.profileId === me.uid ? null : draft) : ''}
    ${!isNewDraft() ? `<button class="btn ghost danger block" style="margin-top:10px" data-act="dellog">Eyða þessari æfingu</button>` : ''}
    </div></div>`;
  updatePace();
}
/* ---------- Teygjur eftir æfingar: hlutfall ---------- */
/* Telst með: æfingar sem buðu upp á teygjur. Ekki jóga (er teygjur), ekki ferð í laugina án sunds, og ekki æfingar
   lesnar inn úr úri nema teygjur hafi verið skráðar á þær (þær eru sjaldan opnaðar, svo hlutfallið yrði villandi). */
const stretchable = s => s.type !== 'yoga' && !(s.type === 'swim' && !s.distance && !s.durationMin) && (!s.source || !!s.stretch);
function stretchStats(pid, type){
  const now = new Date(), t = today(), from = ymd(addDays(now, -27)), prevFrom = ymd(addDays(now, -55));
  const all = mySessions(pid).filter(x => stretchable(x) && x.date <= t), pool = type ? all.filter(x => x.type === type) : all;
  const share = l => ({ n: l.length, k: l.filter(x => x.stretch).length, pct: l.length ? l.filter(x => x.stretch).length / l.length : null });
  const ws = weekStart(now);
  const weeks = [...Array(8)].map((_, i) => { const a = addDays(ws, (i - 7) * 7), b = ymd(addDays(a, 6)); return share(pool.filter(x => x.date >= ymd(a) && x.date <= b)); });
  const mins = pool.filter(x => x.date >= from && x.stretch && x.stretch.min > 0).map(x => x.stretch.min);
  return { ever: pool.some(x => x.stretch), cur: share(pool.filter(x => x.date >= from)), prev: share(pool.filter(x => x.date >= prevFrom && x.date < from)),
    all: share(all.filter(x => x.date >= from)), weeks, avgMin: mins.length ? mins.reduce((a, v) => a + v, 0) / mins.length : null };
}
const pctTxt = p => `${Math.round(p * 100)}%`;
function stretchCard(type){
  const st = stretchStats(state.active, type); if (!st.ever || !st.cur.n) return '';
  const c = st.cur, d = st.prev.pct != null ? Math.round((c.pct - st.prev.pct) * 100) : null;
  const trend = d == null || !st.prev.n ? '' : d > 0 ? `<em class="up">+${d} prósentustig frá fyrri 4 vikum</em>` : d < 0 ? `<em class="down">${d} prósentustig frá fyrri 4 vikum</em>` : '<em>Sama og fyrri 4 vikur</em>';
  const bars = st.weeks.map((w, i) => `<span class="stb${w.n ? '' : ' none'}" title="${w.n ? `${w.k} af ${w.n}` : 'Engin æfing'}"><i style="height:${w.n ? (w.pct ? Math.max(8, Math.round(w.pct * 100)) : 0) : 0}%"></i></span>`).join('');
  const extra = [type && st.all.n && st.all.n !== c.n ? `Allar æfingar: ${pctTxt(st.all.pct)}` : '', st.avgMin ? `Að meðaltali ${spaTime(Math.round(st.avgMin))}` : ''].filter(Boolean).join(' · ');
  return `<section class="glass stcard" aria-label="Teygjur eftir æfingar">
      <div class="sthead">${ring(c.pct, 66, STRETCH_C, pctTxt(c.pct))}
        <div><b>Teygjur eftir æfingar</b><div class="tiny">Teygðir eftir ${c.k} af ${c.n} ${plural(c.n, 'æfingu', 'æfingum')} síðustu 4 vikur</div>${trend ? `<div class="tiny sttrend">${trend}</div>` : ''}</div></div>
      <div class="stbars" aria-hidden="true">${bars}</div>
      <div class="stfoot tiny"><span>8 vikur</span><span>Þessi vika</span></div>
      ${extra ? `<div class="tiny stx">${extra}</div>` : ''}
    </section>`;
}
function spaStats(){
  const since = ymd(addDays(new Date(), -28)), list = mySessions().filter(s => s.date >= since && (s.spa || []).length);
  if (!list.length) return '';
  const t = spaTotals(list.flatMap(s => s.spa)), visits = list.length;
  return `<div class="glass" style="grid-column:span 2"><div class="l" style="margin-bottom:6px">Gufa og pottar síðustu 4 vikur, ${visits} ${plural(visits, 'ferð', 'ferðir')}</div>
    ${t.map(x => `<div class="spastat"><span><i style="background:${SPA[x.kind].color}"></i>${SPA[x.kind].name}</span><b>${spaTime(x.min)}</b><span class="tiny">${x.n} ${plural(x.n, 'skipti', 'skipti')}</span></div>`).join('')}</div>`;
}
const canStretch = () => draft && draft.type !== 'yoga';   /* jóga og teygjur eru sjálf teygjur */
function spaEditor(){
  const list = draft.spa || [], st = canStretch() && draft.stretchOn, open = draft.type === 'swim' || list.length || draft.spaOpen || st;
  const stChip = canStretch() && !st ? `<button class="chip spachip stchip" data-act="stretchon"><i style="background:${STRETCH_C}"></i>${open ? '' : '+ '}Teygjur</button>` : '';
  /* Samanbrotið: flýtihnappar beint, svo einn smellur dugi fyrir t.d. teygjur, gufu og kalda pottinn eftir æfingu */
  if (!open) return `<section class="glass spaquick"><div class="tiny">${canStretch() ? 'Teygjur, gufa eða pottur eftir æfinguna?' : 'Gufa, sauna, heitur eða kaldur pottur eftir æfinguna?'}</div>
    <div class="opts">${stChip}${['sauna', 'steam', 'cold', 'hot', 'infrared'].map(k => `<button class="chip spachip" data-act="spaadd" data-k="${k}"><i style="background:${SPA[k].color}"></i>+ ${SPA[k].short === 'Kalt' ? 'Kaldur pottur' : SPA[k].short}</button>`).join('')}</div></section>`;
  return `<section class="glass spaed">
    <div class="slabel" style="padding:14px 16px 4px">${canStretch() ? 'Eftir æfinguna' : 'Gufa og pottar'}<div class="tiny">${canStretch() ? 'Teygjur, gufa og pottar. Bættu við í þeirri röð sem þú fórst, t.d. sauna, kalt, sauna, kalt' : 'Bættu við í þeirri röð sem þú fórst, t.d. sauna, kalt, sauna, kalt'}</div></div>
    <div class="opts" style="padding:6px 16px 10px">${stChip}${Object.entries(SPA).map(([k, v]) => `<button class="chip spachip" data-act="spaadd" data-k="${k}"><i style="background:${v.color}"></i>${v.short === 'Kalt' ? 'Kaldur pottur' : v.short}</button>`).join('')}</div>
    ${st ? `<ul class="sparows stretchrow"><li>
      <span class="spn"><i style="background:${STRETCH_C}"></i>Teygjur</span>
      <button class="mv" data-act="stretchstep" data-d="-1" aria-label="Styttri teygjur">−</button>
      <span class="unitwrap"><input class="in" data-field="stretchRaw" ${kpf('dur', 'f-stretch')} value="${esc(draft.stretchRaw || '')}" placeholder="–" aria-label="Tími í teygjum, má sleppa"><span class="unit">mín</span></span>
      <button class="mv" data-act="stretchstep" data-d="1" aria-label="Lengri teygjur">+</button>
      <button class="xbtn" data-act="stretchoff" aria-label="Fjarlægja teygjur">${ICON.x}</button></li></ul>
      <div class="tiny sthint">${CHECK} Telst með í hve oft þú teygir eftir æfingar. Tíminn má vera tómur.</div>` : ''}
    ${list.length ? `<ul class="sparows">${list.map((x, i) => `<li>
      <span class="spn"><i style="background:${SPA[x.kind].color}"></i>${SPA[x.kind].name}</span>
      <button class="mv" data-act="spastep" data-i="${i}" data-d="-1" aria-label="Mínútu styttra">−</button>
      <span class="unitwrap"><input class="in" data-spa="${i}" ${kpf('dur', `spa-${i}`)} value="${esc(x.raw)}" aria-label="Tími í ${SPA[x.kind].name}"><span class="unit">mín</span></span>
      <button class="mv" data-act="spastep" data-i="${i}" data-d="1" aria-label="Mínútu lengra">+</button>
      <button class="xbtn" data-act="sparm" data-i="${i}" aria-label="Fjarlægja">${ICON.x}</button></li>`).join('')}</ul>
      <div class="tiny" id="spatotal" style="padding:0 16px 14px">${spaTotalText()}</div>` : ''}
  </section>`;
}
const spaParsed = () => (draft.spa || []).map(x => ({ kind: x.kind, min: parseDur(x.raw) })).filter(x => x.min > 0);
const stretchParsed = () => canStretch() && draft.stretchOn ? { min: (parseDur(draft.stretchRaw) || 0) > 0 ? parseDur(draft.stretchRaw) : null } : null;
/* Síðasti teygjutími hjá þessum prófíl, sem tillaga */
function lastStretchMin(pid){
  const s = mySessions(pid).filter(x => x.stretch && x.stretch.min > 0).sort(byDateDesc)[0];
  return s ? s.stretch.min : 10;
}
/* Upphitun og niðurlag á þrektæki (aðeins í lyftingum). Samanbrotið: flýtihnappar og „Sama og síðast“, svo einn smellur dugi. */
const minRaw = m => Math.abs(m - Math.round(m)) > 0.01 ? fmtDur(m) : String(Math.round(m));
function lastCardio(when){
  const s = mySessions(draft.profileId).filter(x => x.type === 'lift' && x.id !== draft.id && (x.cardio || []).some(c => c.when === when)).sort(byDateDesc)[0];
  return s ? s.cardio.filter(c => c.when === when && MACHINES[c.machine]) : null;
}
const cardioDraftOf = (x, at) => ({ when: x.when === 'post' ? 'post' : 'pre', machine: x.machine, raw: minRaw(x.min), distRaw: x.dist != null ? fmtIn(x.dist) : '', kcalRaw: x.kcal != null ? String(x.kcal) : '', at: at ?? null });
const preCardioMin = () => (draft.cardio || []).filter(x => x.when === 'pre').reduce((a, x) => a + (parseDur(x.raw) || 0), 0);
function cardioEditor(when){
  const rows = (draft.cardio || []).map((x, i) => ({ x, i })).filter(r => r.x.when === when);
  const add = Object.entries(MACHINES).map(([k, v]) => `<button class="chip spachip" data-act="cdadd" data-w="${when}" data-k="${k}"><i style="background:${v.color}"></i>+ ${v.name}</button>`).join('');
  if (!rows.length){
    const last = lastCardio(when), askPre = when === 'post' && !draft.cdPre;
    return `<section class="glass spaquick cdquick"><div class="tiny">${when === 'pre' ? 'Hitaðirðu upp á þrektæki?' : 'Niðurlag á þrektæki eftir æfinguna?'}</div>
      ${last ? `<button class="chip cdsame" data-act="cdsame" data-w="${when}">Sama og síðast: ${esc(last.map(cardioTxt).join(', '))}</button>` : ''}
      <div class="opts">${add}</div>
      ${askPre ? `<button class="linkbtn cdpre" data-act="cdpreopen">Skrá upphitun líka</button>` : ''}</section>`;
  }
  return `<section class="glass spaed cded">
    <div class="slabel" style="padding:14px 16px 4px">${when === 'pre' ? 'Upphitun á þrektæki' : 'Niðurlag á þrektæki'}<div class="tiny">Telst með lyftingaæfingunni, ekki sem sér æfing</div></div>
    <ul class="sparows">${rows.map(({ x, i }) => { const M = MACHINES[x.machine] || MACHINES.other; return `<li>
      <span class="spn"><i style="background:${M.color}"></i>${M.name}</span>
      <button class="mv" data-act="cdstep" data-i="${i}" data-d="-1" aria-label="Mínútu styttra">−</button>
      <span class="unitwrap"><input class="in" data-cd="${i}" ${kpf('dur', `cd-${i}-t`)} value="${esc(x.raw)}" aria-label="Mínútur"><span class="unit">mín</span></span>
      <button class="mv" data-act="cdstep" data-i="${i}" data-d="1" aria-label="Mínútu lengra">+</button>
      <button class="xbtn" data-act="cdrm" data-i="${i}" aria-label="Fjarlægja">${ICON.x}</button>
      <div class="cdx">${M.unit ? `<span class="unitwrap"><input class="in" data-cdd="${i}" ${kpf(M.unit === 'm' ? 'int' : 'km', `cd-${i}-d`)} placeholder="Vegalengd" value="${esc(x.distRaw || '')}" aria-label="Vegalengd"><span class="unit">${M.unit}</span></span>` : '<span></span>'}
        <span class="unitwrap"><input class="in" data-cdc="${i}" ${kpf('int', `cd-${i}-c`)} placeholder="Kaloríur" value="${esc(x.kcalRaw || '')}" aria-label="Kaloríur"><span class="unit">kcal</span></span></div></li>`; }).join('')}</ul>
    ${when === 'pre' ? `<div class="tiny cdlong" id="cdlong"${preCardioMin() > LONG_WARMUP ? '' : ' hidden'}>Löng upphitun. Ef þetta var sér æfing er betra að skrá hana sér, þá birtist hún sem sér æfing í vikunni.</div>` : ''}
    <div class="opts" style="padding:4px 16px 14px">${add}</div>
  </section>`;
}
function cardioLongUpdate(){ const el = $('#cdlong'); if (el && draft) el.hidden = !(preCardioMin() > LONG_WARMUP); }
const cardioParsed = () => (draft.cardio || []).map(x => {
  const min = parseDur(x.raw), M = MACHINES[x.machine]; if (!(min > 0) || !M) return null;
  const o = { when: x.when === 'post' ? 'post' : 'pre', machine: x.machine, min };
  const dist = num(x.distRaw), kcal = num(x.kcalRaw);
  if (M.unit && dist > 0) o.dist = dist; if (kcal > 0) o.kcal = Math.round(kcal);
  return o; }).filter(Boolean);
function spaTotalText(){
  const t = spaTotals(spaParsed()); if (!t.length) return '';
  const heat = t.filter(x => HEAT.includes(x.kind)).reduce((a, x) => a + x.min, 0);
  return `Samtals: ${t.map(x => `${SPA[x.kind].short.toLowerCase()} ${spaTime(x.min)}`).join(', ')}${heat && t.filter(x => HEAT.includes(x.kind)).length > 1 ? `. Hiti alls ${spaTime(heat)}` : ''}`;
}
function updateGolfRel(){
  const el = $('#golfrel'); if (!el || !draft) return;
  const sc = num(draft.score), par = num(draft.par);
  el.innerHTML = sc && par ? `<span class="${sc - par <= 0 ? 'good' : ''}">${golfRel(sc - par)}</span> <span class="tiny">miðað við par ${par}</span>` : '';
}
function updatePace(){
  updateGolfRel();
  const st = $('#spatotal'); if (st && draft) st.textContent = spaTotalText();
  const el = $('#pace'); if (!el || !draft) return;
  const p = paceText(draft.type, num(draft.distRaw), parseDur(draft.durRaw), draft.sub);
  const lab = t => `<div class="tiny" style="color:inherit;opacity:.8">${t}</div>`;
  el.innerHTML = p ? `${lab('Hraði')}<div class="v">${p.v}</div>${lab(p.l)}` : `${lab('Hraði')}<div class="v">–</div>${lab('reiknast sjálfur')}`;
  const ec = $('#effchips');
  if (ec){
    const probe = { id: draft.id, type: 'run', profileId: draft.profileId, date: draft.date || today(), distance: num(draft.distRaw), durationMin: parseDur(draft.durRaw), avgHr: num(draft.hrRaw) };
    const auto = classifyRun(probe, runPool(draft.profileId));
    ec.innerHTML = `<button class="chip" data-act="seteffort" data-e="" aria-pressed="${!draft.effort}">Sjálfvirkt${auto ? `: ${EFFORT[auto].name}` : ''}</button>` +
      Object.entries(EFFORT).map(([k, v]) => `<button class="chip" data-act="seteffort" data-e="${k}" aria-pressed="${draft.effort === k}">${v.name}</button>`).join('');
  }
}
function startDraft(type, existing){
  if (!okToDrop()) return;
  if (existing) watchComments(existing.profileId, existing.id, refreshComments); else stopComments();
  if (existing){
    draft = JSON.parse(JSON.stringify(existing));
    draft.distRaw = existing.distance != null ? fmtIn(existing.distance) : '';
    draft.durRaw = existing.durationMin != null ? fmtDur(existing.durationMin) : '';
    draft.hrRaw = existing.avgHr ? String(existing.avgHr) : ''; draft.effort = existing.effort || '';
    draft.stretchOn = !!existing.stretch; draft.stretchRaw = existing.stretch && existing.stretch.min > 0 ? minRaw(existing.stretch.min) : ''; delete draft.stretch;
    draft.spa = (existing.spa || []).map(x => ({ kind: x.kind, raw: Math.abs(x.min - Math.round(x.min)) > 0.01 ? fmtDur(x.min) : String(Math.round(x.min)) }));
    if (draft.type === 'lift'){ draft.cur = 0; draft.exercises = draft.exercises || []; draft.exercises.forEach(e => e.cur = null);
      draft.cardio = (existing.cardio || []).filter(x => MACHINES[x.machine]).map(x => cardioDraftOf(x)); }
    else { draft.exercises = (draft.exercises || []).map(e => ({ ...e, sets: e.sets.map(st => ({ kg: fmtIn(st.kg), reps: String(st.reps ?? '') })) })); if (draft.resTime) draft.resTime = fmtDur(draft.resTime); }
  } else {
    draft = {id: uid(), profileId: state.active, type, sub: firstSub(type), date: ui.presetDate || today(), notes: '', distRaw: '', durRaw: '', exercises: []}; ui.presetDate = null;
    if (type === 'lift'){ draft.exercises = []; draft.cur = 0; if (draft.date === today()) draft.startedAt = Date.now(); }   /* eldri dagur: engin klukka, tíminn er skráður sjálfur */
  }
  saveDraft(); ui.tab = 'log'; render(); exTop();
  if (type === 'lift' && !existing) openExPicker();
}
function saveLog(){
  const d = draft;
  if (d.timed) return toast('Stöðvaðu tímatökuna fyrst');
  if (d.type === 'lift' && !commitEdit()) return;   /* breytt sett sem er enn opið vistast með */
  const was = state.sessions.find(x => x.id === d.id);
  const s = { id: d.id, profileId: d.profileId, type: d.type, date: d.date || today(),
    title: (d.title || '').trim() || null, notes: (d.notes || '').trim(), share: d.share || null,
    durationMin: parseDur(d.durRaw), createdAt: d.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString(),
    createdBy: d.createdBy || me.uid };
  if (d.type === 'lift'){
    s.exercises = d.exercises.map(e => ({exId: e.exId, name: e.name || exName(e.exId), sets: e.sets.map(st => ({...(st.sec != null ? { sec: Math.round(num(st.sec) || 0) } : { kg: num(st.kg) ?? 0, reps: num(st.reps) ?? 0 }),
      ...(st.add != null ? { add: num(st.add) || 0 } : {}), ...(num(st.bw) ? { bw: num(st.bw) } : {}), ...(st.type && st.type !== 'normal' ? { type: st.type } : {}), ...((st.drops || []).length ? { drops: st.drops.map(x => ({ kg: num(x.kg) ?? 0, reps: num(x.reps) ?? 0 })) } : {})})), ...(e.ss ? { ss: e.ss } : {}), ...(e.t ? { t: { sets: e.t.sets, lo: e.t.lo, hi: e.t.hi, ...(e.t.reps != null ? { reps: e.t.reps } : {}), ...(e.t.rest != null ? { rest: e.t.rest } : {}), role: e.t.role || null, slot: e.t.slot || null } } : {})})).filter(e => e.sets.length);
    s.plan = d.plan || null;
    if (!s.exercises.length && !(was && !(was.exercises || []).length)) return toast('Kláraðu að minnsta kosti eitt sett');   /* lyftingar úr úri eru án setta og má samt breyta */
    s.spa = spaParsed(); if (!s.spa.length) s.spa = null;
    s.stretch = stretchParsed();
    s.cardio = cardioParsed(); if (!s.cardio.length) s.cardio = null;
    if (s.durationMin == null && d.startedAt && s.date === ymd(new Date(d.startedAt))){ const m = (Date.now() - d.startedAt) / 60000;
      /* Upphitun sem var skráð eftir á (byrjaði áður en klukkan fór í gang) bætist við tímann */
      const before = (d.cardio || []).filter(x => x.when === 'pre' && x.at != null).reduce((a, x) => a + Math.max(0, (parseDur(x.raw) || 0) - x.at), 0);
      if (m < 300) s.durationMin = Math.round(m + before); }
  } else {
    const cfg = typeCfg(d.type, d.sub), has = k => cfg.fields.includes(k);
    s.sub = d.sub || null;
    s.distance = has('distance') ? num(d.distRaw) : null;
    if (!has('dur')) s.durationMin = null;
    const nn = (k, ok) => { const v = num(d[k]); return ok && v != null && v >= 0 ? v : null; };
    s.elevation = nn('elevation', has('elev')); s.runs = nn('runs', has('runs')); s.score = nn('score', has('score'));
    s.points = nn('points', has('points')); s.balls = nn('balls', has('balls')); s.rounds = nn('rounds', has('rounds'));
    const tt = k => has(k) ? ((d[k] || '').trim() || null) : null;
    s.course = tt('course'); s.grade = tt('grade'); s.result = tt('result'); s.pool = has('pool') ? (d.pool || null) : null;
    s.par = nn('par', has('par')); s.longest = nn('longest', has('longest')); s.pb = null;
    s.box = tt('box');
    if (has('wodline')) s.wod = (d.wod || '').trim() || null;
    if (has('pbs')){ s.prs = (d.prs || []).map(p => ({ ...p })); if (s.prs.length) s.pb = 'cf'; }
    if (d.type === 'golf'){
      const prev = state.sessions.filter(x => x.profileId === s.profileId && x.type === 'golf' && x.sub === s.sub && x.id !== s.id);
      if (s.score && s.par){ const rels = prev.filter(x => x.score && x.par).map(x => x.score - x.par);
        if (rels.length >= PR_MIN - 1 && s.score - s.par < Math.min(...rels)) s.pb = 'round'; }
      if (s.longest){ const ls = prev.map(x => x.longest || 0).filter(Boolean);
        if (ls.length >= PR_MIN - 1 && s.longest > Math.max(...ls)) s.pb = 'long'; }
    }
    s.title = (has('title') || ((TYPES[d.type] || {}).customSub && !d.sub)) ? ((d.title || '').trim() || null) : null;
    s.intensity = has('intensity') ? (d.intensity || null) : null;
    if (has('hr') && d.type !== 'run'){ const hr = num(d.hrRaw); s.avgHr = hr && hr > 40 && hr < 230 ? Math.round(hr) : null; }
    s.spa = spaParsed(); if (!s.spa.length) s.spa = null;
    s.stretch = stretchParsed();
    const anything = s.wod || (s.prs || []).length || (s.exercises || []).length || s.pool || s.distance || s.durationMin || s.spa || s.score || s.balls || s.longest || s.runs || s.elevation || s.title;
    if (!anything) return toast(d.type === 'swim' ? 'Settu inn vegalengd, tíma eða gufu og potta' : d.type === 'golf' ? 'Settu inn högg, bolta eða tíma' : has('distance') ? 'Settu inn vegalengd eða tíma' : 'Settu inn tíma');
    if (d.type === 'run'){
      const hr = num(d.hrRaw); s.avgHr = hr && hr > 40 && hr < 230 ? Math.round(hr) : null;
      s.effort = d.effort || null;
      s.effortAuto = classifyRun(s, runPool(s.profileId));
    }
  }
  const i = state.sessions.findIndex(x => x.id === s.id), held = i >= 0 ? goalsHeld() : [];
  /* Reitir sem þessi skjár sér ekki um (uppruni úr úri, `importKey`, púls á lyftingum, eldri CrossFit-reitir, reitir úr nýrri
     útgáfu á öðru tæki) haldast þegar æfingu er breytt. Án `importKey` yrði æfingin lesin inn aftur sem ný í næsta innlestri. */
  if (i >= 0){ const prev = state.sessions[i]; Object.keys(prev).forEach(k => { if (!(k in s) && prev[k] !== undefined && (prev.type === s.type || k === 'source' || k === 'importKey')) s[k] = prev[k]; }); }
  if (i >= 0) state.sessions[i] = s; else state.sessions.push(s);
  goalsRecheck(held);
  lastSaveAt = Date.now();
  Store.putSession(hid, s).catch(fail('Vistun'));
  const wasNew = i < 0, lvl = shareLevel(s);
  if (Store.putShared && lvl !== 'none'){ const isNewShared = !(shared[s.profileId] || []).some(x => x.id === s.id);
    pushShared(s.profileId, sharedOf(s, lvl), isNewShared).catch(e => console.warn(e)); }
  draft = null; saveDraft(); ui.tab = 'home'; ui.weekOffset = ui.monthOffset = 0; render(); window.scrollTo(0, 0);
  if (wasNew){ trackSessions([s]); checkNewBadges(); }
  if (s.pb === 'cf' && wasNew && s.profileId === me.uid){ const p0 = s.prs[0], prev = pbBest(pbHistory(s.profileId, p0.key, s.id)), df = pbDiff(p0, prev);
    setTimeout(() => celebrate('Nýtt personal best!', `${p0.name}: ${pbText(p0)}${df ? ` (${df})` : ''}${s.prs.length > 1 ? `, og ${s.prs.length - 1} ${s.prs.length === 2 ? 'annað' : 'önnur'}` : ''}`), 400); }
  else if (s.pb && s.profileId === me.uid) setTimeout(() => celebrate(s.pb === 'long' ? 'Lengsti boltinn þinn!' : 'Nýtt met!',
    s.pb === 'long' ? `${nf(s.longest)} m á driving range` : `${s.score} högg á ${s.sub === 'h9' ? '9' : '18'} holum, ${golfRel(s.score - s.par)}${s.course ? `, ${s.course}` : ''}`), 400);
  if (wasNew && s.profileId === me.uid && visOf(me.uid) === 'ask' && social.friends.length) askShare(s);
  else toast('Æfing vistuð');
}
/* Spurt í lok skráningar þegar stillingin er „Spyrja í hvert skipti“ */
/* Í breytingarham: hvort vinir sjá þessa tilteknu æfingu */
function shareRow(){
  if (isNewDraft() || draft.profileId !== me.uid || visOf(me.uid) === 'none' || !social.friends.length) return '';
  const cur = shareLevel(draft);
  return `<div class="ff"><span class="flabel">Vinir sjá þessa æfingu</span><div class="opts" style="padding:0">${[['none', 'Ekki deilt'], ['summary', 'Yfirlit'], ['full', 'Allt']].map(([k, l]) =>
    `<button class="chip" data-act="sessshare" data-id="${esc(draft.id)}" data-v="${k}" aria-pressed="${cur === k}">${l}</button>`).join('')}</div></div>`;
}
function askShare(s){
  openSheet('Æfing vistuð', `<div class="askshare"><div class="ascheck">${sportIcon(TYPES[s.type] ? s.type : 'other', 30)}</div>
      <h2 style="margin:10px 0 2px">Deila með vinum?</h2>
      <p class="muted" style="margin:0 0 14px">${esc(titleOf(s))}, ${esc(sessionParts(s).slice(0, 2).join(', ') || fmtDate(s.date))}</p></div>
    <button class="shareopt" data-act="sharepick" data-id="${esc(s.id)}" data-v="summary"><b>Já, yfirlit</b><span>Dagur, íþrótt, vegalengd og tími</span></button>
    <button class="shareopt" data-act="sharepick" data-id="${esc(s.id)}" data-v="full"><b>Já, allt</b><span>Líka ${s.type === 'lift' ? 'sett, þyngdir og ' : ''}athugasemdir</span></button>
    <button class="btn ghost block" style="margin-top:6px" data-act="sharepick" data-id="${esc(s.id)}" data-v="none">Ekki í þetta sinn</button>
    <p class="tiny" style="text-align:center;margin-top:10px">Þú getur breytt þessu síðar með því að opna æfinguna. Stilling í Stillingum → Vinir og maki.</p>`);
}
function setSessionShare(id, v){
  const s = state.sessions.find(x => x.id === id); if (!s) return;
  s.share = v; s.updatedAt = new Date().toISOString(); Store.putSession(hid, s).catch(fail('Vistun'));
  const has = (shared[me.uid] || []).some(x => x.id === id);
  if (v === 'none'){ if (has) Store.deleteShared(me.uid, id).catch(() => {}); }
  else pushShared(me.uid, sharedOf(s, v), !has).catch(e => console.warn(e));
}
function applyVisibility(v, from){
  trackAppearance('vis', visOf(me.uid), v);
  household.profiles = household.profiles || {};
  household.profiles[me.uid] = { ...profOf(me.uid), visibility: v, shareFrom: from };
  (Store.setSharing ? Store.setSharing(hid, me.uid, v, from) : Store.setVisibility(hid, me.uid, v)).catch(fail('Stilling'));
  scheduleSync(); closeSheet(); render(); toast(`Vinir: ${VIS[v].name.toLowerCase()}`);
}
function changeVisibility(v){
  const cur = visOf(me.uid); if (cur === v) return;
  const opening = (cur === 'none' || cur === 'ask') && (v === 'summary' || v === 'full');
  if (!opening) return applyVisibility(v, profOf(me.uid).shareFrom || null);
  const before = state.sessions.filter(s => s.profileId === me.uid && shareLevel(s) === 'none').length;
  if (!before) return applyVisibility(v, null);
  openSheet('Eldri æfingar', `<p class="muted" style="margin-top:0">Vinir munu sjá ${v === 'full' ? 'allt um' : 'yfirlit yfir'} æfingarnar þínar. Á það líka við um þær ${before} æfingar sem þú hefur ekki deilt hingað til?</p>
    <button class="shareopt" data-act="visfrom" data-v="${v}" data-all="1"><b>Já, líka fyrri æfingar</b><span>Vinir sjá alla söguna þína</span></button>
    <button class="shareopt" data-act="visfrom" data-v="${v}" data-all="0"><b>Nei, bara héðan í frá</b><span>Æfingar sem þú skráir frá og með núna</span></button>
    <button class="btn ghost block" style="margin-top:6px" data-act="sheetclose">Hætta við</button>`);
}
/* Algengar vegalengdir og skref fyrir +/− eftir íþrótt */
function distPresets(){
  const t = draft.type, sub = draft.sub;
  if (t === 'run') return [[3, '3 km'], [5, '5 km'], [10, '10 km'], [15, '15 km'], [21.1, 'Hálft maraþon'], [42.2, 'Maraþon']];
  if (t === 'walk') return [[2, '2 km'], [3, '3 km'], [5, '5 km'], [8, '8 km'], [10, '10 km']];
  if (t === 'hike') return [[5, '5 km'], [8, '8 km'], [10, '10 km'], [15, '15 km'], [20, '20 km']];
  if (t === 'bike') return [[10, '10 km'], [20, '20 km'], [30, '30 km'], [50, '50 km'], [100, '100 km']];
  if (t === 'swim') return [[500, '500 m'], [1000, '1.000 m'], [1500, '1.500 m'], [2000, '2.000 m'], [3000, '3.000 m']];
  if (t === 'ski') return [[5, '5 km'], [10, '10 km'], [15, '15 km'], [20, '20 km'], [25, '25 km']];
  if (t === 'row') return sub === 'erg' ? [[500, '500 m'], [1000, '1.000 m'], [2000, '2.000 m'], [5000, '5.000 m'], [10000, '10.000 m']] : [[2, '2 km'], [5, '5 km'], [10, '10 km']];
  return [];
}
function distStep(){
  const t = draft.type;
  if (t === 'swim') return 50; if (t === 'row' && draft.sub === 'erg') return 100;
  if (t === 'bike') return 1; return 0.5;
}
const curEx = () => draft && draft.exercises && draft.exercises[draft.cur];
function doneSet(secDone){
  if (whl) whl.settle();   /* hjólið enn á ferð: talan sem það stefnir á gildir */
  const ex = curEx(); if (!ex) return;
  const kind = exKind(ex);
  let st;
  if (kind === 'time'){   /* secDone: tíminn úr niðurtalningu/skeiðklukku; reiturinn heldur áætluðum tíma fyrir næsta sett */
    const sec = secDone != null ? secDone : parseSec(ex.cur.sec);
    if (!sec) return toast('Settu inn tíma');
    st = { sec };
  } else {
    const kg = num(ex.cur.kg), reps = num(ex.cur.reps);
    if (!reps) return toast('Settu inn fjölda reps');
    if (kind === 'bw'){ const a = Math.round(curAdd(ex.cur) * 100) / 100, bw = num(draft.bwRaw);
      st = { kg: bw ? Math.max(0, Math.round((bw + a) * 100) / 100) : Math.max(0, a), reps, add: a, ...(bw ? { bw } : {}) }; }
    else st = {kg: kg ?? 0, reps};
  }
  if (draft.editSet != null){ const old = ex.sets[draft.editSet] || {};
    /* Síðasta vinnusett leiðrétt og næsta sett óbreytt tillaga út frá því: næsta sett fylgir leiðréttingunni */
    const prev = draft.editPrev, was = curOf(ex, old);
    if (prev && old.type !== 'warm' && !ex.sets.slice(draft.editSet + 1).some(x => x.type !== 'warm') && ['kg', 'reps', 'sec', 'mode'].every(k => String(prev[k] ?? '') === String(was[k] ?? ''))) draft.editPrev = null;
    ex.sets[draft.editSet] = { ...st, ...(old.type ? { type: old.type } : {}), ...(old.drops ? { drops: old.drops } : {}) }; draft.editSet = null; ex.touched = !!(draft.editPrev && draft.editTouched); draft.editTouched = false; toast('Sett uppfært'); }
  else if (draft.dropOf != null && ex.sets[draft.dropOf]){
    /* Drop: léttari þyngd í sama setti, engin hvíld */
    const base = ex.sets[draft.dropOf]; base.drops = base.drops || []; base.drops.push(st); ex.touched = false;
    flashLogged(ex, `Drop ${base.drops.length} skráð`, draft.dropOf);
    ex.cur = { kg: fmtIn(dropKg(st.kg, ex.exId)), reps: String(st.reps) }; saveDraft(); render(); return;
  }
  else {
    const t = kind !== 'reps' && draft.setType === 'drop' ? 'normal' : (draft.setType || 'normal');   /* drop er aðeins í venjulegum lyftingum */
    if (t !== 'normal') st.type = t;
    if (t === 'drop'){ st.drops = []; ex.sets.push(st); ex.touched = false; draft.dropOf = ex.sets.length - 1;
      flashLogged(ex, 'Byrjun skráð', draft.dropOf); ex.cur = { kg: fmtIn(dropKg(st.kg, ex.exId)), reps: String(st.reps) }; saveDraft(); render(); return; }
    ex.sets.push(st); ex.touched = false;
    const wn = ex.sets.filter(x => x.type !== 'warm').length;
    flashLogged(ex, t === 'warm' ? 'Upphitun skráð' : `Sett ${wn} skráð`, ex.sets.length - 1);
    draft.setType = 'normal';   /* næsta sett er venjulegt nema annað sé valið */
    if (t === 'warm'){ ex.cur = { ...ex.cur }; saveDraft(); render(); return; }
    afterWorkSet(ex, st); return;
  }
  const lw = ex.sets.filter(x => x.type !== 'warm').slice(-1)[0] || st;
  ex.cur = draft.editPrev || keptCur(ex, lw); draft.editPrev = null; saveDraft(); render();
}
/* Eftir vinnusett: hvíld hefst, eða í súpersetti farið beint í næstu æfingu hópsins */
/* Næsta sett byrjar á sömu tölum og settið sem var skráð, líka í æfingaplani (3.14.6; áður fóru reps aftur í tölu plansins) */
function keptCur(ex, st){
  if (exKind(ex) === 'time') return { sec: ex.cur && ex.cur.sec ? ex.cur.sec : curOf(ex, st).sec };
  return curOf(ex, st);
}
function afterWorkSet(ex, st){
  ex.cur = keptCur(ex, st);
  const g = ssGroup(draft.exercises, draft.cur);
  if (g){
    const k = g.idx.indexOf(draft.cur);
    if (k < g.idx.length - 1){ draft.lastSetAt = null; draft.cur = g.idx[k + 1]; }
    else { draft.lastSetAt = Date.now(); draft.cur = g.idx[0]; }
    justLogged = null; saveDraft(); render(); exTop(); return;
  }
  draft.lastSetAt = Date.now(); saveDraft(); render();
}
function flashLogged(ex, label, si){
  justLogged = { ei: draft.cur, si, label, at: Date.now() };
  if (whl) whl.bump();
  if (navigator.vibrate) try { navigator.vibrate(25); } catch(e){}
  clearTimeout(justLoggedT); justLoggedT = setTimeout(() => {
    if (!draft || curEx() !== ex) return;
    const a = document.activeElement;
    if ((whl && whl.moving()) || (a && view.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))){
      /* Verið að skrifa í reit eða snúa hjólinu: full teikning tæki fókusinn (talnaborðið lokaðist í miðri tölu) og sleppti hjólinu. Aðeins kvittunin er tekin af. */
      const b = view.querySelector('.bigbtn.logged');
      if (b){ b.classList.remove('logged'); b.removeAttribute('aria-live'); if (b.dataset.lbl) b.textContent = b.dataset.lbl; }
      view.querySelectorAll('.done li.fresh').forEach(li => li.classList.remove('fresh'));
      return;
    }
    render();
  }, 1150);
}
/* Tillaga að næsta dropi: um 20% léttara, námundað að næsta skrefi */
function dropKg(kg, exId){ if (isKb({ exId })) return kg > 2 ? Math.min(kbNear(kg * 0.8), kbStep(kg, -1)) : kg; const step = (EXMETA[exId] || {}).eq === 'db' ? 2 : 2.5; return Math.max(0, Math.round(kg * 0.8 / step) * step); }
function endDropSilently(){ const ex = curEx(); const base = ex && ex.sets[draft.dropOf]; if (base && !(base.drops || []).length){ delete base.drops; delete base.type; } draft.dropOf = null; draft.setType = 'normal'; }
function endDrop(){
  const ex = curEx(); if (!ex || draft.dropOf == null) return;
  const base = ex.sets[draft.dropOf]; draft.dropOf = null; draft.setType = 'normal';
  if (base && !(base.drops || []).length){ delete base.drops; delete base.type; }
  afterWorkSet(ex, base || { kg: num(ex.cur.kg) || 0 });
}
/* ---------- Súpersett: para saman ---------- */
const SS_PAIRS = { back: ['Curl (tvíhöfði)', 'Hammer curl', 'Axlapressa', 'Face pull'], chest: ['Kapalróður', 'Handlóðaróður', 'Þríhöfðapressa (pushdown)'],
  shoulders: ['Niðurtog (pull down)', 'Hliðarlyftur', 'Afturaxlaflugur'], arms: ['Þríhöfðapressa (pushdown)', 'Curl (tvíhöfði)', 'Hammer curl', 'Þríhöfðalenging yfir höfuð'],
  legs: ['Fótakreppa', 'Kálfalyfta', 'Mjaðmalyfta (hip thrust)'], glutes: ['Fótarétta', 'Kálfalyfta', 'Búlgarskt framstig'], core: ['Kviðhjól', 'Pallof-pressa', 'Fótalyftur'] };
const SS_WHY = { back: { arms: 'Bak og tvíhöfði: klassískt par', shoulders: 'Andstæðir vöðvar: annar hvílist á meðan hinn vinnur' }, chest: { back: 'Brjóst og bak: andstæðir vöðvar', arms: 'Brjóst og þríhöfði: push-par' },
  shoulders: { back: 'Axlir og bak: andstæðir vöðvar' }, arms: { arms: 'Tvíhöfði og þríhöfði: klassískt hendapar' }, legs: { glutes: 'Fram- og aftanlæri: andstæðir vöðvar', legs: 'Sami vöðvahópur: meira pump' },
  glutes: { legs: 'Aftan- og framanlæri' } };
function openSsPair(){
  const ex = curEx(); if (!ex) return;
  const m = muscleOf(ex.exId), have = new Map(draft.exercises.map((e, i) => [e.exId, i]));
  const sugg = (SS_PAIRS[m] || []).map(n => allEx().find(e => e.name === n)).filter(e => e && e.id !== ex.exId);
  const why = id => { const m2 = muscleOf(id); return (SS_WHY[m] || {})[m2] || (m2 === m ? 'Sami vöðvahópur: meira pump' : ''); };
  const inSess = draft.exercises.filter((e, i) => i !== draft.cur && !e.ss).map(e => allEx().find(x => x.id === e.exId) || { id: e.exId, name: e.name });
  const row = (e, best) => `<li><button data-act="sspick" data-id="${esc(e.id)}"><span><b>${esc(e.name)}</b><span class="tiny">${esc(why(e.id) || (have.has(e.id) ? 'Í lotunni' : ''))}</span></span>${best ? '<span class="ssbest">Mælt með</span>' : ICON.r}</button></li>`;
  openSheet('Para í súpersett', `<p class="muted" style="margin-top:0">Veldu æfingu sem þú tekur til skiptis við <b>${esc(ex.name || exName(ex.exId))}</b>. Hvíldin kemur eftir báðar.</p>
    ${sugg.length ? `<div class="grp">Passar vel saman</div><ul class="pick sspick">${sugg.map((e, k) => row(e, k === 0)).join('')}</ul>` : ''}
    ${inSess.length ? `<div class="grp">Aðrar æfingar í dag</div><ul class="pick sspick">${inSess.map(e => row(e, false)).join('')}</ul>` : ''}
    <input class="in" id="ssq" placeholder="Leita að æfingu, á íslensku eða ensku" autocomplete="off" style="margin-top:12px"><ul class="pick sspick" id="sslist"></ul>
    <p class="tiny">Súpersett spara tíma. Algengast er að para andstæða vöðva, t.d. brjóst og bak, eða sama vöðva fyrir meira pump. Hægt er að bæta þriðju æfingunni við (þrísett).</p>`);
  const q = $('#ssq'); q.addEventListener('input', () => { const t = fold(q.value.trim()); $('#sslist').innerHTML = t ? allEx().filter(e => e.id !== ex.exId && fold(e.name + ' ' + (e.alias || '')).includes(t)).slice(0, 12).map(e => row(e, false)).join('') : ''; });
}
function ssPair(id){
  const exs = draft.exercises, cur = exs[draft.cur]; if (!cur) return;
  if (draft.dropOf != null) endDropSilently();
  const used = new Set(exs.map(e => e.ss).filter(Boolean)), letter = cur.ss || 'ABCDEFGH'.split('').find(l => !used.has(l));
  cur.ss = letter;
  let j = exs.findIndex((e, k) => e.exId === id && k !== draft.cur), item;
  if (j >= 0){ item = exs.splice(j, 1)[0]; if (j < draft.cur) draft.cur--; }
  else { const e = allEx().find(x => x.id === id); item = { exId: id, name: e ? e.name : exName(id), sets: [] }; item.cur = suggestion(item); }
  item.ss = letter;
  const g = exs.map((e, k) => e.ss === letter ? k : -1).filter(k => k >= 0), at = Math.max(...g) + 1;
  exs.splice(at, 0, item);
  closeSheet(); saveDraft(); render(); toast(`Súpersett ${letter}: ${exs.filter(e => e.ss === letter).map(e => e.name || exName(e.exId)).join(' + ')}`);
}
function ssUnpair(){
  const exs = draft.exercises, cur = exs[draft.cur]; if (!cur || !cur.ss) return;
  const l = cur.ss; exs.forEach(e => { if (e.ss === l) delete e.ss; }); draft.lastSetAt = draft.lastSetAt || null; saveDraft(); render(); toast('Súpersett losað');
}
let justLogged = null, justLoggedT = null;
function step(k, dir){
  const ex = curEx(); if (!ex) return;
  if (k === 'sec'){ const v = parseSec(ex.cur.sec) || 0; ex.cur.sec = secRaw(snapStep(v, v >= 120 ? 15 : 5, dir));
    const inp = view.querySelector('input[data-cur="sec"]'); if (inp) inp.value = ex.cur.sec; saveDraft(); paintTimedLbl(); return; }
  const v = num(ex.cur[k]) || 0, nv = k === 'reps' ? snapStep(v, 1, dir) : kgStepOf(ex, v, dir);
  ex.cur[k] = k === 'kg' ? fmtIn(nv) : String(nv); ex.touched = true;
  const inp = view.querySelector(`input[data-cur="${k}"]`); if (inp) inp.value = ex.cur[k];
  whTyped(k);
  saveDraft(); if (k === 'kg') paintBwTot();
  if (kp) kp.sync();   /* fasta talnaborðið (opinn Fold) sýnir sömu tölu og plötur */
}
/* Næsta þrep upp eða niður: lendir alltaf á margfeldi af skrefinu (20 → 17,5 → 18 → 19 → 20, ekki 18,5 → 19,5 → 20,5) */
const snapStep = (v, inc, dir) => { const q = v / inc; return Math.max(0, Math.round((dir > 0 ? Math.floor(q + 1e-9) + 1 : Math.ceil(q - 1e-9) - 1) * inc * 100) / 100); };

/* ---------- Talnaborð appsins (keypad.js) ---------- */
/* Lyklaborð símans opnast ekki í reitum talnaborðsins þegar það er virkt (inputmode="none") */
function kpIm(mode){ return kp && kp.active() ? 'none' : mode; }
const kgIncOf = v => settings.kgStep === 'auto' ? (v < 20 ? 1 : 2.5) : (parseFloat(settings.kgStep) || 2.5);
const isKb = ex => !!ex && /^kb/.test(gearOf(ex));
/* Næsta þyngd upp eða niður. Ketilbjöllur fara á næstu bjöllu, óháð skrefinu í Stillingum. */
const kgStepOf = (ex, v, dir) => isKb(ex) ? kbStep(v, dir) : snapStep(v, kgIncOf(v), dir);
const kpInc = (mode, ex, v) => mode !== 'kg' ? { inc: 1 } : isKb(ex) ? { inc: kbStep(v, 1) - v, dec: v - kbStep(v, -1) || 2 } : { inc: kgIncOf(v) };
const isBarbell = ex => !!ex && gearOf(ex) === 'bar';
const barOf = ex => Number(settings.barEx[ex.exId] || settings.barKg) || 20;
function kpExOf(inp){ return inp.dataset.cur ? curEx() : draft && (draft.exercises || [])[+inp.dataset.sei]; }

/* ---------- Þyngdarhjólið (wheel.js, 3.15) ---------- */
/* Vafrar án ResizeObserver (og prófanir í jsdom) fá gömlu − og + takkana */
const whOn = () => !!whl && settings.wheel !== 'off';
/* Búnaður: [heiti, mesta þyngd á hjólinu]. Hjólið fer hærra ef notandinn á þyngri sett, og talnaborðið tekur við hvaða þyngd sem er. */
const GEARS = { bar: ['Stöng', 400], db: ['Handlóð', 80], stack: ['Tæki með pinna', 150], plate2: ['Plötutæki, báðum megin', 400], plate1: ['Plötutæki, á einn stað', 400], kb1: ['Ketilbjalla', 48], kb2: ['Tvær ketilbjöllur', 48] };
/* Tæki sem plötum er yfirleitt hlaðið á. Notandinn getur valið annan búnað fyrir hverja æfingu (settings.gearEx). */
const PLATE2 = new Set(['Fótapressa', 'Hack squat', 'Hnébeygja í Smith-vél', 'Breið brjóstpressa í vél', 'Róður í vél', 'Fótarétta', 'Mjaðmalyfta í vél']), PLATE1 = new Set(['Kálfalyfta sitjandi', 'Beltishnébeygja']);
/* Æfingar með bjöllu í hvorri hendi. Þyngdin er á hvorri bjöllu, eins og með handlóð. */
const KB2 = new Set(['Framhnébeygja með ketilbjöllum', 'Thruster með ketilbjöllum', 'Jafnhending með ketilbjöllum', 'Górilluróður með ketilbjöllum', 'Róður í plankastöðu (renegade row)']);
function gearOf(ex){
  const own = settings.gearEx[ex.exId]; if (GEARS[own]) return own;
  const m = EXMETA[ex.exId], n = (m && m.name) || ex.name || exName(ex.exId) || '';
  if (m) return m.eq === 'bar' ? 'bar' : m.eq === 'db' ? 'db' : m.eq === 'kb' ? (KB2.has(n) ? 'kb2' : 'kb1') : PLATE2.has(n) ? 'plate2' : PLATE1.has(n) ? 'plate1' : 'stack';
  return /ketilbj|kettlebell|\bkb\b/i.test(n) ? (/ketilbjöllum|double|tvær/i.test(n) ? 'kb2' : 'kb1') : /st[öo]ng|stanga|barbell/i.test(n) ? 'bar' : /handl[óo]ð|dumbbell|\bdb\b/i.test(n) ? 'db' : 'stack';
}
/* Þrepin á hjólinu, sömu skref og − og + (kgStep). Á stöng er fyrsta þrepið stöngin sjálf. */
const whLists = {};
function whList(gear, bar, top){
  const cap = GEARS[gear][1], max = top > cap ? Math.min(990, Math.ceil((top + 20) / 10) * 10) : cap, key = [gear, bar, max, settings.kgStep].join('|');
  if (whLists[key]) return whLists[key];
  const L = [0]; let v = 0; if (gear === 'bar'){ v = bar; L.push(v); }
  if (/^kb/.test(gear)){ while ((v = kbStep(v, 1)) <= max) L.push(v); return whLists[key] = L; }
  while ((v = snapStep(v, kgIncOf(v), 1)) <= max + 1e-9) L.push(v);
  return whLists[key] = L;
}
/* Þyngsta sett í æfingunni, í fyrri æfingum og í þessari lotu */
function whBest(ex){
  let b = 0; const see = st => { if (realSet(st)) b = Math.max(b, num(st.kg) || 0); };
  mySessions(draft.profileId).forEach(s => { if (s.id !== draft.id) (s.exercises || []).forEach(e => { if (e.exId === ex.exId) (e.sets || []).forEach(see); }); });
  ex.sets.forEach((st, i) => { if (i !== draft.editSet) see(st); });
  return b;
}
function whCfg(){
  const ex = curEx(), L = kpLift || {}, g = gearOf(ex), m = (EXMETA[ex.exId] || {}).m || muscleOf(ex.exId), v = num(ex.cur.kg) || 0, best = whBest(ex), last = L.prev ? num(L.prev.kg) || 0 : 0;
  const bar = barOf(ex), top = Math.max(v, best, last), r = num(ex.cur.reps) || 0, max = Math.max(top, GEARS[g][1]), unit = max > 200 ? 10 : 5;
  return { key: `${draft.id}|${draft.cur}|${ex.exId}`, gear: g.replace(/\d$/, ''), sides: g === 'plate1' || g === 'kb1' ? 1 : 2, bar, mach: m === 'back' ? 'row' : m === 'legs' || m === 'glutes' ? 'leg' : 'chest',
    unit, rows: Math.ceil(max / unit), record: !!best && L.stype !== 'warm' && L.stype !== 'drop',
    kg: { v, txt: String(ex.cur.kg ?? ''), list: whList(g, bar, top), last, best },
    reps: { v: r, txt: String(ex.cur.reps ?? ''), list: Array.from({ length: Math.max(/^kb/.test(g) ? 100 : 50, r) + 1 }, (_, i) => i), last: L.prev ? num(L.prev.reps) || 0 : 0, best: 0 } };
}
/* Plötur fyrir teikninguna. Ef þyngdin gengur ekki upp með plötum notandans eru sýndar þær sem komast næst fyrir neðan. */
function whPlates(kg, C){
  const bar = C.gear === 'bar' ? C.bar : 0, k = C.gear === 'plate' && C.sides === 1 ? 2 : 1;
  let r = platesFor(kg * k, bar, settings.plates); if (r.state === 'near' && r.lo > bar) r = platesFor(r.lo, bar, settings.plates);
  return r.state === 'ok' ? r.per : [];
}
function whMsg(C){
  const v = C.kg.v, L = kpLift || {}; if (!v) return ['', 'Dragðu hjólið til að velja þyngd'];
  if (L.stype === 'warm') return ['', 'Upphitun, telst ekki í met'];
  if (C.record && v > C.kg.best) return ['met', `Yrði nýtt met, áður ${nf(C.kg.best, 2)} kg`];
  if (C.record && v === C.kg.best) return ['met', 'Jafnt metinu þínu'];
  const d = Math.round((v - C.kg.last) * 100) / 100, was = L.prev ? setTxtFull(L.prev) : ''; if (!C.kg.last) return ['', 'Fyrsta skiptið'];
  return d ? [d > 0 ? 'up' : '', `${d > 0 ? '+' : '−'}${nf(Math.abs(d), 2)} kg, síðast ${was}`] : ['', `Síðast ${was}`];
}
function whPl(C){
  const v = C.kg.v, near = r => `<span>Næst með plötunum þínum:</span> ${[r.lo, r.hi].filter(x => x > 0).map(x => `<button type="button" class="kpnear" data-act="whkg" data-v="${x}">${fmtIn(x)} kg</button>`).join(' ')}`;
  if (C.gear === 'db') return '';
  if (C.gear === 'kb') return v && C.sides === 2 ? `<span>Í hvorri hendi:</span> <b>${fmtIn(v)} kg</b>` : '';
  if (C.gear === 'stack'){ if (!v) return ''; const a = Math.round(v % C.unit * 100) / 100; return a ? `<span>Pinninn í</span> <b>${fmtIn(v - a)} kg</b> <span>og aukalóð</span> <b>${fmtIn(a)} kg</b>` : `<span>Pinninn í</span> <b>${fmtIn(v)} kg</b>`; }
  if (!v) return '';
  const one = C.gear === 'plate' && C.sides === 1, k = one ? 2 : 1, r = platesFor(v * k, C.gear === 'bar' ? C.bar : 0, settings.plates);
  if (r.state === 'ok') return r.per.length ? `<span>${one ? 'Plötur:' : 'Á hvora hlið:'}</span> <b>${plateText(r.per)}</b>` : '<b>Aðeins stöngin</b>';
  if (r.state === 'light') return '<span>Léttara en stöngin</span>';
  return r.state === 'near' ? near({ lo: r.lo / k, hi: r.hi == null ? null : r.hi / k }) : '';
}
const whGearLbl = C => C.gear === 'bar' ? `Stöng ${C.bar} kg` : C.gear === 'db' ? 'Handlóð' : C.gear === 'kb' ? (C.sides === 2 ? '2 ketilbjöllur' : 'Ketilbjalla') : C.gear === 'stack' ? 'Tæki' : 'Plötutæki';
function whHtml(cur){
  const tile = (k, unit, inp) => `<div class="whv" data-k="${k}">${inp}<span class="whn" data-whn="${k}" aria-hidden="true"></span><span class="u">${unit}</span>
      <button type="button" class="whsel" data-act="whmode" data-v="${k}" aria-label="${k === 'kg' ? 'Stilla þyngd með hjólinu' : 'Stilla endurtekningar með hjólinu'}"></button></div>`;
  const sign = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;
  return `<div class="whl">
      <div class="whmsg" data-whmsg></div>
      <canvas class="whg" aria-hidden="true"></canvas>
      <div class="whpl" data-whpl></div>
      <div class="whvals">${tile('kg', 'kg', `<input data-cur="kg" data-kp="kg" data-kpid="c-kg" data-kpdock inputmode="${kpIm('decimal')}" autocomplete="off" aria-label="Þyngd í kg" value="${esc(cur.kg)}" placeholder="0">`)}
        ${tile('reps', 'reps', `<input data-cur="reps" data-kp="reps" data-kpid="c-reps" data-kpdock inputmode="${kpIm('numeric')}" autocomplete="off" aria-label="Endurtekningar" value="${esc(cur.reps)}" placeholder="0">`)}</div>
      <div class="whbox"><canvas class="whdial" tabindex="0" role="slider"></canvas>
        <button type="button" class="whpm dn" data-whstep="-1" aria-label="Minnka">${sign('M5 12h14')}</button><button type="button" class="whpm up" data-whstep="1" aria-label="Auka">${sign('M5 12h14M12 5v14')}</button></div>
    </div>`;
}
/* Textarnir í kringum teikninguna fylgja tölunni */
let whC = null, whSaveT = null, whPaintT = 0;
function whText(){
  const n = view.querySelector('.setcard'); if (!n || !whC) return;
  const put = (s, h, cls) => { const e = n.querySelector(s); if (!e) return; if (e.dataset.h !== h){ e.dataset.h = h; e.innerHTML = h; } if (cls != null) e.className = cls; };
  const [k, t] = whMsg(whC); put('[data-whmsg]', t, `whmsg ${k}`); put('[data-whpl]', whPl(whC)); put('[data-whgl]', whGearLbl(whC));
}
function whMount(){
  if (!whl) return; const n = gate === 'app' && ui.tab === 'log' && draft ? view.querySelector('.whl') : null;
  if (!n){ whC = null; whl.set(null); return; }
  whC = whCfg(); whText(); whl.set(n, whC);
}
/* Ný æfing opnuð: efst á skjánum, eða nógu neðarlega til að hjólið og „Skrá“ sjáist ef skjárinn er lágur (heitið helst þó í sýn) */
function exTop(){
  window.scrollTo(0, 0);
  const n = view.querySelector('.setcard .whl'); if (!n) return;
  const btn = view.querySelector('.setcard .setbtns, .setcard > .bigbtn'), nm = view.querySelector('.exhead .nm'), tb = document.querySelector('.tabs'); if (!btn || !nm) return;
  const t = tb && tb.getBoundingClientRect(), floor = t && t.width > t.height && t.top > window.innerHeight / 2 ? t.top - 14 : window.innerHeight;
  const need = btn.getBoundingClientRect().bottom + 10 - floor, cap = nm.getBoundingClientRect().top - 12;
  if (need > 0 && cap > 0) window.scrollTo(0, Math.min(need, cap));
}
/* Tala kom annars staðar frá en af hjólinu (talnaborð, lyklaborð, örvatakkar) */
function whTyped(k){ if (!whC || !whl) return; const ex = curEx(), v = num(ex.cur[k]) || 0; if (!whC[k]) return;
  if (v > whC[k].list[whC[k].list.length - 1]) return whMount();   /* þyngra en hjólið náði: það lengist */
  whl.typed(k, v, String(ex.cur[k] ?? '')); if (k === 'kg') whText(); }
/* Notandinn sneri hjólinu */
function whPick(k, v){
  const ex = curEx(); if (!ex || !ex.cur) return;
  ex.cur[k] = v ? fmtIn(v) : ''; ex.touched = true; whUsed();
  const inp = view.querySelector(`input[data-cur="${k}"]`); if (inp) inp.value = ex.cur[k];
  if (k === 'kg') whText();
  clearTimeout(whSaveT); whSaveT = setTimeout(saveDraft, 200);
  if (kp && !whPaintT) whPaintT = requestAnimationFrame(() => { whPaintT = 0; kp.sync(); });   /* fasta talnaborðið (opinn Fold) sýnir sömu tölu */
}
function whSetKg(v){ const ex = curEx(); if (!ex) return; ex.cur.kg = fmtIn(v); ex.touched = true; const i = view.querySelector('input[data-cur="kg"]'); if (i) i.value = ex.cur.kg; whTyped('kg'); saveDraft(); if (kp) kp.sync(); }
function whMode(k){ if (!whl) return; whl.setMode(k); if (kp && document.body.classList.contains('kp-dock')){ kp.retarget(`c-${k}`); kp.sync(); } }
/* Val á búnaði fyrir æfinguna, með lítilli mynd af hverjum */
function openGear(){
  const ex = curEx(); if (!ex) return; const g = gearOf(ex), mach = whC ? whC.mach : 'chest', bar = barOf(ex);
  openSheet('Hvað ertu að nota?', `<p class="muted" style="margin-top:0">Myndin fylgir búnaðinum. Appið man valið fyrir <b>${esc(ex.name || exName(ex.exId))}</b>.</p>
    <div class="whopts" role="group" aria-label="Búnaður">${Object.entries(GEARS).map(([k, [n]]) => `<button data-act="whgearset" data-v="${k}" aria-pressed="${k === g}"><canvas data-whth="${k}" aria-hidden="true"></canvas><b>${n}</b></button>`).join('')}</div>
    ${g === 'bar' ? `<div class="grp">Þyngd stangar</div><div class="bwseg" role="group" aria-label="Þyngd stangar">${[20, 15, 10].map(x => `<button data-act="whbar" data-v="${x}" aria-pressed="${x === bar}">${x} kg</button>`).join('')}</div>` : ''}`);
  if (whl) document.querySelectorAll('canvas[data-whth]').forEach(c => { const k = c.dataset.whth;
    whl.thumb(c, { gear: k.replace(/\d$/, ''), sides: k === 'plate1' || k === 'kb1' ? 1 : 2, bar: 20, mach, unit: 5, rows: 20, kg: { v: k === 'kb1' ? 24 : k === 'kb2' ? 16 : 22.5, best: 0 }, reps: { v: 8 } }, !/bar|plate/.test(k) ? null : [25, 10, 2.5]); });
}

/* Allir talnareitir nema þyngd og reps í lyftingum. Tegundir (data-kp):
     kg    þyngd (með −/+ skrefum),  km | dec  tala með kommu,  int  heil tala (data-kpmax: mesti fjöldi stafa),
     dur   tími, mín eða klst:mín:sek,  sec  tími í setti, mín:sek (báðir með „:“) */
const KP_IM = { int: 'numeric', reps: 'numeric' };
const kpf = (kind, id, max) => `data-kp="${kind}" data-kpid="${id}"${max ? ` data-kpmax="${max}"` : ''} inputmode="${kpIm(KP_IM[kind] || 'decimal')}" autocomplete="off"`;
const kpPlain = d => d.cur !== 'kg' && d.cur !== 'reps' && d.sei == null;
function kpFieldCtx(inp){
  const d = inp.dataset, nx = kpFieldNext(inp), i = d.cd ?? d.cdd ?? d.cdc, x = i != null && draft ? (draft.cardio || [])[+i] : null;
  const lab = inp.id ? document.querySelector(`label[for="${inp.id}"]`) : null, un = d.durp ? inp.nextElementSibling : inp.closest('.unitwrap') && inp.closest('.unitwrap').querySelector('.unit');
  const name = inp.getAttribute('aria-label') || (lab && ((lab.querySelector('b') || lab).firstChild || lab).textContent.trim()) || '', kg = d.kp === 'kg';
  return { mode: d.kp, title: name, sub: x ? (MACHINES[x.machine] || MACHINES.other).name : '', exName: name, unit: un ? un.textContent : '',
    steps: kg, inc: kg ? kgIncOf(num(inp.value) || 0) : 1, comma: kg, sep: d.kp === 'dur' || d.kp === 'sec' ? ':' : d.kp === 'int' ? '' : ',',
    arrow: !!nx, done: nx ? { label: 'Næsta', aria: 'Næsti reitur' } : { label: 'Lokið', aria: 'Loka talnaborðinu' },
    same: '', last: '', bar: null, plates: settings.plates, kgInput: null, kgVal: '', pair: null, persistent: false };
}
/* Næsti talnareitur í sama spjaldi, dálki eða glugga */
function kpFieldNext(inp){
  const box = n => n.closest('.spaed, .lmain, .lside, #sheet, .sitem'), b = box(inp); if (!b) return null;
  const list = [...b.querySelectorAll('input[data-kp]')].filter(x => box(x) === b && !x.closest('details:not([open])'));
  return list[list.indexOf(inp) + 1] || null;
}
function kpCtx(inp){
  if (kpPlain(inp.dataset)) return kpFieldCtx(inp);
  const d = inp.dataset, mode = d.kp, ex = kpExOf(inp);
  const kgInput = d.cur ? view.querySelector('input[data-cur="kg"]') : view.querySelector(`input[data-sei="${d.sei}"][data-ssi="${d.ssi}"][data-sk="kg"]`);
  let sub = '', same = '', last = '', done = { label: 'Næsta', aria: 'Næsti reitur' };
  if (d.cur){ const L = kpLift || {}; sub = L.sub || ''; same = L.same || ''; last = L.last || '';
    if (mode === 'reps') done = { label: L.editing ? 'Uppfæra' : 'Skrá', aria: L.btnLabel || 'Skrá sett' }; }
  else if (ex){ sub = `Sett ${+d.ssi + 1}`; const prev = ex.sets[+d.ssi - 1]; same = prev && num(prev.reps) ? String(num(prev.reps)) : ''; }
  if (mode === 'kg') done = { label: 'Næsta', aria: 'Næsta: endurtekningar' };
  return { mode, title: mode === 'kg' ? ((d.cur && kpLift && kpLift.kgTitle) || 'Þyngd') : 'Endurtekningar', sub, exName: ex ? (ex.name || exName(ex.exId)) : '',
    ...kpInc(mode, ex, num(inp.value) || 0), done, same: mode === 'reps' ? same : '', last,
    bar: ex && isBarbell(ex) ? barOf(ex) : null, plates: settings.plates, kgInput, kgVal: kgInput ? kgInput.value : '',
    pair: d.cur ? { kg: kgInput, reps: view.querySelector('input[data-cur="reps"]') } : null, persistent: d.kpdock != null };
}
function kpAct(name, inp, arg){
  const d = inp.dataset;
  if (kpPlain(d)){
    if (name === 'step'){ const v = num(inp.value) || 0, nv = snapStep(v, kgIncOf(v), arg); inp.value = nv ? fmtIn(nv) : ''; inp.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (name === 'next') return kpFieldNext(inp) || 'close';
    return;
  }
  if (name === 'step'){
    if (d.cur) return step(d.cur, arg);
    const v = num(inp.value) || 0, nv = d.kp === 'kg' ? kgStepOf(kpExOf(inp), v, arg) : snapStep(v, 1, arg);
    inp.value = d.kp === 'kg' ? fmtIn(nv) : String(nv); inp.dispatchEvent(new Event('input', { bubbles: true })); return;
  }
  if (name === 'bar'){
    const ex = kpExOf(inp); if (!ex) return;
    const list = [20, 15, 10], nx = list[(list.indexOf(barOf(ex)) + 1) % list.length];
    setSettingQuiet('barEx', { ...settings.barEx, [ex.exId]: String(nx) }); if (whC) whMount(); return;
  }
  if (name === 'next'){
    if (d.kp === 'kg') return d.cur ? view.querySelector('input[data-cur="reps"]') : view.querySelector(`input[data-sei="${d.sei}"][data-ssi="${d.ssi}"][data-sk="reps"]`);
    if (d.cur){ kp.retarget('c-kg'); if (whl) whl.setMode('kg'); doneSet(); return 'done'; }
    return view.querySelector(`input[data-sei="${d.sei}"][data-ssi="${+d.ssi + 1}"][data-sk="kg"]`) || 'close';
  }
}
function kpRest(){
  if (!draft || !draft.lastSetAt || ui.tab !== 'log') return '';
  const ms = Date.now() - draft.lastSetAt; return ms < 15 * 60000 ? fmtClock(ms) : '';
}
/* Stilling vistuð án þess að teikna skjáinn upp á nýtt (t.d. stöng valin á talnaborðinu) */
function setSettingQuiet(key, value){
  settings = normalize({ ...settings, [key]: value }); writeLocal(settings);
  clearTimeout(setSaveT);
  if (me && Store.saveSettings) setSaveT = setTimeout(() => Store.saveSettings(me.uid, settings).catch(e => console.warn(e)), 600);
}

/* Saga */
function renderHistory(){
  const list = (ui.histBoth ? state.sessions.slice() : mySessions()).filter(s => ui.histFilter === 'all' || s.type === ui.histFilter).sort(byDateDesc);
  const groups = {};
  list.forEach(s => { const d = parseYmd(s.date); const k = `${MONFULL[d.getMonth()]} ${d.getFullYear()}`; (groups[k] = groups[k] || []).push(s); });
  view.innerHTML = `<h1 style="margin-top:6px">Saga</h1>
    ${state.profiles.length > 1 ? `<div class="seg glass"><button data-act="hme" aria-pressed="${!ui.histBoth}">${esc(pname(state.active))}</button><button data-act="hboth" aria-pressed="${ui.histBoth}">Við bæði</button></div>` : ''}
    <div class="chips"><button class="chip" data-hf="all" aria-pressed="${ui.histFilter === 'all'}">Allt</button>${Object.entries(TYPES).map(([k, T]) => `<button class="chip" data-hf="${k}" aria-pressed="${ui.histFilter === k}">${T.name}</button>`).join('')}</div>
    ${list.length ? Object.entries(groups).map(([k, ss]) => `<div class="month">${k}</div><ul class="list glass">${ss.map(itemHtml).join('')}</ul>`).join('') : `<div class="glass empty" style="margin-top:10px">Engar æfingar passa við þessa síu.</div>`}`;
}

/* Framfarir */
function renderProgress(){
  if (ui.progMode === 'body') return renderBody();
  if (ui.progMode === 'badges') return renderBadges();
  if (ui.progMode === 'goals') return renderGoals();
  let body = '';
  if (ui.progMode === 'lift'){
    const used = [...new Set(mySessions().flatMap(s => (s.exercises||[]).map(e => e.exId)))].filter(id => liftHistory(id).length);   /* aðeins upphitun telst ekki */
    if (!used.length) body = `<div class="glass empty">Skráðu lyftingaæfingu og þá sérðu hér hvernig þyngdirnar þróast.</div>`;
    else {
      if (!used.includes(ui.progEx)) ui.progEx = used[0];
      const h = liftHistory(ui.progEx), best = h.reduce((m, x) => x.best > m.best ? x : m, h[0]), totVol = h.reduce((a, x) => a + x.vol, 0);
      const pkind = exKind({ exId: ui.progEx, name: exName(ui.progEx) }), bwk = pkind === 'bw';
      const pick = `<label class="f" for="pex" style="margin-top:4px">Æfing</label>
        <select class="in" id="pex">${used.map(id => `<option value="${esc(id)}" ${id === ui.progEx ? 'selected' : ''}>${esc(exName(id))}</option>`).join('')}</select>`;
      if (pkind === 'time'){ const tot = h.reduce((a, x) => a + x.totSec, 0), nsets = h.reduce((a, x) => a + x.sets.length, 0);
        body = `${pick}
        <div class="chart glass">${lineChart(h.map(x => ({label: fmtShort(x.date), a: x.best, b: null})), { aria: 'Þróun tíma' })}</div>
        <div class="legend"><span><i style="background:var(--c-lift)"></i>Lengsti tími í setti (sek)</span></div>
        <div class="kv">
          <div class="glass"><div class="v">${fmtSec(best.best)}</div><div class="l">Lengsti tími</div></div>
          <div class="glass"><div class="v">${fmtSec(h[h.length - 1].best)}</div><div class="l">Síðast</div></div>
          <div class="glass"><div class="v">${nf(nsets)}</div><div class="l">Sett samtals</div></div>
          <div class="glass"><div class="v">${tot >= 3600 ? `${nf(tot / 3600, 1)} klst` : fmtSec(tot)}</div><div class="l">Samtals tími</div></div>
        </div>
        ${stretchCard('lift')}
        <div class="glass" style="margin-top:10px;overflow:hidden"><table class="tbl"><thead><tr><th>Dags.</th><th>Sett</th></tr></thead><tbody>
          ${h.slice().reverse().slice(0, 8).map(x => `<tr><td>${fmtDate(x.date)}</td><td>${x.sets.map(setTxt).join(', ')}</td></tr>`).join('')}</tbody></table></div>`;
      } else
      body = `${pick}
        <div class="chart glass">${lineChart(h.map(x => ({label: fmtShort(x.date), a: x.best, b: x.rm})))}</div>
        <div class="legend"><span><i style="background:var(--c-lift)"></i>${bwk ? 'Mesta heildarþyngd (kg)' : 'Þyngsta sett (kg)'}</span><span><i style="background:var(--ink-3)"></i>Áætlað 1RM</span></div>
        <div class="kv">
          <div class="glass"><div class="v">${nf(best.best, 2)} kg</div><div class="l">${bwk ? 'Mesta heildarþyngd' : 'Þyngsta sett'}</div></div>
          <div class="glass"><div class="v">${nf(Math.max(...h.map(x => x.rm)), 1)} kg</div><div class="l">Áætlað 1RM</div></div>
          <div class="glass"><div class="v">${Math.max(...h.map(x => x.maxReps))}</div><div class="l">Flest reps í setti</div></div>
          <div class="glass"><div class="v">${totVol >= 10000 ? nf(totVol/1000, 1) + ' t' : nf(totVol) + ' kg'}</div><div class="l">Samtals lyft</div></div>
        </div>
        ${stretchCard('lift')}
        <div class="glass" style="margin-top:10px;overflow:hidden"><table class="tbl"><thead><tr><th>Dags.</th><th>Sett</th></tr></thead><tbody>
          ${h.slice().reverse().slice(0, 8).map(x => `<tr><td>${fmtDate(x.date)}</td><td>${x.sets.map(setTxt).join(', ')}</td></tr>`).join('')}</tbody></table></div>
        ${bwk ? '<p class="tiny">Heildarþyngd er líkamsþyngd með aukaþyngd eða að frádreginni léttingu. Þannig sést framförin frá léttingu yfir í eigin þyngd og aukaþyngd.</p>' : ''}
        <p class="tiny">Áætlað 1RM er reiknað með Epley-formúlu út frá þyngd og reps. Gott til samanburðar milli vikna, ekki nákvæm tala.</p>`;
    }
  } else {
    const avail = Object.keys(TYPES).filter(k => k !== 'lift' && (sportOn(k) || mySessions().some(s => s.type === k)));
    if (!avail.includes(ui.progType)) ui.progType = avail[0] || 'run';
    const type = ui.progType, T = TYPES[type], chips = `<div class="chips">${avail.map(k => `<button class="chip" data-pt="${k}" aria-pressed="${k === type}">${TYPES[k].name}</button>`).join('')}</div>`;
    const all = mySessions().filter(s => s.type === type), ws0 = weekStart(new Date());
    const weekly = f => [...Array(12)].map((_, i) => { const st = addDays(ws0, (i - 11) * 7), a = ymd(st), b = ymd(addDays(st, 6));
      return {label: `${st.getDate()}/${st.getMonth()+1}`, v: all.filter(s => s.date >= a && s.date <= b).reduce((m, s) => m + f(s), 0)}; });
    const since28 = ymd(addDays(new Date(), -28));
    const subBreak = () => { if (!T.subs) return ''; const c = {}; all.filter(s => s.date >= since28).forEach(s => { const n = titleOf(s); c[n] = (c[n] || 0) + 1; });
      const e = Object.entries(c).sort((a, b) => b[1] - a[1]); return e.length ? `<div class="glass" style="grid-column:span 2"><div class="l" style="margin-bottom:6px">Síðustu 4 vikur</div>${e.map(([n, v]) => `<div class="spastat"><span>${esc(n)}</span><b>${v}</b><span class="tiny">${plural(v, 'skipti', 'skipti')}</span></div>`).join('')}</div>` : ''; };
    const distTypes = ['run', 'walk', 'hike', 'swim', 'bike', 'ski'];
    if (type === 'golf'){
      const relOf = s => (s.score && s.par) ? s.score - s.par : null;
      const fmtRel = r => r == null ? '–' : r === 0 ? 'Á pari' : r > 0 ? `+${r}` : `−${Math.abs(r)}`;
      const r18 = all.filter(s => s.sub === 'h18' && s.score).sort((a, b) => a.date.localeCompare(b.date)), r9 = all.filter(s => s.sub === 'h9' && s.score).sort((a, b) => a.date.localeCompare(b.date));
      const range = all.filter(s => s.sub === 'range').sort((a, b) => a.date.localeCompare(b.date)), balls = range.reduce((a, s) => a + (s.balls || 0), 0);
      const best = list => { const w = list.filter(s => relOf(s) != null); return w.length ? w.reduce((m, s) => relOf(s) < relOf(m) ? s : m) : (list.length ? list.reduce((m, s) => s.score < m.score ? s : m) : null); };
      const b18 = best(r18), b9 = best(r9), last5 = r18.filter(s => relOf(s) != null).slice(-5);
      const avgRel = last5.length ? last5.reduce((a, s) => a + relOf(s), 0) / last5.length : null;
      const withLong = range.filter(s => s.longest), longest = withLong.length ? withLong.reduce((m, s) => s.longest > m.longest ? s : m) : null;
      const relSeries = r18.filter(s => relOf(s) != null);
      const bestTxt = s => s ? `${s.par ? fmtRel(relOf(s)) : `${esc(s.score)} högg`}` : '–';
      const bestSub = s => s ? `${esc(s.score)} högg${s.par ? ` á par ${esc(s.par)}` : ''}${s.course ? `, ${esc(s.course)}` : ''}, ${fmtDate(s.date)}` : '';
      body = `${chips}${all.length ? `
        ${relSeries.length > 1 ? `<div class="chart glass">${lineChart(relSeries.map(s => ({ label: fmtShort(s.date), a: relOf(s) })), { color: tc('golf'), unit: 'högg yfir pari', dec: 0, aria: 'Högg miðað við par, 18 holur', allowNeg: true, goal: 0 })}</div>
          <div class="tiny" style="margin-top:6px">Högg miðað við par á 18 holum. Lægra er betra, brotna línan er par.</div>` : ''}
        <div class="kv">
          <div class="glass"><div class="v">${bestTxt(b18)}</div><div class="l">Besti hringur, 18 holur</div><div class="tiny">${bestSub(b18)}</div></div>
          <div class="glass"><div class="v">${bestTxt(b9)}</div><div class="l">Besti hringur, 9 holur</div><div class="tiny">${bestSub(b9)}</div></div>
          <div class="glass"><div class="v">${avgRel != null ? (avgRel > 0 ? '+' : avgRel < 0 ? '−' : '') + nf(Math.abs(avgRel), 1) : '–'}</div><div class="l">${last5.length === 1 ? 'Síðasti hringur miðað við par' : `Meðaltal síðustu ${last5.length || 5} hringja miðað við par`}</div></div>
          <div class="glass"><div class="v">${r18.length + r9.length}</div><div class="l">Hringir spilaðir</div><div class="tiny">${r18.length} × 18 holur, ${r9.length} × 9 holur</div></div>
          <div class="glass"><div class="v">${longest ? `${nf(longest.longest)} m` : '–'}</div><div class="l">Lengsti bolti</div><div class="tiny">${longest ? fmtDate(longest.date) : 'Skráðu á driving range'}</div></div>
          <div class="glass"><div class="v">${nf(balls)}</div><div class="l">Boltar slegnir</div><div class="tiny">${range.length} ${range.length % 10 === 1 && range.length % 100 !== 11 ? 'ferð' : 'ferðir'} á æfingasvæði</div></div>
        </div>
        ${withLong.length > 1 ? `<div class="chart glass">${lineChart(withLong.map(s => ({ label: fmtShort(s.date), a: s.longest })), { color: tc('golf'), unit: 'm', dec: 0, aria: 'Lengsti bolti' })}</div><div class="tiny" style="margin-top:6px">Lengsti bolti á driving range (m)</div>` : ''}`
        : `<div class="glass empty">Ekkert golf skráð ennþá.</div>`}`;
    } else if (distTypes.includes(type) && all.some(s => s.distance && typeCfg(s.type, s.sub).fields.includes('distance'))){
      const ss = all.filter(s => s.distance && typeCfg(s.type, s.sub).fields.includes('distance')), unit = typeCfg(type, ss[0].sub).unit, dec = unit === 'm' ? 0 : 1;
      const weeks = weekly(s => (s.distance && typeCfg(s.type, s.sub).fields.includes('distance')) ? s.distance : 0);
      const tot = ss.reduce((a, s) => a + s.distance, 0), longest = ss.reduce((m, s) => Math.max(m, s.distance), 0);
      const paced = ss.filter(s => s.durationMin && typeCfg(s.type, s.sub).pace); let bestPace = null;
      if (paced.length){
        const speed = typeCfg(type, paced[0].sub).pace === 'speed';
        const b = speed ? paced.reduce((m, s) => (s.distance / s.durationMin) > (m.distance / m.durationMin) ? s : m)
                        : paced.reduce((m, s) => (s.durationMin / s.distance) < (m.durationMin / m.distance) ? s : m);
        bestPace = paceText(type, b.distance, b.durationMin, b.sub);
      }
      const elev = all.reduce((a, s) => a + (s.elevation || 0), 0);
      body = `${chips}<div class="chart glass">${barChart(weeks, tc(type), dec, `${unit} á viku`)}</div><div class="tiny" style="margin-top:6px">${unit} á viku, síðustu 12 vikur</div>
        <div class="kv">
          <div class="glass"><div class="v">${nf(tot, dec)} ${unit}</div><div class="l">Samtals</div></div>
          <div class="glass"><div class="v">${all.length}</div><div class="l">Skipti</div></div>
          <div class="glass"><div class="v">${nf(longest, unit === 'm' ? 0 : 2)} ${unit}</div><div class="l">Lengst í einu</div></div>
          <div class="glass"><div class="v">${bestPace ? bestPace.v : '–'}</div><div class="l">${bestPace ? 'Besti hraði, ' + bestPace.l : 'Besti hraði'}</div></div>
          ${elev ? `<div class="glass"><div class="v">${nf(elev)} m</div><div class="l">Samtals hækkun</div></div>
            <div class="glass"><div class="v">${nf(Math.max(...all.map(s => s.elevation || 0)))} m</div><div class="l">Mesta hækkun í einu</div></div>` : ''}
          ${type === 'swim' ? poolStats() + spaStats() : ''}
          ${type === 'swim' ? `<div class="glass" style="grid-column:1 / -1;padding:14px"><div class="l" style="margin-bottom:6px">Laugaleikurinn</div>${poolGame()}</div>` : ''}
          ${type === 'run' ? (() => { const recent = ss.filter(s => s.date >= since28 && effortOf(s)), easy = recent.filter(s => effortOf(s) === 'easy').length;
            return recent.length ? `<div class="glass" style="grid-column:span 2"><div class="v">${easy} af ${recent.length}</div><div class="l">hlaupum síðustu 4 vikur voru róleg</div></div>` : ''; })() : ''}
          ${subBreak()}
        </div>
        ${stretchCard(type)}`;
    } else if (all.length){
      const weeks = weekly(s => s.durationMin || 0), mins = all.reduce((a, s) => a + (s.durationMin || 0), 0);
      const last28 = all.filter(s => s.date >= since28), withDur = all.filter(s => s.durationMin);
      body = `${chips}<div class="chart glass">${barChart(weeks, tc(type), 0, 'Mínútur á viku')}</div><div class="tiny" style="margin-top:6px">Mínútur á viku, síðustu 12 vikur</div>
        <div class="kv">
          <div class="glass"><div class="v">${all.length}</div><div class="l">Skipti alls</div></div>
          <div class="glass"><div class="v">${last28.length}</div><div class="l">Síðustu 4 vikur</div></div>
          <div class="glass"><div class="v">${nf(mins / 60, 1)} klst</div><div class="l">Samtals tími</div></div>
          <div class="glass"><div class="v">${withDur.length ? nf(mins / withDur.length) + ' mín' : '–'}</div><div class="l">Meðallengd</div></div>
          ${type === 'swim' ? spaStats() : ''}
          ${subBreak()}
        </div>
        ${stretchCard(type)}
        ${type === 'class' ? pbStats() + wodStats() : ''}`;
    } else {
      body = `${chips}${type === 'swim' && spaStats() ? `<div class="kv">${spaStats()}</div>` : `<div class="glass empty">Ekkert skráð í ${esc(T.name.toLowerCase())} ennþá.</div>`}`;
    }
  }
  view.innerHTML = `<h1 style="margin-top:6px">Framfarir</h1>${progressSeg()}${body}`;
}

/* ---------- Vinir: gögn ---------- */
const partnerId = () => (state.profiles.find(p => p.id !== me.uid) || {}).id || null;
/* Hvað vinir sjá: none = ekkert, ask = spurt við hverja skráningu, summary = alltaf yfirlit, full = alltaf allt.
   Vinir sjá ekkert nema notandinn leyfi það, svo sjálfgefið er að spyrja. */
const profOf = id => (household && household.profiles && household.profiles[id]) || {};
const visOf = id => profOf(id).visibility || 'ask';
const VIS = {
  none:    { name: 'Ekkert', desc: 'Vinir sjá engar æfingar frá þér.' },
  ask:     { name: 'Spyrja í hvert skipti', desc: 'Þú velur í lok hverrar skráningar hvort vinir sjá hana.' },
  summary: { name: 'Alltaf yfirlit', desc: 'Dagur, íþrótt, vegalengd og tími. Ekki þyngdir, sett eða athugasemdir.' },
  full:    { name: 'Alltaf allt', desc: 'Líka sett, þyngdir og athugasemdir.' }
};
/* Deilingarstig einnar æfingar: stilling notandans, nema æfingin hafi sitt eigið val */
function shareLevel(s){
  const v = visOf(s.profileId), from = profOf(s.profileId).shareFrom;
  if (v === 'none') return 'none';
  if (v === 'ask') return s.share || 'none';
  if (s.share === 'none') return 'none';
  if (from && (s.createdAt || '') < from) return s.share || 'none';   // æfingar frá því áður en deiling hófst
  return v;
}
const nameOf = id => state.profiles.some(p => p.id === id) ? pname(id) : ((people[id] && people[id].name) || 'Vinur');
const circle = () => [...new Set([me.uid, ...state.profiles.map(p => p.id), ...social.friends.map(f => f.uid)])];
const AV_COLORS = ['#2F62D8', '#C2410C', '#2E7D32', '#0E7490', '#8A6400', '#7A55C4', '#BE185D', '#475569'];
const photoOf = uid => (me && uid === me.uid && myPerson && myPerson.photo) || (people[uid] && people[uid].photo) || null;
/* Prófílmynd eða upphafsstafur í lit sem ræðst af notandanum */
function avatar(uid, size = 32, label){
  const name = label || nameOf(uid), photo = photoOf(uid);
  const st = `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.44)}px`;
  if (photo) return `<img class="av" src="${esc(photo)}" alt="" style="${st}">`;
  const ch = (String(name).trim()[0] || '?').toLocaleUpperCase('is-IS');
  return `<span class="av" aria-hidden="true" style="${st};background:${AV_COLORS[parseInt(hashStr(uid || name), 36) % AV_COLORS.length]}">${esc(ch)}</span>`;
}
/* Hrós með viðbrögðum. Gildi í kudos-korti: { n: nafn, r: viðbragð } (eldri hrós eru bara nafn) */
const REACTS = { fire: { e: '🔥', name: 'Eldur' }, muscle: { e: '💪', name: 'Kraftur' }, sweat: { e: '🥵', name: 'Sveitt' }, clap: { e: '👏', name: 'Vel gert' } };
const kName = v => typeof v === 'string' ? v : ((v && v.n) || 'Vinur');
const kReact = v => (v && typeof v === 'object' && REACTS[v.r]) ? v.r : 'clap';
function kudosBadge(map){
  const vals = Object.values(map || {}); if (!vals.length) return '';
  const counts = {}; vals.forEach(v => { const r = kReact(v); counts[r] = (counts[r] || 0) + 1; });
  const top = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 3).map(r => REACTS[r].e).join('');
  return `<span class="kb"><span class="ke">${top}</span>${vals.length}</span>`;
}
/* Hróshnappur: sýnir þitt viðbragð ef þú hefur hrósað, annars hönd */
function kudosBtn(attr, owner, id, map){
  const mineV = (map || {})[me.uid], n = Object.keys(map || {}).length;
  return `<button class="kudos" ${attr}="${esc(owner)}|${esc(id)}" aria-pressed="${!!mineV}" aria-haspopup="true" aria-label="${mineV ? 'Breyta hrósi' : 'Hrósa'}">
    ${mineV ? `<span class="ke">${REACTS[kReact(mineV)].e}</span>` : HAND}${n ? `<span>${n}</span>` : ''}</button>`;
}
let reactTarget = null;
function openReact(btn, kind, owner, id){
  closeReact();
  const map = kind === 'goal' ? (((goalsBy[owner] || []).find(x => x.id === id) || {}).kudos || {}) : kudosOf(owner, id) || {};
  const cur = map[me.uid] ? kReact(map[me.uid]) : null;
  const pop = document.createElement('div'); pop.id = 'reactPop'; pop.setAttribute('role', 'menu'); pop.setAttribute('aria-label', 'Veldu hrós');
  pop.innerHTML = Object.entries(REACTS).map(([k, r]) => `<button role="menuitem" class="rbtn ${cur === k ? 'on' : ''}" data-react="${k}" aria-label="${r.name}"><span>${r.e}</span></button>`).join('')
    + (cur ? `<button role="menuitem" class="rbtn rm" data-react="" aria-label="Taka hrós til baka">${ICON.x}</button>` : '');
  document.body.appendChild(pop);
  const r = btn.getBoundingClientRect(), pw = pop.offsetWidth || 260, ph = pop.offsetHeight || 70;
  const left = Math.max(8, Math.min(window.innerWidth - pw - 8, r.right - pw));
  const top = r.top - ph - 8 > 8 ? r.top - ph - 8 : r.bottom + 8;
  pop.style.left = `${left}px`; pop.style.top = `${top}px`;
  reactTarget = { kind, owner, id };
  const first = pop.querySelector('.rbtn'); if (first) first.focus();
}
window.addEventListener('scroll', () => { if (document.getElementById('reactPop')) closeReact(); }, { passive: true });
function closeReact(){ const p = document.getElementById('reactPop'); if (p) p.remove(); reactTarget = null; }
function giveReact(r){
  const t = reactTarget; closeReact(); if (!t) return;
  const val = r ? { n: pname(me.uid), r } : null;
  if (t.kind === 'goal'){
    const g = (goalsBy[t.owner] || []).find(x => x.id === t.id); if (!g) return;
    g.kudos = { ...(g.kudos || {}) }; if (val) g.kudos[me.uid] = val; else delete g.kudos[me.uid];
    Store.setGoalKudos(t.owner, t.id, me.uid, val).catch(fail('Hrós'));
    if ($('#sheet').classList.contains('open') && $('#sheetBody .gdetail')) openGoal(t.owner, t.id);
  } else {
    const doc = (shared[t.owner] || []).find(x => x.id === t.id);
    if (!doc){
      const s0 = state.sessions.find(x => x.id === t.id && x.profileId === t.owner);
      if (!s0) return toast('Ekki hægt að hrósa þessu ennþá');
      const lv = shareLevel(s0);
      /* Ódeild æfing: áður var búið til yfirlit sem vinir eigandans gátu séð (og hrósið hvarf svo þegar hann opnaði appið) */
      if (lv === 'none') return toast(`${pname(t.owner)} deilir ekki þessari æfingu, svo hrósið kemst ekki til skila`);
      pushShared(t.owner, sharedOf(s0, lv), true).catch(() => {});
    } else { doc.kudos = { ...(doc.kudos || {}) }; if (val) doc.kudos[me.uid] = val; else delete doc.kudos[me.uid]; }
    Store.setKudos(t.owner, t.id, me.uid, val).catch(fail('Hrós'));
  }
  if (val){ toast(`${REACTS[r].e} Hrós sent`); bump('totals', { kudos: { [r]: 1 } }); }
  render();
}
/* Yfirlit yfir hrós sem þú hefur fengið */
function receivedKudos(days){
  const since = ymd(addDays(new Date(), -days)), out = [];
  (shared[me.uid] || []).filter(x => x.date >= since).forEach(x => Object.entries(x.kudos || {}).forEach(([u, v]) => { if (u !== me.uid) out.push({ u, v, date: x.date, what: actTitle(x), sub: actSummary(x), key: 's' + x.id }); }));
  myGoals.filter(g => g.kudos && g.status === 'achieved' && (g.achievedAt || today()) >= since).forEach(g => Object.entries(g.kudos).forEach(([u, v]) => { if (u !== me.uid) out.push({ u, v, date: g.achievedAt || today(), what: `Markmið: ${goalTitle(g)}`, sub: 'Markmiði náð', key: 'g' + g.id }); }));
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
function openKudosSheet(){
  const list = receivedKudos(30), groups = [];
  list.forEach(k => { let g = groups.find(x => x.key === k.key); if (!g){ g = { key: k.key, what: k.what, sub: k.sub, date: k.date, items: [] }; groups.push(g); } g.items.push(k); });
  openSheet('Hrós sem þú fékkst', groups.length ? `<p class="tiny" style="margin-top:0">Síðustu 30 dagar</p>${groups.map(g => `
    <div class="kgroup glass"><div class="kgh"><b>${esc(g.what)}</b><span class="tiny">${fmtDate(g.date)}${g.sub ? `, ${esc(g.sub)}` : ''}</span></div>
      ${g.items.map(k => `<button class="krow" data-profile="${esc(k.u)}">${avatar(k.u, 34, kName(k.v))}<span><b>${esc(kName(k.v))}</b><span class="tiny">${REACTS[kReact(k.v)].name}</span></span><span class="kemoji">${REACTS[kReact(k.v)].e}</span></button>`).join('')}
    </div>`).join('')}` : `<p class="muted">Engin hrós síðustu 30 daga ennþá.</p>`);
}
const PR_MIN = 4;
const kudosOf = (uid, id) => (((shared[uid] || []).find(x => x.id === id) || {}).kudos) || {};
function hashStr(str){ let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

/* Yfirlit æfingar sem vinir sjá. Smáatriði (sett, þyngdir, athugasemd) aðeins ef notandinn velur „Allt“. */
function sharedOf(s, vis){
  const full = vis === 'full';
  const d = { id: s.id, ownerId: s.profileId, date: s.date, type: s.type,
    title: ['other', 'hike', 'class'].includes(s.type) ? (s.title || null) : null, sub: s.sub || null,
    elevation: s.elevation ?? null, runs: s.runs ?? null, rounds: s.rounds ?? null, grade: s.grade || null, intensity: s.intensity || null,
    result: s.result || null, course: s.course || null, score: s.score ?? null, points: s.points ?? null, balls: s.balls ?? null,
    par: s.par ?? null, longest: s.longest ?? null, pb: s.pb || null, pool: s.pool || null, box: s.box || null,
    prs: (s.prs || []).length ? (full ? s.prs : s.prs.map(p => p.kind === 'kg' ? { key: p.key, name: p.name, kind: p.kind } : p)) : null,   /* yfirlit lofar að sýna ekki þyngdir */
    wod: s.wod || null, wodFormat: s.wodFormat || null, rx: s.rx || null, resTime: s.resTime ?? null, resRounds: s.resRounds ?? null, resReps: s.resReps ?? null, resScore: s.resScore || null,
    distance: s.distance ?? null, durationMin: s.durationMin ?? null,
    exerciseCount: (s.exercises || []).length, setCount: setCount(s), effort: effortOf(s), spa: spaTotals(s.spa),
    volume: full && s.type === 'lift' ? sessionVolume(s) : null,
    detail: full ? { exercises: s.exercises || null, notes: s.notes || '', wodDesc: s.wodDesc || null } : null };
  if ((s.cardio || []).length) d.cardio = s.cardio;   /* aðeins ef til, svo undirskrift eldri æfinga breytist ekki */
  if (s.stretch) d.stretch = { min: s.stretch.min > 0 ? s.stretch.min : null };
  d.sig = hashStr(JSON.stringify(d));
  return d;
}
/* Skrifað er ofan í skjalið sem fyrir er (merge), svo teygjur og þrektæki sem voru fjarlægð þarf að tæma */
function pushShared(u, d, isNew){
  const h = (shared[u] || []).find(x => x.id === d.id); if (h) ['cardio', 'stretch'].forEach(k => { if (h[k] && !(k in d)) d[k] = null; });
  return Store.putShared(u, d, isNew);
}
/* Allar æfingar einhvers í hringnum ykkar, á sama formi */
function actsOf(uid){
  if (state.profiles.some(p => p.id === uid)){
    const kud = {}; (shared[uid] || []).forEach(x => kud[x.id] = x.kudos || {});
    return state.sessions.filter(s => s.profileId === uid).map(s => ({ ...sharedOf(s, 'full'), kudos: kud[s.id] || {} }));
  }
  return (shared[uid] || []).map(x => ({ ...x, kudos: x.kudos || {} }));
}
function actSummary(a){
  if (a.type === 'lift') return `${a.exerciseCount || 0} ${plural(a.exerciseCount || 0, 'æfing', 'æfingar')}, ${a.setCount || 0} sett${a.volume ? `, ${nf(a.volume)} kg` : ''}`;
  const parts = sessionParts(a);
  if (a.type === 'golf' && a.course) parts.push(a.course);
  if (a.pool) parts.push(a.pool);
  if ((a.prs || []).length) parts.push(`PB: ${a.prs.map(p => p.kind === 'kg' && p.value == null ? p.name : `${p.name} ${pbText(p)}`).join(', ')}`);
  return parts.join(', ') || ((a.spa || []).length ? 'Gufa og pottar' : 'Skráð');
}
const actTitle = a => titleOf(a);

const METRICS = {
  sessions: { name: 'Fjöldi æfinga',          unit: '',    dec: 0, f: () => 1 },
  km:       { name: 'Km (hlaup, ganga, hjól o.fl.)', unit: 'km',  dec: 1, f: s => kmOf(s) },
  runkm:    { name: 'Hlaupnir km',            unit: 'km',  dec: 1, f: s => s.type === 'run' ? (s.distance || 0) : 0 },
  swim:     { name: 'Sundmetrar',             unit: 'm',   dec: 0, f: s => s.type === 'swim' ? (s.distance || 0) : 0 },
  minutes:  { name: 'Mínútur á hreyfingu',    unit: 'mín', dec: 0, f: s => s.durationMin || 0 }
};
const challengeValue = (c, list) => list.filter(s => s.date >= c.start && s.date <= c.end).reduce((a, s) => a + (METRICS[c.metric] || METRICS.sessions).f(s), 0);

function loadPerson(uid){
  if (people[uid] && people[uid].loaded) return;
  people[uid] = { ...(people[uid] || {}), loaded: true };
  Store.getPerson(uid).then(p => { if (p){ people[uid] = { ...people[uid], ...cleanPerson(p), loaded: true }; softRender(); } }).catch(() => {});
}
/* Aðeins áskoranir frá þér, maka og vinum. Hver sem er getur skráð hvern sem er í áskorun, og appið sendir framvinduna sjálfkrafa:
   án þessa gæti ókunnugur séð æfingatölur þess sem hann skráir. */
function knownChallenges(){
  const ok = new Set([me.uid, ...circle()]);
  challenges = objs(chAll).filter(c => ok.has(c.owner) && isDay(c.start) && isDay(c.end) && Array.isArray(c.members))
    .map(c => { if (!has_(METRICS, c.metric)) c.metric = 'sessions'; c.members = c.members.filter(m => typeof m === 'string'); if (!isObj(c.names)) c.names = {}; if (!isObj(c.progress)) c.progress = {}; return fixNums(fixStrs(c, ['title']), ['target']); });
}
/* Áskrift sem var hafnað (t.d. vinátta samþykkt en ekki komin á netþjóninn) er reynd aftur, annars sæist vinurinn ekki fyrr en eftir endurræsingu */
let subTries = {};
function retrySub(k, again){ const n = subTries[k] = (subTries[k] || 0) + 1; if (n <= 6) setTimeout(() => { if (me && gate === 'app') again(); }, 1200 * n); }
function refreshSharedSubs(){
  knownChallenges(); refreshGoalSubs();
  if (!Store.subscribeShared) return;
  const want = new Set(circle()), since = ymd(addDays(new Date(), -42));
  want.forEach(u => {
    if (sharedUnsubs[u]) return;
    sharedUnsubs[u] = Store.subscribeShared(u, u === me.uid ? null : since, list => {
      shared[u] = cleanActs(list); delete subTries[`s${u}`];
      if (u === me.uid){ ownSharedLoaded = true; scheduleSync(); }
      softRender();
    }, e => { console.warn('shared', u, e); delete sharedUnsubs[u]; retrySub(`s${u}`, refreshSharedSubs); });
  });
  Object.keys(sharedUnsubs).forEach(u => { if (!want.has(u)){ sharedUnsubs[u](); delete sharedUnsubs[u]; delete shared[u]; } });
}
function attachSocial(){
  if (!Store.subscribeSocial) return;
  socialUnsub = Store.subscribeSocial(me.uid, d => {
    social.incoming = objs(d.incoming).map(r => fixStrs(r, ['from', 'fromName'])); social.outgoing = objs(d.outgoing).map(r => fixStrs(r, ['to']));
    social.friends = (d.friendships || []).map(f => ({ fid: f.id, uid: (f.members || []).find(x => x !== me.uid) })).filter(f => f.uid);
    social.incoming.forEach(r => { if (!people[r.from]) people[r.from] = { name: r.fromName }; loadPerson(r.from); });
    social.friends.forEach(f => loadPerson(f.uid));
    /* Beiðni sem er orðin að vináttu á ekki að sitja eftir: með henni gæti vinur sem þú fjarlægir tengst þér aftur án þess að spyrja */
    if (d.friendships && d.outgoing) social.outgoing = social.outgoing.filter(r => { const done = social.friends.some(f => f.uid === r.to); if (done) Store.cancelRequest(me.uid, r.to).catch(() => {}); return !done; });
    social.outgoing.forEach(r => loadPerson(r.to));
    refreshSharedSubs(); softRender();
  }, e => console.warn('social', e));
  chUnsub = Store.subscribeChallenges(me.uid, list => { chAll = list; knownChallenges(); scheduleSync(); softRender(); }, e => console.warn('challenges', e));
  Store.ensurePerson(me, pname(me.uid)).then(p => { myPerson = p; softRender(); }).catch(e => console.warn('person', e));
}
function detachSocial(){
  [socialUnsub, chUnsub].forEach(f => f && f());
  Object.values(sharedUnsubs).forEach(f => f());
  socialUnsub = chUnsub = null; sharedUnsubs = {}; shared = {}; people = {}; challenges = []; chAll = []; subTries = {}; myPerson = null; ownSharedLoaded = false; socialStarted = false;
  social = { incoming: [], outgoing: [], friends: [] };
}

/* Heldur yfirlitum vina og framvindu áskorana í takt við eigin æfingar */
let syncT = null;
function scheduleSync(){ clearTimeout(syncT); syncT = setTimeout(() => { syncShared(); syncGoals(); }, 1200); }
function syncShared(){
  if (gate !== 'app' || !me || !ownSharedLoaded || !Store.putShared) return;
  const mine = state.sessions.filter(s => s.profileId === me.uid), have = {};
  mine.filter(s => s.type === 'run' && !('effortAuto' in s)).forEach(s => {
    s.effortAuto = classifyRun(s, runPool(me.uid)); Store.putSession(hid, s).catch(e => console.warn(e)); });
  (shared[me.uid] || []).forEach(x => have[x.id] = x);
  mine.forEach(s => { const lvl = shareLevel(s); if (lvl === 'none') return;   // ekki deilt: yfirlitið er fjarlægt hér fyrir neðan
    const d = sharedOf(s, lvl), h = have[s.id];
    if (!h || h.sig !== d.sig) pushShared(me.uid, d, !h).catch(e => console.warn(e));
    delete have[s.id]; });
  Object.keys(have).forEach(id => Store.deleteShared(me.uid, id).catch(() => {}));
  challenges.forEach(c => { const v = Math.round(challengeValue(c, mine) * 10) / 10;
    if ((c.progress || {})[me.uid] !== v) Store.setProgress(c.id, me.uid, v).catch(e => console.warn(e)); });
}

/* ---------- Vinir: viðmót ---------- */
const HAND = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 11V5.5a1.5 1.5 0 0 1 3 0V10m0-.5v-6a1.5 1.5 0 0 1 3 0V10m0-4.5a1.5 1.5 0 0 1 3 0V11m0-3.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.5a6 6 0 0 1-4.6-2.2L3.7 15.4a1.6 1.6 0 0 1 2.4-2.1L7 14.4"/></svg>';
function renderFriends(){
  const reqs = social.incoming;
  let body = ui.fMode === 'board' ? friendsBoard() : ui.fMode === 'ch' ? friendsChallenges() : friendsWeek();
  view.innerHTML = `<div class="row-h"><h1 style="margin:6px 0 12px">Vinir</h1><button class="btn primary" data-act="addfriend">Bæta við vini</button></div>
    ${reqs.length ? `<div class="glass" style="margin-bottom:12px;overflow:hidden">${reqs.map(r => `<div class="reqrow">${avatar(r.from, 36, r.fromName)}
      <div><b>${esc(r.fromName || nameOf(r.from))}</b><div class="tiny">vill vera vinur þinn</div></div>
      <button class="btn primary" data-act="acceptreq" data-from="${esc(r.from)}">Samþykkja</button>
      <button class="btn ghost" data-act="declinereq" data-from="${esc(r.from)}">Hafna</button></div>`).join('')}</div>` : ''}
    <div class="seg3 glass">${[['week','Vikan'],['board','Stigatafla'],['ch','Áskoranir']].map(([k, l]) => `<button data-fm="${k}" aria-pressed="${ui.fMode === k}">${l}</button>`).join('')}</div>
    ${body}`;
}
function emptyFriends(){
  return `<div class="glass" style="padding:18px"><b>Engir vinir ennþá</b>
    <p class="muted" style="margin:6px 0 12px">Sendu vinum vinakóðann þinn${myPerson ? `, <b>${esc(myPerson.code)}</b>,` : ''} eða vinahlekk. Þegar þeir senda beiðni og þú samþykkir birtast æfingarnar þeirra hér.</p>
    <button class="btn primary" data-act="sharecode">Deila vinahlekk</button></div>`;
}
function friendsWeek(){
  const others = circle().filter(u => u !== me.uid);
  if (!others.length) return emptyFriends();
  const ws = addDays(weekStart(new Date()), ui.fWeekOffset * 7), days = [...Array(7)].map((_, i) => ymd(addDays(ws, i))), t = today();
  const rows = circle().map(u => { const acts = actsOf(u);
    return `<button class="wname" data-profile="${esc(u)}">${avatar(u, 22)}<span>${u === me.uid ? 'Þú' : esc(nameOf(u))}</span></button>` + days.map(d => weekCell(acts.filter(a => a.date === d), d === t, u === me.uid ? 'Þú' : nameOf(u), d)).join(''); }).join('');
  const since = ymd(addDays(new Date(), -14));
  const feed = [...others.flatMap(u => actsOf(u).filter(a => a.date >= since).map(a => ({ ...a, ownerId: u }))),
    ...others.flatMap(u => (goalsBy[u] || []).filter(g => g.status === 'achieved' && g.achievedAt >= since).map(g => ({ kind: 'goal', ownerId: u, date: g.achievedAt, g })))]
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
  return `<section class="glass week ws-${cellStyleOf()}">
      <div class="week-head"><b>${ui.fWeekOffset === 0 ? 'Þessi vika' : `Vika ${ws.getDate()}. ${MON[ws.getMonth()]}`}</b>
        <div class="navbtns"><button data-act="fwprev" aria-label="Fyrri vika">${ICON.l}</button><button data-act="fwnext" aria-label="Næsta vika" ${ui.fWeekOffset >= 0 ? 'disabled' : ''}>${ICON.r}</button></div></div>
      <div class="week-grid"><div></div>${days.map(d => { const x = parseYmd(d); return `<div class="wd ${d === t ? 'today' : ''}">${DAYS[x.getDay()]}<b>${x.getDate()}</b></div>`; }).join('')}${rows}</div>
      ${(() => { const u2 = [...new Set(circle().flatMap(u => actsOf(u).filter(a => a.date >= days[0] && a.date <= days[6]).map(a => TYPES[a.type] ? a.type : 'other')))]; return u2.length ? legendHtml(u2) : ''; })()}
    </section>
    <h2>Nýlegt hjá vinum</h2>
    ${feed.length ? `<ul class="flist glass">${feed.map(a => { if (a.kind === 'goal'){ const k = a.g.kudos || {}, n = Object.keys(k).length, mine = !!k[me.uid];
        return `<li><button class="item" data-gopen="${esc(a.ownerId)}|${esc(a.g.id)}"><span class="feedav">${avatar(a.ownerId, 38)}<i class="tro">${TROPHY}</i></span>
          <span style="min-width:0"><div class="t">${esc(nameOf(a.ownerId))} náði markmiði</div><div class="s">${esc(goalTitle(a.g))}</div><div class="tiny">${fmtDate(a.date)}</div></span></button>
          ${kudosBtn('data-gkudos', a.ownerId, a.g.id, k)}</li>`; }
      const n = Object.keys(a.kudos).length, mine = !!a.kudos[me.uid];
      return `<li><button class="item" data-fdetail="${esc(a.ownerId)}|${esc(a.id)}"><span class="feedav">${avatar(a.ownerId, 38)}<i style="background:${tc(TYPES[a.type] ? a.type : 'other')}"></i></span>
        <span style="min-width:0"><div class="t">${esc(nameOf(a.ownerId))}: ${esc(actTitle(a))}${effPill(a.effort)}${pbPill(a)}</div><div class="s">${esc(actSummary(a))}</div>${cardioPills(a.cardio)}${spaPills(a.spa, a.stretch)}<div class="tiny">${fmtDate(a.date)}</div></span></button>
        <button class="cbtn" data-fdetail="${esc(a.ownerId)}|${esc(a.id)}" aria-label="Athugasemdir"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.5-4.8A8 8 0 1 1 21 12z"/></svg></button>
        ${kudosBtn('data-kudos', a.ownerId, a.id, a.kudos)}</li>`; }).join('')}</ul>`
      : `<div class="glass empty">Ekkert skráð hjá vinum síðustu tvær vikur.</div>`}`;
}
function friendsBoard(){
  const people_ = circle();
  if (people_.length < 2) return emptyFriends();
  const M = METRICS[ui.boardMetric] || METRICS.sessions;
  const ws = addDays(weekStart(new Date()), ui.fWeekOffset * 7), a = ymd(ws), b = ymd(addDays(ws, 6));
  const rows = people_.map(u => ({ u, v: actsOf(u).filter(x => x.date >= a && x.date <= b).reduce((s, x) => s + M.f(x), 0) })).sort((x, y) => y.v - x.v);
  const max = rows[0].v || 1;
  return `<div class="chips">${['sessions','km','minutes','swim'].map(k => `<button class="chip" data-bm="${k}" aria-pressed="${ui.boardMetric === k}">${{sessions:'Æfingar', km:'Km', minutes:'Mínútur', swim:'Sund'}[k]}</button>`).join('')}</div>
    <section class="glass" style="overflow:hidden">
      <div class="week-head" style="padding:12px 16px 0"><b>${ui.fWeekOffset === 0 ? 'Þessi vika' : `${ws.getDate()}. ${MON[ws.getMonth()]} – ${addDays(ws, 6).getDate()}. ${MON[addDays(ws, 6).getMonth()]}`}</b>
        <div class="navbtns"><button data-act="fwprev" aria-label="Fyrri vika">${ICON.l}</button><button data-act="fwnext" aria-label="Næsta vika" ${ui.fWeekOffset >= 0 ? 'disabled' : ''}>${ICON.r}</button></div></div>
      <ol class="board">${rows.map((r, i) => `<li class="${r.u === me.uid ? 'me' : ''}"><span class="rk">${i + 1}</span>${avatar(r.u, 32)}
        <div><div class="bn">${r.u === me.uid ? 'Þú' : esc(nameOf(r.u))}</div><div class="bb"><span style="width:${Math.round(r.v / max * 100)}%"></span></div></div>
        <span class="bv">${nf(r.v, M.dec)}${M.unit ? ` ${M.unit}` : ''}</span></li>`).join('')}</ol>
    </section>
    <p class="tiny">${M.name}. Byggt á því sem hver og einn deilir.</p>`;
}
function friendsChallenges(){
  const t = today(), mine = state.sessions.filter(s => s.profileId === me.uid);
  const list = challenges.slice().sort((a, b) => (((a.end || '') < t) - ((b.end || '') < t)) || (a.end || '').localeCompare(b.end || ''));
  const canCreate = circle().length > 1;
  return `${canCreate ? `<button class="cta" style="margin-top:0" data-act="newch">Ný áskorun</button>` : emptyFriends()}
    ${list.length ? list.map(c => {
      const M = METRICS[c.metric] || METRICS.sessions, prog = { ...(c.progress || {}), [me.uid]: challengeValue(c, mine) };
      const rows = (c.members || []).map(u => ({ u, v: prog[u] || 0 })).sort((x, y) => y.v - x.v);
      const top = Math.max(c.target || 0, rows.length ? rows[0].v : 0) || 1;
      const left = Math.round((parseYmd(c.end) - parseYmd(t)) / 86400000);
      const status = c.start > t ? `Hefst ${fmtDate(c.start)}` : left < 0 ? 'Lokið' : left === 0 ? 'Síðasti dagurinn' : `${left} ${plural(left, 'dagur', 'dagar')} eftir`;
      return `<section class="glass chcard">
        <div class="row-h"><h3>${esc(c.title)}</h3><span class="tiny">${status}</span></div>
        <div class="tiny" style="margin-top:2px">${M.name}${c.target ? `, markmið ${nf(c.target, M.dec)}${M.unit ? ` ${M.unit}` : ''}` : ''}. ${fmtDate(c.start)} – ${fmtDate(c.end)}</div>
        <ol class="board" style="padding:6px 0 0">${rows.map((r, i) => `<li class="${r.u === me.uid ? 'me' : ''}" style="padding:8px 0"><span class="rk">${i + 1}</span>${avatar(r.u, 30, (c.names || {})[r.u])}
          <div><div class="bn">${r.u === me.uid ? 'Þú' : esc((c.names || {})[r.u] || nameOf(r.u))}</div><div class="bb"><span style="width:${Math.min(100, Math.round(r.v / top * 100))}%"></span></div></div>
          <span class="bv">${nf(r.v, M.dec)}${M.unit ? ` ${M.unit}` : ''}</span></li>`).join('')}</ol>
        ${c.owner === me.uid ? `<button class="btn ghost danger" data-act="delch" data-cid="${esc(c.id)}">Eyða áskorun</button>` : `<button class="btn ghost" data-act="leavech" data-cid="${esc(c.id)}">Hætta í áskorun</button>`}
      </section>`; }).join('') : (canCreate ? `<div class="glass empty" style="margin-top:12px">Engar áskoranir ennþá. Stofnaðu eina og bjóddu vinum, t.d. flestir km í desember.</div>` : '')}`;
}
function openFriendDetail(uid, id){
  const a = actsOf(uid).find(x => x.id === id); if (!a) return;
  const det = a.detail;
  openSheet(`${nameOf(uid)}: ${actTitle(a)}`, `<div style="display:flex;justify-content:center;margin-bottom:8px">${avatar(uid, 64)}</div><p class="muted" style="margin-top:0;text-align:center">${fmtDate(a.date)}, ${esc(actSummary(a))}</p>${a.spa && a.spa.length ? `<div style="display:flex;justify-content:center">${spaPills(a.spa, a.stretch)}</div>` : ''}
    ${det ? `${(det.exercises || []).map(e => `<div class="grp">${esc(e.name || exName(e.exId))}</div><p style="margin:2px 0 8px">${(e.sets || []).map(setTxt).join(', ')}</p>`).join('')}
      ${det.notes ? `<div class="grp">Athugasemd</div><p style="margin:2px 0" translate="no">${esc(det.notes)}</p>` : ''}`
    : `<p class="tiny">${esc(nameOf(uid))} deilir bara yfirliti, ekki einstökum settum og þyngdum.</p>`}
    ${Object.keys(a.kudos).length ? `<p class="tiny" style="text-align:center">Hrós: ${Object.values(a.kudos).map(v => `${REACTS[kReact(v)].e} ${esc(kName(v))}`).join(', ')}</p>` : ''}
    ${commentsBlock(uid, id, a)}
    <button class="btn block" style="margin-top:12px" data-profile="${esc(uid)}">Sjá prófíl ${esc(nameOf(uid))}</button>`);
  watchComments(uid, id, refreshComments);
}
function openAddFriend(prefill){
  const outgoing = social.outgoing, friends = social.friends;
  openSheet('Vinir', `
    <p class="muted" style="margin:0">Vinakóðinn þinn</p>
    <div class="code">${myPerson ? esc(myPerson.code) : '…'}</div>
    <button class="btn primary block" data-act="sharecode">Bjóða vinum: deila hlekk</button>
    <p class="tiny" style="text-align:center;margin:6px 0 0">Opnar deilingu símans: Messenger, SMS, WhatsApp, tölvupóst og fleira.</p>
    <label class="f" for="fcode">Netfang eða vinakóði vinar</label>
    <input class="in" id="fcode" value="${esc(prefill || '')}" autocomplete="off" autocapitalize="off" inputmode="email" placeholder="t.d. jon@gmail.com eða K7M2QX">
    <p class="tiny" style="margin:6px 2px 0">Netfangið sem vinurinn skráði sig með dugar. Ef hann er ekki kominn í appið, sendu honum vinahlekkinn: þegar hann skráir sig birtist beiðnin hjá honum.</p>
    <button class="cta" data-act="sendreq">Senda vinabeiðni</button>
    ${outgoing.length ? `<h2>Bíður svars</h2><ul class="flist glass">${outgoing.map(r => `<li class="reqrow">${avatar(r.to, 32)}<div><b>${esc(nameOf(r.to))}</b></div><button class="btn ghost" data-act="cancelreq" data-to="${esc(r.to)}">Hætta við</button></li>`).join('')}</ul>` : ''}
    ${friends.length ? `<h2>Vinir þínir</h2><ul class="flist glass">${friends.map(f => `<li class="reqrow"><button class="plink" data-profile="${esc(f.uid)}">${avatar(f.uid, 32)}<b>${esc(nameOf(f.uid))}</b></button><button class="btn ghost" data-act="unfriend" data-fid="${esc(f.fid)}">Fjarlægja</button></li>`).join('')}</ul>` : ''}`);
}
/* ---------- Prófílmynd ---------- */
let crop = null;
function pickPhoto(){
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = () => { const f = inp.files && inp.files[0]; if (f) loadPhoto(f); };
  inp.click();
}
function loadPhoto(file){
  if (file.size > 30 * 1024 * 1024) return toast('Myndin er of stór');
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => openCropper(img, url);
  img.onerror = () => { URL.revokeObjectURL(url); toast('Gat ekki lesið myndina. Prófaðu JPEG eða PNG.'); };
  img.src = url;
}
function drawCrop(canvas, size){
  const c = crop, ctx = canvas.getContext && canvas.getContext('2d'); if (!ctx || !c) return;
  const w = c.img.naturalWidth || c.img.width, h = c.img.naturalHeight || c.img.height;
  const s = Math.max(size / w, size / h) * c.z, dw = w * s, dh = h * s;
  const mx = (dw - size) / 2, my = (dh - size) / 2;
  const k = size / 512;   // hliðrun er geymd í 512-px hnitum
  c.ox = Math.max(-mx / k, Math.min(mx / k, c.ox)); c.oy = Math.max(-my / k, Math.min(my / k, c.oy));
  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(c.img, (size - dw) / 2 + c.ox * k, (size - dh) / 2 + c.oy * k, dw, dh);
}
function openCropper(img, url){
  crop = { img, url, z: 1, ox: 0, oy: 0 };
  openSheet('Prófílmynd', `<div class="crop"><canvas id="cropc" width="512" height="512" aria-label="Forskoðun prófílmyndar"></canvas></div>
    <label class="f" for="cropz">Aðdráttur</label><input type="range" id="cropz" min="1" max="3" step="0.01" value="1">
    <p class="tiny">Dragðu myndina til að staðsetja hana í hringnum.</p>
    <div class="grid2"><button class="btn" data-act="photopick">Velja aðra</button><button class="btn primary" data-act="photosave">Nota mynd</button></div>`);
  const cv = $('#cropc'); drawCrop(cv, 512);
  $('#cropz').addEventListener('input', e => { crop.z = parseFloat(e.target.value) || 1; drawCrop(cv, 512); });
  let drag = null;
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch(_){} });
  cv.addEventListener('pointermove', e => { if (!drag) return; const f = 512 / (cv.clientWidth || 240);
    crop.ox += (e.clientX - drag.x) * f; crop.oy += (e.clientY - drag.y) * f; drag = { x: e.clientX, y: e.clientY }; drawCrop(cv, 512); });
  ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => { drag = null; }));
}
function savePhoto(){
  if (!crop) return;
  const out = document.createElement('canvas'); out.width = out.height = 256;
  if (!out.getContext || !out.getContext('2d')) return toast('Síminn styður ekki myndvinnslu');
  drawCrop(out, 256);
  let data = out.toDataURL('image/jpeg', 0.85);
  if (data.length > 150000) data = out.toDataURL('image/jpeg', 0.7);
  URL.revokeObjectURL(crop.url); crop = null;
  myPerson = { ...(myPerson || {}), photo: data };
  people[me.uid] = { ...(people[me.uid] || {}), photo: data };
  Store.setPhoto(me.uid, data).catch(fail('Vistun myndar'));
  closeSheet(); render(); toast('Prófílmynd vistuð');
}
function removePhoto(){
  if (!confirm('Fjarlægja prófílmyndina?')) return;
  if (myPerson) delete myPerson.photo;
  if (people[me.uid]) delete people[me.uid].photo;
  Store.setPhoto(me.uid, null).catch(fail('Breyting'));
  render(); toast('Mynd fjarlægð');
}

function openNewChallenge(){
  const others = circle().filter(u => u !== me.uid);
  openSheet('Ný áskorun', `
    <label class="f" for="chT">Heiti</label><input class="in" id="chT" placeholder="t.d. Desemberkílómetrar">
    <label class="f" for="chM">Mælt í</label><select class="in" id="chM">${Object.entries(METRICS).map(([k, m]) => `<option value="${k}">${m.name}</option>`).join('')}</select>
    <label class="f" for="chG">Markmið (valfrjálst)</label><input class="in" id="chG" ${kpf('dec', 'chG')} placeholder="t.d. 100">
    <div class="grid2"><div><label class="f" for="chS">Frá</label><input class="in" type="date" id="chS" value="${today()}"></div>
      <div><label class="f" for="chE">Til</label><input class="in" type="date" id="chE" value="${ymd(addDays(new Date(), 30))}"></div></div>
    <div class="f">Hverjir taka þátt?</div>
    ${others.map(u => `<label class="check"><input type="checkbox" data-chm="${esc(u)}" checked>${esc(nameOf(u))}</label>`).join('')}
    <button class="cta" data-act="createch">Stofna áskorun</button>`);
}
/* Vinur opnaði vinahlekk: sýna hver bauð og senda beiðni með einum smelli */
async function openFriendInvite(code){
  try {
    const target = await Store.lookupCode(code);
    if (!target || target === me.uid) return openAddFriend(code);
    if (social.friends.some(f => f.uid === target)) return toast('Þið eruð nú þegar vinir');
    const p = Store.getPerson ? await Store.getPerson(target) : null;
    people[target] = { ...(people[target] || {}), ...(p ? cleanPerson(p) : {}), loaded: true };
    openSheet('Vinabeiðni', `<div class="invite">${avatar(target, 88)}<div class="pname">${esc(nameOf(target))}</div><div class="muted">bauð þér að vera með í Æfingabókinni</div></div>
      <p class="muted" style="text-align:center">Þegar þið eruð orðin vinir sjáið þið vikuna hjá hvort öðru, getið hrósað og keppt í áskorunum.</p>
      <button class="cta" data-act="invitesend" data-uid="${esc(target)}">Senda vinabeiðni</button>
      <button class="btn ghost block" style="margin-top:8px" data-act="sheetclose">Ekki núna</button>`);
  } catch(e){ openAddFriend(code); }
}
async function sendFriendRequest(){
  const raw = ($('#fcode').value || '').trim();
  let target;
  if (raw.includes('@')){
    const email = raw.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast('Netfangið lítur ekki út fyrir að vera rétt');
    if (me.email && email === me.email.toLowerCase()) return toast('Þetta er þitt eigið netfang');
    try { target = Store.lookupEmail ? await Store.lookupEmail(email) : null; } catch(e){ return toast('Náði ekki sambandi'); }
    if (!target) return toast('Enginn með þetta netfang hefur skráð sig. Sendu vinahlekkinn í staðinn.');
  } else {
    const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) return toast('Settu inn netfang eða vinakóða');
    if (myPerson && code === myPerson.code) return toast('Þetta er þinn eigin kóði');
    try { target = await Store.lookupCode(code); } catch(e){ return toast('Náði ekki sambandi'); }
    if (!target) return toast('Kóðinn fannst ekki');
  }
  if (target === me.uid) return toast('Þetta er þinn eigin kóði');
  if (social.friends.some(f => f.uid === target)) return toast('Þið eruð nú þegar vinir');
  if (social.incoming.some(r => r.from === target)){ Store.respondRequest(me.uid, target, true).catch(fail('Samþykki')); closeSheet(); return toast('Þið eruð orðnir vinir'); }
  Store.sendRequest(me.uid, pname(me.uid), target).catch(fail('Beiðni'));
  closeSheet(); toast('Vinabeiðni send');
}
async function shareFriendCode(){
  if (!myPerson) return toast('Kóðinn er ekki tilbúinn, reyndu aftur eftir smá');
  const link = `${location.origin}${location.pathname}?vinur=${myPerson.code}`;
  try { if (navigator.share){ await navigator.share({ title: 'Æfingabókin', text: `Ég er að skrá æfingarnar mínar í Æfingabókinni. Vertu með, þá sjáum við hreyfinguna hjá hvort öðru og getum keppt í áskorunum! Vinakóðinn minn er ${myPerson.code}.`, url: link }); trackShare('friend'); return; } }
  catch(e){ if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(link); trackShare('friend'); toast('Vinahlekkur afritaður'); }
  catch(e){ toast(`Kóðinn þinn: ${myPerson.code}`); }
}
function createChallenge(){
  const title = $('#chT').value.trim(), metric = $('#chM').value, target = num($('#chG').value), start = $('#chS').value, end = $('#chE').value;
  if (!title) return toast('Gefðu áskoruninni heiti');
  if (!start || !end || end < start) return toast('Athugaðu dagsetningarnar');
  const members = [me.uid, ...[...document.querySelectorAll('[data-chm]')].filter(c => c.checked).map(c => c.dataset.chm)];
  const names = {}; members.forEach(u => names[u] = u === me.uid ? pname(me.uid) : nameOf(u));
  Store.createChallenge({ title, metric, target: target || null, start, end, owner: me.uid, members, names }).catch(fail('Áskorun'));
  bump('totals', { challenges: 1, challengeMetric: { [metric]: 1 } });
  closeSheet(); toast('Áskorun stofnuð');
}

/* ---------- Um þig og mælingar (einkamál notandans) ---------- */
const SEXES = [['male', 'Karl'], ['female', 'Kona'], ['other', 'Annað'], ['', 'Vil ekki segja']];
const BODY_METRICS = [
  { key: 'weight',    name: 'Þyngd',          unit: 'kg', dec: 1, min: 25, max: 350 },
  { key: 'bodyFat',   name: 'Fituprósenta',   unit: '%',  dec: 1, min: 2,  max: 70 },
  { key: 'muscle',    name: 'Vöðvamassi',     unit: 'kg', dec: 1, min: 5,  max: 150, hint: 'Beinagrindarvöðvar, t.d. af úri eða vog' },
  { key: 'restingHr', name: 'Hvíldarpúls',    unit: 'slög/mín', dec: 0, min: 25, max: 140 },
  { key: 'waist',     name: 'Mittismál',      unit: 'cm', dec: 1, min: 40, max: 250, girth: true },
  { key: 'hips',      name: 'Mjaðmamál',      unit: 'cm', dec: 1, min: 40, max: 250, girth: true },
  { key: 'chest',     name: 'Brjóstmál',      unit: 'cm', dec: 1, min: 40, max: 250, girth: true },
  { key: 'arm',       name: 'Upphandleggur',  unit: 'cm', dec: 1, min: 10, max: 80,  girth: true },
  { key: 'thigh',     name: 'Læri',           unit: 'cm', dec: 1, min: 20, max: 120, girth: true }
];
const DERIVED = [
  { key: 'bmi', name: 'BMI', unit: '', dec: 1, derive: e => (about && about.heightCm && e.weight) ? e.weight / Math.pow(about.heightCm / 100, 2) : null },
  { key: 'lean', name: 'Fitulaus massi', unit: 'kg', dec: 1, derive: e => (e.weight && e.bodyFat) ? e.weight * (1 - e.bodyFat / 100) : null }
];
const allMetrics = () => [...BODY_METRICS.slice(0, 3), ...DERIVED, ...BODY_METRICS.slice(3)];
const mval = (m, e) => m.derive ? m.derive(e) : (e[m.key] ?? null);
function ageOf(birth){
  if (!birth) return null;
  const b = parseYmd(birth), n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a >= 5 && a <= 110 ? a : null;
}
/* Hámarkspúls: stilltur, annars áætlaður út frá aldri (Tanaka: 208 − 0,7 × aldur) */
const maxHrOf = () => settings.maxHr || (about && ageOf(about.birthDate) ? Math.round(208 - 0.7 * ageOf(about.birthDate)) : null);
const LOCK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/></svg>';
const privacyNote = () => `<div class="privacy">${LOCK}<span>Aðeins þú sérð þetta. Hvorki maki né vinir hafa aðgang.</span></div>`;

function numField(id, label, unit, value, hint, kind = 'dec'){
  return `<div class="ff"><label for="${id}">${label}${hint ? `<span class="tiny"> ${hint}</span>` : ''}</label>
    <div class="unitwrap"><input class="in" id="${id}" ${kpf(kind, id)} value="${value == null ? '' : esc(fmtIn(value))}"><span class="unit">${unit}</span></div></div>`;
}
function aboutFields(a, withFirst){
  a = a || {};
  return `
    <div class="ff"><label for="ab_birth">Fæðingardagur</label><input class="in" id="ab_birth" type="date" value="${esc(a.birthDate || '')}" max="${today()}"></div>
    <div class="ff"><span class="flabel">Kyn</span><div class="opts" style="padding:0" role="group" aria-label="Kyn">${SEXES.map(([v, l]) =>
      `<button type="button" class="chip" data-act="aboutsex" data-v="${v}" aria-pressed="${(a.sex || '') === v && (v !== '' || a.sex !== undefined)}">${curLang === 'en' ? { male: 'Male', female: 'Female', other: 'Other' }[v] || 'Prefer not to say' : l}</button>`).join('')}</div></div>
    <div class="fgrid">
      ${numField('ab_height', 'Hæð', 'cm', a.heightCm)}
      ${withFirst ? numField('ab_weight', 'Þyngd', 'kg', null) : numField('ab_tw', 'Markþyngd', 'kg', a.targetWeight)}
      ${withFirst ? numField('ab_fat', 'Fituprósenta', '%', null) : numField('ab_tf', 'Markfituprósenta', '%', a.targetBodyFat)}
    </div>`;
}
function readAbout(){
  const pick = $('[data-act="aboutsex"][aria-pressed="true"]');
  const h = num($('#ab_height').value), tw = $('#ab_tw') ? num($('#ab_tw').value) : (about && about.targetWeight) || null, tf = $('#ab_tf') ? num($('#ab_tf').value) : (about && about.targetBodyFat) || null;
  const birth = $('#ab_birth').value || null;
  if (h != null && (h < 100 || h > 250)) { toast('Hæð þarf að vera á bilinu 100–250 cm'); return null; }
  if (birth && !ageOf(birth)) { toast('Athugaðu fæðingardaginn'); return null; }
  return { birthDate: birth, sex: pick ? (pick.dataset.v || null) : null, heightCm: h, targetWeight: tw, targetBodyFat: tf, updatedAt: new Date().toISOString() };
}
function saveAboutFrom(withFirst){
  const a = readAbout(); if (!a) return false;
  if (withFirst){
    const w = num($('#ab_weight').value), f = num($('#ab_fat').value);
    if (w != null && (w < 25 || w > 350)) { toast('Athugaðu þyngdina'); return false; }
    if (f != null && (f < 2 || f > 70)) { toast('Athugaðu fituprósentuna'); return false; }
    if (w != null || f != null){
      const m = { id: uid(), date: today(), weight: w, bodyFat: f, createdAt: new Date().toISOString() };
      measurements.push(m); Store.putMeasurement(me.uid, m).catch(fail('Vistun mælingar'));
    }
  }
  about = a; Store.saveAbout(me.uid, a).catch(fail('Vistun'));
  return true;
}
function openAbout(){
  openSheet('Um þig', `${privacyNote()}${aboutFields(about, false)}
    <p class="tiny">Fæðingardagur er notaður til að reikna aldur og áætla hámarkspúls. Hæð er notuð til að reikna BMI.</p>
    <button class="cta" data-act="aboutsave">Vista</button>`);
}
function openMeasure(id){
  const e = id ? measurements.find(x => x.id === id) : null, v = k => e ? e[k] : null;
  const main = BODY_METRICS.filter(m => !m.girth), girth = BODY_METRICS.filter(m => m.girth);
  const hasGirth = e && girth.some(m => e[m.key] != null);
  openSheet(e ? 'Breyta mælingu' : 'Ný mæling', `${privacyNote()}
    <div class="ff"><label for="ms_date">Dagsetning</label><input class="in" id="ms_date" type="date" value="${esc(e ? e.date : today())}" max="${today()}"></div>
    <div class="fgrid">${main.map(m => numField('ms_' + m.key, m.name, m.unit, v(m.key), '')).join('')}</div>
    <details class="girth" ${hasGirth ? 'open' : ''}><summary>Ummál</summary><div class="fgrid">${girth.map(m => numField('ms_' + m.key, m.name, m.unit, v(m.key))).join('')}</div></details>
    <div class="ff"><label for="ms_note">Athugasemd</label><input class="in" id="ms_note" value="${esc(e && e.note || '')}" placeholder="t.d. mælt á morgnana, fastandi"></div>
    <button class="cta" data-act="measuresave" data-id="${e ? esc(e.id) : ''}">Vista mælingu</button>
    ${e ? `<button class="btn ghost danger block" style="margin-top:8px" data-act="measuredel" data-id="${esc(e.id)}">Eyða mælingu</button>` : ''}`);
}
function saveMeasure(id){
  const m = { id: id || uid(), date: $('#ms_date').value || today(), note: ($('#ms_note').value || '').trim() || null,
    createdAt: (id && (measurements.find(x => x.id === id) || {}).createdAt) || new Date().toISOString() };
  let any = false;
  for (const def of BODY_METRICS){
    const v = num($('#ms_' + def.key).value);
    if (v != null && (v < def.min || v > def.max)) return toast(`${def.name} er utan eðlilegra marka (${def.min}–${def.max} ${def.unit})`);
    m[def.key] = v; if (v != null) any = true;
  }
  if (!any) return toast('Settu inn að minnsta kosti eina mælingu');
  const i = measurements.findIndex(x => x.id === m.id);
  if (i >= 0) measurements[i] = m; else measurements.push(m);
  Store.putMeasurement(me.uid, m).catch(fail('Vistun mælingar'));
  closeSheet(); render(); toast('Mæling vistuð');
}

function renderBody(){
  const a = about || {}, ms = measurements.slice().sort((x, y) => x.date.localeCompare(y.date));
  const age = ageOf(a.birthDate), sex = (SEXES.find(([v]) => v === a.sex) || [])[1];
  const metrics = allMetrics().filter(m => ms.some(e => mval(m, e) != null));
  if (!metrics.some(m => m.key === ui.bodyMetric)) ui.bodyMetric = metrics.length ? metrics[0].key : null;
  const profileBar = `<div class="glass aboutbar">
      <div><div class="l">Aldur</div><div class="v">${age != null ? `${age} <small>ára</small>` : '–'}</div></div>
      <div><div class="l">Hæð</div><div class="v">${a.heightCm ? `${nf(a.heightCm)} <small>cm</small>` : '–'}</div></div>
      <div><div class="l">Kyn</div><div class="v sm">${sex && a.sex ? sex : '–'}</div></div>
      <button class="roundbtn" data-act="aboutedit" aria-label="Breyta upplýsingum um þig"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>
    </div>`;
  if (!ms.length){
    view.innerHTML = `<h1 style="margin-top:6px">Framfarir</h1>${progressSeg()}${privacyNote()}${profileBar}
      <div class="glass empty" style="margin-top:12px"><b>Engar mælingar ennþá</b><p class="muted" style="margin:6px 0 14px">Skráðu þyngd, fituprósentu eða ummál reglulega, t.d. vikulega á sama tíma dags, og fylgstu með þróuninni hér.</p>
      <button class="btn primary" data-act="measurenew">Skrá fyrstu mælingu</button></div>`;
    return;
  }
  const latest = ms[ms.length - 1];
  const tile = m => {
    const pts = ms.filter(e => mval(m, e) != null); if (!pts.length) return '';
    const last = pts[pts.length - 1], lv = mval(m, last);
    const cutoff = ymd(addDays(parseYmd(last.date), -30));
    const base = [...pts].reverse().find(e => e.date <= cutoff) || (pts.length > 1 ? pts[0] : null);
    let delta = '';
    if (base && base !== last){ const dv = lv - mval(m, base), sign = dv > 0 ? '+' : dv < 0 ? '−' : '';
      delta = `${sign}${nf(Math.abs(dv), m.dec)}${m.unit && m.unit !== '%' ? ' ' + m.unit : m.unit} ${base.date <= cutoff && base.date >= ymd(addDays(parseYmd(last.date), -45)) ? 'á 30 dögum' : 'frá ' + fmtShort(base.date)}`; }
    const target = m.key === 'weight' ? a.targetWeight : m.key === 'bodyFat' ? a.targetBodyFat : null;
    const tgt = target ? `Markmið ${nf(target, m.dec)} ${m.unit}` : '';
    return `<button class="mtile glass" data-bm2="${m.key}" aria-pressed="${ui.bodyMetric === m.key}">
      <span class="l">${m.name}</span><span class="v">${nf(lv, m.dec)}${m.unit ? ` <small>${m.unit}</small>` : ''}</span>
      <span class="tiny">${delta || fmtShort(last.date)}${tgt ? `<br>${tgt}` : ''}</span></button>`;
  };
  const sel = metrics.find(m => m.key === ui.bodyMetric);
  const ranges = [['3m', '3 mán', 91], ['6m', '6 mán', 182], ['1y', '1 ár', 365], ['all', 'Allt', 0]];
  const rg = ranges.find(r => r[0] === ui.bodyRange) || ranges[0];
  const from = rg[2] ? ymd(addDays(new Date(), -rg[2])) : '0000';
  const series = ms.filter(e => e.date >= from && mval(sel, e) != null).map(e => ({ label: fmtShort(e.date), a: mval(sel, e) }));
  const target = sel.key === 'weight' ? a.targetWeight : sel.key === 'bodyFat' ? a.targetBodyFat : null;
  const fatMass = latest.weight && latest.bodyFat ? latest.weight * latest.bodyFat / 100 : null;
  view.innerHTML = `<h1 style="margin-top:6px">Framfarir</h1>${progressSeg()}
    ${privacyNote()}${profileBar}
    <button class="cta" data-act="measurenew">Skrá mælingu</button>
    <div class="mgrid">${metrics.map(tile).join('')}</div>
    <section class="glass" style="margin-top:12px;padding:14px 10px 8px">
      <div class="row-h" style="padding:0 6px"><b>${sel.name}</b><div class="opts" style="padding:0">${ranges.map(([k, l]) => `<button class="chip sm" data-brange="${k}" aria-pressed="${rg[0] === k}">${l}</button>`).join('')}</div></div>
      ${series.length ? lineChart(series, { color: 'var(--c-swim)', goal: target, unit: sel.unit, dec: sel.dec, aria: `Þróun: ${sel.name}` }) : `<p class="tiny" style="padding:12px 6px">Engar mælingar á þessu tímabili.</p>`}
      ${target ? `<div class="legend" style="padding:0 6px 4px"><span><i style="background:var(--c-swim)"></i>${sel.name}</span><span><i style="background:var(--ink-3)"></i>Markmið</span></div>` : ''}
    </section>
    ${fatMass ? `<div class="kv"><div class="glass"><div class="v">${nf(fatMass, 1)} kg</div><div class="l">Fitumassi</div></div><div class="glass"><div class="v">${nf(latest.weight - fatMass, 1)} kg</div><div class="l">Fitulaus massi</div></div></div>` : ''}
    <h2>Mælingar</h2>
    <ul class="list glass">${ms.slice().reverse().slice(0, 15).map(e => {
      const parts = BODY_METRICS.filter(m => e[m.key] != null).map(m => `${m.name.toLowerCase()} ${nf(e[m.key], m.dec)}${m.unit === '%' ? '%' : ' ' + m.unit}`);
      return `<li><button class="item" data-measure="${esc(e.id)}"><span class="bar" style="background:var(--c-swim)"></span>
        <span style="min-width:0"><div class="t">${e.weight != null ? `${nf(e.weight, 1)} kg` : (BODY_METRICS.find(m => e[m.key] != null) || {}).name || 'Mæling'}</div>
        <div class="s">${esc(parts.slice(e.weight != null ? 1 : 0, 4).join(', ') || (e.note || ''))}</div></span>
        <span class="d">${fmtDate(e.date)}</span></button></li>`; }).join('')}</ul>
    ${ms.length > 15 ? `<p class="tiny">Sýni síðustu 15 af ${ms.length} mælingum. Allar eru með í línuritunum og afritinu.</p>` : ''}`;
}
const progressSeg = () => `<div class="seg4 seg5 glass">${[['goals', 'Markmið'], ['lift', 'Lyftingar'], ['cardio', 'Íþróttir'], ['body', 'Líkaminn'], ['badges', 'Merki']].map(([k, l]) => `<button data-pm="${k}" aria-pressed="${ui.progMode === k}">${l}</button>`).join('')}</div>`;

/* ---------- Útflutningur gagna ---------- */
const XLSX_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
const SRI = { [XLSX_SRC]: 'sha512-r22gChDnGvBylk90+2e/ycr3RVrDi8DIOkIGNhJlKfuyQM4tIRAI062MaV8sfjQKYVGjOBaZBOA87z+IhZE9DA==' };
const scriptLoads = {};
function loadScript(src, globalName){
  if (window[globalName]) return Promise.resolve(window[globalName]);
  return scriptLoads[src] || (scriptLoads[src] = new Promise((res, rej) => {
    const el = document.createElement('script'); el.src = src; el.async = true;
    if (SRI[src]){ el.integrity = SRI[src]; el.crossOrigin = 'anonymous'; }   /* vafrinn neitar að keyra skrána ef henni hefur verið breytt */
    el.onload = () => window[globalName] ? res(window[globalName]) : rej(new Error('script'));
    el.onerror = () => { delete scriptLoads[src]; rej(new Error('script')); };
    document.head.appendChild(el);
  }));
}
const r2 = (v, d = 2) => v == null || !isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d;
/* Hver tafla: dálkar með íslensku og ensku heiti, og raðir sem fylki af gildum (tölur haldast tölur) */
function exportTables(scope){
  const ownerOk = s => scope === 'both' ? true : s.profileId === me.uid;
  const sess = state.sessions.filter(ownerOk).slice().sort((a, b) => (a.date + (a.createdAt || '')).localeCompare(b.date + (b.createdAt || '')));
  const sessions = {
    name: 'Æfingar', file: 'aefingar',
    cols: [['Dagsetning','date'],['Nafn','person'],['Íþrótt','type'],['Heiti','title'],['Vegalengd','distance'],['Eining','unit'],['Tími (mín)','duration_min'],
      ['Tími','duration'],['Hraði','pace'],['Hraðaeining','pace_unit'],['Meðalpúls','avg_hr'],['Álag','effort'],['Fjöldi æfinga','exercises'],
      ['Fjöldi setta','sets'],['Heildarþyngd (kg)','volume_kg'],['Heitur pottur (mín)','hot_tub_min'],['Gufa (mín)','steam_min'],['Sauna (mín)','sauna_min'],
      ['Infrarauð sauna (mín)','infrared_min'],['Kaldi potturinn (mín)','cold_plunge_min'],['Teygjur','stretched'],['Teygjur (mín)','stretch_min'],['Hækkun (m)','elevation_m'],['Ferðir','runs'],
      ['Högg','golf_strokes'],['Par','golf_par'],['Miðað við par','golf_to_par'],['Punktar','golf_points'],['Völlur','course'],['Lengsti bolti (m)','longest_ball_m'],['Boltar','balls'],['Lotur','rounds'],['Erfiðasta leið','grade'],
      ['Sundlaug','pool'],['Box','box'],['WOD','wod'],['Personal best','personal_best'],['Álag (handvirkt)','intensity'],['Úrslit','result'],['Athugasemd','notes'],['Auðkenni','id']],
    rows: sess.map(s => { const T = TYPES[s.type] || TYPES.other, cfg = typeCfg(s.type, s.sub), p = paceText(s.type, s.distance, s.durationMin, s.sub), ef = effortOf(s);
      return [s.date, pname(s.profileId), T.name, titleOf(s), s.distance ?? null, s.distance != null ? cfg.unit : '', r2(s.durationMin, 1),
        s.durationMin != null ? fmtDur(s.durationMin) : '', p ? p.v : '', p ? p.l : '', s.avgHr ?? null, ef ? EFFORT[ef].name : '',
        s.type === 'lift' ? (s.exercises || []).length : null, s.type === 'lift' ? setCount(s) : null, s.type === 'lift' ? r2(sessionVolume(s), 1) : null,
        ...['hot', 'steam', 'sauna', 'infrared', 'cold'].map(k => { const t = spaTotals(s.spa).find(x => x.kind === k); return t ? r2(t.min, 1) : null; }),
        s.stretch ? 'Já' : '', s.stretch && s.stretch.min > 0 ? r2(s.stretch.min, 1) : null,
        s.elevation ?? null, s.runs ?? null, s.score ?? null, s.par ?? null, s.score && s.par ? s.score - s.par : null, s.points ?? null, s.course || '', s.longest ?? null, s.balls ?? null, s.rounds ?? null, s.grade || '',
        s.pool || '', s.box || '', s.wod || '', (s.prs || []).map(p => `${p.name} ${pbText(p)}`).join('; '), s.intensity ? INTENSITY[s.intensity] : '', s.result || '',
        s.notes || '', s.id]; })
  };
  const sets = {
    name: 'Sett', file: 'sett',
    cols: [['Dagsetning','date'],['Nafn','person'],['Æfing','exercise'],['Vöðvahópur','muscle_group'],['Sett nr.','set'],['Þyngd (kg)','weight_kg'],
      ['Endurtekningar','reps'],['Rúmmál (kg)','volume_kg'],['Áætlað 1RM (kg)','est_1rm_kg'],['Auðkenni æfingar','session_id'],
      ['Tími (sek)','seconds'],['Auka-/létting (kg)','added_kg'],['Líkamsþyngd (kg)','bodyweight_kg']],
    rows: sess.filter(s => s.type === 'lift').flatMap(s => (s.exercises || []).flatMap(e => {
      const ex = allEx().find(x => x.id === e.exId) || {};
      return e.sets.map((st, i) => { const kg = num(st.kg) ?? 0, reps = num(st.reps) ?? 0;
        return [s.date, pname(s.profileId), e.name || ex.name || '', ex.g || '', i + 1, kg, reps, r2(kg * reps, 1), r2(e1rm(kg, reps), 1), s.id,
          st.sec != null ? num(st.sec) : null, st.add != null ? num(st.add) : null, num(st.bw) || null]; });
    }))
  };
  const ms = measurements.slice().sort((a, b) => a.date.localeCompare(b.date));
  const meas = {
    name: 'Mælingar', file: 'maelingar',
    cols: [['Dagsetning','date'],['Þyngd (kg)','weight_kg'],['Fituprósenta','body_fat_pct'],['Vöðvamassi (kg)','muscle_kg'],['BMI','bmi'],
      ['Hvíldarpúls','resting_hr'],['Mittismál (cm)','waist_cm'],['Mjaðmamál (cm)','hips_cm'],['Brjóstmál (cm)','chest_cm'],
      ['Upphandleggur (cm)','arm_cm'],['Læri (cm)','thigh_cm'],['Athugasemd','notes']],
    rows: ms.map(e => [e.date, e.weight ?? null, e.bodyFat ?? null, e.muscle ?? null, r2(DERIVED[0].derive(e), 1), e.restingHr ?? null,
      e.waist ?? null, e.hips ?? null, e.chest ?? null, e.arm ?? null, e.thigh ?? null, e.note || ''])
  };
  return { sessions, sets, meas };
}
function toCsv(t, fmt){
  const is = fmt === 'is', sep = is ? ';' : ',';
  const cell = v => {
    if (v == null) return '';
    let s = typeof v === 'number' ? (is ? String(v).replace('.', ',') : String(v)) : String(v);
    /* Excel keyrir texta sem byrjar svona sem formúlu (athugasemd frá maka eða úr afriti); úrfellingarmerki fremst gerir hann að texta */
    if (typeof v !== 'number' && (/^[=@\t\r]/.test(s) || /^[+-](?![\d.,: ]*( ?[a-z]{1,3})?$)/i.test(s))) s = `'${s}`;
    if (s.includes(sep) || /["\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  const head = t.cols.map(c => cell(is ? c[0] : c[1])).join(sep);
  return '\uFEFF' + [head, ...t.rows.map(r => r.map(cell).join(sep))].join('\r\n') + '\r\n';
}
async function deliverFile(blob, filename){
  if (downloadsCap){ try { await downloadsCap.save({filename, data: blob}); toast('Skrá vistuð'); } catch(e){ if (e && e.code !== 'declined') toast('Ekki tókst að vista skrána'); } return; }
  try {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000); toast(`${filename} sótt`);
  } catch(e){ toast('Ekki tókst að sækja skrána'); }
}
function openExport(){
  const t = exportTables(ui.exScope), hasPartner = !!partnerId();
  const lin = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'lína' : 'línur'}`;
  const row = (key, label, desc) => `<div class="srow"><span>${label}<div class="tiny">${desc}</div></span><button class="btn" data-act="excsv" data-t="${key}">CSV</button></div>`;
  openSheet('Flytja út gögn', `
    ${hasPartner ? `<div class="ff" style="margin-top:0"><span class="flabel">Hvaða æfingar?</span><div class="opts" style="padding:0">
      <button class="chip" data-act="exscope" data-v="mine" aria-pressed="${ui.exScope !== 'both'}">Mínar</button>
      <button class="chip" data-act="exscope" data-v="both" aria-pressed="${ui.exScope === 'both'}">Okkar beggja</button></div></div>` : ''}
    <div class="sec-h">Excel</div>
    <div class="glass sgroup"><div class="srow"><span>Allt í einni skrá (.xlsx)<div class="tiny">Flipar fyrir æfingar, sett og mælingar. Opnast í Excel, Google Sheets og Numbers.</div></span>
      <button class="btn primary" data-act="exxlsx">Sækja</button></div></div>
    <div class="sec-h">CSV, til að flytja annað</div>
    <div class="glass sgroup">
      <div class="sitem"><div class="slabel">Snið<div class="tiny">${ui.exFmt === 'intl' ? 'Kommur á milli dálka, punktur í tölum og ensk dálkaheiti. Hentar flestum öðrum forritum.' : 'Semíkomma á milli dálka og komma í tölum. Opnast rétt í Excel á íslensku.'}</div></div>
        <div class="opts"><button class="chip" data-act="exfmt" data-v="is" aria-pressed="${ui.exFmt !== 'intl'}">Íslenskt Excel</button><button class="chip" data-act="exfmt" data-v="intl" aria-pressed="${ui.exFmt === 'intl'}">Alþjóðlegt</button></div></div>
      ${row('sessions', 'Æfingar', `${lin(t.sessions.rows.length)}, ein á hverja æfingu`)}
      ${row('sets', 'Sett í lyftingum', `${lin(t.sets.rows.length)}, ein á hvert sett`)}
      ${row('meas', 'Mælingar', `${lin(t.meas.rows.length)}, aðeins þínar`)}
    </div>
    <div class="sec-h">Fullt afrit</div>
    <div class="glass sgroup"><div class="srow"><span>JSON-skrá<div class="tiny">Öll gögnin þín í einni skrá. Má lesa aftur inn í appið.</div></span><button class="btn" data-act="export">Sækja</button></div></div>
    <p class="tiny" style="margin-top:12px">Mælingar og upplýsingar um þig fylgja aðeins þínum eigin útflutningi.</p>`);
}
async function exportXlsx(){
  const t = exportTables(ui.exScope);
  toast('Útbý Excel-skrá…');
  let X;
  try { X = await loadScript(XLSX_SRC, 'XLSX'); } catch(e){ return toast('Náði ekki í Excel-hlutann. Athugaðu netið.'); }
  const wb = X.utils.book_new();
  [t.sessions, t.sets, t.meas].forEach(tb => {
    /* Dagsetningar verða raunverulegar dagsetningar í Excel svo hægt sé að raða og sía */
    const ws = X.utils.aoa_to_sheet([tb.cols.map(c => c[0]), ...tb.rows.map(r => [parseYmd(r[0]), ...r.slice(1)])], { cellDates: true, dateNF: 'yyyy-mm-dd' });
    ws['!cols'] = tb.cols.map((c, i) => ({ wch: Math.min(40, Math.max(c[0].length + 2, ...tb.rows.slice(0, 200).map(r => String(r[i] ?? '').length + 1))) }));
    X.utils.book_append_sheet(wb, ws, tb.name);
  });
  const out = X.write(wb, { bookType: 'xlsx', type: 'array' });
  deliverFile(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `aefingabokin-${today()}.xlsx`);
}
function exportCsv(key){
  const t = exportTables(ui.exScope)[key]; if (!t) return;
  if (!t.rows.length) return toast('Engin gögn í þessari töflu ennþá');
  deliverFile(new Blob([toCsv(t, ui.exFmt)], { type: 'text/csv;charset=utf-8' }), `aefingabokin-${t.file}-${today()}.csv`);
}

/* ---------- Markmið ---------- */
const ACTS_BASE = { all: 'Allar æfingar', heat: 'Gufa eða sauna', cold: 'Kaldi potturinn' };
const actsList = cur => ({ all: ACTS_BASE.all, ...Object.fromEntries(Object.keys(TYPES).filter(k => k !== 'other' && (sportOn(k) || k === cur)).map(k => [k, TYPES[k].name])), heat: ACTS_BASE.heat, cold: ACTS_BASE.cold });
const ACTS = new Proxy({}, { get: (_, k) => ACTS_BASE[k] || (TYPES[k] && TYPES[k].name) });
const actHasDist = a => a === 'all' || ['run', 'walk', 'hike', 'swim', 'bike', 'ski'].includes(a);
const FOCUS_TAGS = ['Styrkur', 'Þol', 'Hlaup', 'Sund', 'Vöðvamassi', 'Fitubrennsla', 'Liðleiki', 'Heilsa', 'Endurheimt', 'Keppni'];
const GOAL_TYPES = {
  weekly:   { name: 'Vikuleg venja', hint: 'T.d. 5 æfingar á viku eða sund einu sinni í viku', color: 'var(--c-walk)' },
  strength: { name: 'Styrkur',       hint: 'T.d. 100 kg í bekkpressu eða 80 kg × 5 í hnébeygju', color: 'var(--c-lift)' },
  runtime:  { name: 'Hraði',         hint: 'T.d. 10 km undir 50 mínútum', color: 'var(--c-run)' },
  total:    { name: 'Heildarmarkmið', hint: 'T.d. 500 km eða 150 æfingar fyrir áramót', color: 'var(--c-swim)' }
};
const lateYear = new Date().getMonth() === 11, goalYear = new Date().getFullYear() + (lateYear ? 1 : 0);   /* í desember eiga ársmarkmið við næsta ár */
const yearEnd = () => `${goalYear}-12-31`;
const GOAL_PRESETS = [
  { label: '5 æfingar á viku',        g: { type: 'weekly', activity: 'all', metric: 'sessions', target: 5 } },
  { label: '3 æfingar á viku',        g: { type: 'weekly', activity: 'all', metric: 'sessions', target: 3 } },
  { label: 'Sund einu sinni í viku',  g: { type: 'weekly', activity: 'swim', metric: 'sessions', target: 1 } },
  { label: 'Hlaupa 20 km á viku',     g: { type: 'weekly', activity: 'run', metric: 'distance', target: 20 } },
  { label: '150 mínútur á viku',      g: { type: 'weekly', activity: 'all', metric: 'minutes', target: 150 } },
  { label: 'Kaldi potturinn 3 sinnum á viku', g: { type: 'weekly', activity: 'cold', metric: 'sessions', target: 3 } },
  { label: '5 km undir 25 mín',       g: { type: 'runtime', distance: 5, timeMin: 25 } },
  { label: '10 km undir 50 mín',      g: { type: 'runtime', distance: 10, timeMin: 50 } },
  { label: 'Bekkpressa 100 kg',       g: { type: 'strength', exId: 'x_bekkpressa', kg: 100, reps: 1 } },
  { label: lateYear ? '500 km á næsta ári' : '500 km fyrir áramót',     g: { type: 'total', activity: 'all', metric: 'distance', target: 500, ...(lateYear ? { start: `${goalYear}-01-01` } : {}) } },
  { label: lateYear ? '150 æfingar á næsta ári' : '150 æfingar fyrir áramót', g: { type: 'total', activity: 'all', metric: 'sessions', target: 150, ...(lateYear ? { start: `${goalYear}-01-01` } : {}) } }
];
let myGoals = [], myGoalsLoaded = false, myGoalsUnsub = null, goalsBy = {}, goalUnsubs = {}, lastSaveAt = 0, goalDraft = null;
const plural = (n, one, many) => (Math.round(n) % 10 === 1 && Math.round(n) % 100 !== 11) ? one : many;
const distUnit = act => act === 'swim' ? 'm' : 'km';
function metricVal(g, s){
  if (g.activity === 'heat' || g.activity === 'cold'){
    const e = (s.spa || []).filter(x => g.activity === 'cold' ? x.kind === 'cold' : HEAT.includes(x.kind));
    if (!e.length) return 0;
    return g.metric === 'minutes' ? e.reduce((a, x) => a + (x.min || 0), 0) : g.metric === 'sessions' ? 1 : 0;
  }
  if (g.activity && g.activity !== 'all' && s.type !== g.activity) return 0;
  if (g.metric === 'sessions') return 1;
  if (g.metric === 'minutes') return s.durationMin || 0;
  if (g.metric === 'distance') return (g.activity === 'all' || !g.activity) ? kmOf(s) : (s.distance || 0);
  return 0;
}
/* Íslensk beyging: nf = nefnifall (í heiti), þf = þolfall (eftir „vantar“), þgf = þágufall (eftir „af“) */
const WORDS = {
  all:     { nf: ['æfing', 'æfingar'], þf: ['æfingu', 'æfingar'], þgf: ['æfingu', 'æfingum'] },
  act:     { nf: ['sinni', 'sinnum'],  þf: ['skipti', 'skipti'],  þgf: ['skipti', 'skiptum'] },
  minutes: { nf: ['mínúta', 'mínútur'], þf: ['mínútu', 'mínútur'], þgf: ['mínútu', 'mínútum'] }
};
function amountText(g, n, fall = 'nf'){
  const w = g.metric === 'sessions' ? (g.activity && g.activity !== 'all' ? WORDS.act : WORDS.all) : g.metric === 'minutes' ? WORDS.minutes : null;
  if (w) return `${nf(n)} ${plural(n, w[fall][0], w[fall][1])}`;
  return `${nf(n, 1)} ${distUnit(g.activity)}`;
}
function goalTitle(g){
  if (g.title) return g.title;
  const act = g.activity && g.activity !== 'all' ? ACTS[g.activity] : '';
  if (g.type === 'weekly') return `${act ? act + ' ' : ''}${amountText(g, g.target)} á viku`;
  if (g.type === 'strength') return `${g.exName || exName(g.exId)} ${nf(g.kg, 2)} kg${(g.reps || 1) > 1 ? ` × ${g.reps}` : ''}`;
  if (g.type === 'runtime') return `${nf(g.distance, 1)} km undir ${fmtDur(g.timeMin)}`;
  if (g.type === 'total') return `${act ? act + ': ' : ''}${amountText(g, g.target)} fyrir ${fmtDate(g.end)}`;
  return 'Markmið';
}
/* Reiknar framvindu markmiðs út frá eigin æfingum */
function computeGoal(g, list){
  const t = today();
  if (g.type === 'weekly'){
    const ws0 = weekStart(new Date());
    const weekVal = off => { const a = ymd(addDays(ws0, off * 7)), b = ymd(addDays(ws0, off * 7 + 6)); return list.filter(s => s.date >= a && s.date <= b).reduce((v, s) => v + metricVal(g, s), 0); };
    const cur = weekVal(0), weeks = [];
    for (let i = -7; i <= 0; i++) weeks.push(weekVal(i) >= g.target);
    let streak = 0; for (let i = -1; i > -105 && weekVal(i) >= g.target; i--) streak++;
    if (cur >= g.target) streak++;
    const left = g.target - cur;
    return { pct: cur / g.target, valueText: `${g.metric === 'distance' ? nf(cur, 1) : nf(cur)} af ${amountText(g, g.target, 'þgf')}`,
      sub: cur >= g.target ? 'Vikumarkmiði náð' : `Vantar ${amountText(g, left, 'þf')} í vikunni`, streak, weeks, achieved: false };
  }
  if (g.type === 'strength'){
    let best = null, first = null;
    list.filter(s => s.type === 'lift').sort((a, b) => a.date.localeCompare(b.date)).forEach(s => (s.exercises || []).filter(e => e.exId === g.exId).forEach(e => e.sets.forEach(st => {
      const kg = num(st.kg) || 0, r = num(st.reps) || 0;
      if (r >= (g.reps || 1)){ if (!best || kg > best.kg) best = { kg, reps: r, date: s.date }; if (!first && kg >= g.kg) first = s.date; }
    })));
    const achieved = !!(best && best.kg >= g.kg);
    return { pct: best ? best.kg / g.kg : 0, valueText: best ? `${nf(best.kg, 2)} kg${(g.reps || 1) > 1 ? ` × ${g.reps}` : ''}` : 'Ekkert skráð',
      sub: achieved ? `Náð ${fmtDate(first)}` : best ? `Vantar ${nf(g.kg - best.kg, 2)} kg. Besta: ${setTxt(best)}, ${fmtDate(best.date)}` : `Skráðu ${g.exName || exName(g.exId)} með ${g.reps || 1} ${plural(g.reps || 1, 'endurtekningu', 'endurtekningum')} eða fleiri`,
      achieved, achievedAt: first };
  }
  if (g.type === 'runtime'){
    let best = null, first = null;
    list.filter(s => s.type === 'run' && s.distance >= g.distance * 0.98 && s.durationMin).sort((a, b) => a.date.localeCompare(b.date)).forEach(s => {
      const proj = s.durationMin * g.distance / s.distance;
      if (!best || proj < best.proj) best = { proj, date: s.date };
      if (!first && proj <= g.timeMin + 1e-9) first = s.date;
    });
    const achieved = !!(best && best.proj <= g.timeMin + 1e-9);
    return { pct: best ? Math.min(1, g.timeMin / best.proj) : 0, valueText: best ? fmtDur(best.proj) : 'Enginn tími ennþá',
      sub: achieved ? `Náð ${fmtDate(first)}` : `${best ? `Vantar ${fmtDur(best.proj - g.timeMin)}. ` : ''}Hraði sem þarf: ${fmtDur(g.timeMin / g.distance)} mín/km`,
      achieved, achievedAt: first };
  }
  if (g.type === 'total'){
    const v = list.filter(s => s.date >= g.start && s.date <= g.end).reduce((a, s) => a + metricVal(g, s), 0);
    const span = Math.max(1, (parseYmd(g.end) - parseYmd(g.start)) / 86400000 + 1), gone = Math.min(span, Math.max(0, (parseYmd(t) - parseYmd(g.start)) / 86400000 + 1));
    const diff = v / g.target - gone / span, achieved = v >= g.target;
    return { pct: v / g.target, valueText: `${g.metric === 'distance' ? nf(v, 1) : nf(v)} af ${amountText(g, g.target, 'þgf')}`,
      sub: achieved ? 'Markmiði náð' : t > g.end ? 'Tímabilinu er lokið' : t < g.start ? `Hefst ${fmtDate(g.start)}` : Math.abs(diff) < 0.02 ? 'Á áætlun' : `${Math.round(Math.abs(diff) * 100)}% ${diff > 0 ? 'á undan' : 'á eftir'} áætlun`,
      achieved, achievedAt: achieved ? t : null };
  }
  return { pct: 0, valueText: '', sub: '' };
}
/* Framvinda annarra kemur úr þeirra eigin skjali og er hreinsuð áður en hún fer í viðmótið (tölur verða tölur, texti texti) */
const cleanProg = p => ({ pct: +p.pct || 0, valueText: String(p.valueText || ''), sub: String(p.sub || ''), streak: Math.max(0, Math.round(+p.streak) || 0), weeks: Array.isArray(p.weeks) ? p.weeks.slice(0, 8).map(Boolean) : null });
const progOf = (g, owner) => owner === me.uid ? computeGoal(g, state.sessions.filter(s => s.profileId === me.uid)) : cleanProg(g.progress || {});
function ring(pct, size, color, inner){
  const r = (size - 9) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct || 0)), h = size / 2;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${Math.round(p * 100)}% náð">
    <circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="var(--hair)" stroke-width="${size > 90 ? 10 : 7}"/>
    <circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="${color}" stroke-width="${size > 90 ? 10 : 7}" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${h} ${h})"/>
    <text x="${h}" y="${h}" text-anchor="middle" dominant-baseline="central" style="font-size:${Math.round(size * (inner.length > 4 ? 0.2 : 0.26))}px;font-weight:800;fill:var(--ink)">${inner}</text></svg>`;
}
const FLAME = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c1 3.5-1.5 5-1.5 7.5 0 1.4 1 2.5 2.3 2.5 1.6 0 2.4-1.4 2-3.4 2.6 1.8 4.2 4.6 4.2 7.4 0 4.1-3.3 6-7 6s-7-2.2-7-6.2C5 10.6 10 8.1 12 2z"/></svg>';
const TROPHY = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>';
function goalColor(g, p){ return g.status === 'achieved' || (p && p.achieved) ? 'var(--c-bike)' : (GOAL_TYPES[g.type] || GOAL_TYPES.weekly).color; }
function goalCard(g, owner, compact){
  const p = progOf(g, owner), achieved = g.status === 'achieved';
  const inner = achieved ? '✓' : `${Math.min(999, Math.round((p.pct || 0) * 100))}%`;
  const meta = [];
  if (g.type === 'weekly' && p.streak) meta.push(`<span class="gbadge streak">${FLAME}${p.streak} ${plural(p.streak, 'vika', 'vikur')} í röð</span>`);
  if (g.deadline && !achieved){ const dl = Math.round((parseYmd(g.deadline) - parseYmd(today())) / 86400000); meta.push(`<span class="gbadge">${dl < 0 ? 'Fresturinn liðinn' : dl === 0 ? 'Síðasti dagurinn' : `${dl} ${plural(dl, 'dagur', 'dagar')} eftir`}</span>`); }
  if (owner === me.uid && !g.shared) meta.push(`<span class="gbadge">${LOCK}Aðeins þú</span>`);
  if (achieved && g.achievedAt) meta.push(`<span class="gbadge gold">${TROPHY}${fmtDate(g.achievedAt)}</span>`);
  return `<button class="gcard glass" data-gopen="${esc(owner)}|${esc(g.id)}">
    ${ring(achieved ? 1 : p.pct, compact ? 54 : 66, goalColor(g, p), inner)}
    <span class="gbody"><span class="gt">${esc(goalTitle(g))}</span><span class="gv">${esc(p.valueText || '')}</span>
      ${compact ? '' : `<span class="gs">${esc(p.sub || '')}</span>`}
      ${g.type === 'weekly' && p.weeks && !compact ? `<span class="wdots" aria-label="Síðustu 8 vikur">${p.weeks.map((ok, i) => `<i class="${ok ? 'on' : ''} ${i === 7 ? 'cur' : ''}"></i>`).join('')}</span>` : ''}
      ${meta.length && !compact ? `<span class="gmeta">${meta.join('')}</span>` : ''}</span></button>`;
}
const activeGoals = list => list.filter(g => g.type !== 'focus' && g.status !== 'archived' && g.status !== 'achieved');
const focusOf = list => list.find(g => g.type === 'focus');
function focusCard(owner, list, editable){
  const f = focusOf(list);
  if (!f || (!f.text && !(f.tags || []).length)){
    return editable ? `<button class="focus glass" data-act="focusedit"><span class="fl">Áherslan þín</span><span class="ft muted">Hvað ertu að leggja áherslu á? T.d. „Undirbý Reykjavíkurmaraþonið“</span></button>` : '';
  }
  return `<${editable ? 'button' : 'div'} class="focus glass" ${editable ? 'data-act="focusedit"' : ''}>
    <span class="fl">${editable ? 'Áherslan þín' : 'Áhersla'}${editable && !f.shared ? `<span class="gbadge">${LOCK}Aðeins þú</span>` : ''}</span>
    ${f.text ? `<span class="ft">${esc(f.text)}</span>` : ''}
    ${(f.tags || []).length ? `<span class="ftags">${f.tags.map(x => `<span class="ftag">${esc(x)}</span>`).join('')}</span>` : ''}</${editable ? 'button' : 'div'}>`;
}
function renderGoals(){
  const act = activeGoals(myGoals).sort((a, b) => ['weekly', 'total', 'strength', 'runtime'].indexOf(a.type) - ['weekly', 'total', 'strength', 'runtime'].indexOf(b.type));
  const done = myGoals.filter(g => g.status === 'achieved').sort((a, b) => (b.achievedAt || '').localeCompare(a.achievedAt || ''));
  const arch = myGoals.filter(g => g.status === 'archived');
  view.innerHTML = `<h1 style="margin-top:6px">Framfarir</h1>${progressSeg()}
    ${focusCard(me.uid, myGoals, true)}
    <button class="cta" data-act="goalnew">Nýtt markmið</button>
    ${act.length ? `<div class="glist">${act.map(g => goalCard(g, me.uid)).join('')}</div>`
      : `<div class="glass empty" style="margin-top:12px"><b>Engin markmið ennþá</b><p class="muted" style="margin:6px 0 0">Settu þér markmið, t.d. að æfa fimm sinnum í viku eða hlaupa 10 km undir 50 mínútum. Appið fylgist sjálft með framvindunni út frá því sem þú skráir.</p></div>`}
    ${done.length ? `<h2>${TROPHY} Náð markmið</h2><div class="glist">${done.map(g => goalCard(g, me.uid)).join('')}</div>` : ''}
    ${arch.length ? `<details class="arch"><summary>Geymd markmið (${arch.length})</summary><div class="glist">${arch.map(g => goalCard(g, me.uid, true)).join('')}</div></details>` : ''}`;
}
function homeGoalsCard(){
  const act = activeGoals(myGoals).filter(g => !(g.type === 'total' && g.end && g.end < ymd(addDays(new Date(), -7)))).slice(0, 4);   /* útrunnin markmið víkja af forsíðunni eftir viku */
  if (!act.length) return `<button class="glass gprompt" data-act="goalsopen">${TROPHY}<span><b>Settu þér markmið</b><span class="tiny">T.d. 5 æfingar á viku eða 10 km undir 50 mín</span></span></button>`;
  return `<section class="glass ghome"><div class="week-head" style="margin:0 0 8px"><b>Markmiðin þín</b><button class="btn ghost" data-act="goalsopen" style="min-height:36px;padding:0 6px">Öll</button></div>
    <div class="grow">${act.map(g => { const p = progOf(g, me.uid);
      return `<button class="gmini" data-gopen="${me.uid}|${esc(g.id)}">${ring(p.pct, 62, goalColor(g, p), `${Math.min(999, Math.round(p.pct * 100))}%`)}<span>${esc(goalTitle(g))}</span>${p.streak ? `<span class="tiny streak">${FLAME}${p.streak}</span>` : ''}</button>`; }).join('')}</div></section>`;
}

/* Markmiðaform */
function openGoalNew(){
  openSheet('Nýtt markmið', `<div class="flabel" style="margin-top:0">Fljótlegt</div>
    <div class="opts" style="padding:0 0 6px">${GOAL_PRESETS.map((p, i) => `<button class="chip" data-act="goalpreset" data-i="${i}">${p.label}</button>`).join('')}</div>
    <div class="flabel" style="margin-top:14px">Eða búðu til þitt eigið</div>
    <div class="types">${Object.entries(GOAL_TYPES).map(([k, t]) => `<button class="type glass" style="--tc:${t.color}" data-act="goaltype" data-t="${k}"><i></i><b>${t.name}</b><span>${t.hint}</span></button>`).join('')}</div>`);
}
function newGoalDraft(base){
  const g = { id: uid(), shared: true, status: 'active', start: today(), activity: 'all', metric: 'sessions', target: 5, reps: 1, ...base };
  if (g.type === 'total'){ g.start = g.start || today(); g.end = g.end || yearEnd(); }
  if (g.type === 'strength' && g.exId){ g.exName = exName(g.exId); }
  return g;
}
function openGoalForm(){
  const g = goalDraft, T = GOAL_TYPES[g.type], chip = (k, v, l) => `<button class="chip" data-act="gfset" data-k="${k}" data-v="${v}" aria-pressed="${String(g[k]) === String(v)}">${l}</button>`;
  let body = '';
  if (g.type === 'weekly' || g.type === 'total'){
    const unit = g.metric === 'sessions' ? (g.activity === 'all' ? 'æfingar' : 'skipti') : g.metric === 'minutes' ? 'mínútur' : distUnit(g.activity);
    body = `<div class="ff"><span class="flabel">Hvað?</span><div class="opts" style="padding:0">${Object.entries(actsList(g.activity)).map(([k, l]) => chip('activity', k, l)).join('')}</div></div>
      <div class="ff"><span class="flabel">Mælt í</span><div class="opts" style="padding:0">${chip('metric', 'sessions', 'Fjölda skipta')}${actHasDist(g.activity) ? chip('metric', 'distance', 'Vegalengd') : ''}${chip('metric', 'minutes', 'Mínútum')}</div></div>
      ${numField('gf_target', g.type === 'weekly' ? 'Markmið á viku' : 'Markmið alls', unit, g.target, '', /^(æfingar|skipti|mínútur)$/.test(unit) ? 'int' : 'dec')}
      ${g.type === 'total' ? `<div class="fgrid"><div class="ff"><label for="gf_start">Frá</label><input class="in" type="date" id="gf_start" value="${esc(g.start)}"></div>
        <div class="ff"><label for="gf_end">Til</label><input class="in" type="date" id="gf_end" value="${esc(g.end)}"></div></div>` : ''}`;
  } else if (g.type === 'strength'){
    const recent = [...new Set(mySessions(me.uid).filter(s => s.type === 'lift').flatMap(s => (s.exercises || []).map(e => e.exId)))];
    const opts = [...recent.map(id => allEx().find(e => e.id === id)).filter(Boolean), ...allEx().filter(e => !recent.includes(e.id))];
    body = `<div class="ff"><label for="gf_ex">Æfing</label><select class="in" id="gf_ex">${opts.map(e => `<option value="${esc(e.id)}" ${e.id === g.exId ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></div>
      <div class="fgrid">${numField('gf_kg', 'Þyngd', 'kg', g.kg, '', 'kg')}${numField('gf_reps', 'Endurtekningar', 'reps', g.reps || 1, '', 'int')}</div>
      <div class="ff"><label for="gf_deadline">Lokadagur (valfrjálst)</label><input class="in" type="date" id="gf_deadline" value="${esc(g.deadline || '')}"></div>`;
  } else if (g.type === 'runtime'){
    body = `<div class="ff"><span class="flabel">Vegalengd</span><div class="opts" style="padding:0">${[[5, '5 km'], [10, '10 km'], [21.1, 'Hálfmaraþon'], [42.2, 'Maraþon']].map(([v, l]) => chip('distance', v, l)).join('')}</div></div>
      <div class="fgrid">${numField('gf_dist', 'Eða önnur vegalengd', 'km', g.distance)}
        <div class="ff"><label for="gf_time">Á tíma undir</label><div class="unitwrap"><input class="in" id="gf_time" ${kpf('dur', 'gf_time')} placeholder="50:00" value="${g.timeMin ? fmtDur(g.timeMin) : ''}"><span class="unit">mm:ss</span></div></div></div>
      <div class="ff"><label for="gf_deadline">Lokadagur (valfrjálst)</label><input class="in" type="date" id="gf_deadline" value="${esc(g.deadline || '')}"></div>`;
  }
  openSheet(T.name, `${body}
    <div class="ff"><label for="gf_title">Eigið heiti (valfrjálst)</label><input class="in" id="gf_title" value="${esc(g.title || '')}" placeholder="${esc(goalTitle({ ...g, title: '' }))}"></div>
    <label class="srow" style="padding:14px 0 0"><span><b>Sýna vinum og maka</b><div class="tiny">Birtist á prófílnum þínum. Annars sérð aðeins þú markmiðið.</div></span>
      <input type="checkbox" class="switch" id="gf_shared" ${g.shared ? 'checked' : ''}></label>
    <button class="cta" data-act="goalsave">${myGoals.some(x => x.id === g.id) ? 'Vista breytingar' : 'Setja markmið'}</button>`);
}
function readGoalForm(){
  const g = goalDraft; if (!g) return; const v = id => { const el = $('#' + id); return el ? el.value : null; };
  if (v('gf_target') != null) g.target = num(v('gf_target'));
  if (v('gf_start') != null) g.start = v('gf_start'); if (v('gf_end') != null) g.end = v('gf_end');
  if (v('gf_ex') != null){ g.exId = v('gf_ex'); g.exName = exName(g.exId); }
  if (v('gf_kg') != null) g.kg = num(v('gf_kg')); if (v('gf_reps') != null) g.reps = Math.max(1, Math.round(num(v('gf_reps')) || 1));
  if (v('gf_dist') != null && num(v('gf_dist'))) g.distance = num(v('gf_dist'));
  if (v('gf_time') != null) g.timeMin = parseDur(v('gf_time'));
  if (v('gf_deadline') != null) g.deadline = v('gf_deadline') || null;
  if (v('gf_title') != null) g.title = v('gf_title').trim() || null;
  const sh = $('#gf_shared'); if (sh) g.shared = sh.checked;
}
function saveGoal(){
  readGoalForm(); const g = goalDraft; if (!g) return;
  if ((g.type === 'weekly' || g.type === 'total') && !(g.target > 0)) return toast('Settu inn markmið');
  if (g.type === 'total' && (!g.start || !g.end || g.end < g.start)) return toast('Athugaðu dagsetningarnar');
  if (g.type === 'strength' && !(g.kg > 0)) return toast('Settu inn þyngd');
  if (g.type === 'runtime' && !(g.distance > 0 && g.timeMin > 0)) return toast('Settu inn vegalengd og tíma, t.d. 50:00');
  if (!actHasDist(g.activity) && g.metric === 'distance') g.metric = 'sessions';
  const p = computeGoal(g, state.sessions.filter(s => s.profileId === me.uid));
  if (g.type !== 'weekly'){ g.status = p.achieved ? 'achieved' : 'active'; g.achievedAt = p.achieved ? (p.achievedAt || today()) : null; }
  g.progress = progressSnap(p); g.updatedAt = new Date().toISOString(); g.createdAt = g.createdAt || g.updatedAt;
  const i = myGoals.findIndex(x => x.id === g.id); if (i >= 0) myGoals[i] = { ...g }; else myGoals.push({ ...g });
  Store.putGoal(me.uid, { ...g }, false).catch(fail('Vistun markmiðs'));
  if (i < 0) bump('totals', { goals: { [g.type]: 1 }, ...(g.status === 'achieved' ? { goalsAchieved: { [g.type]: 1 } } : {}) });
  goalDraft = null; closeSheet(); ui.tab = ui.peek = 'progress'; ui.progMode = 'goals'; render();
  toast(p.achieved && g.type !== 'weekly' ? 'Þessu markmiði er þegar náð!' : 'Markmið sett');
}
function progressSnap(p){
  const snap = { pct: Math.round((p.pct || 0) * 1000) / 1000, valueText: p.valueText || '', sub: p.sub || '', streak: p.streak || 0, weeks: p.weeks || null };
  snap.sig = hashStr(JSON.stringify(snap)); return snap;
}
function openGoal(owner, gid){
  const list = owner === me.uid ? myGoals : (goalsBy[owner] || []), g = list.find(x => x.id === gid); if (!g) return;
  const p = progOf(g, owner), achieved = g.status === 'achieved', own = owner === me.uid;
  const kud = g.kudos || {}, n = Object.keys(kud).length, mine = !!kud[me.uid];
  openSheet(own ? 'Markmið' : `${nameOf(owner)}: markmið`, `
    <div class="gdetail">${ring(achieved ? 1 : p.pct, 132, goalColor(g, p), achieved ? '✓' : `${Math.min(999, Math.round(p.pct * 100))}%`)}
      <h2 style="margin:12px 0 2px;text-align:center">${esc(goalTitle(g))}</h2>
      <div class="muted" style="text-align:center">${esc(p.valueText || '')}</div>
      <div class="tiny" style="text-align:center;margin-top:4px">${esc(p.sub || '')}</div>
      ${g.type === 'weekly' && p.weeks ? `<div class="wdots big" aria-label="Síðustu 8 vikur">${p.weeks.map((ok, i) => `<span><i class="${ok ? 'on' : ''} ${i === 7 ? 'cur' : ''}"></i><small>${i === 7 ? 'Nú' : `−${7 - i}`}</small></span>`).join('')}</div>
        ${p.streak ? `<div class="streakbig">${FLAME}${p.streak} ${plural(p.streak, 'vika', 'vikur')} í röð</div>` : ''}` : ''}
      ${achieved && g.achievedAt ? `<div class="streakbig gold">${TROPHY}Náð ${fmtDate(g.achievedAt)}</div>` : ''}
    </div>
    ${n ? `<p class="tiny" style="text-align:center">Hrós: ${Object.values(kud).map(v => `${REACTS[kReact(v)].e} ${esc(kName(v))}`).join(', ')}</p>` : ''}
    ${own ? `<div class="glass sgroup" style="margin-top:12px">
        <label class="srow"><span><b>Sýna vinum og maka</b></span><input type="checkbox" class="switch" data-gshare="${esc(g.id)}" ${g.shared ? 'checked' : ''}></label>
      </div>
      <div class="grid2" style="margin-top:12px"><button class="btn" data-act="goaledit" data-id="${esc(g.id)}">Breyta</button>
        <button class="btn" data-act="goalarch" data-id="${esc(g.id)}">${g.status === 'archived' ? 'Virkja aftur' : 'Geyma'}</button></div>
      <button class="btn ghost danger block" style="margin-top:8px" data-act="goaldel" data-id="${esc(g.id)}">Eyða markmiði</button>`
    : `<button class="cta ${mine ? 'on' : ''}" data-gkudos="${esc(owner)}|${esc(g.id)}" aria-pressed="${mine}" aria-haspopup="true">${mine ? `${REACTS[kReact(kud[me.uid])].e} Þú hrósaðir` : `${HAND} Hrósa`}</button>`}`);
}
function openFocus(){
  const f = focusOf(myGoals) || { id: '_focus', type: 'focus', text: '', tags: [], shared: true };
  goalDraft = { ...f, tags: [...(f.tags || [])] };
  openSheet('Áherslan þín', `<div class="ff" style="margin-top:0"><label for="fo_text">Hvað ertu að leggja áherslu á?</label>
      <input class="in" id="fo_text" maxlength="80" value="${esc(f.text || '')}" placeholder="T.d. Undirbý Reykjavíkurmaraþonið"></div>
    <div class="ff"><span class="flabel">Merki (mest 3)</span><div class="opts" style="padding:0" id="fo_tags">${FOCUS_TAGS.map(t => `<button class="chip" data-act="focustag" data-t="${esc(t)}" aria-pressed="${goalDraft.tags.includes(t)}">${t}</button>`).join('')}</div></div>
    <label class="srow" style="padding:14px 0 0"><span><b>Sýna vinum og maka</b><div class="tiny">Birtist efst á prófílnum þínum</div></span><input type="checkbox" class="switch" id="fo_shared" ${f.shared !== false ? 'checked' : ''}></label>
    <button class="cta" data-act="focussave">Vista</button>`);
}
function saveFocus(){
  const f = { ...goalDraft, id: '_focus', type: 'focus', text: ($('#fo_text').value || '').trim(), shared: $('#fo_shared').checked, updatedAt: new Date().toISOString() };
  const i = myGoals.findIndex(x => x.id === '_focus'); if (i >= 0) myGoals[i] = f; else myGoals.push(f);
  Store.putGoal(me.uid, f, false).catch(fail('Vistun'));
  goalDraft = null; closeSheet(); render(); toast('Áhersla vistuð');
}
/* Prófíll annars notanda (vinar eða maka) */
function openProfile(uid_){
  if (uid_ === me.uid){ closeSheet(); ui.tab = ui.peek = 'progress'; ui.progMode = 'goals'; render(); window.scrollTo(0, 0); return; }
  const list = goalsBy[uid_] || [], acts = actsOf(uid_), ws = ymd(weekStart(new Date()));
  const wk = acts.filter(a => a.date >= ws), km = wk.reduce((v, a) => v + kmOf(a), 0);
  const act = activeGoals(list), done = list.filter(g => g.status === 'achieved').sort((a, b) => (b.achievedAt || '').localeCompare(a.achievedAt || ''));
  openSheet(nameOf(uid_), `<div class="pheader">${avatar(uid_, 84)}<div><div class="pname">${esc(nameOf(uid_))}</div>
      <div class="tiny">${state.profiles.some(p => p.id === uid_) ? 'Maki' : 'Vinur'}</div></div></div>
    ${focusCard(uid_, list, false)}
    <div class="aboutbar flat glass" style="border-radius:20px;margin-top:10px">
      <div><div class="l">Æfingar í viku</div><div class="v">${wk.length}</div></div>
      <div><div class="l">Km í viku</div><div class="v">${nf(km, 1)}</div></div>
      <div><div class="l">Náð markmið</div><div class="v">${done.length}</div></div></div>
    ${act.length ? `<h2>Markmið</h2><div class="glist">${act.map(g => goalCard(g, uid_)).join('')}</div>` : `<p class="tiny" style="margin-top:14px">${esc(nameOf(uid_))} hefur ekki deilt neinum markmiðum.</p>`}
    ${done.length ? `<h2>${TROPHY} Náð</h2><div class="glist">${done.slice(0, 5).map(g => goalCard(g, uid_, true)).join('')}</div>` : ''}`);
}
/* Fagnaðarskjár */
function celebrate(title, sub){
  const colors = ['var(--c-lift)', 'var(--c-run)', 'var(--c-walk)', 'var(--c-swim)', 'var(--c-bike)', 'var(--c-other)'];
  const el = document.createElement('div'); el.className = 'celebrate'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
  el.innerHTML = `<div class="confetti" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<span style="left:${(i * 37) % 100}%;background:${colors[i % colors.length]};animation-delay:${(i % 9) * 0.08}s;animation-duration:${1.6 + (i % 5) * 0.25}s;transform:rotate(${i * 23}deg)"></span>`).join('')}</div>
    <div class="cbox glass"><div class="ctrophy">${TROPHY}</div><h2>${esc(title)}</h2><p>${esc(sub)}</p><button class="cta" data-act="closecel">Æðislegt</button></div>`;
  document.body.appendChild(el);
}
/* Heldur framvindu markmiða á prófílnum í takt við æfingarnar (vinir sjá þetta yfirlit) */
/* Æfing leiðrétt eða henni eytt: markmið sem hún ein stóð undir verður virkt aftur. `goalsHeld` er lesið á undan breytingunni, svo
   markmið sem náðust á annan hátt (t.d. eldri gögn sem vantar) eru aldrei tekin til baka. */
const goalsHeld = () => { const mine = state.sessions.filter(s => s.profileId === me.uid); return myGoals.filter(g => g.status === 'achieved' && g.type !== 'weekly' && computeGoal(g, mine).achieved); };
function goalsRecheck(held){
  const mine = state.sessions.filter(s => s.profileId === me.uid);
  held.filter(g => !computeGoal(g, mine).achieved).forEach(g => { g.status = 'active'; g.achievedAt = null; g.progress = progressSnap(computeGoal(g, mine));
    Store.putGoal(me.uid, { id: g.id, status: 'active', achievedAt: null, progress: g.progress }, true).catch(e => console.warn(e)); });
}
function syncGoals(){
  if (!myGoalsLoaded || !me || !Store.putGoal) return;
  const mine = state.sessions.filter(s => s.profileId === me.uid), recent = Date.now() - lastSaveAt < 120000;
  myGoals.filter(g => g.type !== 'focus' && g.status !== 'archived').forEach(g => {
    const p = computeGoal(g, mine), snap = progressSnap(p), patch = {};
    if (!g.progress || g.progress.sig !== snap.sig){
      patch.progress = snap;
      if (g.type === 'weekly' && recent && (g.progress ? g.progress.pct : 0) < 1 && snap.pct >= 1) celebrate('Vikumarkmiði náð!', goalTitle(g));
    }
    if (g.type !== 'weekly' && p.achieved && g.status !== 'achieved'){
      patch.status = 'achieved'; patch.achievedAt = p.achievedAt || today(); bump('totals', { goalsAchieved: { [g.type]: 1 } });
      if (recent) celebrate('Markmiði náð!', goalTitle(g));
    }
    if (Object.keys(patch).length){ Object.assign(g, patch); Store.putGoal(me.uid, { id: g.id, ...patch }, true).catch(e => console.warn(e)); }
  });
}
function attachGoals(){
  if (!Store.subscribeGoals || myGoalsUnsub) return;
  myGoalsUnsub = Store.subscribeGoals(me.uid, true, list => { myGoals = cleanGoals(list); myGoalsLoaded = true; scheduleSync(); softRender(); }, e => console.warn('goals', e));
}
function refreshGoalSubs(){
  if (!Store.subscribeGoals) return;
  const want = new Set(circle().filter(u => u !== me.uid));
  want.forEach(u => { if (!goalUnsubs[u]) goalUnsubs[u] = Store.subscribeGoals(u, false, list => { goalsBy[u] = cleanGoals(list); delete subTries[`g${u}`]; softRender(); }, e => { console.warn('goals', u, e); delete goalUnsubs[u]; retrySub(`g${u}`, refreshGoalSubs); }); });
  Object.keys(goalUnsubs).forEach(u => { if (!want.has(u)){ goalUnsubs[u](); delete goalUnsubs[u]; delete goalsBy[u]; } });
}
function detachGoals(){
  if (myGoalsUnsub){ myGoalsUnsub(); myGoalsUnsub = null; }
  Object.values(goalUnsubs).forEach(f => f()); goalUnsubs = {}; goalsBy = {}; myGoals = []; myGoalsLoaded = false;
}

/* ---------- Innlestur úr úrum ---------- */
const WATCH = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/><path d="M9 6.2L9.6 2.5h4.8l.6 3.7M9 17.8l.6 3.7h4.8l.6-3.7M12 9.3V12l1.8 1.2"/><path d="M18.5 11v2"/></svg>';
const SOURCE_NAMES = { garmin: 'Garmin', apple: 'Apple Watch', strava: 'Strava', gpx: 'GPX-skrá', tcx: 'TCX-skrá' };
let importState = null;
function pickImportFile(){
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.csv,.gpx,.tcx,.xml,.fit,.zip,text/csv,application/xml,text/xml,application/gpx+xml';
  inp.onchange = () => { const f = inp.files && inp.files[0]; if (f) runImport(f); };
  inp.click();
}
async function runImport(file){
  openSheet('Les skrá', `<div class="impload"><div class="spin" aria-hidden="true"></div><p class="muted" id="impprog">Les ${esc(file.name)}…</p>
    <p class="tiny">Skráin er lesin í símanum. Aðeins æfingarnar eru vistaðar.</p></div>`);
  try {
    const res = await readImportFile(file, p => { const el = $('#impprog'); if (el) el.textContent = `Les ${file.name}… ${Math.round(p * 100)}%`; });
    const mine = state.sessions.filter(s => s.profileId === me.uid);
    const keys = new Set(mine.map(s => s.importKey).filter(Boolean));
    const taken = new Set();   /* hver handskráð æfing tekur aðeins við einni úr úrinu, annars tapaðist sú seinni */
    const items = res.items.filter(it => it && it.date && TYPES[it.type]).map(it => {
      const dupe = keys.has(it.importKey) || mine.some(s => s.importKey && s.date === it.date && s.type === it.type && (
        (it.distance && s.distance && Math.abs(s.distance - it.distance) / it.distance < 0.05) ||
        (it.durationMin && s.durationMin && Math.abs(s.durationMin - it.durationMin) < 3)));
      /* Handskráð æfing sama dag, sömu íþrótt og svipaðrar lengdar: gögnin úr úrinu eru nákvæmari og taka við */
      const merge = dupe ? null : mine.find(s => !s.importKey && !taken.has(s.id) && s.date === it.date && s.type === it.type && (
        (it.distance && s.distance && Math.abs(s.distance - it.distance) / it.distance <= 0.2) ||
        (!s.distance && it.durationMin && s.durationMin && Math.abs(s.durationMin - it.durationMin) <= 15) ||
        (!s.distance && !s.durationMin)));
      if (merge) taken.add(merge.id);
      return { ...it, dupe, merge: merge ? merge.id : null, pick: !dupe };
    }).sort((a, b) => (b.startISO || b.date).localeCompare(a.startISO || a.date));
    if (!items.length) return openSheet('Engar æfingar fundust', `<p class="muted" style="margin-top:0">Skráin var lesin en engar æfingar fundust í henni. Athugaðu að þetta sé rétt skrá, sjá leiðbeiningarnar.</p>
      <button class="btn block" data-act="importhelp">Sjá leiðbeiningar</button>`);
    importState = { source: res.source, items, range: items.length > 40 ? '30' : 'all' };
    renderImportPreview();
  } catch(e){
    const msg = { zip: 'Þetta er þjöppuð skrá (.zip). Opnaðu hana fyrst í Skrám (Files) til að afþjappa, og veldu svo skrána inni í henni, t.d. export.xml eða activities.csv.',
      fit: '.fit-skrár eru ekki studdar ennþá. Í Garmin Connect má í staðinn velja „Export to TCX“ eða „Export to GPX“ á æfingunni.',
      'csv-unknown': 'Þessi CSV-skrá er ekki þekkt. Studdar eru Activities.csv úr Garmin Connect og activities.csv úr Strava.',
      format: 'Þessi skráartegund er ekki studd. Veldu .csv, .gpx, .tcx eða export.xml.' }[e && e.code];
    openSheet('Gat ekki lesið skrána', `<p class="muted" style="margin-top:0">${esc(msg || 'Eitthvað fór úrskeiðis við lesturinn. Prófaðu aftur eða aðra skrá.')}</p>
      <button class="btn block" data-act="importhelp">Sjá leiðbeiningar</button>`);
  }
}
function renderImportPreview(){
  const st = importState, since = st.range === 'all' ? '0000' : ymd(addDays(new Date(), -parseInt(st.range, 10)));
  const shown = st.items.filter(it => it.date >= since), picked = shown.filter(it => it.pick).length;
  openSheet(`Úr ${SOURCE_NAMES[st.source] || 'skrá'}`, `
    <div class="opts" style="padding:0 0 8px">${[['7', 'Síðustu 7 dagar'], ['30', 'Síðustu 30 dagar'], ['all', 'Allt']].map(([k, l]) => `<button class="chip" data-act="imprange" data-v="${k}" aria-pressed="${st.range === k}">${l}</button>`).join('')}</div>
    <p class="tiny" style="margin:0 0 6px">${shown.length} ${shown.length % 10 === 1 && shown.length % 100 !== 11 ? 'æfing fannst' : 'æfingar fundust'}. Æfingar sem eru þegar komnar úr úrinu eru ekki valdar. Ef þú skráðir sömu æfingu sjálfur taka nákvæmari tölur úrsins við, en athugasemdir, laug, gufa og hrós haldast.</p>
    <ul class="implist glass">${shown.map(it => { const i = st.items.indexOf(it), k = TYPES[it.type] ? it.type : 'other';
      return `<li><label class="impitem"><input type="checkbox" data-impi="${i}" ${it.pick ? 'checked' : ''}>
        <span class="impic" style="color:${tc(k)}">${sportIcon(k, 20)}</span>
        <span class="impt"><b>${esc(titleOf(it))}</b><span class="tiny">${fmtDate(it.date)}${sessionParts(it).length ? ', ' + esc(sessionParts(it).slice(0, 3).join(', ')) : ''}</span>
          ${it.dupe ? '<span class="impdup">Virðist þegar skráð</span>' : ''}
          ${it.merge ? (() => { const o = state.sessions.find(x => x.id === it.merge); return `<span class="impmerge">Uppfærir handskráða æfingu${o && o.distance ? ` (${nf(o.distance, 2)} → ${nf(it.distance || o.distance, 2)} ${typeCfg(o.type, o.sub).unit})` : ''}</span>`; })() : ''}</span></label></li>`; }).join('')}</ul>
    <button class="cta" data-act="impgo" ${picked ? '' : 'disabled'}>Lesa inn ${picked} ${picked % 10 === 1 && picked % 100 !== 11 ? 'æfingu' : 'æfingar'}</button>
    <p class="tiny" style="text-align:center">Lyftingar úr úri koma inn með tíma. Sett og þyngdir má bæta við með því að opna æfinguna.</p>`);
}
function doImport_(){
  const st = importState; if (!st) return;
  const since = st.range === 'all' ? '0000' : ymd(addDays(new Date(), -parseInt(st.range, 10))), now = new Date().toISOString();
  const picked = st.items.filter(it => it.pick && it.date >= since);
  /* Uppfæra handskráðar æfingar með gögnum úr úrinu */
  const merged = picked.filter(it => it.merge).map(it => {
    const o = state.sessions.find(x => x.id === it.merge); if (!o) return null;
    const s = { ...o, distance: it.distance ?? o.distance ?? null, durationMin: it.durationMin ? Math.round(it.durationMin * 60) / 60 : (o.durationMin ?? null),
      avgHr: it.avgHr ? Math.round(it.avgHr) : (o.avgHr ?? null), elevation: it.elevation || o.elevation || null, source: it.source, importKey: it.importKey, updatedAt: now };
    if (s.type === 'run') delete s.effortAuto;
    const i = state.sessions.findIndex(x => x.id === o.id); state.sessions[i] = s; Store.putSession(hid, s).catch(fail('Uppfærsla'));
    return s;
  }).filter(Boolean);
  const list = picked.filter(it => !it.merge).map(it => {
    const s = { id: uid(), profileId: me.uid, type: it.type, sub: it.sub || firstSub(it.type), date: it.date, title: it.title || null,
      distance: it.distance ?? null, durationMin: it.durationMin ? Math.round(it.durationMin * 60) / 60 : null, avgHr: it.avgHr ? Math.round(it.avgHr) : null,
      elevation: it.elevation || null, notes: '', source: it.source, importKey: it.importKey, createdAt: it.startISO || now, updatedAt: now, createdBy: me.uid, share: null };
    if (s.type === 'lift') s.exercises = [];
    if (s.type === 'golf') s.sub = 'h18';
    return s;
  });
  if (!list.length && !merged.length) return;
  state.sessions.push(...list.map(s => ({ ...s })));
  if (list.length){ Store.importAll(hid, list, []).then(() => {}).catch(fail('Innlestur')); trackSessions(list); }
  importState = null; closeSheet(); ui.tab = 'home'; render(); window.scrollTo(0, 0);
  toast([list.length ? `${list.length} ${list.length % 10 === 1 && list.length % 100 !== 11 ? 'æfing lesin' : 'æfingar lesnar'} inn` : '', merged.length ? `${merged.length} ${merged.length % 10 === 1 && merged.length % 100 !== 11 ? 'uppfærð' : 'uppfærðar'} með gögnum úr úrinu` : ''].filter(Boolean).join(', '));
}
function openImportHelp(tab){
  const t = tab || ui.importHelp || 'samsung'; ui.importHelp = t;
  const tabs = [['samsung', 'Galaxy Watch'], ['garmin', 'Garmin'], ['strava', 'Strava og önnur'], ['apple', 'Apple Watch']];
  const steps = {
    garmin: `<p class="muted">Best að gera í tölvu, á connect.garmin.com.</p>
      <div class="hstep"><b>Margar æfingar í einu</b><ol><li>Farðu í <i>Activities → All Activities</i>.</li><li>Ýttu á <i>Export CSV</i> efst til hægri. Skráin <i>Activities.csv</i> vistast.</li><li>Hér: <i>Velja skrá</i> og veldu hana.</li></ol></div>
      <div class="hstep"><b>Ein æfing, með hækkun</b><ol><li>Opnaðu æfinguna og ýttu á tannhjólið.</li><li>Veldu <i>Export to TCX</i> (eða GPX).</li><li>Veldu skrána hér.</li></ol></div>`,
    apple: `<p class="muted">Allt gert í iPhone. Fyrsti útflutningur getur tekið nokkrar mínútur.</p>
      <div class="hstep"><ol><li>Opnaðu <i>Heilsa</i> (Health) og ýttu á myndina þína efst.</li><li>Veldu <i>Flytja út öll heilsugögn</i> (Export All Health Data) og vistaðu í <i>Skrár</i> (Files).</li>
        <li>Í Skrám: ýttu á <i>export.zip</i> til að afþjappa.</li><li>Hér: <i>Velja skrá</i> og veldu <i>export.xml</i> í möppunni.</li></ol></div>
      <p class="tiny">Aðeins æfingarnar (Workouts) eru lesnar. Önnur heilsugögn eru hvorki lesin né vistuð. Veldu svo t.d. síðustu 7 daga.</p>`,
    samsung: `<p class="muted">Galaxy Watch vistar æfingar í Samsung Health.</p>
      <div class="hstep"><b>Í dag</b><ol><li>Tengdu Samsung Health við Strava (Samsung Health → Stillingar → tengd þjónusta).</li><li>Fylgdu svo leiðbeiningunum undir <i>Strava og önnur</i>.</li></ol></div>
      <div class="hstep"><b>Bráðlega</b><p>Android-útgáfa appsins mun sækja æfingarnar sjálfkrafa úr úrinu í gegnum Health Connect, án skráa.</p></div>`,
    strava: `<p class="muted">Flest úr (Garmin, Coros, Polar, Suunto, Wahoo, Galaxy Watch) geta sent æfingar á Strava. Þaðan má lesa allt inn í einu.</p>
      <div class="hstep"><ol><li>Á strava.com: <i>Settings → My Account → Download or Delete Your Account → Request Your Archive</i>.</li>
        <li>Þú færð tölvupóst með zip-skrá. Afþjappaðu hana.</li><li>Hér: <i>Velja skrá</i> og veldu <i>activities.csv</i>.</li></ol></div>
      <div class="hstep"><b>Ein æfing</b><p>Opnaðu æfinguna á strava.com, ýttu á <i>…</i> og <i>Export GPX</i>, og veldu skrána hér.</p></div>`
  };
  openSheet('Sækja æfingar úr úri', `<div class="chips" role="tablist">${tabs.map(([k, l]) => `<button class="chip" role="tab" data-act="imphelptab" data-v="${k}" aria-pressed="${t === k}">${l}</button>`).join('')}</div>
    <div class="helpbody">${steps[t]}</div>
    <p class="tiny">Skrár sem virka: Activities.csv (Garmin), activities.csv (Strava), export.xml (Apple), .tcx og .gpx. Það sama er ekki lesið inn tvisvar.</p>
    <button class="cta" data-act="importopen">Velja skrá</button>`);
}

/* ---------- Nafnlaus notkunartölfræði (fyrir stjórnborðið) ----------
   Sendir aðeins samtölur, t.d. „ein hlaupaæfing í viðbót“. Engin nöfn, engin auðkenni, engin gildi úr mælingum. */
const statsOn = () => settings.analytics !== 'off' && !!Store.bump && !!me;
function trackSignup(){
  if (!newSignup) return; newSignup = false;
  const sp = {}; settings.sports.forEach(k => sp[k] = 1);
  bump('totals', { users: 1, platform: { [platformOf()]: 1 }, sportsSelected: sp, visibility: { [visOf(me.uid)]: 1 }, aboutFilled: about && (about.birthDate || about.heightCm) ? 1 : 0,
    appearance: { [`weekStyle_${settings.weekStyle}`]: 1, [`palette_${settings.palette}`]: 1, [`theme_${settings.theme}`]: 1 } });
  bump(dayKey(), { newUsers: 1 });
}
function bump(doc, counts){ if (statsOn()) Store.bump(doc, counts).catch(() => {}); }
const dayKey = (d = new Date()) => `day-${ymd(d)}`;
function weekKey(d = new Date()){
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), day = x.getUTCDay() || 7;
  x.setUTCDate(x.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(x.getUTCFullYear(), 0, 1)), w = Math.ceil(((x - y0) / 86400000 + 1) / 7);
  return `${x.getUTCFullYear()}-W${String(w).padStart(2, '0')}`;
}
const platformOf = () => /android/i.test(navigator.userAgent) ? 'android' : /iphone|ipad|ipod/i.test(navigator.userAgent) ? 'ios' : 'desktop';
const standalone = () => { try { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch(e){ return false; } };
function sessionCounts(list){
  const t = { sessions: list.length, sessionsByType: {} };
  list.forEach(s => {
    t.sessionsByType[s.type] = (t.sessionsByType[s.type] || 0) + 1;
    if (s.sub){ t.subs = t.subs || {}; t.subs[`${s.type}_${s.sub}`] = (t.subs[`${s.type}_${s.sub}`] || 0) + 1; }
    if (s.type === 'lift') (s.exercises || []).forEach(e => { if (/^x_/.test(e.exId)){ t.exercises = t.exercises || {}; t.exercises[e.exId] = (t.exercises[e.exId] || 0) + 1; } });
    spaTotals(s.spa).forEach(x => { t.spa = t.spa || {}; t.spa[x.kind] = (t.spa[x.kind] || 0) + 1; });
    (s.prs || []).forEach(p => { t.cfPbs = t.cfPbs || {}; const k = p.key.startsWith('c:') ? 'Annað' : p.name; t.cfPbs[k] = (t.cfPbs[k] || 0) + 1; });
    if (s.pool){ t.pools = t.pools || {}; t.pools[s.pool] = (t.pools[s.pool] || 0) + 1; }
    if (s.source){ t.imports = t.imports || {}; t.imports[s.source] = (t.imports[s.source] || 0) + 1; }
    if (s.type === 'run' && effortOf(s)){ t.runEffort = t.runEffort || {}; t.runEffort[effortOf(s)] = (t.runEffort[effortOf(s)] || 0) + 1; }
  });
  return t;
}
function trackSessions(list){
  if (!list.length) return;
  bump('totals', sessionCounts(list));
  const h = new Date().getHours(), byType = {}; list.forEach(s => byType[s.type] = (byType[s.type] || 0) + 1);
  bump(dayKey(), { sessions: list.length, sessionsByType: byType, hours: { [h]: list.length } });
}
/* Einu sinni á dag: virkur notandi í dag og í vikunni, og hvort hann er enn virkur X vikum eftir nýskráningu */
async function activePing(){
  if (!statsOn()) return;
  const k = 'aefingabokin.ping.' + me.uid, last = JSON.parse(LS.get(k) || '{}'), t = today(), wk = weekKey();
  /* Útlit þeirra sem opna appið, einu sinni í viku: sýnir hvað er í notkun núna, líka hjá þeim sem hafa aldrei breytt neinu */
  if (last.look !== wk){ bump(`week-${wk}`, { look: { [`palette_${settings.palette}`]: 1, [`theme_${settings.theme}`]: 1, [`weekStyle_${settings.weekStyle}`]: 1, [`monthStyle_${settings.homeHidden.includes('month') ? 'off' : settings.monthStyle}`]: 1 } }); last.look = wk; LS.set(k, JSON.stringify(last)); }
  if (last.day === t) return;
  bump(dayKey(), { active: 1, platform: { [platformOf()]: 1 }, installed: standalone() ? 1 : 0 });
  if (last.week !== wk){
    bump(`week-${wk}`, { active: 1 });
    try {
      const meta = Store.getUserMeta ? await Store.getUserMeta(me.uid) : {};
      if (meta.joinedAt){ const j = new Date(meta.joinedAt), weeks = Math.floor((weekStart(new Date()) - weekStart(j)) / (7 * 86400000));
        if (weeks >= 0 && weeks <= 26) bump('cohorts', { [weekKey(j)]: { [`w${weeks}`]: 1 } }); }
    } catch(e){}
  }
  LS.set(k, JSON.stringify({ day: t, week: wk, look: wk }));
}
/* Deilingar: aðeins fjöldinn, aldrei hver deildi eða hverjum. Hætt við = ekki talið. `arrivals` er fólk sem opnar appið um slíkan hlekk. */
const trackShare = kind => bump(dayKey(), { shares: { [kind]: 1 } });
const trackArrival = kind => bump(dayKey(), { arrivals: { [kind]: 1 } });
function trackAppearance(key, from, to){ if (from !== to) bump('totals', { appearance: { [`${key}_${to}`]: 1, [`${key}_${from}`]: -1 } }); }

/* ---------- Athugasemdir við æfingar ---------- */
const MAX_WORDS = 40, MAX_CHARS = 280;
const wordCount = t => (String(t).trim().match(/\S+/g) || []).length;
let commentsBy = {}, commentSub = null, commentKey = null, inbox = [], inboxUnsub = null;
function timeAgo(iso){
  const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
  if (m < 1) return 'rétt í þessu'; if (m < 60) return `fyrir ${m} mín`;
  const h = Math.round(m / 60); if (h < 24) return `fyrir ${h} klst`;
  const d = Math.round(h / 24); return d === 1 ? 'í gær' : d < 7 ? `fyrir ${d} dögum` : fmtDate(iso.slice(0, 10));
}
/* Hlustar á athugasemdir einnar æfingar meðan hún er opin */
function watchComments(owner, sid, onUpdate){
  const key = `${owner}/${sid}`;
  if (commentKey === key) return;
  if (commentSub){ commentSub(); commentSub = null; }
  commentKey = key;
  if (!Store.subscribeComments) return;
  commentSub = Store.subscribeComments(owner, sid, list => { commentsBy[key] = cleanNotes(list); onUpdate(); }, e => console.warn('comments', e));
}
function stopComments(){ if (commentSub){ commentSub(); commentSub = null; } commentKey = null; }
function quickReplies(a, own){
  if (own) return ['Takk! 🙌', 'Endilega komdu með næst', 'Þetta var erfitt en gaman'];
  const t = a && a.type;
  return [t === 'run' || t === 'hike' || t === 'bike' ? 'Flottur hraði! 🔥' : t === 'lift' ? 'Sterkur! 💪' : 'Vel gert! 👏',
    'Hvernig gekk?', 'Má ég koma með næst?'];
}
function commentsBlock(owner, sid, a){
  const key = `${owner}/${sid}`, list = commentsBy[key] || [], own = owner === me.uid;
  return `<section class="cmts" data-ckey="${esc(key)}">
    <div class="cmh"><b>Athugasemdir</b>${list.length ? `<span class="tiny">${list.length}</span>` : ''}</div>
    ${list.length ? `<ul class="cmlist">${list.map(c => `<li class="cm ${c.from === me.uid ? 'mine' : ''}">${avatar(c.from, 30, c.name)}
      <div class="cmb"><div class="cmm"><b>${esc(c.from === me.uid ? 'Þú' : c.name)}</b><span class="tiny">${timeAgo(c.at)}</span></div><p translate="no">${esc(c.text)}</p></div>
      ${c.from === me.uid || own ? `<button class="xbtn" data-act="cmdel" data-owner="${esc(owner)}" data-sid="${esc(sid)}" data-cid="${esc(c.id)}" aria-label="Eyða athugasemd">${ICON.x}</button>` : ''}</li>`).join('')}</ul>`
      : `<p class="tiny" style="margin:4px 0 10px">${own ? 'Engar athugasemdir ennþá.' : `Skrifaðu eitthvað hvetjandi til ${esc(nameOf(owner))}.`}</p>`}
    <div class="cmquick">${quickReplies(a, own).map(q => `<button class="chip sm" data-act="cmquick" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <div class="cmform"><textarea class="in" id="cmtext" rows="2" maxlength="${MAX_CHARS}" placeholder="Skrifa athugasemd…" aria-label="Athugasemd"></textarea>
      <button class="cmsend" data-act="cmsend" data-owner="${esc(owner)}" data-sid="${esc(sid)}" aria-label="Senda" disabled>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></div>
    <div class="cmcount tiny" id="cmcount">0 / ${MAX_WORDS} orð</div>
  </section>`;
}
function refreshComments(){
  const box = document.querySelector('.cmts'); if (!box) return;
  const [owner, sid] = box.dataset.ckey.split('/'), txt = $('#cmtext'), keep = txt ? txt.value : '';
  const focused = txt && document.activeElement === txt;
  const a = owner === me.uid ? null : actsOf(owner).find(x => x.id === sid);
  box.outerHTML = commentsBlock(owner, sid, a);
  const nt = $('#cmtext'); if (nt){ nt.value = keep; updateCount(); if (focused) nt.focus(); }
}
function updateCount(){
  const t = $('#cmtext'), c = $('#cmcount'), b = $('[data-act="cmsend"]'); if (!t || !c) return;
  const w = wordCount(t.value), over = w > MAX_WORDS;
  c.textContent = `${w} / ${MAX_WORDS} orð`; c.classList.toggle('over', over);
  if (b) b.disabled = !t.value.trim() || over;
}
function sendComment(owner, sid){
  const t = $('#cmtext'); if (!t) return;
  const text = t.value.trim().replace(/\s+\n/g, '\n'); if (!text) return;
  if (wordCount(text) > MAX_WORDS) return toast(`Hámark ${MAX_WORDS} orð`);
  const at = new Date().toISOString(), c = { id: uid(), from: me.uid, name: pname(me.uid), text: text.slice(0, MAX_CHARS), at };
  const key = `${owner}/${sid}`; commentsBy[key] = [...(commentsBy[key] || []), c];
  const a = owner === me.uid ? null : actsOf(owner).find(x => x.id === sid);
  const s0 = owner === me.uid ? state.sessions.find(x => x.id === sid) : null;
  const what = a ? actTitle(a) : s0 ? titleOf(s0) : 'æfingu';
  const note = owner !== me.uid ? { kind: 'comment', from: me.uid, name: c.name, sid, text: c.text, what, at, read: false } : null;
  Store.addComment(owner, sid, c, note).catch(fail('Athugasemd'));
  bump('totals', { comments: 1 });
  t.value = ''; refreshComments();
}
/* Athugasemdir við eigin æfingu, opnaðar úr tilkynningu */
function openOwnComments(sid){
  const s0 = state.sessions.find(x => x.id === sid) || (shared[me.uid] || []).find(x => x.id === sid);
  const seen = () => { const un = inbox.filter(n => !n.read && n.sid === sid).map(n => n.id);
    if (un.length && Store.markRead){ inbox.forEach(n => { if (un.includes(n.id)) n.read = true; }); Store.markRead(me.uid, un).catch(() => {}); } };
  if (!s0){ seen(); render(); return toast('Æfingin fannst ekki'); }   /* æfingunni var eytt: spjaldið á ekki að sitja eftir */
  watchComments(me.uid, sid, refreshComments);
  openSheet(titleOf(s0), `<p class="muted" style="margin-top:0">${fmtDate(s0.date)}, ${esc(sessionParts(s0).slice(0, 3).join(', '))}</p>${commentsBlock(me.uid, sid, null)}`);
  seen();
}
function commentCard(){
  if (state.active !== me.uid) return '';
  const un = inbox.filter(n => n.kind === 'comment' && !n.read); if (!un.length) return '';
  const n = un[0], more = un.length - 1;
  return `<button class="glass kcard ccard" data-act="cmopen" data-sid="${esc(n.sid)}">${avatar(n.from, 36, n.name)}
    <span><b>${esc(n.name)}</b> skrifaði við ${esc(String(n.what || 'æfingu').toLowerCase())}: „${esc(String(n.text || '').length > 70 ? String(n.text).slice(0, 70) + '…' : String(n.text || ''))}“
      ${more ? `<span class="tiny" style="display:block">og ${more} ${more % 10 === 1 && more % 100 !== 11 ? 'önnur athugasemd' : 'aðrar athugasemdir'}</span>` : ''}</span>${ICON.r}</button>`;
}

/* ---------- Ábendingar ---------- */
const APP_VERSION = '3.19';
const FB_TYPES = { idea: { name: 'Hugmynd', desc: 'Viðbót eða breyting sem væri gaman að sjá', ph: 'T.d. væri gott að geta…' },
  bug: { name: 'Villa', desc: 'Eitthvað virkar ekki eins og það á að gera', ph: 'Hvað gerðist, og hvað áttirðu von á?' },
  other: { name: 'Annað', desc: 'Hrós, spurning eða annað', ph: 'Skrifaðu hér…' } };
let fbDraft = { type: 'idea', text: '', contact: false };
function openFeedback(type){
  if (type) fbDraft.type = type;
  const t = FB_TYPES[fbDraft.type];
  openSheet('Senda ábendingu', `
    <div class="fbtypes" role="radiogroup" aria-label="Tegund">${Object.entries(FB_TYPES).map(([k, o]) => `<button class="fbtype" role="radio" data-act="fbtype" data-v="${k}" aria-checked="${fbDraft.type === k}">
      <span class="fbic" aria-hidden="true">${k === 'idea' ? '💡' : k === 'bug' ? '🐞' : '💬'}</span><b>${o.name}</b><span class="tiny">${o.desc}</span></button>`).join('')}</div>
    <div class="ff"><label for="fbtext">${fbDraft.type === 'bug' ? 'Lýstu villunni' : fbDraft.type === 'idea' ? 'Hugmyndin þín' : 'Skilaboð'}</label>
      <textarea class="in" id="fbtext" rows="5" maxlength="1500" placeholder="${t.ph}">${esc(fbDraft.text)}</textarea>
      <div class="tiny" id="fbcount" style="text-align:right;margin-top:4px">${fbDraft.text.length} / 1500</div></div>
    ${fbDraft.type === 'bug' ? `<p class="tiny" style="margin:6px 2px 0">Með fylgir útgáfa appsins (${APP_VERSION}), tegund tækis og hvaða skjár var opinn, til að auðvelda leitina að villunni.</p>` : ''}
    <label class="srow" style="padding:14px 0 0"><span><b>Það má hafa samband við mig</b><div class="tiny">${me && me.email ? `Netfangið ${esc(me.email)} fylgir með.` : 'Netfangið þitt fylgir með.'} Annars er ábendingin nafnlaus.</div></span>
      <input type="checkbox" class="switch" id="fbcontact" ${fbDraft.contact ? 'checked' : ''}></label>
    <button class="cta" data-act="fbsend" ${fbDraft.text.trim() ? '' : 'disabled'}>Senda</button>`);
}
function sendFeedback(){
  const text = ($('#fbtext').value || '').trim(); if (!text) return;
  const contact = $('#fbcontact').checked;
  const fb = { type: fbDraft.type, text: text.slice(0, 1500), version: APP_VERSION, platform: platformOf(), installed: standalone(),
    screen: fbDraft.type === 'bug' ? `${prevTab || 'home'}${ui.progMode && prevTab === 'progress' ? '/' + ui.progMode : ''}` : null };
  if (contact && me){ fb.uid = me.uid; fb.email = me.email || null; fb.name = pname(me.uid); }
  (Store.sendFeedback ? Store.sendFeedback(fb) : Promise.resolve()).catch(fail('Sending'));
  fbDraft = { type: 'idea', text: '', contact: false };
  openSheet('Takk fyrir!', `<div class="askshare"><div class="ascheck">${HAND}</div><h2 style="margin:10px 0 4px">Ábendingin er komin til skila</h2>
    <p class="muted" style="margin:0 0 14px">Allar ábendingar eru lesnar og hjálpa til við að gera appið betra.${contact ? ' Við höfum samband ef þarf.' : ''}</p></div>
    <button class="btn block" data-act="sheetclose">Loka</button>`);
}
/* ---------- Sundlaugar ---------- */
const poolColl = (() => { try { return new Intl.Collator('is', { sensitivity: 'base' }); } catch(e){ return { compare: (a, b) => a.localeCompare(b) }; } })();
const POOL_SORTED = POOLS.slice().sort((a, b) => poolColl.compare(a[0], b[0]));
const poolRegion = name => (POOLS.find(p => p[0] === name) || [])[1] || '';
function poolCounts(pid){
  const c = {}; state.sessions.filter(x => x.profileId === pid && x.pool).forEach(x => c[x.pool] = (c[x.pool] || 0) + 1); return c;
}
let poolQuery = '';
function openPoolPicker(){
  poolQuery = '';
  openSheet('Veldu sundlaug', `<input class="in" id="poolq" placeholder="Leita, t.d. Vesturbæjarlaug eða Akureyri" autocomplete="off" enterkeyhint="search" aria-label="Leita að sundlaug"><div id="poollist" class="flist"></div>`, { find: true });
  const q = $('#poolq'); q.addEventListener('input', () => { poolQuery = q.value; drawPools(); }); drawPools();
}
function drawPools(){
  const el = $('#poollist'); if (!el || !draft) return;
  const counts = poolCounts(draft.profileId), term = fold(poolQuery.trim());
  const match = n => !term || fold(n[0] + ' ' + n[1]).includes(term);
  const custom = Object.keys(counts).filter(n => !POOLS.some(p => p[0] === n)).map(n => [n, 'Þín laug']);
  const mine = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || poolColl.compare(a, b)).map(n => [n, poolRegion(n) || 'Þín laug']).filter(match);
  const all = [...POOL_SORTED, ...custom].filter(p => match(p) && !counts[p[0]]);
  const exact = [...POOLS, ...custom].some(p => fold(p[0]) === term);
  const row = (p, n) => `<li><button data-pool="${esc(p[0])}" aria-pressed="${draft.pool === p[0]}"><span><b>${esc(p[0])}</b><span class="tiny">${esc(p[1])}</span></span>
    ${n ? `<span class="pcount">${n} ${n % 10 === 1 && n % 100 !== 11 ? 'ferð' : 'ferðir'}</span>` : ''}</button></li>`;
  const hits = mine.length + all.length, use = term && !exact ? `<button class="btn ${hits ? '' : 'primary '}block" style="margin-top:12px" data-pool="${esc(poolQuery.trim())}">Nota „${esc(poolQuery.trim())}“</button>` : '';
  el.innerHTML = (hits ? '' : use) +
    (draft.pool && !term ? `<button class="btn ghost block" style="margin-top:8px" data-pool="">Engin laug valin</button>` : '') +
    (mine.length ? `<div class="grp">Laugarnar þínar</div><ul class="pick pools">${mine.map(p => row(p, counts[p[0]])).join('')}</ul>` : '') +
    (all.length ? `<div class="grp">${mine.length ? 'Allar laugar' : 'Sundlaugar og baðlón'}</div><ul class="pick pools">${all.map(p => row(p, 0)).join('')}</ul>` : (term && !mine.length ? '<p class="tiny">Engin laug fannst. Notaðu heitið sem þú skrifaðir hér að ofan.</p>' : '')) + (hits ? use : '');
  el.scrollTop = 0;
}
function poolStats(){
  const counts = poolCounts(state.active), names = Object.keys(counts); if (!names.length) return '';
  const visited = names.filter(n => POOLS.some(p => p[0] === n)).length, top = names.sort((a, b) => counts[b] - counts[a]).slice(0, 5);
  return `<div class="glass" style="grid-column:span 2"><div class="l" style="margin-bottom:6px">Laugarnar þínar</div>
    ${top.map(n => `<div class="spastat"><span>${esc(n)}</span><b>${counts[n]}</b><span class="tiny">${counts[n] % 10 === 1 && counts[n] % 100 !== 11 ? 'ferð' : 'ferðir'}</span></div>`).join('')}
    <div class="tiny" style="margin-top:8px">Þú hefur farið í <b>${visited} af ${POOLS.length}</b> sundlaugum og baðlónum landsins.</div></div>`;
}

/* ---------- CrossFit: WOD, árangur, Rx og benchmark-met ---------- */
const WOD_FORMATS = { fortime: 'For time', amrap: 'AMRAP', emom: 'EMOM', tabata: 'Tabata', other: 'Annað' };
const BENCHMARKS = {
  'Fran':   { f: 'fortime', d: '21-15-9: Thrusters (43/29 kg) og upphífingar' },
  'Grace':  { f: 'fortime', d: '30 clean & jerk (61/43 kg)' },
  'Isabel': { f: 'fortime', d: '30 snörun (61/43 kg)' },
  'Diane':  { f: 'fortime', d: '21-15-9: Réttstöðulyfta (102/70 kg) og handstöðuarmbeygjur' },
  'Helen':  { f: 'fortime', d: '3 umferðir: 400 m hlaup, 21 ketilbjöllusveiflur (24/16 kg), 12 upphífingar' },
  'Karen':  { f: 'fortime', d: '150 wall balls (9/6 kg)' },
  'Annie':  { f: 'fortime', d: '50-40-30-20-10: Double-unders og kviðkreppur' },
  'Jackie': { f: 'fortime', d: '1000 m róður, 50 thrusters (20 kg), 30 upphífingar' },
  'Nancy':  { f: 'fortime', d: '5 umferðir: 400 m hlaup, 15 overhead squats (43/29 kg)' },
  'DT':     { f: 'fortime', d: '5 umferðir: 12 réttstöðulyftur, 9 hang power clean, 6 push jerk (70/47 kg)' },
  'Murph':  { f: 'fortime', d: '1,6 km hlaup, 100 upphífingar, 200 armbeygjur, 300 hnébeygjur, 1,6 km hlaup (vesti 9/6 kg)' },
  'Cindy':  { f: 'amrap', d: 'AMRAP 20 mín: 5 upphífingar, 10 armbeygjur, 15 hnébeygjur' },
  'Filthy Fifty': { f: 'fortime', d: '50 af hverju: kassastökk, jumping pull-ups, ketilbjöllusveiflur, framstig, knees-to-elbows, push press, bakfettur, wall balls, burpees, double-unders' }
};
const isWod = d => d && d.type === 'class' && d.sub === 'crossfit';
function wodResult(s){
  if (!s) return '';
  if (s.wodFormat === 'fortime' && s.resTime) return fmtDur(s.resTime);
  if (s.wodFormat === 'amrap' && (s.resRounds != null || s.resReps != null)) return `${s.resRounds || 0} umf.${s.resReps ? ` + ${s.resReps}` : ''}`;
  if (s.resScore) return String(s.resScore);
  return '';
}
/* Hærra er betra nema í For time þar sem lægri tími vinnur */
function wodScore(s){
  if (s.wodFormat === 'fortime') return s.resTime ? -s.resTime : null;
  if (s.wodFormat === 'amrap') return (s.resRounds != null || s.resReps != null) ? (s.resRounds || 0) * 1000 + (s.resReps || 0) : null;
  const n = num(s.resScore); return n;
}
function wodPrev(s){
  const key = String(s.wod || '').trim().toLowerCase(); if (!key) return [];
  return state.sessions.filter(x => x.profileId === s.profileId && x.id !== s.id && isWod(x) && String(x.wod || '').trim().toLowerCase() === key
    && x.wodFormat === s.wodFormat && (x.rx || 'rx') === (s.rx || 'rx') && wodScore(x) != null);
}
/* Framfarir: benchmark-WOD og bestu tímar */
function wodStats(){
  const all = mySessions().filter(x => isWod(x) && x.wod && wodScore(x) != null); if (!all.length) return '';
  const groups = {};
  all.forEach(x => { const k = `${x.wod}|${x.wodFormat}`; (groups[k] = groups[k] || []).push(x); });
  const rows = Object.values(groups).map(list => { const rx = list.filter(x => (x.rx || 'rx') === 'rx'), pool = rx.length ? rx : list;
    const best = pool.reduce((m, x) => wodScore(x) > wodScore(m) ? x : m); return { best, n: list.length }; })
    .sort((a, b) => (BENCHMARKS[b.best.wod] ? 1 : 0) - (BENCHMARKS[a.best.wod] ? 1 : 0) || b.n - a.n).slice(0, 12);
  const rxShare = Math.round(all.filter(x => (x.rx || 'rx') === 'rx').length / all.length * 100);
  return `<h2>WOD og met</h2><div class="glass" style="overflow:hidden"><table class="tbl"><thead><tr><th>WOD</th><th>Besta</th><th>Skipti</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td><b>${esc(r.best.wod)}</b><div class="tiny">${WOD_FORMATS[r.best.wodFormat] || ''}</div></td><td>${esc(wodResult(r.best))} <span class="tiny">${r.best.rx === 'scaled' ? 'Scaled' : 'Rx'}, ${fmtDate(r.best.date)}</span></td><td>${r.n}</td></tr>`).join('')}
    </tbody></table></div><p class="tiny">${rxShare}% WOD-a tekin Rx. Bestu tímar miðast við Rx ef það hefur verið gert.</p>`;
}
function wodEditor(){
  const d = draft, fmt = d.wodFormat || 'fortime', chip = (act, v, l, on) => `<button class="chip" data-act="${act}" data-v="${esc(v)}" aria-pressed="${on}">${l}</button>`;
  const prev = d.wod ? wodPrev({ ...d, wodFormat: fmt }) : [];
  const best = prev.length ? prev.reduce((m, x) => wodScore(x) > wodScore(m) ? x : m) : null;
  let res = '';
  if (fmt === 'fortime') res = `<div class="ff"><label for="cf_resTime">Tími</label><div class="unitwrap"><input class="in" id="cf_resTime" data-field="resTime" ${kpf('dur', 'f-resTime')} placeholder="t.d. 4:32" value="${esc(d.resTime ?? '')}"><span class="unit">mm:ss</span></div></div>`;
  else if (fmt === 'amrap') res = `<div class="fgrid">
      <div class="ff"><label for="cf_resRounds">Umferðir</label><div class="unitwrap"><input class="in" id="cf_resRounds" data-field="resRounds" ${kpf('int', 'f-resRounds')} placeholder="t.d. 18" value="${esc(d.resRounds ?? '')}"><span class="unit">umf.</span></div></div>
      <div class="ff"><label for="cf_resReps">Aukareps</label><div class="unitwrap"><input class="in" id="cf_resReps" data-field="resReps" ${kpf('int', 'f-resReps')} placeholder="t.d. 7" value="${esc(d.resReps ?? '')}"><span class="unit">reps</span></div></div></div>`;
  else res = `<div class="ff"><label for="cf_resScore">Árangur</label><input class="in" id="cf_resScore" data-field="resScore" placeholder="${fmt === 'emom' ? 't.d. 120 reps eða kláraði öll' : fmt === 'tabata' ? 't.d. 95 (lægsta umferð × 8)' : 't.d. 245 reps'}" value="${esc(d.resScore ?? '')}"></div>`;
  return `<section class="glass wodbox">
    <div class="wodh"><b>WOD</b><span class="tiny">Æfing dagsins</span></div>
    <div class="chips" role="group" aria-label="Benchmark WOD">${Object.keys(BENCHMARKS).map(n => chip('wodpick', n, n, d.wod === n)).join('')}</div>
    <div class="ff" style="margin-top:6px"><label for="cf_wod">Heiti</label><input class="in" id="cf_wod" data-field="wod" list="wodnames" placeholder="t.d. Fran eða WOD dagsins" value="${esc(d.wod ?? '')}">
      <datalist id="wodnames">${[...new Set(state.sessions.filter(x => isWod(x) && x.wod).map(x => x.wod))].map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
    <div class="ff"><span class="flabel">Snið</span><div class="opts" style="padding:0">${Object.entries(WOD_FORMATS).map(([k, l]) => chip('wodfmt', k, l, fmt === k)).join('')}</div></div>
    ${res}
    <div class="ff"><span class="flabel">Útfærsla</span><div class="opts" style="padding:0">${chip('wodrx', 'rx', 'Rx', (d.rx || 'rx') === 'rx')}${chip('wodrx', 'scaled', 'Scaled', d.rx === 'scaled')}</div></div>
    ${best ? `<div class="wodbest">Besta hingað til: <b>${esc(wodResult(best))}</b> ${best.rx === 'scaled' ? 'Scaled' : 'Rx'}, ${fmtDate(best.date)}</div>` : ''}
    <div class="ff"><label for="cf_wodDesc">Æfingin</label><textarea class="in" id="cf_wodDesc" data-field="wodDesc" rows="3" placeholder="t.d. 21-15-9: Thrusters 43 kg og upphífingar">${esc(d.wodDesc ?? '')}</textarea></div>
  </section>`;
}
function strengthEditor(){
  const exs = draft.exercises || [];
  return `<section class="glass wodbox">
    <div class="wodh"><b>Styrktarhluti</b><span class="tiny">Valfrjálst. Telur með í lyftingaframförum.</span></div>
    ${exs.map((e, ei) => `<div class="stex"><div class="row-h"><b>${esc(e.name || exName(e.exId))}</b><button class="xbtn" data-act="strm" data-ei="${ei}" aria-label="Fjarlægja">${ICON.x}</button></div>
      ${(() => { const lp = lastPerformance(e.exId, draft.id, draft.profileId); return lp ? `<div class="tiny">Síðast: ${lp.sets.map(setTxt).join(', ')}</div>` : ''; })()}
      ${e.sets.map((st, si) => `<div class="strow"><span class="sn">${si + 1}</span>
        <span class="unitwrap"><input class="in" data-sei="${ei}" data-ssi="${si}" data-sk="kg" data-kp="kg" data-kpid="s-${ei}-${si}-kg" inputmode="${kpIm('decimal')}" value="${esc(fmtIn(st.kg))}" aria-label="kg"><span class="unit">kg</span></span>
        <span class="unitwrap"><input class="in" data-sei="${ei}" data-ssi="${si}" data-sk="reps" data-kp="reps" data-kpid="s-${ei}-${si}-reps" inputmode="${kpIm('numeric')}" value="${esc(st.reps ?? '')}" aria-label="reps"><span class="unit">reps</span></span>
        <button class="xbtn" data-act="strmset" data-ei="${ei}" data-si="${si}" aria-label="Eyða setti">${ICON.x}</button></div>`).join('')}
      <button class="addset" data-act="straddset" data-ei="${ei}">+ Sett</button></div>`).join('')}
    <button class="btn block" data-act="pickex">+ Bæta við lyftu</button>
  </section>`;
}

/* ---------- CrossFit: personal best ---------- */
/* [lykill, heiti, tegund] þar sem tegund er kg (hærra betra), time (lægra betra), reps (hærra betra) eða rounds (umferðir + reps) */
const CF_PB = [
  ['backsquat', 'Back squat', 'kg'], ['bench', 'Bekkpressa', 'kg'], ['clean', 'Clean', 'kg'], ['cnj', 'Clean & jerk', 'kg'],
  ['deadlift', 'Deadlift', 'kg'], ['frontsquat', 'Front squat', 'kg'], ['ohs', 'Overhead squat', 'kg'], ['powerclean', 'Power clean', 'kg'],
  ['powersnatch', 'Power snatch', 'kg'], ['pushjerk', 'Push jerk', 'kg'], ['pushpress', 'Push press', 'kg'], ['snatch', 'Snatch', 'kg'],
  ['strictpress', 'Strict press', 'kg'], ['thruster', 'Thruster', 'kg'],
  ['pullups', 'Upphífingar (max)', 'reps'], ['t2b', 'Toes-to-bar (max)', 'reps'], ['barmu', 'Bar muscle-ups (max)', 'reps'],
  ['ringmu', 'Ring muscle-ups (max)', 'reps'], ['hspu', 'HSPU (max)', 'reps'], ['du', 'Double-unders (unbroken)', 'reps'], ['pushups', 'Armbeygjur (max)', 'reps'],
  ['row500', 'Róður 500 m', 'time'], ['row2k', 'Róður 2000 m', 'time'], ['ski1k', 'SkiErg 1000 m', 'time'], ['run1k', 'Hlaup 1 km', 'time'],
  ['fran', 'Fran', 'time'], ['grace', 'Grace', 'time'], ['isabel', 'Isabel', 'time'], ['diane', 'Diane', 'time'], ['helen', 'Helen', 'time'],
  ['karen', 'Karen', 'time'], ['annie', 'Annie', 'time'], ['jackie', 'Jackie', 'time'], ['nancy', 'Nancy', 'time'], ['dt', 'DT', 'time'],
  ['murph', 'Murph', 'time'], ['filthy', 'Filthy Fifty', 'time'], ['cindy', 'Cindy', 'rounds']
];
const PB_KIND = { kg: 'Þyngd', time: 'Tími', reps: 'Reps', rounds: 'Umferðir' };
const pbDef = key => { const d = CF_PB.find(x => x[0] === key); return d ? { key, name: d[1], kind: d[2] } : null; };
const pbText = p => p.kind === 'kg' ? `${nf(p.value, 2)} kg` : p.kind === 'time' ? fmtDur(p.value) : p.kind === 'rounds' ? `${p.rounds} umf.${p.reps ? ` + ${p.reps}` : ''}` : `${nf(p.value)} reps`;
const pbScore = p => p.kind === 'time' ? -p.value : p.kind === 'rounds' ? (p.rounds || 0) * 1000 + (p.reps || 0) : p.value;
function pbDiff(p, prev){
  if (!prev) return '';
  if (p.kind === 'kg') return `${p.value - prev.value >= 0 ? '+' : '−'}${nf(Math.abs(p.value - prev.value), 2)} kg`;
  if (p.kind === 'time') return `${p.value <= prev.value ? '−' : '+'}${fmtDur(Math.abs(prev.value - p.value))}`;
  if (p.kind === 'reps') return `${p.value - prev.value >= 0 ? '+' : '−'}${Math.abs(p.value - prev.value)} reps`;
  return '';
}
/* Allir skráðir PB-ar notandans, nýjasti fyrst */
function pbHistory(pid, key, excludeId){
  return state.sessions.filter(s => s.profileId === pid && s.id !== excludeId && (s.prs || []).length)
    .flatMap(s => s.prs.filter(p => p.key === key).map(p => ({ ...p, date: s.date }))).sort((a, b) => b.date.localeCompare(a.date));
}
const pbBest = list => list.length ? list.reduce((m, p) => pbScore(p) > pbScore(m) ? p : m) : null;
let pbQuery = '', pbPick = null;
function openPbPicker(){
  pbQuery = ''; pbPick = null;
  openSheet('Personal best', `<input class="in" id="pbq" placeholder="Leita, t.d. snatch eða Fran" autocomplete="off" enterkeyhint="search" aria-label="Leita"><div id="pblist" class="flist"></div>`, { find: true });
  const q = $('#pbq'); q.addEventListener('input', () => { pbQuery = q.value; drawPbList(); }); drawPbList();
}
function drawPbList(){
  const el = $('#pblist'); if (!el) return;
  const term = fold(pbQuery.trim()), customs = [...new Set(state.sessions.filter(s => s.profileId === draft.profileId).flatMap(s => (s.prs || []).filter(p => p.key.startsWith('c:')).map(p => p.key)))];
  const items = [...CF_PB.map(d => ({ key: d[0], name: d[1], kind: d[2] })), ...customs.map(k => { const h = pbHistory(draft.profileId, k)[0]; return { key: k, name: h.name, kind: h.kind }; })]
    .filter(x => !term || fold(x.name).includes(term)).sort((a, b) => poolColl.compare(a.name, b.name));
  el.innerHTML = `<ul class="pick pblist">${items.map(x => { const b = pbBest(pbHistory(draft.profileId, x.key, draft.id));
    return `<li><button data-pbk="${esc(x.key)}"><span><b>${esc(x.name)}</b><span class="tiny">${PB_KIND[x.kind]}${b ? `, þitt besta: ${esc(pbText(b))}` : ''}</span></span>${ICON.r}</button></li>`; }).join('')}</ul>
    <button class="btn block" style="margin-top:10px" data-act="pbcustom">+ Annað PB${term ? `: „${esc(pbQuery.trim())}“` : ''}</button>`;
  el.scrollTop = 0;
}
function openPbEntry(key, custom){
  const def = custom ? { key: 'c:' + fold(custom.name).replace(/[^a-z0-9]+/g, '-'), name: custom.name, kind: custom.kind } : pbDef(key) || (() => { const h = pbHistory(draft.profileId, key)[0]; return h ? { key, name: h.name, kind: h.kind } : null; })();
  if (!def) return;
  pbPick = def;
  const best = pbBest(pbHistory(draft.profileId, def.key, draft.id)), cur = (draft.prs || []).find(p => p.key === def.key);
  const inp = def.kind === 'rounds'
    ? `<div class="fgrid"><div class="ff"><label for="pbr">Umferðir</label><input class="in big" id="pbr" ${kpf('int', 'pbr')} value="${cur ? esc(cur.rounds) : ''}"></div>
       <div class="ff"><label for="pbx">Aukareps</label><input class="in big" id="pbx" ${kpf('int', 'pbx')} value="${cur && cur.reps ? esc(cur.reps) : ''}"></div></div>`
    : `<div class="ff"><label for="pbv">${PB_KIND[def.kind]}</label><div class="unitwrap"><input class="in big" id="pbv" ${kpf(def.kind === 'time' ? 'dur' : def.kind === 'kg' ? 'kg' : 'int', 'pbv')} placeholder="${def.kind === 'time' ? 't.d. 4:32' : def.kind === 'kg' ? 't.d. 70' : 't.d. 25'}" value="${cur ? (def.kind === 'time' ? fmtDur(cur.value) : fmtIn(cur.value)) : ''}">
       <span class="unit">${def.kind === 'kg' ? 'kg' : def.kind === 'time' ? 'mm:ss' : 'reps'}</span></div></div>`;
  openSheet(def.name, `<div class="pbhead">🏆</div>${inp}
    <p class="tiny" style="margin:8px 2px 0">${best ? `Fyrra besta: <b>${esc(pbText(best))}</b>, ${fmtDate(best.date)}` : 'Fyrsta skráða PB í þessu.'}</p>
    <div id="pbwarn" class="tiny" style="margin:6px 2px 0"></div>
    <button class="cta" data-act="pbsave">Vista personal best</button>
    <button class="btn ghost block" style="margin-top:8px" data-act="pbback">Til baka í listann</button>`);
  const f = $('#pbv') || $('#pbr'); if (f) f.focus();
}
function savePb(){
  const def = pbPick; if (!def) return;
  const p = { key: def.key, name: def.name, kind: def.kind };
  if (def.kind === 'rounds'){ p.rounds = num($('#pbr').value); p.reps = num($('#pbx').value) || 0; if (!p.rounds && !p.reps) return toast('Sláðu inn umferðir'); p.value = p.rounds; }
  else { p.value = def.kind === 'time' ? parseDur($('#pbv').value) : num($('#pbv').value); if (!p.value) return toast(`Sláðu inn ${PB_KIND[def.kind].toLowerCase()}`); }
  const best = pbBest(pbHistory(draft.profileId, def.key, draft.id));
  if (best && pbScore(p) <= pbScore(best) && !$('#pbwarn').dataset.ok){
    $('#pbwarn').dataset.ok = '1';
    $('#pbwarn').innerHTML = `<span style="color:var(--danger);font-weight:700">Þetta er ekki betra en fyrra besta (${esc(pbText(best))}).</span> Ýttu aftur til að vista samt.`; return;
  }
  draft.prs = (draft.prs || []).filter(x => x.key !== p.key); draft.prs.push(p);
  saveDraft(); closeSheet(); render();
}
function pbStats(){
  const pid = state.active, keys = [...new Set(state.sessions.filter(s => s.profileId === pid).flatMap(s => (s.prs || []).map(p => p.key)))];
  if (!keys.length) return '';
  const rows = keys.map(k => { const h = pbHistory(pid, k), best = pbBest(h), first = h[h.length - 1];
    return { best, n: h.length, diff: h.length > 1 ? pbDiff(best, first) : '' }; }).sort((a, b) => poolColl.compare(a.best.name, b.best.name));
  return `<h2>Personal best</h2><div class="glass" style="overflow:hidden"><table class="tbl"><thead><tr><th>Æfing</th><th>Besta</th><th>Framför</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td><b>${esc(r.best.name)}</b><div class="tiny">${fmtDate(r.best.date)}</div></td><td><b>${esc(pbText(r.best))}</b></td>
      <td>${r.diff ? `<span class="up">${esc(r.diff)}</span><div class="tiny">${r.n} skráningar</div>` : '<span class="tiny">Fyrsta skráning</span>'}</td></tr>`).join('')}
    </tbody></table></div>`;
}

/* ---------- Setja upp sem app á heimaskjá ---------- */
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; if (gate === 'login' || ui.tab === 'home') softRender(); });
window.addEventListener('appinstalled', () => { deferredInstall = null; LS.set('aefingabokin.installDismissed', '1'); toast('Æfingabókin er komin á heimaskjáinn'); softRender(); });
function installEnv(){
  const ua = navigator.userAgent || '';
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /android/i.test(ua);
  const browser = /SamsungBrowser/i.test(ua) ? 'samsung' : /FxiOS|Firefox/i.test(ua) ? 'firefox' : /EdgiOS|EdgA|Edg\//i.test(ua) ? 'edge' : /CriOS|Chrome/i.test(ua) ? 'chrome' : /Safari/i.test(ua) ? 'safari' : 'other';
  return { ios, android, mobile: ios || android, browser };
}
const canOfferInstall = () => !standalone() && (installEnv().mobile || window.__forceInstall);
function installCard(where){
  if (!canOfferInstall() || (where === 'welcome' && inApp())) return '';
  if (where === 'home' && LS.get('aefingabokin.installDismissed')) return '';
  return `<div class="installcard glass ${where}"><div class="iapp" aria-hidden="true">${sportIcon('lift', 24)}</div>
    <div class="itext"><b>Settu Æfingabókina á heimaskjáinn</b><span class="tiny">Opnast eins og app, í fullum skjá, og virkar líka án nets.</span></div>
    <div class="ibtns"><button class="btn primary" data-act="install">${deferredInstall ? 'Setja upp' : 'Sýna hvernig'}</button>
    ${where === 'home' ? `<button class="linkbtn" data-act="installlater">Seinna</button>` : ''}</div></div>`;
}
const SHARE_IC = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
const DOTS_IC = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
const MENU_IC = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
const PLUS_IC = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
const INSTALL_STEPS = {
  safari:  { name: 'iPhone: Safari', steps: [`Ýttu á <b>Deila</b> ${SHARE_IC} neðst á skjánum.`, `Skrunaðu niður og veldu <b>Add to Home Screen</b> ${PLUS_IC}.`, 'Ýttu á <b>Add</b> efst til hægri.'] },
  ioschrome: { name: 'iPhone: Chrome', steps: [`Ýttu á <b>Deila</b> ${SHARE_IC} efst í vistfangsstikunni.`, `Veldu <b>Add to Home Screen</b> ${PLUS_IC}.`, 'Ýttu á <b>Add</b>.'], note: 'Virkar í iOS 16.4 og nýrra. Í eldri iPhone þarf að nota Safari.' },
  chrome:  { name: 'Android: Chrome', steps: [`Ýttu á <b>⋮</b> ${DOTS_IC} efst til hægri.`, 'Veldu <b>Setja upp forrit</b> (Install app) eða <b>Bæta á heimaskjá</b>.', 'Staðfestu með <b>Setja upp</b>.'] },
  samsung: { name: 'Samsung Internet', steps: [`Ýttu á <b>valmyndina</b> ${MENU_IC} neðst til hægri.`, 'Veldu <b>Bæta síðu við</b> (Add page to).', 'Veldu <b>Heimaskjár</b> (Home screen) og staðfestu.'], note: 'Ef niðurhalstákn birtist í vistfangsstikunni má líka ýta á það.' },
  firefox: { name: 'Firefox', steps: [`Ýttu á <b>⋮</b> ${DOTS_IC} valmyndina.`, 'Veldu <b>Setja upp</b> (Install) eða <b>Bæta á heimaskjá</b>.', 'Staðfestu.'] }
};
function defaultInstallTab(){
  const e = installEnv();
  if (e.ios) return e.browser === 'safari' ? 'safari' : 'ioschrome';
  if (e.browser === 'samsung') return 'samsung';
  if (e.browser === 'firefox') return 'firefox';
  return 'chrome';
}
async function startInstall(){
  if (deferredInstall){
    const p = deferredInstall; deferredInstall = null;
    try { p.prompt(); const r = await p.userChoice; if (r && r.outcome === 'accepted') return; } catch(e){}
  }
  openInstallHelp();
}
/* Inni í Instagram, Facebook o.fl.: hnappurinn er hlekkur sem reynir að opna vafrann og glugginn með leiðbeiningunum opnast um leið, því hlekkurinn virkar ekki alls staðar */
const outBtn = (app, cls) => `<a class="${cls}" data-act="outside" href="${esc(outsideUrl(app))}">${app.ios ? 'Opna í Safari' : 'Opna í vafranum þínum'}</a>`;
function outCard(app, more = ''){
  return `<div class="outcard"><b>${app.name ? `Þú ert núna inni í ${app.name}` : 'Þú ert núna inni í öðru appi'}</b>
    <span>Opnaðu Æfingabókina í vafranum þínum til að skrá þig inn með Google og setja hana á heimaskjáinn.</span>
    ${outBtn(app, 'btn primary')}${more}</div>`;
}
function openOutside(app){
  const br = app.ios ? 'Safari' : 'Chrome';
  openSheet('Opna í vafranum þínum', `<p class="muted" style="margin:0">${gate === 'login' ? 'Google leyfir ekki innskráningu hér inni. Svona opnar þú Æfingabókina í vafranum:' : 'Héðan er ekki hægt að setja appið á heimaskjáinn. Svona opnar þú Æfingabókina í vafranum:'}</p>
    <ol class="isteps"><li><span>Ýttu á punktana þrjá (⋯ eða ⋮) í horninu á skjánum.</span></li><li><span>Veldu að opna síðuna í vafra (Open in browser).</span></li>
      <li><span>${gate === 'login' ? 'Skráðu þig inn þar.' : 'Skráðu þig inn þar með sama netfangi og settu appið á heimaskjáinn.'}</span></li></ol>
    <button class="btn block" style="margin-top:14px" data-act="outcopy">Afrita hlekkinn</button>
    <p class="tiny" style="margin-top:10px">Ef þú finnur ekki punktana geturðu afritað hlekkinn og límt hann í ${br}.</p>`);
}
function openInstallHelp(tab){
  const app = inApp(); if (app) return openOutside(app);
  const t = tab || defaultInstallTab(), info = INSTALL_STEPS[t];
  openSheet('Setja upp á heimaskjá', `<div class="ihero"><div class="iapp big" aria-hidden="true">${sportIcon('lift', 34)}</div>
      <p class="muted" style="margin:10px 0 0">Æfingabókin opnast þá beint af heimaskjánum, í fullum skjá eins og hvert annað app, og virkar líka án nets.</p></div>
    ${deferredInstall ? `<button class="cta" data-act="install">Setja upp núna</button><p class="tiny" style="text-align:center">eða fylgdu skrefunum hér fyrir neðan</p>` : ''}
    <div class="chips" role="tablist" aria-label="Vafri">${Object.entries(INSTALL_STEPS).map(([k, o]) => `<button class="chip" role="tab" data-act="installtab" data-v="${k}" aria-pressed="${k === t}">${o.name}</button>`).join('')}</div>
    <ol class="isteps">${info.steps.map(s => `<li>${s}</li>`).join('')}</ol>
    ${info.note ? `<p class="tiny">${info.note}</p>` : ''}
    <p class="tiny" style="margin-top:12px">Táknið á heimaskjánum heitir <b>Æfingabókin</b>. Þú ert áfram innskráð(ur) þegar þú opnar það.</p>`);
}

/* ---------- Dagur í vikuritinu: sjá og breyta æfingum þess dags ---------- */
function openDay(pid, day){
  const list = state.sessions.filter(s => s.profileId === pid && s.date === day).sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  if (list.length === 1){ if (!okToDrop()) return; if (pid !== state.active) setActive(pid); startDraft(list[0].type, list[0]); return; }
  const who = pid === me.uid ? '' : `${pname(pid)}, `;
  openSheet(`${who}${fmtDate(day)}`, `${list.length ? `<p class="muted" style="margin-top:0">Veldu æfingu til að skoða eða breyta, t.d. ef dagsetningin er röng.</p>
      <ul class="list glass">${list.map(itemHtml).join('')}</ul>` : `<p class="muted" style="margin-top:0">Engin æfing skráð þennan dag.</p>`}
    <button class="btn block" style="margin-top:12px" data-act="logday" data-lpid="${esc(pid)}" data-lday="${day}">+ Skrá æfingu á þennan dag</button>`);
}

/* ---------- Æfingaplan: einkaþjálfari í lyftingum ---------- */
const PLAN_PREFS = 'aefingabokin.planPrefs';
const planPrefs = () => { try { return { groups: ['back'], combo: null, goal: 'pump', level: 'advanced', mins: 45, ...JSON.parse(LS.get(PLAN_PREFS) || '{}') }; } catch(e){ return { groups: ['back'], combo: null, goal: 'pump', level: 'advanced', mins: 45 }; } };
let planSetup = null;
/* Fyrri skipti æfingar hjá virka notandanum, nýjast fyrst */
function planHist(id){
  return mySessions().filter(s => (s.exercises || []).some(e => e.exId === id)).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 6)
    .map(s => { const e = s.exercises.find(x => x.exId === id), bw = exKind(e) === 'bw';   /* eigin þyngd: framvinda í aukaþyngd */
      return { date: s.date, sets: (e.sets || []).filter(st => st.type !== 'warm').map(st => ({ kg: bw ? addOf(e, st) : num(st.kg) || 0, reps: num(st.reps) || 0 })), t: e.t || null, body: bw ? bwGuess(s.profileId) || 0 : 0 }; });
}
function planRecent(id){ const h = planHist(id)[0]; return h ? Math.round((parseYmd(today()) - parseYmd(h.date)) / 86400000) : null; }
/* Hve langt síðan hver vöðvaflokkur var tekinn (til að mæla með næsta flokki) */
function groupRecency(){
  const out = {}; const t0 = parseYmd(today());
  mySessions().filter(s => s.type === 'lift' || (s.exercises || []).length).forEach(s => {
    const cnt = {}; (s.exercises || []).forEach(e => { const m = (EXMETA[e.exId] || {}).m; if (m) cnt[m] = (cnt[m] || 0) + 1; });
    ((s.plan && s.plan.groups) || []).forEach(g => cnt[g] = (cnt[g] || 0) + 2);
    Object.entries(cnt).forEach(([g, n]) => { if (n >= 2){ const d = Math.round((t0 - parseYmd(s.date)) / 86400000); if (out[g] == null || d < out[g]) out[g] = d; } });
  });
  return out;
}
const planTitle = o => o.combo ? COMBOS[o.combo].name : o.groups.map(g => GROUPS[g].name).join(' og ');
function openPlanSetup(){
  planSetup = planSetup || planPrefs();
  const o = planSetup, rec = groupRecency();
  const ranked = Object.keys(GROUPS).filter(g => g !== 'core').sort((a, b) => (rec[b] ?? 99) - (rec[a] ?? 99));
  const suggest = Object.keys(rec).length ? ranked.slice(0, 2).filter(g => (rec[g] ?? 99) >= 2) : [];
  const lastPlan = mySessions().filter(s => s.plan).sort(byDateDesc)[0];
  const ago = d => d == null ? 'Ekki tekið nýlega' : d === 0 ? 'Í dag' : d === 1 ? 'Í gær' : `Fyrir ${d} dögum`;
  openSheet('Æfingaplan', `
    <p class="muted" style="margin-top:0">Veldu hvað þú vilt taka og markmiðið. Appið setur upp æfinguna eins og þjálfari: þyngstu æfingarnar fyrst, rétt sett og hvíld, og þyngd miðað við fyrri skipti.</p>
    ${lastPlan ? `<button class="btn block" style="margin-bottom:10px" data-act="planrepeat">${ICON.r} Endurtaka síðast: ${esc(planTitle(lastPlan.plan))} · ${GOALS[lastPlan.plan.goal] ? GOALS[lastPlan.plan.goal].name : ''}</button>` : ''}
    <div class="plh">Vöðvaflokkar <span class="tiny">Veldu einn eða tvo</span></div>
    <div class="plgrid">${Object.entries(GROUPS).map(([k, g]) => `<button class="plg" data-act="plgroup" data-v="${k}" aria-pressed="${!o.combo && o.groups.includes(k)}">
      <b>${g.name}</b><span class="tiny">${suggest.includes(k) ? '<em class="plrec">Mælt með</em> ' : ''}${ago(rec[k])}</span></button>`).join('')}</div>
    <div class="plh">Eða samsett æfing</div>
    <div class="plgrid">${Object.entries(COMBOS).map(([k, c]) => `<button class="plg" data-act="plcombo" data-v="${k}" aria-pressed="${o.combo === k}"><b>${c.name}</b><span class="tiny">${c.hint}</span></button>`).join('')}</div>
    <div class="plh">Markmið</div>
    <div class="plgoals">${Object.entries(GOALS).map(([k, g]) => `<button class="plgoal" data-act="plgoal" data-v="${k}" aria-pressed="${o.goal === k}"><b>${g.name}</b><span class="tiny">${g.short}</span></button>`).join('')}</div>
    <p class="tiny" style="margin:6px 2px 0">${esc(GOALS[o.goal].desc)}</p>
    <div class="plh">Reynsla</div>
    <div class="seg glass">${Object.entries(LEVELS).map(([k, l]) => `<button data-act="pllevel" data-v="${k}" aria-pressed="${o.level === k}">${l.name}</button>`).join('')}</div>
    <p class="tiny" style="margin:6px 2px 0">${o.level === 'beginner' ? 'Færri sett, vélar og handlóð í stað tæknilegra stangaræfinga, og meiri áhersla á tækni.' : 'Fjölliðaæfingar með stöng, meira magn og þyngri sett.'}</p>
    <div class="plh">Tími</div>
    <div class="seg glass">${[30, 45, 60].map(m => `<button data-act="plmins" data-v="${m}" aria-pressed="${o.mins === m}">${m} mín</button>`).join('')}</div>
    <button class="cta" data-act="plbuild" ${!o.combo && !o.groups.length ? 'disabled' : ''}>Setja upp æfingu</button>`);
}
function buildFromSetup(opt, keepItems){
  /* Aðalæfingar haldast eins og síðast þegar sami flokkur og markmið var tekinn, svo framvindan sjáist */
  if (!keepItems){
    const key = o => `${o.combo || (o.groups || []).slice().sort().join('+')}|${o.goal}`;
    const prev = mySessions().filter(x => x.plan && key(x.plan.combo ? { combo: x.plan.combo, goal: x.plan.goal } : x.plan) === key(opt)).sort(byDateDesc)[0];
    if (prev) keepItems = prev.exercises.filter(e => e.t).map(e => ({ exId: e.exId, role: e.t.role, slot: e.t.slot }));
  }
  const keep = {}; (keepItems || []).forEach(x => { if ((x.role === 'main' || x.role === 'main2') && x.slot) keep[x.slot] = x.exId; });
  const items = buildPlan(opt, { hist: planHist, recent: planRecent, keep });
  LS.set(PLAN_PREFS, JSON.stringify({ groups: opt.groups, combo: opt.combo, goal: opt.goal, level: opt.level, mins: opt.mins }));
  if (!okToDrop()) return;
  ui.planPreview = { opt: { ...opt }, items }; draft = null; saveDraft(); ui.tab = 'log'; closeSheet(); render(); window.scrollTo(0, 0);
}
function renderPlanPreview(){
  const P = ui.planPreview, o = P.opt, G = GOALS[o.goal], est = estMinutes(P.items);
  view.innerHTML = `<div class="plantop"><button class="xbtn" data-act="planclose" aria-label="Loka plani">${ICON.x}</button><span class="tiny">Æfingaplan</span></div>
    <h1 style="margin:2px 0 4px">${esc(planTitle(o))}</h1>
    <div class="plmeta"><span class="pill">${G.name}</span><span class="pill">${LEVELS[o.level].name}</span><span class="pill">${P.items.length} æfingar</span><span class="pill">~${est} mín</span>
      <button class="linkbtn" data-act="planopen">Breyta vali</button></div>
    <div class="coachnote glass">${ICON.r}<span><b>Frá þjálfaranum.</b> Hitaðu upp í 5–10 mín og taktu 2–3 létt upphitunarsett á fyrstu æfingunni. Í hverju setti: ${LEVELS[o.level].rir}. Tækni gengur fyrir þyngd.</span></div>
    <ol class="plist">${P.items.map((x, i) => `<li class="pitem glass">
      <div class="pnum">${i + 1}</div>
      <div class="pbody"><div class="ptop"><b>${esc(x.name)}</b><span class="tiny">${ROLE_NAME[x.role] || ''} · ${esc(GROUPS[(EXMETA[x.exId] || {}).m] ? GROUPS[EXMETA[x.exId].m].name : '')}</span></div>
        <div class="prx"><span><b>${x.sets} × ${x.lo}–${x.hi}</b> endurtekningar</span><span>Hvíld ${restTxt(x.rest)}</span>
          <span>${x.kg != null ? (x.kg > 0 || (x.kg < 0 && exKind(x) === 'bw') ? `<b>${exKind(x) === 'bw' ? addTxt(x.kg) : `${nf(x.kg, 2)} kg`}</b>${x.trend ? ` <em class="up">${x.trend}</em>` : ''}` : 'Líkamsþyngd') : '<b>Ný æfing</b>'}</span></div>
        ${x.note ? `<div class="tiny pnote">${esc(x.note)}</div>` : ''}
        ${i === 0 && o.goal === 'strength' && x.kg && exKind(x) === 'reps' ? `<div class="tiny pnote">Upphitun: ${nf(Math.round(x.kg * 0.5 / 2.5) * 2.5, 1)} kg × 8, ${nf(Math.round(x.kg * 0.7 / 2.5) * 2.5, 1)} kg × 4, ${nf(Math.round(x.kg * 0.85 / 2.5) * 2.5, 1)} kg × 2</div>` : ''}</div>
      <div class="pacts"><button class="btn ghost" data-act="planswap" data-i="${i}" aria-label="Skipta út ${esc(x.name)}">Skipta</button>
        <button class="xbtn" data-act="planrm" data-i="${i}" aria-label="Fjarlægja ${esc(x.name)}">${ICON.x}</button></div></li>`).join('')}</ol>
    <div class="plbtns"><button class="btn" data-act="planadd">+ Bæta við æfingu</button><button class="btn" data-act="planshuffle">Nýjar aukaæfingar</button></div>
    <button class="cta" data-act="planstart" ${P.items.length ? '' : 'disabled'}>Byrja æfingu</button>
    <p class="tiny" style="text-align:center">Aðalæfingarnar haldast eins milli skipta svo þú sjáir framfarir. Þegar þú nærð efri mörkum í öllum settum hækkar þyngdin næst.</p>`;
}
function openPlanSwap(i){
  const P = ui.planPreview, x = P.items[i], have = new Set(P.items.map(y => y.exId)), alts = alternatives(x).filter(id => !have.has(id));
  openSheet(`Skipta út: ${x.name}`, `<p class="muted" style="margin-top:0">Æfingar fyrir sama vöðvahóp. Efst eru þær sem passa best í þetta hólf.</p>
    <ul class="pick">${alts.map(id => { const m = EXMETA[id], d = planRecent(id);
      return `<li><button data-act="planpick" data-i="${i}" data-id="${esc(id)}"><span><b>${esc(m.name)}</b><span class="tiny">${m.kind === 'c' ? 'Fjölliða' : 'Einangrun'} · ${{ bar: 'Stöng', db: 'Handlóð', kb: 'Ketilbjalla', mach: 'Vél', cable: 'Kapall', bw: 'Eigin þyngd' }[m.eq]}${m.lvl === 3 ? ' · Tæknileg' : ''}${d != null ? ` · Síðast fyrir ${d} d.` : ''}</span></span>${ICON.r}</button></li>`; }).join('')}</ul>`);
}
function planReplace(i, id){
  const P = ui.planPreview, x = P.items[i], rx = rxFor(P.opt.goal, x.role, P.opt.level); if (P.items.some((y, j) => j !== i && y.exId === id)) return closeSheet();
  P.items[i] = { ...x, exId: id, name: EXMETA[id].name, ...prescribe(id, rx, planHist(id)), alts: [x.exId, ...x.alts.filter(a => a !== id)] };
  closeSheet(); render();
}
function openPlanAdd(){
  const P = ui.planPreview, have = new Set(P.items.map(x => x.exId));
  const byG = Object.keys(GROUPS).map(g => [g, Object.keys(EXMETA).filter(id => EXMETA[id].m === g && !have.has(id))]);
  openSheet('Bæta við æfingu', `<input class="in" id="paq" placeholder="Leita á íslensku eða ensku" autocomplete="off" enterkeyhint="search" aria-label="Leita að æfingu"><div class="flist" id="palist">` + byG.map(([g, ids]) => ids.length ? `<div class="grp">${GROUPS[g].name}</div><ul class="pick">${ids.map(id => { const lib = allEx().find(e => e.id === id) || {};
    return `<li data-s="${esc(fold(EXMETA[id].name + ' ' + (lib.alias || '')))}"><button data-act="planaddpick" data-id="${esc(id)}"><span><b>${esc(EXMETA[id].name)}</b></span>${ICON.r}</button></li>`; }).join('')}</ul>` : '').join('') + '<p class="tiny" id="panone" style="margin-top:16px" hidden>Engin æfing fannst.</p></div>', { find: true });
  const q = $('#paq'); if (q) q.addEventListener('input', () => {
    const t = fold(q.value.trim()); document.querySelectorAll('#palist li[data-s]').forEach(li => { li.hidden = !!t && !li.dataset.s.includes(t); });
    let any = false; document.querySelectorAll('#palist .pick').forEach(ul => { const on = !!ul.querySelector('li:not([hidden])'); any = any || on; ul.hidden = !on; ul.previousElementSibling.hidden = !on; });
    $('#panone').hidden = any; $('#palist').scrollTop = 0; });
}
function startPlan(){
  const P = ui.planPreview; if (!P) return;
  startDraft('lift');
  draft.plan = { groups: P.opt.combo ? COMBOS[P.opt.combo].groups : P.opt.groups, combo: P.opt.combo || null, goal: P.opt.goal, level: P.opt.level, mins: P.opt.mins, name: planTitle(P.opt) };
  draft.exercises = P.items.map(x => ({ exId: x.exId, name: x.name, sets: [], t: { sets: x.sets, lo: x.lo, hi: x.hi, rest: x.rest, kg: x.kg, reps: x.reps, note: x.note, trend: x.trend, role: x.role, slot: x.slot },
    cur: exKind(x) === 'bw' ? { ...(x.kg == null ? suggestion({ exId: x.exId, name: x.name, sets: [] }) : { kg: x.kg ? fmtIn(Math.abs(x.kg)) : '', mode: x.kg > 0 ? 'plus' : x.kg < 0 ? 'assist' : 'body' }), reps: String(x.reps) } : { kg: x.kg != null ? fmtIn(x.kg) : '', reps: String(x.reps) } }));
  draft.cur = 0; ui.planPreview = null; saveDraft(); closeSheet();
  bump('totals', { plans: { [P.opt.combo || P.opt.groups.join('+')]: 1 }, planGoal: { [P.opt.goal]: 1 }, planLevel: { [P.opt.level]: 1 } });
  render(); window.scrollTo(0, 0);
}
function planTargetBox(ex){
  const t = ex.t; if (!t) return '';
  const wn = ex.sets.filter(st => st.type !== 'warm').length, done = wn >= t.sets;
  return `<div class="ptarget glass ${done ? 'done' : ''}"><div><span class="tiny">Markmið</span><b>${t.sets} × ${t.lo}–${t.hi}</b></div>
    ${t.rest ? `<div><span class="tiny">Hvíld</span><b>${restTxt(t.rest)}</b></div>` : ''}
    <div><span class="tiny">Tillaga</span><b>${exKind(ex) === 'bw' ? addTxt(t.kg || 0) : t.kg ? `${nf(t.kg, 2)} kg` : t.kg === 0 ? 'Eigin þyngd' : 'Finndu þyngd'}</b>${t.trend ? `<em class="up">${t.trend}</em>` : ''}</div>
    <div class="pset">${done ? `${ICON.r} Öll ${t.sets} sett búin` : `Sett ${Math.min(wn + 1, t.sets)} af ${t.sets}`}</div></div>`;
}

/* ================= Vöðvar vikunnar ================= */
const MUSCLE_ORDER = ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core'];
const LIB_G_MUSCLE = { 'Brjóst': 'chest', 'Bak': 'back', 'Fætur': 'legs', 'Rass og mjaðmir': 'glutes', 'Axlir': 'shoulders', 'Hendur': 'arms', 'Kviður': 'core' };
const muscleOf = id => (EXMETA[id] || {}).m || LIB_G_MUSCLE[(allEx().find(e => e.id === id) || {}).g] || null;
function weekMuscleSets(days, pid){
  const sets = Object.fromEntries(MUSCLE_ORDER.map(m => [m, 0]));
  state.sessions.filter(s => s.profileId === pid && s.date >= days[0] && s.date <= days[6])
    .forEach(s => (s.exercises || []).forEach(e => { const m = muscleOf(e.exId); if (m) sets[m] += (e.sets || []).filter(st => st.type !== 'warm').length; }));
  return sets;
}
/* ---------- Leiðbeiningar með hreyfimynd (ⓘ við æfingu) ----------
   Stutt myndband sem endurtekur sig (búið til úr GIF frá Aroni, sjá img/aefingar/) og lykilatriði tækninnar.
   Myndböndin eru aðeins sótt þegar glugginn opnast og fara ekki í afrit service workersins. */
const GUIDE_DIR = 'img/aefingar/';
const EX_GUIDE = {
  [libId('Hnébeygja')]: { v: 'hnebeygja', muscles: 'Framanverð læri, rass, aftanlæri og bolurinn sem heldur við', cues: [
    'Stöngin hvílir á efri hluta baksins, ekki á hálsinum. Fætur í um axlabreidd og tærnar vísa aðeins út.',
    'Andaðu djúpt og spenntu kviðinn áður en þú ferð niður. Haltu brjóstinu uppi.',
    'Sestu aftur og niður. Hnén fylgja tánum og hælarnir haldast í gólfinu.',
    'Farðu eins djúpt og þú getur með beint bak, helst þar til lærin eru lárétt. Ýttu þér svo upp í gegnum allan fótinn.'] },
  [libId('Réttstöðulyfta')]: { v: 'rettstodulyfta', muscles: 'Rass, aftanlæri, mjóbak og efra bak, auk gripsins', cues: [
    'Stöngin yfir miðjum fæti og fætur í mjaðmabreidd. Gríptu rétt utan við sköflungana.',
    'Beint bak og brjóstið upp. Spenntu bakið með því að „draga axlirnar niður í vasana“ áður en þú lyftir.',
    'Ýttu gólfinu frá þér með fótunum og haltu stönginni þétt við líkamann alla leið upp.',
    'Réttu úr mjöðmunum efst án þess að halla þér aftur. Láttu stöngina síga sömu leið niður, mjaðmirnar fyrst aftur.'] }
};
const guideBtn = id => EX_GUIDE[id] ? `<button class="exinfo" data-act="exguide" data-id="${esc(id)}" aria-label="Leiðbeiningar: sjá æfinguna">i</button>` : '';
function openExGuide(id){
  const G = EX_GUIDE[id]; if (!G) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  openSheet(exName(id), `<div class="exg">
    <video class="exg-v" src="${GUIDE_DIR}${G.v}.mp4" poster="${GUIDE_DIR}${G.v}.jpg" ${still ? 'controls' : 'autoplay'} loop muted playsinline preload="auto" aria-label="Hreyfimynd: ${esc(exName(id))}"></video>
    <p class="tiny exg-m"><b>Vöðvar:</b> ${esc(G.muscles)}</p>
    <ol class="exg-c">${G.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ol>
    <p class="tiny exg-n">Byrjaðu létt og náðu tækninni áður en þú þyngir. Leitaðu ráða hjá þjálfara ef þú finnur til.</p>
  </div>`);
  const v = document.querySelector('.exg-v'); if (v && !still) v.play().catch(() => {});
}
/* ---------- Vöðvakort (3.13) ----------
   Mynd af vöðvum líkamans, framan og aftan, teiknuð í Blender úr Z-Anatomy (CC BY-SA 4.0, sjá dev/vodvakort/).
   img/vodvakort.png er ógegnsæ og geymir í hverjum punkti: R = skygging, G = vöðvahópur × 32, B = gegnsæi.
   Appið litar hvern hóp eftir „hita“: kaldur blár (óæft í 7+ daga) → fjólublár (hvíld, 3–6 dagar) →
   appelsínugulur (æft síðustu 48 klst., lítið) → rauður (æft síðustu 48 klst., mikið). Litaðar myndir eru geymdar eftir lykli. */
const MMAP_SRC = 'img/vodvakort.png';
const MMAP_SRC_F = 'img/vodvakort-kona.png';   /* kvenlíkami: sömu vöðvar, hlutföllum breytt í Blender (render.py … kona) */
const mmapFemale = pid => !!(me && pid === me.uid && about && about.sex === 'female');
const MMAP_CODE = [null, 'chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core'];
const HEAT_STOPS = [[0, '#0A3F7E'], [0.25, '#1F8FD6'], [0.26, '#1B8A9E'], [0.5, '#7B3FE4'], [0.51, '#E8B53A'], [0.75, '#FFA000'], [0.76, '#FF5722'], [1, '#D50000']];
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function heatRgb(t){
  t = Math.max(0, Math.min(1, t));
  for (let i = 1; i < HEAT_STOPS.length; i++){ const [b, cb] = HEAT_STOPS[i], [a, ca] = HEAT_STOPS[i - 1];
    if (t <= b){ const u = b > a ? (t - a) / (b - a) : 0; return mixRgb(hexRgb(ca), hexRgb(cb), u); } }
  return hexRgb('#D50000');
}
/* Hiti hvers vöðvahóps miðað við dag `ref`: dagar frá síðustu æfingu ráða bilinu, fjöldi setta staðsetningu innan þess */
function muscleHeat(pid, ref){
  const R = parseYmd(ref), last = {}, s3 = {}, s7 = {};
  state.sessions.filter(s => s.profileId === pid && s.date <= ref && s.date >= ymd(addDays(R, -21))).forEach(s => (s.exercises || []).forEach(e => {
    const m = muscleOf(e.exId), n = (e.sets || []).filter(st => st.type !== 'warm').length; if (!m || !n) return;
    const d = Math.round((R - parseYmd(s.date)) / 864e5);
    if (last[m] == null || d < last[m]) last[m] = d;
    if (d <= 2) s3[m] = (s3[m] || 0) + n;
    if (d <= 6) s7[m] = (s7[m] || 0) + n;
  }));
  return Object.fromEntries(MUSCLE_ORDER.map(m => {
    const d = last[m];
    if (d == null) return [m, 0];
    if (d <= 2) return [m, (s3[m] || 0) >= 4 ? 0.76 + 0.24 * Math.min(1, (s3[m] - 4) / 8) : 0.51 + 0.24 * Math.min(1, (s3[m] || 0) / 4)];
    if (d <= 6) return [m, 0.26 + 0.24 * Math.min(1, (s7[m] || 0) / 12)];
    return [m, 0.25 * Math.max(0, 1 - (d - 7) / 14)];
  }));
}
const mmapBase = {}, mmapLoad = {};
const mmapCache = new Map();
function mmapPixels(src){
  if (mmapBase[src]) return Promise.resolve(mmapBase[src]);
  return mmapLoad[src] = mmapLoad[src] || new Promise((ok, no) => {
    const img = new Image(); img.decoding = 'async';
    img.onload = () => { try { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); ok(mmapBase[src] = g.getImageData(0, 0, c.width, c.height)); } catch(e){ no(e); } };
    img.onerror = no; img.src = src;
  }).catch(e => { mmapLoad[src] = null; throw e; });
}
async function paintMuscleMap(key, heat, female){
  if (mmapCache.has(key)) return mmapCache.get(key);
  const base = await mmapPixels(female ? MMAP_SRC_F : MMAP_SRC), { width: w, height: h, data: src } = base;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), out = g.createImageData(w, h), o = out.data;
  const cols = MMAP_CODE.map(m => m ? heatRgb(heat[m] || 0) : heatRgb(0.12));
  for (let i = 0; i < src.length; i += 4){
    const a = src[i + 2]; if (!a) continue;
    const s = src[i] / 255, col = cols[Math.min(7, Math.round(src[i + 1] / 32))];
    const k = 0.18 + 1.1 * s, spec = Math.max(0, s - 0.78) * 1.6;
    for (let j = 0; j < 3; j++){ const v = col[j] * k; o[i + j] = Math.min(255, v + (255 - Math.min(255, v)) * spec); }
    o[i + 3] = a;
  }
  g.putImageData(out, 0, 0);
  const url = await new Promise(r => c.toBlob(b => r(b ? URL.createObjectURL(b) : c.toDataURL()), 'image/png'));
  if (mmapCache.size > 12){ const [k0, u0] = mmapCache.entries().next().value; mmapCache.delete(k0); if (u0.startsWith('blob:')) URL.revokeObjectURL(u0); }
  mmapCache.set(key, url); return url;
}
const HEAT_LBL = t => t >= 0.76 ? 'heitt, æft síðustu 48 klst.' : t >= 0.51 ? 'æft síðustu 48 klst.' : t >= 0.26 ? 'í hvíld, æft fyrir 3–6 dögum' : 'kalt, óæft í viku eða lengur';
function muscleMap(days, pid){
  const ref = days[6] < today() ? days[6] : today(), heat = muscleHeat(pid, ref);
  const fem = mmapFemale(pid), key = (fem ? 'f' : 'm') + MUSCLE_ORDER.map(m => Math.round(heat[m] * 40)).join('.');
  const alt = 'Vöðvakort: ' + MUSCLE_ORDER.map(m => `${GROUPS[m].name} ${HEAT_LBL(heat[m])}`).join('; ');
  const cached = mmapCache.get(key);
  if (!cached) paintMuscleMap(key, heat, fem).then(url => document.querySelectorAll(`img[data-mkey="${key}"]`).forEach(im => { im.src = url; im.classList.add('on'); })).catch(e => console.warn('vöðvakort', e));
  return `<figure class="mfig"><img class="mmap${cached ? ' on' : ''}" data-mkey="${key}" ${cached ? `src="${cached}"` : ''} width="560" height="642" alt="${esc(alt)}">
    <figcaption class="mleg" aria-hidden="true"><span class="mleg-bar"></span><span class="mleg-l"><span>Kalt</span><span>Hvíld</span><span>Heitt</span></span></figcaption></figure>`;
}
function musclesCard(days){
  const sets = weekMuscleSets(days, state.active), total = Object.values(sets).reduce((a, b) => a + b, 0);
  if (!total) return `<section class="glass mcard"><div class="mhead"><b>Vöðvar vikunnar</b></div>
    <p class="muted" style="margin:4px 0 10px">Engar lyftingar skráðar í vikunni ennþá.</p>
    ${state.active === me.uid ? `<button class="btn block" data-act="planopen">Setja upp æfingu</button>` : ''}</section>`;
  const tips = [];
  if (sets.chest >= 6 && sets.back < sets.chest * 0.6) tips.push('Bakið fær mun minna en brjóstið. Bættu við róðri eða niðurtogi til að halda jafnvægi í öxlum og líkamsstöðu.');
  if (sets.legs + sets.glutes === 0 && total >= 10) tips.push('Engar fótaæfingar í vikunni. Fætur og rass eru stærstu vöðvar líkamans.');
  if (Object.values(sets).some(v => v > 22)) tips.push('Yfir 20 sett á viku á einn vöðvahóp skila litlu meiru. Dreifðu frekar álaginu.');
  return `<section class="glass mcard"><div class="mhead"><b>Vöðvar vikunnar</b><span class="tiny">${total} sett · ráðlagt 10–20 sett á viku á hvern vöðvahóp</span></div>
    <div class="mbody">${muscleMap(days, state.active)}
      <ul class="mlist">${MUSCLE_ORDER.filter(m => m !== 'core' || sets.core).map(m => { const v = sets[m], st = !v ? '' : v < 10 ? 'low' : v <= 20 ? 'ok' : 'high';
        return `<li><span>${GROUPS[m].name}</span><span class="mbar"><i style="width:${Math.min(100, v / 20 * 100)}%"></i><em></em></span><b class="${st}">${v}</b></li>`; }).join('')}</ul></div>
    ${tips.length ? `<p class="mtip">${esc(tips[0])}</p>` : ''}</section>`;
}

/* ================= Vikusamantekt og Árið þitt ================= */
function periodData(from, to){
  const ss = mySessions().filter(s => s.date >= from && s.date <= to);
  const mins = Math.round(ss.reduce((a, s) => a + minsOf(s), 0)), km = ss.reduce((a, s) => a + kmOf(s), 0), vol = ss.reduce((a, s) => a + sessionVolume(s), 0);
  const byType = {}; ss.forEach(s => { const k = TYPES[s.type] ? s.type : 'other'; byType[k] = (byType[k] || 0) + 1; });
  const types = Object.entries(byType).sort((a, b) => b[1] - a[1]);
  const pbs = ss.reduce((a, s) => a + ((s.prs || []).length || (s.pb ? 1 : 0)), 0);   /* CrossFit-æfing með metum hefur líka pb: 'cf', ekki telja hana tvisvar */
  const days = new Set(ss.map(s => s.date)).size;
  const pools = {}; ss.forEach(s => { if (s.pool) pools[s.pool] = (pools[s.pool] || 0) + 1; });
  const topPool = Object.entries(pools).sort((a, b) => b[1] - a[1])[0];
  const elev = ss.reduce((a, s) => a + (s.elevation || 0), 0);
  return { ss, n: ss.length, mins, km, vol, types, pbs, days, topPool, elev };
}
function weekStreak(){
  let n = 0, w = weekStart(new Date());
  const has = d => mySessions().some(s => s.date >= ymd(d) && s.date <= ymd(addDays(d, 6)));
  if (!has(w)) w = addDays(w, -7);   /* vikan sem er í gangi telur ekki gegn þér */
  while (has(w) && n < 520){ n++; w = addDays(w, -7); }
  return n;
}
function summaryWeek(){
  const now = new Date(), dow = now.getDay();
  if (dow !== 0 && dow !== 1) return null;   /* sunnudagur: vikan sem er að klárast; mánudagur: síðasta vika */
  const ws = addDays(weekStart(now), dow === 1 ? -7 : 0);
  return { from: ymd(ws), to: ymd(addDays(ws, 6)), prevFrom: ymd(addDays(ws, -7)), prevTo: ymd(addDays(ws, -1)), last: dow === 1 };
}
function summaryCard(){
  if (state.active !== me.uid) return '';
  const w = summaryWeek(); if (!w) return '';
  const d = periodData(w.from, w.to); if (!d.n) return '';
  return `<button class="glass sumcard" data-act="sumopen"><span class="sumic" aria-hidden="true">${TROPHY}</span>
    <span><b>${w.last ? 'Síðasta vika' : 'Vikan þín'} í hnotskurn</b><span class="tiny">${d.n} ${d.n === 1 ? 'æfing' : 'æfingar'} · ${nf(d.mins)} mín${d.km ? ` · ${nf(d.km, 1)} km` : ''}${d.pbs ? ` · ${d.pbs} met` : ''}</span></span>
    <span class="tiny sumgo">Skoða og deila ${ICON.r}</span></button>`;
}
function openSummary(){
  const w = summaryWeek() || (() => { const ws = addDays(weekStart(new Date()), -7); return { from: ymd(ws), to: ymd(addDays(ws, 6)), prevFrom: ymd(addDays(ws, -7)), prevTo: ymd(addDays(ws, -1)), last: true }; })();
  const d = periodData(w.from, w.to), p = periodData(w.prevFrom, w.prevTo), streak = weekStreak();
  const diff = p.mins ? Math.round((d.mins - p.mins) / p.mins * 100) : null;
  ui.share = { kind: 'week', title: w.last ? 'Síðasta vika' : 'Vikan mín', sub: `${fmtDate(w.from)} – ${fmtDate(w.to)}`, from: w.from, to: w.to, d, streak };
  openSheet(w.last ? 'Síðasta vika í hnotskurn' : 'Vikan þín í hnotskurn', `<p class="tiny" style="margin-top:0">${fmtDate(w.from)} – ${fmtDate(w.to)}</p>
    <div class="kv">
      <div class="glass"><div class="v">${d.n}</div><div class="l">Æfingar</div><div class="tiny">${d.days} ${d.days === 1 ? 'dagur' : 'dagar'} með hreyfingu</div></div>
      <div class="glass"><div class="v">${nf(d.mins)}</div><div class="l">Mínútur</div><div class="tiny">${diff == null ? '' : `${diff >= 0 ? '+' : ''}${diff}% frá vikunni á undan`}</div></div>
      ${d.km ? `<div class="glass"><div class="v">${nf(d.km, 1)}</div><div class="l">Kílómetrar</div></div>` : ''}
      ${d.vol ? `<div class="glass"><div class="v">${d.vol >= 10000 ? nf(d.vol / 1000, 1) + ' t' : nf(d.vol) + ' kg'}</div><div class="l">Lyft samtals</div></div>` : ''}
      <div class="glass"><div class="v">${streak}</div><div class="l">${streak === 1 ? 'Vika' : 'Vikur'} í röð</div><div class="tiny">með æfingu</div></div>
      ${d.pbs ? `<div class="glass"><div class="v">${d.pbs}</div><div class="l">Met</div></div>` : ''}
    </div>
    ${d.types.length ? `<h2>Íþróttirnar</h2>${barsList(d.types)}` : ''}
    ${sharePicker()}<button class="cta" data-act="sharecard">Deila sem mynd</button>
    <p class="tiny" style="text-align:center">Myndin passar fyrir Instagram Story og aðra miðla.</p>`);
  paintSharePicks();
}
const barsList = types => { const max = types[0][1]; return `<ul class="sumbars">${types.slice(0, 5).map(([k, n]) => `<li><span>${TYPES[k].name}</span><span class="mbar"><i style="width:${n / max * 100}%;background:${tc(k)}"></i></span><b>${n}</b></li>`).join('')}</ul>`; };
function openYear(year){
  const Y = yearStats(year || new Date().getFullYear()), { y, d, months, bestM, capM } = Y;
  if (!d.n) return toast(`Engar æfingar skráðar ${y}`);
  ui.share = Y.S;
  openSheet(`Árið þitt ${y}`, `<button class="glass yrplay" data-act="yrplay" data-y="${y}"><span class="yrplay-ic" aria-hidden="true">▶</span><span><b>Spila uppgjör ársins</b><span class="tiny">Árið þitt í nokkrum skjám</span></span>${ICON.r}</button>
    <div class="kv">
      <div class="glass"><div class="v">${d.n}</div><div class="l">Æfingar</div></div>
      <div class="glass"><div class="v">${nf(d.mins / 60, 0)}</div><div class="l">Klukkustundir</div></div>
      ${d.km ? `<div class="glass"><div class="v">${nf(d.km, 0)}</div><div class="l">Kílómetrar</div><div class="tiny">${d.km >= 1322 ? 'Lengra en hringvegurinn!' : `${Math.round(d.km / 1322 * 100)}% af hringveginum`}</div></div>` : ''}
      ${d.vol ? `<div class="glass"><div class="v">${nf(d.vol / 1000, 0)} t</div><div class="l">Lyft samtals</div></div>` : ''}
      <div class="glass"><div class="v">${capM}</div><div class="l">Besti mánuðurinn</div><div class="tiny">${months[bestM]} æfingar</div></div>
      ${d.topPool ? `<div class="glass"><div class="v" style="font-size:18px">${esc(d.topPool[0])}</div><div class="l">Uppáhaldslaugin</div><div class="tiny">${d.topPool[1]} ferðir</div></div>` : ''}
      ${d.elev ? `<div class="glass"><div class="v">${nf(d.elev)} m</div><div class="l">Hækkun</div><div class="tiny">${(d.elev / 2110).toFixed(1).replace('.', ',')} × Hvannadalshnúkur</div></div>` : ''}
      ${d.pbs ? `<div class="glass"><div class="v">${d.pbs}</div><div class="l">Met slegin</div></div>` : ''}
    </div>
    <h2>Mánuðirnir</h2><div class="ymonths">${months.map((n, i) => `<span><i style="height:${Math.max(3, n / Math.max(1, ...months) * 60)}px"></i><small>${MON[i].slice(0, 3)}</small></span>`).join('')}</div>
    <h2>Íþróttirnar</h2>${barsList(d.types)}
    ${sharePicker()}<button class="cta" data-act="sharecard">Deila sem mynd</button>`);
  paintSharePicks();
}
/* ---------- Uppgjör ársins (3.13) ----------
   Röð af skjám á fullum skjá, í anda „story“: notandinn ýtir hægra megin til að halda áfram og vinstra megin til að fara til baka
   (eða örvatakkar, Esc lokar). Birtist sjálfkrafa einu sinni 24.–31. desember hjá þeim sem hafa skráð minnst YR_MIN æfingar
   á árinu; séð ár vistast í stillingum (yearSeen) svo það komi ekki aftur á öðru tæki. Hægt að spila hvenær sem er úr „Árið þitt“.
   Með „minnka hreyfingu“ birtast sömu skjáir án hreyfinga og talna sem telja upp. */
const YR_MIN = 5;
const DAYSDAT = ['sunnudögum', 'mánudögum', 'þriðjudögum', 'miðvikudögum', 'fimmtudögum', 'föstudögum', 'laugardögum'];
/* Árið sem „Árið þitt“ sýnir: í janúar, og þar til YR_MIN æfingar eru komnar á nýju ári, er það árið sem leið (ef eitthvað var skráð þá) */
function yrShown(now = new Date()){
  const y = now.getFullYear(), n = k => periodData(`${k}-01-01`, `${k}-12-31`).n;
  return (now.getMonth() === 0 || n(y) < YR_MIN) && n(y - 1) >= YR_MIN ? y - 1 : y;
}
/* Mánudagsvikur sem árið snertir fram að deginum í dag. 2026 snertir 53, svo fast „52“ gaf „53 af 52 vikum“ */
function yrWeeks(y){ const end = ymd(new Date(y, 11, 31)), to = today() < end ? today() : end;
  return Math.max(1, Math.round((weekStart(parseYmd(to)) - weekStart(new Date(y, 0, 1))) / 6048e5) + 1); }
const yrWindow = (now = new Date()) => now.getMonth() === 11 && now.getDate() >= 24;
/* Lítill hnappur efst á forsíðunni á sama tíma (24.–31. desember), líka eftir að uppgjörið hefur birst sjálfkrafa */
function yearChip(now){
  const y = now.getFullYear();
  if (!yrWindow(now) || !me || state.active !== me.uid || periodData(`${y}-01-01`, `${y}-12-31`).n < YR_MIN) return '';
  return `<button class="chip yrchip" data-act="yrplay" data-y="${y}" aria-label="Spila uppgjör ársins"><span aria-hidden="true">▶</span>Árið þitt ${y}</button>`;
}
function maybeShowYear(){
  if (gate !== 'app' || !me || state.active !== me.uid) return;
  const now = new Date(), y = now.getFullYear();
  if (!yrWindow(now) || settings.yearSeen === String(y)) return;
  if (sheetOpen() || document.querySelector('.celebrate, .yr')) return setTimeout(maybeShowYear, 4000);
  if (periodData(`${y}-01-01`, `${y}-12-31`).n < YR_MIN) return;
  setSettingQuiet('yearSeen', String(y));
  openYearReview(y);
}
function yearStats(y){
  const from = `${y}-01-01`, to = `${y}-12-31`, d = periodData(from, to);
  const months = Array(12).fill(0); d.ss.forEach(s => months[+s.date.slice(5, 7) - 1]++);
  const bestM = months.indexOf(Math.max(...months));
  const capM = MONFULL[bestM].charAt(0).toUpperCase() + MONFULL[bestM].slice(1);
  const wk = [...new Set(d.ss.map(s => ymd(weekStart(parseYmd(s.date)))))].sort();
  let run = 0, bestRun = 0, prev = null;
  wk.forEach(w => { run = prev && ymd(addDays(parseYmd(prev), 7)) === w ? run + 1 : 1; bestRun = Math.max(bestRun, run); prev = w; });
  const now = new Date(), totWeeks = yrWeeks(y);
  const dow = Array(7).fill(0); new Set(d.ss.map(s => s.date)).forEach(ds => dow[parseYmd(ds).getDay()]++);
  const bestD = dow.indexOf(Math.max(...dow));
  const S = { kind: 'year', title: `Árið mitt ${y}`, sub: y < now.getFullYear() ? 'janúar – desember' : `1. jan. – ${fmtDate(today())}`, from, to, d, best: capM, streak: y < now.getFullYear() ? 0 : weekStreak() };
  return { y, d, months, bestM, capM, weeks: wk.length, totWeeks, bestRun, dow, bestD, S };
}
/* Mínúturnar settar í samhengi */
function yrTimeCmp(mins){
  if (mins >= 1440){ const v = mins / 1440; return `Það jafngildir ${nf(v, v < 10 ? 1 : 0)} ${v >= 0.95 && v < 1.05 ? 'sólarhring' : 'sólarhringum'} á hreyfingu.`; }
  const m = Math.round(mins / 120); return m >= 1 ? `Jafn langt og ${nf(m)} ${plural(m, 'bíómynd', 'bíómyndir')} í röð.` : '';
}
function yrSlides(Y){
  const { d, S, y } = Y, top = d.types.length ? d.types[0][0] : 'other', hours = d.mins / 60;
  const cnt = (v, dec = 0, suf = '') => `<b class="yr-big" data-count="${v}" data-dec="${dec}" data-suf="${esc(suf)}">${nf(v, dec)}${esc(suf)}</b>`;
  const out = [];
  out.push({ type: top, cls: 'yr-intro', html: `<p class="yr-k">Uppgjör ársins</p><h2 class="yr-h">Árið þitt<br>${y}</h2>
    <p class="yr-p">Þú æfðir ${d.n} ${plural(d.n, 'sinni', 'sinnum')} á ${d.days} ${plural(d.days, 'degi', 'dögum')}. Kíkjum á hvernig árið var.</p>
    <p class="yr-hint" aria-hidden="true">Ýttu til að halda áfram ›</p>` });
  const H = shareHero(S);
  out.push({ type: top, html: `<p class="yr-k">Tíminn</p>${cnt(Math.round(hours), 0)}<p class="yr-l">${plural(Math.round(hours), 'klukkustund', 'klukkustundir')} á hreyfingu</p>
    <p class="yr-p">${yrTimeCmp(d.mins)}</p>
    ${H.key !== 'mins' ? `<div class="yr-sub"><b>${esc(H.val)}</b><span>${esc(H.cap)}</span></div>` : ''}` });
  const max = d.types[0] ? d.types[0][1] : 1;
  out.push({ type: top, html: `<p class="yr-k">Uppáhaldsíþróttin</p><div class="yr-ic">${sportIcon(top, 44)}</div>
    <h2 class="yr-h">${esc((TYPES[top] || TYPES.other).name)}</h2><p class="yr-p">${d.types[0][1]} af ${d.n} ${plural(d.n, 'æfingu', 'æfingum')} ársins.</p>
    ${d.types.length > 1 ? `<ul class="yr-bars">${d.types.slice(0, 5).map(([k, n], i) => `<li style="--d:${i}"><span>${esc(TYPES[k].name)}</span><span class="yr-bar"><i style="width:${n / max * 100}%;background:${tc(k)}"></i></span><b>${n}</b></li>`).join('')}</ul>` : ''}` });
  const mmax = Math.max(1, ...Y.months);
  out.push({ type: domType(d.ss.filter(s => +s.date.slice(5, 7) === Y.bestM + 1)) || top, html: `<p class="yr-k">Besti mánuðurinn</p><h2 class="yr-h">${esc(Y.capM)}</h2>
    <p class="yr-p">${Y.months[Y.bestM]} ${plural(Y.months[Y.bestM], 'æfing', 'æfingar')}, fleiri en í nokkrum öðrum mánuði.</p>
    <div class="yr-months" aria-hidden="true">${Y.months.map((n, i) => `<span class="${i === Y.bestM ? 'on' : ''}" style="--d:${i}"><i style="height:${Math.max(4, n / mmax * 100)}%"></i><small>${'JFMAMJJÁSOND'[i]}</small></span>`).join('')}</div>` });
  const hl = shareHighlight(S);
  if (hl){
    const recs = hl.tag === 'NÝTT MET' ? hl.more + 1 : 0;
    out.push({ type: top, html: `<p class="yr-k">${recs ? 'Met ársins' : 'Lengsta æfing ársins'}</p><div class="yr-ic yr-tro">${TROPHY}</div>
      <p class="yr-l">${esc(hl.title)}</p><b class="yr-big yr-mid">${esc(hl.val)}</b><p class="yr-p">${esc(hl.sub)}</p>
      ${recs > 1 ? `<div class="yr-sub"><b>${recs}</b><span>met slegin á árinu</span></div>` : ''}` });
  }
  out.push({ type: top, html: `<p class="yr-k">Seiglan</p>${cnt(Y.bestRun)}<p class="yr-l">${plural(Y.bestRun, 'vika', 'vikur')} í röð með æfingu</p>
    <p class="yr-p">Þú æfðir í ${Y.weeks} af ${Y.totWeeks} vikum ársins.</p>
    <div class="yr-sub"><b>${esc(DAYSFULL[Y.bestD])}</b><span>uppáhaldsdagurinn þinn, æft á ${Y.dow[Y.bestD]} ${DAYSDAT[Y.bestD]}</span></div>
    ${d.topPool ? `<div class="yr-sub"><b>${esc(d.topPool[0])}</b><span>uppáhaldslaugin: ${d.topPool[1]} ${plural(d.topPool[1], 'ferð', 'ferðir')}</span></div>` : ''}` });
  out.push({ type: top, cls: 'yr-end', html: `<p class="yr-k">Takk fyrir árið</p><h2 class="yr-h">Deildu árinu þínu</h2>
    ${sharePicker()}<button class="cta" data-act="sharecard">Deila sem mynd</button>
    <button class="btn block yr-close2" data-yr="x">Loka</button>` });
  return out;
}
let yrState = null;
function openYearReview(year){
  const Y = yearStats(year || new Date().getFullYear());
  if (!Y.d.n) return toast(`Engar æfingar skráðar ${Y.y}`);
  closeSheet(); closeYearReview();
  ui.share = Y.S;
  const slides = yrSlides(Y), still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const colors = ['var(--c-lift)', 'var(--c-run)', 'var(--c-walk)', 'var(--c-swim)', 'var(--c-bike)', 'var(--c-other)'];
  const el = document.createElement('div'); el.className = 'yr'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', `Uppgjör ársins ${Y.y}`); el.tabIndex = -1;
  el.innerHTML = `<div class="yr-bg"></div><div class="confetti" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<span style="left:${(i * 37) % 100}%;background:${colors[i % colors.length]};animation-delay:${(i % 9) * 0.08}s;animation-duration:${1.6 + (i % 5) * 0.25}s;transform:rotate(${i * 23}deg)"></span>`).join('')}</div>
    <div class="yr-top"><div class="yr-prog" aria-hidden="true">${slides.map(() => '<i></i>').join('')}</div>
      <button class="yr-x" data-yr="x" aria-label="Loka uppgjörinu"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="yr-stage" aria-live="polite">${slides.map((s, i) => `<section class="yr-s ${s.cls || ''}" data-i="${i}" aria-label="Skjár ${i + 1} af ${slides.length}" hidden><div class="yr-in">${s.html}</div></section>`).join('')}</div>
    <div class="yr-nav"><button class="yr-prev" data-yr="prev" aria-label="Fyrri skjár">‹</button><button class="yr-next" data-yr="next" aria-label="Næsti skjár">›</button></div>`;
  yrState = { el, i: -1, n: slides.length, slides, still, ret: document.activeElement };
  el.addEventListener('click', yrClick); el.addEventListener('keydown', yrKey);
  document.body.appendChild(el); document.documentElement.classList.add('yr-open');
  yrGo(0);
  try { el.focus({ preventScroll: true }); } catch(_){}
  paintSharePicks();
}
function closeYearReview(){
  if (!yrState) return;
  const { el, ret } = yrState; yrState = null; el.remove(); document.documentElement.classList.remove('yr-open');
  if (ret && ret.isConnected) try { ret.focus({ preventScroll: true }); } catch(_){}
}
function yrGo(i){
  const st = yrState; if (!st) return;
  i = Math.max(0, Math.min(st.n - 1, i)); if (i === st.i) return;
  const fwd = i > st.i; st.i = i;
  st.el.querySelectorAll('.yr-s').forEach((s, k) => { s.hidden = k !== i; s.classList.toggle('back', !fwd); });
  st.el.querySelectorAll('.yr-prog i').forEach((b, k) => b.className = k < i ? 'yr-pd' : k === i ? 'yr-pc' : '');
  const rgb = deepRgb(shareRgb(st.slides[i].type), 0.3);
  st.el.style.setProperty('--yc', rgbCss(rgb)); st.el.style.setProperty('--yc2', rgbCss(deepRgb(shareRgb(st.slides[i].type), 0.16)));
  st.el.classList.toggle('first', i === 0); st.el.classList.toggle('last', i === st.n - 1);
  const s = st.el.querySelector(`.yr-s[data-i="${i}"]`);
  if (!st.still) s.querySelectorAll('[data-count]').forEach(yrCount);
}
function yrCount(b){
  const v = +b.dataset.count, dec = +b.dataset.dec || 0, suf = b.dataset.suf || '', t0 = performance.now(), dur = 900;
  const step = t => { if (!b.isConnected) return; const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); b.textContent = nf(v * e, dec) + suf; if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function yrClick(e){
  const st = yrState; if (!st) return;
  const b = e.target.closest('button');
  if (b){
    const a = b.dataset.yr;
    if (a === 'x'){ e.stopPropagation(); closeYearReview(); }
    else if (a === 'next') yrGo(st.i + 1);
    else if (a === 'prev') yrGo(st.i - 1);
    return;   /* aðrir hnappar (deila, útlit) fara í venjulega meðhöndlun */
  }
  const r = st.el.getBoundingClientRect();
  yrGo(e.clientX < r.left + r.width / 3 ? st.i - 1 : st.i + 1);
}
function yrKey(e){
  const st = yrState; if (!st) return;
  if (e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); closeYearReview(); }
  else if (e.key === 'ArrowRight' || e.key === 'PageDown'){ e.preventDefault(); yrGo(st.i + 1); }
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp'){ e.preventDefault(); yrGo(st.i - 1); }
  else if (e.key === 'Tab'){
    const f = [...st.el.querySelectorAll('button')].filter(x => x.offsetParent !== null);
    if (!f.length) return; const a = document.activeElement, first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (a === first || a === st.el)){ e.preventDefault(); last.focus(); } else if (!e.shiftKey && a === last){ e.preventDefault(); first.focus(); }
  }
}
/* Mynd fyrir Instagram Story (1080 × 1920) teiknuð á canvas, í þremur útlitum sem notandinn velur á milli:
   days = dagarnir (eða mánuðirnir) og stærsta talan sett í samhengi, best = hringur og met vikunnar, poster = ein risatala á lit íþróttarinnar */
const SHARE_STYLES = [['days', 'Dagarnir'], ['best', 'Hápunktur'], ['poster', 'Plakat']];
const SHARE_KEY = 'aefingabokin.sharestyle';
function shareStyle(){
  let v = ui.shareStyle; if (!v) try { v = localStorage.getItem(SHARE_KEY); } catch(e){}
  return SHARE_STYLES.some(x => x[0] === v) ? v : 'days';
}
const sharePicker = () => `<p class="tiny shpicklbl">Veldu útlit á myndinni</p><div class="shpick" role="radiogroup" aria-label="Útlit myndar">${SHARE_STYLES.map(([k, l]) =>
  `<button role="radio" data-act="sharestyle" data-k="${k}" aria-checked="${shareStyle() === k}"><span class="shth" data-shth="${k}"></span><span>${l}</span></button>`).join('')}</div>`;
async function shareFonts(){ try { if (document.fonts && document.fonts.load) await Promise.all(['800 100px', '700 40px', '600 40px'].map(f => document.fonts.load(`${f} "Plus Jakarta Sans"`))); } catch(e){} }
async function paintSharePicks(){
  const S = ui.share; if (!S) return; await shareFonts();
  for (const [k] of SHARE_STYLES){
    const slots = document.querySelectorAll(`[data-shth="${k}"]`); if (!slots.length || ui.share !== S) return;   /* líka í uppgjöri ársins, þótt lokaður gluggi með sömu reitum sé enn á síðunni */
    const c = drawShare(S, k); if (!c) return;
    const t = document.createElement('canvas'); t.width = 270; t.height = 480; const tg = t.getContext('2d'); if (!tg) return;
    tg.drawImage(c, 0, 0, 270, 480);
    const img = new Image(); img.alt = ''; img.src = t.toDataURL('image/jpeg', 0.85); slots.forEach((el, i) => el.replaceChildren(i ? img.cloneNode() : img));
    await new Promise(r => setTimeout(r, 0));
  }
}
/* Litir íþrótta á dökkum grunni: ljós útgáfa af lit notandans (hvaða litaspjald sem er), og djúp útgáfa fyrir plakatið */
function shareRgb(k){
  let m = null;
  try { const el = document.createElement('i'); el.style.color = `var(--c-${TYPES[k] ? k : 'other'})`; document.body.appendChild(el); m = getComputedStyle(el).color.match(/[\d.]+/g); el.remove(); } catch(e){}
  return m && m.length >= 3 ? m.slice(0, 3).map(Number) : [134, 179, 255];
}
const lumOf = c => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
const mixRgb = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgbCss = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
function brightRgb(c){ let x = c, i = 0; while (lumOf(x) < 0.55 && i++ < 12) x = mixRgb(x, [255, 255, 255], 0.14); return x; }
/* Mettaður, dökkur litur í sama litatón (HSL): hvítur texti les vel á honum */
function deepRgb(c, L = 0.42){
  const [r, g, b] = c.map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dd = mx - mn;
  let h = 0, sat = dd ? dd / (1 - Math.abs(2 * l - 1)) : 0;
  if (dd) h = mx === r ? ((g - b) / dd + 6) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
  sat = Math.min(1, Math.max(sat, 0.62)); const C = (1 - Math.abs(2 * L - 1)) * sat, X = C * (1 - Math.abs(h % 2 - 1)), m = L - C / 2;
  const t = [[C, X, 0], [X, C, 0], [0, C, X], [0, X, C], [X, 0, C], [C, 0, X]][Math.floor(h) % 6];
  return t.map(v => Math.round((v + m) * 255));
}
/* Stærsta talan og skemmtilegur samanburður */
function shareHero(S){
  const d = S.d, year = S.kind === 'year', when = year ? 'á árinu' : 'í vikunni', top = d.types.length ? d.types[0][0] : null;
  if (d.vol >= 1000 && (top === 'lift' || !d.km)){
    const val = d.vol >= 10000 ? `${nf(d.vol / 1000, d.vol >= 100000 ? 0 : 1)} t` : `${nf(d.vol)} kg`;
    const w = Math.round(d.vol / 150000), e = Math.round(d.vol / 6000), b = Math.round(d.vol / 1500);
    const cmp = w >= 1 ? `${nf(w)} ${plural(w, 'steypireyður', 'steypireyðar')}` : e >= 1 ? `${nf(e)} ${plural(e, 'afrískur fíll', 'afrískir fílar')}` : b >= 1 ? `${nf(b)} ${plural(b, 'fólksbíll', 'fólksbílar')}` : '';
    return { key: 'vol', val, cap: `lyft ${when}${cmp ? `, jafn þungt og ${cmp}` : ''}` };
  }
  if (d.km >= 1){
    const cmp = year ? (d.km >= 1322 ? 'lengra en hringvegurinn!' : `${Math.round(d.km / 1322 * 100)}% af hringveginum`)
      : d.km >= 42.195 ? `jafnt og ${nf(d.km / 42.195, 1)} maraþon` : d.km >= 21.1 ? 'meira en hálfmaraþon' : '';
    return { key: 'km', val: `${nf(d.km, d.km >= 100 ? 0 : 1)} km`, cap: `lagðir að baki ${when}${cmp ? `, ${cmp}` : ''}` };
  }
  return { key: 'mins', val: d.mins >= 120 ? `${nf(d.mins / 60, 1)} klst` : `${nf(d.mins)} mín`, cap: `á hreyfingu ${when}` };
}
function shareStats(S, skip){
  const d = S.d, year = S.kind === 'year', out = [];
  if (skip !== 'n') out.push([String(d.n), d.n === 1 ? 'æfing' : 'æfingar']);
  if (skip !== 'mins') out.push(year ? [nf(d.mins / 60, 0), 'klst'] : [nf(d.mins), 'mín']);
  if (S.streak) out.push([String(S.streak), S.streak === 1 ? 'vika í röð' : 'vikur í röð']);
  if (d.vol && skip !== 'vol') out.push([d.vol >= 10000 ? `${nf(d.vol / 1000, d.vol >= 100000 ? 0 : 1)} t` : `${nf(d.vol)} kg`, 'lyft']);
  if (d.km && skip !== 'km') out.push([nf(d.km, year ? 0 : 1), 'km']);
  return out.slice(0, 3);
}
/* Dagar vikunnar (eða mánuðir ársins) og ríkjandi íþrótt hvers dags */
function shareDays(S){
  const ss = S.d.ss;
  if (S.kind === 'year') return Array.from({ length: 12 }, (_, i) => { const l = ss.filter(s => +s.date.slice(5, 7) === i + 1); return { n: l.length, type: domType(l), lbl: 'JFMAMJJÁSOND'[i] }; });
  const from = parseYmd(S.from);
  return Array.from({ length: 7 }, (_, i) => { const day = ymd(addDays(from, i)), l = ss.filter(s => s.date === day); return { n: l.length, type: domType(l), lbl: 'MÞMFFLS'[i] }; });
}
function domType(list){ const m = {}; list.forEach(s => { const k = TYPES[s.type] ? s.type : 'other'; m[k] = (m[k] || 0) + minsOf(s); }); return Object.entries(m).sort((a, b) => b[1] - a[1]).map(x => x[0])[0] || null; }
/* Hringurinn: vikumarkmið ef það er til, annars dagar með æfingu (eða vikur á árinu) */
function shareRing(S){
  const d = S.d;
  if (S.kind === 'year'){
    const y = +S.from.slice(0, 4), weeks = new Set(d.ss.map(s => ymd(weekStart(parseYmd(s.date))))).size;
    const tot = yrWeeks(y);
    return { v: weeks, pct: weeks / tot, lbl: `af ${tot} vikum með æfingu` };
  }
  const g = state.active === me.uid ? activeGoals(myGoals).find(x => x.type === 'weekly' && (!x.activity || x.activity === 'all') && (x.metric === 'sessions' || x.metric === 'minutes') && x.target > 0) : null;
  if (g){ const v = g.metric === 'sessions' ? d.n : d.mins; return { v, pct: v / g.target, lbl: `af ${nf(g.target)} ${g.metric === 'sessions' ? plural(g.target, 'æfingu', 'æfingum') : 'mínútum'}`, goal: true }; }
  return { v: d.days, pct: d.days / 7, lbl: `${plural(d.days, 'dagur', 'dagar')} af 7 með æfingu` };
}
/* Met tímabilsins: þyngsta sett í æfingu miðað við fyrri æfingar, PB í CrossFit og golfmet. Annars lengsta æfingin */
function shareHighlight(S){
  const d = S.d, inP = s => s.date >= S.from && s.date <= S.to, recs = [];
  const hist = {};
  mySessions().filter(s => s.type === 'lift' && s.date <= S.to).sort((a, b) => a.date.localeCompare(b.date)).forEach(s => (s.exercises || []).forEach(ex => {
    /* Eigin þyngd: borin er saman aukaþyngdin. Eldri sett geyma hana í `kg`, nýrri (3.9) heildarþyngd í `kg` og aukaþyngd í `add` */
    const bw = exKind(ex) === 'bw';
    let best = null; (ex.sets || []).forEach(st => { const kg = bw ? addOf(ex, st) : num(st.kg); if (realSet(st) && kg > 0 && (!best || kg > best.kg || (kg === best.kg && (num(st.reps) || 0) > best.reps))) best = { kg, reps: num(st.reps) || 0, body: bw ? num(st.bw) || 75 : 0 }; });
    if (!best) return;
    const h = hist[ex.exId] = hist[ex.exId] || { max: 0, n: 0 };
    if (inP(s) && h.n >= PR_MIN - 1 && best.kg > h.max) recs.push({ id: ex.exId, title: ex.name || exName(ex.exId), val: `${bw ? '+' : ''}${nf(best.kg, 2)} kg${best.reps > 1 ? ` × ${best.reps}` : ''}`, sub: `+${nf(best.kg - h.max, 2)} kg frá fyrra meti`, score: (best.kg - h.max) / (h.max + best.body) });
    h.max = Math.max(h.max, best.kg); h.n++;
  }));
  const lift = {}; recs.forEach(r => { if (!lift[r.id] || r.score >= lift[r.id].score) lift[r.id] = r; });
  const all = Object.values(lift);
  d.ss.forEach(s => {
    (s.prs || []).forEach(p => all.push({ title: p.name, val: pbText(p), sub: 'Persónulegt met', score: 0.05 }));
    if (s.pb === 'round') all.push({ title: 'Golf', val: `${s.score} högg`, sub: `Besti hringurinn á ${s.sub === 'h9' ? '9' : '18'} holum`, score: 0.05 });
    if (s.pb === 'long') all.push({ title: 'Golf', val: `${nf(s.longest)} m`, sub: 'Lengsti boltinn', score: 0.05 });
  });
  all.sort((a, b) => b.score - a.score);
  if (all.length) return { ...all[0], tag: 'NÝTT MET', more: all.length - 1 };
  const s = [...d.ss].sort((a, b) => minsOf(b) - minsOf(a))[0]; if (!s) return null;
  return { tag: S.kind === 'year' ? 'LENGSTA ÆFING ÁRSINS' : 'LENGSTA ÆFINGIN', title: (TYPES[s.type] || {}).name || 'Æfing', val: `${nf(minsOf(s))} mín${kmOf(s) ? ` · ${nf(kmOf(s), 1)} km` : ''}`, sub: fmtDate(s.date), more: 0 };
}
function drawShare(S, style){
  let c, g;
  try { c = document.createElement('canvas'); c.width = 1080; c.height = 1920; g = c.getContext('2d'); } catch(e){ return null; }
  if (!g) return null;
  if (curLang === 'en'){ const ft = g.fillText.bind(g), mt = g.measureText.bind(g); g.fillText = (t, ...a) => ft(i18nTr(t), ...a); g.measureText = t => mt(i18nTr(t)); S = { ...S, title: i18nTr(S.title), sub: i18nTr(S.sub) }; }
  const font = (w, s) => `${w} ${s}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const sp = v => { try { g.letterSpacing = v; } catch(e){} };
  const rr = (x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
  const fit = (t, w, size, max) => { g.font = font(w, size); while (size > 20 && g.measureText(t).width > max){ size -= 4; g.font = font(w, size); } return size; };
  const wrap = (t, x, y, max, lh) => { const words = i18nTr(t).split(' '); let line = ''; for (const wd of words){ const tryL = line ? line + ' ' + wd : wd; if (g.measureText(tryL).width > max && line){ g.fillText(line, x, y); y += lh; line = wd; } else line = tryL; } g.fillText(line, x, y); return y; };
  const grad = (a, b) => { const bg = g.createLinearGradient(0, 0, 1080, 1920); bg.addColorStop(0, a); bg.addColorStop(1, b); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1920); };
  const d = S.d, year = S.kind === 'year', top = d.types.length ? d.types[0][0] : 'other';
  const foot = col => { sp('0px'); g.fillStyle = col; g.font = font(600, 36); g.textAlign = 'left'; g.fillText('aefingabokin.github.io', 96, 1840); };
  const statRow = (stats, y, center) => stats.forEach((st, i) => { const x = center ? 96 + 888 / stats.length * (i + 0.5) : 96 + i * 300;
    g.textAlign = center ? 'center' : 'left'; g.fillStyle = '#FFFFFF'; fit(st[0], 800, 76, 270); g.fillText(st[0], x, y);
    g.fillStyle = '#9FC3DA'; g.font = font(600, 36); g.fillText(st[1], x, y + 52); });
  g.textBaseline = 'alphabetic';
  if (style === 'best'){
    grad('#14243A', '#2A2140');
    sp('6px'); g.fillStyle = '#9FC3DA'; const hd = `ÆFINGABÓKIN · ${S.sub.toUpperCase()}`; fit(hd, 700, 36, 820); g.fillText(hd, 96, 170);
    sp('0px'); g.fillStyle = '#FFFFFF'; fit(S.title, 800, 80, 888); g.fillText(S.title, 96, 270);
    const R = shareRing(S), cx = 540, cy = 610, rad = 220, pct = Math.max(0, Math.min(1, R.pct || 0));
    g.lineWidth = 46; g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.10)'; g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.stroke();
    if (pct > 0){ g.strokeStyle = '#F5D06B'; g.beginPath(); g.arc(cx, cy, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct); g.stroke(); }
    g.textAlign = 'center'; g.fillStyle = '#FFFFFF'; fit(nf(R.v), 800, 170, 300); g.fillText(nf(R.v), cx, cy + 40);
    g.fillStyle = '#C9DCEA'; fit(R.lbl, 600, 38, 340); g.fillText(R.lbl, cx, cy + 105);
    if (R.goal && pct >= 1){ g.fillStyle = '#F5D06B'; g.font = font(800, 38); g.fillText('Markmiði náð!', cx, cy + rad + 100); }
    const H = shareHighlight(S);
    if (H){
      const y0 = 980, h = 300; rr(96, y0, 888, h, 44); g.fillStyle = 'rgba(245,208,107,0.14)'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(245,208,107,0.6)'; g.stroke();
      g.textAlign = 'left'; sp('5px'); g.fillStyle = '#F5D06B'; g.font = font(800, 34); g.fillText(H.tag, 146, y0 + 76);
      sp('0px'); g.fillStyle = '#FFFFFF'; const line = `${i18nTr(H.title)} ${i18nTr(H.val)}`; fit(line, 800, 66, 788); g.fillText(line, 146, y0 + 162);
      g.fillStyle = '#C9DCEA'; const sub = H.more ? `${i18nTr(H.sub)} · og ${H.more} ${plural(H.more, 'annað met', 'önnur met')}` : H.sub; fit(sub, 600, 38, 788); g.fillText(sub, 146, y0 + 228);
    }
    statRow(shareStats(S, 'n'), 1600, true);
    foot('#9FC3DA');
  } else if (style === 'poster'){
    const base = shareRgb(top), deep = deepRgb(base);
    grad(rgbCss(deep), rgbCss(deepRgb(base, 0.24)));
    const soft = rgbCss(mixRgb(brightRgb(base), [255, 255, 255], 0.55));
    sp('6px'); g.fillStyle = soft; g.font = font(700, 36); g.fillText('ÆFINGABÓKIN', 96, 170);
    sp('0px'); const hd = `${S.title} · ${S.sub}`; fit(hd, 600, 48, 888); g.fillText(hd, 96, 260);
    g.fillStyle = '#FFFFFF'; sp('-20px'); const big = String(d.n); fit(big, 800, 600, 900); g.fillText(big, 72, 860); sp('0px');
    g.font = font(800, 120); g.fillText(d.n === 1 ? 'æfing' : 'æfingar', 90, 1010);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(96, 1090, 888, 4);
    g.fillStyle = '#FFFFFF'; const lines = [year ? `${nf(d.mins / 60, 0)} klukkustundir` : `${nf(d.mins)} mínútur`];
    if (d.vol) lines.push(`${d.vol >= 10000 ? nf(d.vol / 1000, d.vol >= 100000 ? 0 : 1) + ' tonn' : nf(d.vol) + ' kg'} lyft`);
    if (d.km) lines.push(`${nf(d.km, year ? 0 : 1)} km`);
    if (S.streak) lines.push(`${S.streak} ${S.streak === 1 ? 'vika' : 'vikur'} í röð`);
    lines.slice(0, 3).forEach((l, i) => { fit(l, 700, 68, 888); g.fillText(l, 96, 1210 + i * 96); });
    if (year){ g.fillStyle = soft; g.font = font(700, 44); g.fillText(`Besti mánuðurinn: ${S.best}`, 96, 1700); }
    else shareDays(S).forEach((x, i) => { const cx = 130 + i * 104, cy = 1680; g.beginPath(); g.arc(cx, cy, 36, 0, Math.PI * 2);
      if (x.n){ g.fillStyle = '#FFFFFF'; g.fill(); } else { g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,0.4)'; g.stroke(); }
      g.fillStyle = x.n ? rgbCss(deep) : 'rgba(255,255,255,0.6)'; g.font = font(800, 30); g.textAlign = 'center'; g.fillText(x.lbl, cx, cy + 11); g.textAlign = 'left'; });
    foot(soft);
  } else {
    grad('#0B1F33', '#123E5C');
    sp('6px'); g.fillStyle = '#9FC3DA'; g.font = font(700, 36); g.fillText('ÆFINGABÓKIN', 96, 170);
    sp('0px'); g.fillStyle = '#FFFFFF'; fit(S.title, 800, 96, 888); g.fillText(S.title, 96, 290);
    g.fillStyle = '#C9DCEA'; g.font = font(600, 44); g.fillText(S.sub, 96, 360);
    const days = shareDays(S), n = days.length, gap = n === 7 ? 22 : 14, w = (888 - gap * (n - 1)) / n;
    const maxN = Math.max(1, ...days.map(x => x.n));
    days.forEach((x, i) => { const X = 96 + i * (w + gap);
      if (n === 7){ rr(X, 450, w, 170, 28); g.fillStyle = x.n ? rgbCss(brightRgb(shareRgb(x.type))) : 'rgba(255,255,255,0.08)'; g.fill();
        if (x.n > 1){ g.fillStyle = '#0B1F33'; g.font = font(800, 40); g.textAlign = 'center'; g.fillText(`${x.n}×`, X + w / 2, 550); } }
      else { const h = x.n ? 40 + 200 * x.n / maxN : 14; rr(X, 660 - h, w, h, 14); g.fillStyle = x.n ? rgbCss(brightRgb(shareRgb(x.type))) : 'rgba(255,255,255,0.08)'; g.fill(); }
      g.textAlign = 'center'; g.fillStyle = '#9FC3DA'; g.font = font(700, 34); g.fillText(x.lbl, X + w / 2, n === 7 ? 676 : 716); });
    const H = shareHero(S); g.textAlign = 'left'; g.fillStyle = '#FFFFFF'; fit(H.val, 800, 210, 888); g.fillText(H.val, 90, 1230);
    g.fillStyle = '#C9DCEA'; g.font = font(600, 48); wrap(H.cap, 96, 1310, 888, 62);
    statRow(shareStats(S, H.key), 1610, false);
    foot('#9FC3DA');
  }
  return c;
}
async function shareCard(){
  const S = ui.share; if (!S) return;
  await shareFonts();
  const c = drawShare(S, shareStyle()); if (!c) return toast('Vafrinn styður ekki myndir');
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); if (!blob) return toast('Tókst ekki að búa til mynd');
  const file = new File([blob], S.kind === 'year' ? 'arid-mitt.png' : 'vikan-min.png', { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })){ await navigator.share({ files: [file], title: S.title }); trackShare(S.kind === 'year' ? 'year' : 'week'); return; } } catch(e){ if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000); trackShare(S.kind === 'year' ? 'year' : 'week'); toast('Mynd vistuð');
}

/* ================= Merki og áfangar ================= */
const capitalPools = () => POOLS.filter(p => p[1] === 'Höfuðborgarsvæðið').map(p => p[0]);
const BADGES = [
  ['Æfingar', [['n1', '🏁', 'Fyrsta skrefið', 'Fyrsta æfingin', 'n', 1], ['n10', '🥉', 'Komin(n) af stað', '10 æfingar', 'n', 10], ['n50', '🥈', 'Í rútínu', '50 æfingar', 'n', 50],
    ['n100', '🥇', 'Hundrað', '100 æfingar', 'n', 100], ['n250', '🏆', 'Járnvilji', '250 æfingar', 'n', 250], ['n500', '💎', 'Goðsögn', '500 æfingar', 'n', 500]]],
  ['Vikur í röð', [['w4', '🔥', 'Mánuður', '4 vikur í röð með æfingu', 'streak', 4], ['w12', '🔥', 'Ársfjórðungur', '12 vikur í röð', 'streak', 12],
    ['w26', '🔥', 'Hálft ár', '26 vikur í röð', 'streak', 26], ['w52', '👑', 'Heilt ár', '52 vikur í röð', 'streak', 52]]],
  ['Vegalengd', [['k50', '👟', '50 km', 'Samtals 50 km', 'km', 50], ['k100', '👟', '100 km', 'Samtals 100 km', 'km', 100], ['k500', '🛣️', '500 km', 'Samtals 500 km', 'km', 500],
    ['k1322', '🇮🇸', 'Hringvegurinn', '1.322 km, eins og hringinn í kringum landið', 'km', 1322]]],
  ['Hækkun', [['e914', '⛰️', 'Esjan', '914 m samanlögð hækkun', 'elev', 914], ['e2110', '🏔️', 'Hvannadalshnúkur', '2.110 m samanlögð hækkun', 'elev', 2110],
    ['e8849', '🏔️', 'Everest', '8.849 m samanlögð hækkun', 'elev', 8849]]],
  ['Lyftingar', [['v10', '🏋️', '10 tonn', 'Samtals 10 tonn lyft', 'vol', 10000], ['v100', '🏋️', '100 tonn', 'Samtals 100 tonn lyft', 'vol', 100000],
    ['v1000', '🦍', '1.000 tonn', 'Samtals 1.000 tonn lyft', 'vol', 1000000], ['pb10', '⚡', 'Metasafnari', '10 met eða PB', 'pbs', 10]]],
  ['Sund og laugar', [['p5', '🏊', 'Laugaflakkari', '5 ólíkar laugar', 'pools', 5], ['p10', '🏊', 'Laugakóngur', '10 ólíkar laugar', 'pools', 10],
    ['p25', '🌊', 'Laugaland', '25 ólíkar laugar', 'pools', 25], ['pcap', '🏙️', 'Allar á höfuðborgarsvæðinu', 'Allar laugar höfuðborgarsvæðisins', 'capPools', capitalPools().length],
    ['spa25', '♨️', 'Pottormur', '25 ferðir í pott, gufu eða kalt', 'spa', 25]]],
  ['Fjölbreytni', [['t3', '🎯', 'Fjölhæf(ur)', '3 ólíkar íþróttir', 'types', 3], ['t5', '🎯', 'Alhliða', '5 ólíkar íþróttir', 'types', 5], ['t8', '🌈', 'Allt í öllu', '8 ólíkar íþróttir', 'types', 8]]],
  ['Sérstök', [['golf100', '⛳', 'Undir 100', '18 holur á færri en 100 höggum', 'golf100', 1], ['golfpar', '🦅', 'Á pari', 'Hringur á pari eða betur', 'golfpar', 1],
    ['murph', '🎖️', 'Murph', 'Kláraðir Murph', 'murph', 1], ['g1', '🎯', 'Markmiði náð', 'Fyrsta markmiðinu náð', 'goals', 1], ['g5', '🏅', 'Markmiðaveiðari', '5 markmiðum náð', 'goals', 5]]]
];
/* Fer í gegnum æfingarnar í tímaröð og skráir hvenær hvert merki náðist */
function badgeState(){
  const ss = mySessions().slice().sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || '').localeCompare(b.createdAt || ''));
  const cur = { n: 0, km: 0, elev: 0, vol: 0, pbs: 0, spa: 0, golf100: 0, golfpar: 0, murph: 0 }, pools = new Set(), types = new Set(), cap = new Set(capitalPools());
  const got = {}, all = BADGES.flatMap(g => g[1]);
  const check = date => all.forEach(([id, , , , k, th]) => { if (got[id]) return; const v = k === 'pools' ? pools.size : k === 'types' ? types.size : k === 'capPools' ? [...pools].filter(p => cap.has(p)).length : cur[k];
    if (v != null && v >= th && k !== 'streak' && k !== 'goals') got[id] = date; });
  ss.forEach(s => {
    cur.n++; cur.km += kmOf(s); cur.elev += s.elevation || 0; cur.vol += sessionVolume(s); cur.pbs += (s.prs || []).length || (s.pb ? 1 : 0);
    if ((s.spa || []).length) cur.spa++; if (s.pool) pools.add(s.pool); types.add(s.type);
    if (s.type === 'golf' && s.sub === 'h18' && s.score && s.score < 100) cur.golf100 = 1;
    if (s.type === 'golf' && s.score && s.par && s.score <= s.par) cur.golfpar = 1;
    if ((s.prs || []).some(p => p.key === 'murph') || /murph/i.test(s.wod || '')) cur.murph = 1;
    check(s.date);
  });
  /* Vikur í röð: lengsta samfellda röð vikna með æfingu */
  const weeks = [...new Set(ss.map(s => ymd(weekStart(parseYmd(s.date)))))].sort();
  let run = 0, best = 0, prev = null;
  weeks.forEach(w => { run = prev && ymd(addDays(parseYmd(prev), 7)) === w ? run + 1 : 1; prev = w; if (run > best) best = run;
    BADGES[1][1].forEach(([id, , , , , th]) => { if (!got[id] && run >= th) { const e = ymd(addDays(parseYmd(w), 6)); got[id] = e < today() ? e : today(); } }); });
  const achieved = myGoals.filter(g => g.status === 'achieved').sort((a, b) => (a.achievedAt || '').localeCompare(b.achievedAt || ''));
  [['g1', 1], ['g5', 5]].forEach(([id, th]) => { if (achieved.length >= th) got[id] = achieved[th - 1].achievedAt || today(); });
  const progress = { ...cur, pools: pools.size, types: types.size, capPools: [...pools].filter(p => cap.has(p)).length, streak: best, goals: achieved.length };
  return { got, progress, total: all.length };
}
/* Eftir vistun: ný merki fá fagnaðarskjá. Í fyrsta sinn er bara skráð hvað er þegar náð. */
function checkNewBadges(){
  if (!me || state.active !== me.uid) return;
  const key = 'aefingabokin.badges.' + me.uid, seen = (() => { try { return JSON.parse(LS.get(key) || 'null'); } catch(e){ return null; } })();
  const { got } = badgeState(), ids = Object.keys(got);
  LS.set(key, JSON.stringify(ids));
  if (!seen) return;
  const fresh = ids.filter(id => !seen.includes(id)); if (!fresh.length) return;
  const b = BADGES.flatMap(g => g[1]).find(x => x[0] === fresh[0]);
  setTimeout(() => celebrate(`${b[1]} Nýtt merki: ${b[2]}`, b[3] + (fresh.length > 1 ? `, og ${fresh.length - 1} ${fresh.length === 2 ? 'annað' : 'önnur'}` : '')), 900);
  bump('totals', { badges: Object.fromEntries(fresh.map(id => [id, 1])) });
}
function renderBadges(){
  const { got, progress, total } = badgeState(), n = Object.keys(got).length, y = yrShown();
  view.innerHTML = `<h1 style="margin-top:6px">Framfarir</h1>${progressSeg()}
    <button class="glass yearcard" data-act="yearopen" data-y="${y}"><span class="sumic">${TROPHY}</span><span><b>Árið þitt ${y}</b><span class="tiny">Samantekt ársins sem þú getur deilt</span></span>${ICON.r}</button>
    <div class="bhead"><b>${n} af ${total} merkjum</b><span class="mbar big"><i style="width:${n / total * 100}%"></i></span></div>
    ${BADGES.map(([grp, list]) => `<h2>${grp}</h2><div class="bgrid">${list.map(([id, ic, name, desc, k, th]) => { const d = got[id], v = progress[k] || 0;
      return `<div class="badge ${d ? 'got' : ''}"><span class="bic" aria-hidden="true">${ic}</span><b>${name}</b><span class="tiny">${desc}</span>
        ${d ? `<span class="tiny bdate">${fmtDate(d)}</span>` : `<span class="mbar"><i style="width:${Math.min(100, v / th * 100)}%"></i></span><span class="tiny">${k === 'vol' ? nf(v / 1000, 1) + ' / ' + nf(th / 1000) + ' t' : k === 'km' || k === 'elev' ? nf(v) + ' / ' + nf(th) : `${Math.min(v, th)} / ${th}`}</span>`}</div>`; }).join('')}</div>`).join('')}
    <h2>Laugaleikurinn</h2>${poolGame()}`;
}

/* ================= Laugaleikurinn ================= */
const REGION_AREA = { 'Vestfirðir': 'vf', 'Norðurland vestra': 'nv', 'Norðurland eystra': 'ne', 'Vesturland': 'vl', 'Austurland': 'au', 'Höfuðborgarsvæðið': 'hb', 'Suðurland': 'sl', 'Suðurnes': 'sn' };
function poolGame(){
  const visited = new Set(mySessions().filter(s => s.pool).map(s => s.pool));
  const total = POOLS.filter(p => visited.has(p[0])).length;
  return `<p class="tiny" style="margin:0 2px 8px">Þú hefur farið í <b>${total} af ${POOLS.length}</b> sundlaugum og baðlónum landsins. Ýttu á landshluta til að sjá laugarnar.</p>
    <div class="pmap">${Object.entries(REGION_AREA).map(([r, a]) => { const ps = POOLS.filter(p => p[1] === r), v = ps.filter(p => visited.has(p[0])).length, pct = Math.round(v / ps.length * 100);
      return `<button class="preg ${v === ps.length ? 'full' : ''}" style="grid-area:${a};--p:${pct}%" data-act="poolregion" data-v="${esc(r)}"><b>${r}</b><span>${v} / ${ps.length}</span></button>`; }).join('')}</div>`;
}
function openPoolRegion(r){
  const counts = {}; mySessions().filter(s => s.pool).forEach(s => counts[s.pool] = (counts[s.pool] || 0) + 1);
  const ps = POOLS.filter(p => p[1] === r).sort((a, b) => (counts[b[0]] ? 1 : 0) - (counts[a[0]] ? 1 : 0) || poolColl.compare(a[0], b[0]));
  openSheet(r, `<p class="tiny" style="margin-top:0">${ps.filter(p => counts[p[0]]).length} af ${ps.length} heimsóttar</p>
    <ul class="pick">${ps.map(p => `<li><div class="prow ${counts[p[0]] ? 'got' : ''}"><span class="pck" aria-hidden="true">${counts[p[0]] ? '✓' : ''}</span><span><b>${esc(p[0])}</b></span>${counts[p[0]] ? `<span class="pcount">${counts[p[0]]} ${counts[p[0]] % 10 === 1 && counts[p[0]] % 100 !== 11 ? 'ferð' : 'ferðir'}</span>` : ''}</div></li>`).join('')}</ul>`);
}

/* ================= Fljótleg skráning: endurtaka og sniðmát ================= */
const COPY_FIELDS = ['sub', 'title', 'pool', 'box', 'wod', 'course', 'par', 'intensity'];
function quickItems(){
  const seen = new Set(), rec = [];
  mySessions().slice().sort(byDateDesc).forEach(s => { const k = [s.type, s.sub, s.title, s.pool, s.box].join('|'); if (seen.has(k) || rec.length >= 3) return; seen.add(k); rec.push(s); });
  return rec;
}
function draftFrom(src){
  startDraft(src.type);
  COPY_FIELDS.forEach(f => { if (src[f] != null) draft[f] = src[f]; });
  if (src.distance != null) draft.distRaw = fmtIn(src.distance);
  if (src.durationMin != null && !(draft.type === 'lift' && draft.startedAt)) draft.durRaw = fmtDur(src.durationMin);   /* lyftingar í dag: klukkan ræður, ekki tíminn síðast */
  if ((src.spa || []).length) draft.spa = src.spa.map(x => ({ kind: x.kind, raw: String(Math.round(x.min)) }));
  if ((src.exercises || []).length){
    draft.exercises = src.exercises.map(e => { const ex = { exId: e.exId, name: e.name || exName(e.exId), sets: [] }; ex.cur = suggestion(ex); if (draft.type !== 'lift') ex.sets.push({ ...ex.cur }); return ex; });
    draft.cur = 0;
  }
  saveDraft(); closeSheet(); ui.tab = 'log'; render(); exTop();
}
function quickSection(){
  const rec = quickItems(), tpl = settings.templates || [];
  if (!rec.length && !tpl.length) return '';
  const label = s => `${titleOf(s)}${s.pool ? `, ${s.pool}` : s.distance ? `, ${nf(s.distance, typeCfg(s.type, s.sub).unit === 'm' ? 0 : 1)} ${typeCfg(s.type, s.sub).unit}` : (s.exercises || []).length ? `, ${s.exercises.length} æfingar` : ''}`;
  return `<div class="quick"><div class="qh"><b>Fljótleg skráning</b>${tpl.length ? `<button class="linkbtn" data-act="tplmanage">Sniðmátin mín</button>` : ''}</div>
    <div class="qchips">${tpl.map(t => `<button class="chip qt" data-act="tpluse" data-id="${esc(t.id)}"><i style="background:${tc(TYPES[t.type] ? t.type : 'other')}"></i>${esc(t.name)}</button>`).join('')}
      ${rec.map(s => `<button class="chip" data-act="repeat" data-id="${esc(s.id)}">${ICON.r}<span>Sama og síðast: ${esc(label(s))}</span></button>`).join('')}</div></div>`;
}
function openSaveTemplate(){
  const def = draft.type === 'lift' && draft.plan ? draft.plan.name : titleOf(draft);
  openSheet('Vista sem sniðmát', `<p class="muted" style="margin-top:0">Sniðmát birtist undir „Fljótleg skráning“ þegar þú skráir æfingu, t.d. „Fótadagur“ eða „Morgunsund“.</p>
    <div class="ff"><label for="tplname">Heiti</label><input class="in" id="tplname" maxlength="40" value="${esc(def)}"></div>
    <button class="cta" data-act="tplsave">Vista sniðmát</button>`);
}
function saveTemplate(){
  const name = ($('#tplname').value || '').trim().slice(0, 40); if (!name) return toast('Gefðu sniðmátinu heiti');
  const t = { id: uid(), name, type: draft.type };
  COPY_FIELDS.forEach(f => { if (draft[f] != null && draft[f] !== '') t[f] = draft[f]; });
  const dist = num(draft.distRaw), dur = parseDur(draft.durRaw); if (dist) t.distance = dist; if (dur) t.durationMin = dur;
  if ((draft.spa || []).length) t.spa = draft.spa.map(x => ({ kind: x.kind, min: parseDur(x.raw) || num(x.raw) || 0 })).filter(x => x.min);
  if ((draft.exercises || []).length) t.exercises = draft.exercises.map(e => ({ exId: e.exId, name: e.name || exName(e.exId) }));
  setSetting('templates', [...(settings.templates || []), t].slice(-20)); closeSheet(); toast(`Sniðmátið „${name}“ vistað`);
}
function openTemplates(){
  openSheet('Sniðmátin mín', `<ul class="pick">${(settings.templates || []).map(t => `<li><div class="prow"><span class="pck" style="background:${tc(TYPES[t.type] ? t.type : 'other')}"></span>
    <span><b>${esc(t.name)}</b><span class="tiny">${TYPES[t.type] ? TYPES[t.type].name : ''}${(t.exercises || []).length ? `, ${t.exercises.length} æfingar` : ''}</span></span>
    <button class="xbtn" data-act="tpldel" data-id="${esc(t.id)}" aria-label="Eyða ${esc(t.name)}">${ICON.x}</button></div></li>`).join('')}</ul>
    <p class="tiny">Ný sniðmát býrð þú til með „Vista sem sniðmát“ neðst í skráningu.</p>`);
}

/* ================= Staðfesting netfangs ================= */
function verifyBanner(){
  if (!me || me.provider !== 'password' || me.emailVerified || ui.verifyHidden) return '';
  return `<div class="glass vbanner" role="status">${MAIL}<span><b>Staðfestu netfangið þitt</b><span class="tiny">Við sendum hlekk á ${esc(me.email || 'netfangið þitt')}. Það tryggir að þú getir endurheimt aðganginn.</span>
    <span class="vbtns"><button class="btn" data-act="verifycheck">Ég er búin(n) að staðfesta</button><button class="linkbtn" data-act="verifyresend">Senda aftur</button></span></span>
    <button class="xbtn" data-act="verifyhide" aria-label="Fela">${ICON.x}</button></div>`;
}

/* ---------- Gröf ---------- */
function niceMax(v){ if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; }
function lineChart(pts, o = {}){
  const W = 340, H = 180, L = 34, R = 10, T = 12, B = 26, col = o.color || 'var(--c-lift)';
  if (pts.length === 1) pts = [pts[0], {...pts[0]}];
  const hasB = pts.some(p => p.b != null);
  const vals = pts.flatMap(p => hasB ? [p.a, p.b] : [p.a]).concat(o.goal != null ? [o.goal] : []);
  const mn = Math.min(...vals), mx = Math.max(...vals), span = Math.max(mx - mn, mx * 0.04, 1);
  const lo = o.allowNeg ? Math.floor(mn - span * 0.3) : o.color ? Math.max(0, Math.floor(mn - span * 0.3)) : Math.max(0, Math.floor(mn * 0.85)), hi = o.color ? Math.ceil(mx + span * 0.3) : niceMax(mx * 1.05);
  const x = i => L + i * (W - L - R) / (pts.length - 1), y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo || 1));
  const path = k => pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join('');
  const stp = Math.ceil(pts.length / 6);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.aria || 'Þróun þyngda'}">
    ${[lo, (lo + hi) / 2, hi].map(t => `<line class="ax" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 6}" y="${y(t) + 3}" text-anchor="end">${nf(t, hi - lo < 6 ? 1 : 0)}</text>`).join('')}
    ${o.goal != null ? `<line x1="${L}" x2="${W - R}" y1="${y(o.goal)}" y2="${y(o.goal)}" stroke="var(--ink-3)" stroke-width="1.4" stroke-dasharray="6 5"/>` : ''}
    ${hasB ? `<path d="${path('b')}" fill="none" stroke="var(--ink-3)" stroke-width="1.6" stroke-dasharray="4 4"/>` : ''}
    <path d="${path('a')}" fill="none" stroke="${col}" stroke-width="2.8" stroke-linejoin="round"/>
    ${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.a)}" r="3.6" fill="${col}"><title>${p.label}: ${nf(p.a, o.dec ?? 1)}${o.unit ? ' ' + o.unit : ''}</title></circle>`).join('')}
    ${pts.map((p, i) => (i % stp === 0 || i === pts.length - 1) ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${p.label}</text>` : '').join('')}</svg>`;
}
function barChart(data, color, dec, label){
  const W = 340, H = 170, L = 34, R = 8, T = 12, B = 26, hi = niceMax(Math.max(...data.map(d => d.v), 0.1)), bw = (W - L - R) / data.length;
  const y = v => T + (H - T - B) * (1 - v / hi);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label || 'Vegalengd á viku')}">
    ${[0, hi / 2, hi].map(t => `<line class="ax" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 6}" y="${y(t) + 3}" text-anchor="end">${nf(t, dec)}</text>`).join('')}
    ${data.map((d, i) => `<rect x="${(L + i * bw + bw * 0.18).toFixed(1)}" y="${y(d.v).toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${Math.max(0, H - B - y(d.v)).toFixed(1)}" rx="4" fill="${color}"><title>${d.label}: ${nf(d.v, dec)}</title></rect>`).join('')}
    ${data.map((d, i) => i % 2 === 1 ? `<text x="${L + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle">${d.label}</text>` : '').join('')}</svg>`;
}

/* ---------- Spjöld ---------- */
/* Gluggar: fókus færist inn í gluggann þegar hann opnast (án þess að lyklaborð símans opnist) og aftur á hnappinn sem opnaði hann */
let sheetReturn = null;
const sheetOpen = () => $('#sheet').classList.contains('open');
/* o.find: leitargluggi. Leitarreiturinn er fastur efst, listinn (.flist) skrunar undir honum og hæðin breytist ekki með fjölda niðurstaðna */
function openSheet(title, html, o = {}){
  $('#sheet').classList.toggle('find', !!o.find);
  if (!sheetOpen()) sheetReturn = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
  $('#sheetTitle').textContent = title; $('#sheetBody').innerHTML = html; $('#sheet').classList.add('open'); $('#sheetBg').classList.add('open');
  const sh = $('#sheet'); if (!sh.hasAttribute('tabindex')) sh.setAttribute('tabindex', '-1');
  if (!sh.contains(document.activeElement)) try { sh.focus({ preventScroll: true }); } catch(_){}
}
function closeSheet(){
  const was = sheetOpen(), a = document.activeElement;
  if (was && a && a.matches('input, textarea') && $('#sheet').contains(a)) a.blur();   /* lyklaborðið lokast með glugganum */
  if (nwTour && $('#sheet .nwwh')){ nwTour.stop(); nwTour = null; $('#sheet .nwwh').remove(); }      /* sjálfspilandi hjólið gengur ekki áfram í lokuðum glugga */
  stopComments(); $('#sheet').classList.remove('open'); $('#sheetBg').classList.remove('open'); if (pendingRender) softRender();
  if (was && sheetReturn && sheetReturn.isConnected) try { sheetReturn.focus({ preventScroll: true }); } catch(_){}
  sheetReturn = null;
}
/* Tab helst inni í opnum glugga */
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab' || !sheetOpen()) return;
  const f = [...$('#sheet').querySelectorAll('button:not([disabled]), [href], input:not([type="hidden"]):not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent !== null || x === document.activeElement);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1], a = document.activeElement;
  if (e.shiftKey && (a === first || a === $('#sheet'))){ e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && (a === last || !$('#sheet').contains(a))){ e.preventDefault(); first.focus(); }
});
$('#sheetClose').onclick = closeSheet; $('#sheetBg').onclick = closeSheet;
/* Lyklaborð símans leggst yfir síðuna án þess að minnka hana (iPhone og Android). --kb er hæðin sem það hylur og --vvh það sem sést,
   svo opinn gluggi situr ofan á lyklaborðinu en ekki á bak við það (sjá html.kbd í index.html) */
let kpCover = 0;   /* talnaborð appsins í opnum glugga gerir það sama */
function measureKb(){
  const v = window.visualViewport, h = document.documentElement;
  if (kpCover){ const free = window.innerHeight - kpCover; h.classList.add('kbd'); h.classList.toggle('kbdlow', free < 380);
    h.style.setProperty('--kb', `${kpCover}px`); h.style.setProperty('--vvh', `${free}px`); h.style.setProperty('--vvt', '0px'); return; }
  if (!v){ h.classList.remove('kbd', 'kbdlow'); return; }
  const kb = v.scale > 1.05 ? 0 : Math.round(window.innerHeight - v.height - v.offsetTop), on = v.scale <= 1.05 && window.innerHeight - v.height > 120, was = h.classList.contains('kbd');
  h.classList.toggle('kbd', on); h.classList.toggle('kbdlow', on && v.height < 380);
  if (!on) return;
  h.style.setProperty('--kb', `${Math.max(0, kb)}px`); h.style.setProperty('--vvh', `${Math.round(v.height)}px`); h.style.setProperty('--vvt', `${Math.round(v.offsetTop)}px`);
  const a = document.activeElement;
  if (!was && sheetOpen() && a && a.closest('#sheet') && !a.closest('.sheet.find')) a.scrollIntoView({ block: 'nearest' });
}
if (window.visualViewport){ window.visualViewport.addEventListener('resize', measureKb); window.visualViewport.addEventListener('scroll', measureKb); }
/* Leitargluggi: lyklaborðið víkur þegar listanum er skrunað eða ýtt á leitartakkann, svo allur listinn sjáist */
(() => {
  const sh = $('#sheet'); let y0 = null;
  const typing = () => { const a = document.activeElement; return sh.classList.contains('find') && a && a.matches('input') && sh.contains(a) ? a : null; };
  sh.addEventListener('touchstart', e => { y0 = e.target.closest('.flist') && typing() ? e.touches[0].clientY : null; }, { passive: true });
  sh.addEventListener('touchmove', e => { if (y0 == null || Math.abs(e.touches[0].clientY - y0) < 12) return; y0 = null; const a = typing(); if (a) a.blur(); }, { passive: true });
  /* reiturinn heldur fókus á meðan ýtt er á niðurstöðu: annars lokast lyklaborðið, listinn færist og snertingin missir marks */
  sh.addEventListener('mousedown', e => { if (typing() && e.target.closest('.flist button')) e.preventDefault(); });
  sh.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; const a = typing(); if (a && a === e.target){ e.preventDefault(); a.blur(); } });
})();
/* Dregið niður í handfanginu eða fyrirsögninni: glugginn fylgir fingrinum og lokast ef dregið er nógu langt eða hratt */
(() => {
  const sh = $('#sheet'); let y0 = null, dy = 0, t0 = 0;
  const reset = () => { y0 = null; sh.classList.remove('drag'); sh.style.translate = ''; };
  sh.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || !sheetOpen() || !e.target.closest('.grab, .sheet-h') || e.target.closest('button, a, input')) return;
    y0 = e.clientY; dy = 0; t0 = e.timeStamp;
  });
  sh.addEventListener('pointermove', e => {
    if (y0 == null) return;
    dy = Math.max(0, e.clientY - y0);
    if (dy > 6){ sh.classList.add('drag'); sh.style.translate = `0 ${Math.round(dy)}px`; }
  });
  sh.addEventListener('pointerup', e => {
    if (y0 == null) return;
    const fast = dy / Math.max(1, e.timeStamp - t0) > 0.55, far = dy > Math.min(160, (sh.offsetHeight || 600) * 0.3);
    reset(); if (far || (dy > 36 && fast)) closeSheet();
  });
  sh.addEventListener('pointercancel', reset);
})();
document.addEventListener('keydown', e => { if (e.key === 'Escape'){ if (document.getElementById('reactPop')) return closeReact(); closeSheet(); } });

/* swapAt: verið er að skipta þeirri æfingu út, annars bætist ný við lotuna */
let exSwapAt = null, exJumped = '';
const calmMq = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
function openExPicker(swapAt = null){
  exSwapAt = swapAt; exJumped = '';
  const warmFirst = draft && draft.type === 'lift' && !(draft.exercises || []).length && !(draft.cardio || []).some(x => x.when === 'pre');
  const warmBtn = warmFirst ? `<button class="cdfirst" data-act="cdfirst"><i class="cdi">${sportIcon('bike', 20)}</i><span>Byrja á upphitun á þrektæki</span><svg class="cdchev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>` : '';
  openSheet(swapAt != null ? `Skipta út: ${exLabel(draft.exercises[swapAt])}` : 'Veldu æfingu', `<input class="in" id="exq" placeholder="Leita á íslensku eða ensku, t.d. lat pulldown" autocomplete="off" enterkeyhint="search" aria-label="Leita að æfingu"><div class="exjump" id="exjump" role="group" aria-label="Flokkar"></div><div id="exlist" class="flist"></div>`, { find: true });
  const q = $('#exq');
  const draw = () => {
    const term = q.value.trim().toLowerCase(), pid = draft ? draft.profileId : state.active;
    const inSession = new Set((draft && draft.exercises || []).map(e => e.exId));
    const recentIds = [...new Set(mySessions(pid).filter(s => s.type === 'lift').sort(byDateDesc).flatMap(s => (s.exercises||[]).map(e => e.exId)))].slice(0, 6);
    const groups = {};
    if (!term && recentIds.length) groups['Nýlega teknar'] = recentIds.map(id => allEx().find(e => e.id === id)).filter(Boolean);
    allEx().filter(e => !term || fold(e.name + ' ' + (e.alias || '')).includes(fold(term))).forEach(e => (groups[e.g || 'Mínar æfingar'] = groups[e.g || 'Mínar æfingar'] || []).push(e));
    const exact = allEx().some(e => e.name.toLowerCase() === term);
    /* „Búa til“ er efst þegar ekkert finnst, annars neðst svo niðurstöðurnar fari ekki niður fyrir */
    const hits = Object.keys(groups).length, make = term && !exact ? `<button class="btn ${hits ? '' : 'primary '}block" style="margin-top:12px" data-newex="${esc(q.value.trim())}">Búa til „${esc(q.value.trim())}“</button>` : '';
    $('#exlist').innerHTML = (term ? '' : warmBtn) + (hits ? '' : make) +
      Object.entries(groups).map(([g, list]) => `<div class="grp" data-grp="${esc(g)}">${esc(g)}</div><ul class="pick">${list.map(e => { const lp = lastPerformance(e.id, draft && draft.id, pid);
        const en = term && e.alias && !fold(e.name).includes(fold(term)) ? e.alias.split(' ').slice(0, 4).join(' ') : '';
        return `<li><button data-pickex="${esc(e.id)}">${esc(e.name)}${en ? `<em class="exen">${esc(en)}</em>` : ''}<span>${inSession.has(e.id) ? 'Í lotunni' : lp ? `Síðast ${setTxt(lp.sets[lp.sets.length - 1])}` : (e.custom ? 'Þín æfing' : '')}</span></button></li>`; }).join('')}</ul>`).join('') + (hits ? make : '');
    $('#exlist').scrollTop = 0;
    const jump = $('#exjump'), names = Object.keys(groups).filter(g => g !== 'Nýlega teknar'); jump.hidden = !!term;
    if (!term) jump.innerHTML = names.map(g => `<button type="button" data-act="exjump" data-g="${esc(g)}">${esc(g)}</button>`).join('');
  };
  /* Flokkurinn sem er efst í listanum er merktur */
  let raf = 0; $('#exlist').addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; const l = $('#exlist'), j = $('#exjump'); if (!l || !j) return; const y = l.getBoundingClientRect().top + 24;
    const cur = [...l.querySelectorAll('[data-grp]')].filter(x => x.getBoundingClientRect().top <= y).pop(), end = l.scrollTop + l.clientHeight >= l.scrollHeight - 2;
    j.querySelectorAll('button').forEach(b => { const on = !(end && exJumped) ? !!cur && b.dataset.g === cur.dataset.grp : b.dataset.g === exJumped; if (on && b.getAttribute('aria-current') !== 'true') j.scrollTo({ left: b.offsetLeft - j.clientWidth / 2 + b.offsetWidth / 2, behavior: calmMq() ? 'auto' : 'smooth' }); b.setAttribute('aria-current', on); }); }); }, { passive: true });
  q.addEventListener('input', draw); draw();
}
const exLabel = ex => ex.name || exName(ex.exId);
/* Haldið inni á æfingu í flipunum efst: skipta henni út eða fjarlægja úr lotunni */
function openExMenu(ei){
  const ex = draft && draft.exercises && draft.exercises[ei]; if (!ex) return;
  const n = ex.sets.length;
  openSheet(exLabel(ex), `<p class="muted" style="margin-top:0">${n ? `${n} skráð sett í þessari lotu` : 'Ekkert sett skráð enn'}</p>
    <button class="btn block" data-act="exswap" data-ei="${ei}">Skipta út fyrir aðra æfingu</button>
    <button class="btn block danger" style="margin-top:10px" data-act="exremove" data-ei="${ei}">Fjarlægja úr lotunni</button>`);
}
/* Farið úr breytingu á setti án þess að vista hana: tölurnar sem voru í vinnslu fyrir næsta sett koma aftur */
function dropEdit(){
  if (!draft || draft.editSet == null) return; const ex = curEx(), prev = draft.editPrev;
  if (ex){ ex.cur = prev || suggestion(ex); ex.touched = !!(prev && draft.editTouched); }
  draft.editSet = null; draft.editPrev = null; draft.editTouched = false;
}
/* Sett í breytingu vistað ef tölunum var breytt. false: ekki hægt, t.d. vantar reps (doneSet segir frá því) */
function commitEdit(){
  if (!draft || draft.editSet == null) return true; const ex = curEx();
  if (ex && ex.touched && ex.sets[draft.editSet]){ doneSet(); return draft.editSet == null; }
  dropEdit(); return true;
}
const leaveEdit = () => { if (!commitEdit()) dropEdit(); };
function resetSetEdit(){ draft.editSet = null; draft.editPrev = null; draft.dropOf = null; draft.setType = 'normal'; }
function removeExercise(ei){
  const exs = draft.exercises, ex = exs[ei]; if (!ex) return;
  if (ex.sets.length && !confirm(`Fjarlægja ${exLabel(ex)} og ${ex.sets.length} skráð sett?`)) return;
  /* niðurtalning sem er í gangi þarf að fylgja sinni æfingu þegar röðin breytist */
  if (draft.timed){ if (draft.timed.ei === ei){ draft.timed = null; timedHalt(); } else if (draft.timed.ei > ei) draft.timed.ei--; }
  if (ei === draft.cur){ resetSetEdit(); draft.cur = Math.max(0, ei - 1); } else if (ei < draft.cur) draft.cur--;
  exs.splice(ei, 1); justLogged = null;
  /* Súpersett með einni æfingu eftir er ekki lengur súpersett */
  const cnt = {}; exs.forEach(e => { if (e.ss) cnt[e.ss] = (cnt[e.ss] || 0) + 1; }); exs.forEach(e => { if (e.ss && cnt[e.ss] < 2) delete e.ss; });
  saveDraft(); closeSheet(); render(); toast(`Fjarlægt úr lotunni: ${exLabel(ex)}`);
}
/* Ný æfing á sama stað. Skráð sett fylgja með ef þau eru mæld eins (þyngd, eigin þyngd eða tími) */
function swapExercise(ei, id){
  const exs = draft.exercises, old = exs[ei], e = allEx().find(x => x.id === id); if (!old || !e) return;
  if (old.exId === id) return closeSheet();
  if (exs.some(x => x.exId === id)) return toast(`${e.name} er þegar í lotunni`);
  const same = exKind(old) === exKind({ exId: id });
  if (!same && old.sets.length && !confirm(`Æfingin ${e.name} er mæld á annan hátt, svo ${old.sets.length} skráð sett eyðast. Skipta samt?`)) return;
  if (draft.timed && draft.timed.ei === ei){ draft.timed = null; timedHalt(); }
  const ex = { exId: id, name: e.name, sets: same ? old.sets : [] };
  if (old.ss) ex.ss = old.ss;
  if (old.t && same) ex.t = { sets: old.t.sets, lo: old.t.lo, hi: old.t.hi, rest: old.t.rest, role: old.t.role, slot: old.t.slot };   /* markmið plansins haldast, en ekki þyngdin sem átti við hina æfinguna */
  ex.cur = suggestion(ex); exs[ei] = ex; resetSetEdit(); draft.cur = ei; justLogged = null;
  saveDraft(); closeSheet(); render(); exTop(); toast(`Ný æfing: ${e.name}`);
}
function pickExercise(id){ if (exSwapAt != null) swapExercise(exSwapAt, id); else addExercise(id); }
function addExercise(id){
  const e = allEx().find(x => x.id === id); if (!e || !draft) return;
  draft.exercises = draft.exercises || [];
  const at = draft.exercises.findIndex(x => x.exId === id);
  if (draft.type === 'lift' && draft.dropOf != null) endDropSilently();   /* drop-sett fylgir ekki yfir í aðra æfingu */
  leaveEdit();
  if (at >= 0) draft.cur = at;
  else { const ex = {exId: id, name: e.name, sets: []}; ex.cur = suggestion(ex); if (draft.type !== 'lift') ex.sets.push({ ...ex.cur }); draft.exercises.push(ex); draft.cur = draft.exercises.length - 1; }
  saveDraft(); closeSheet(); render(); exTop();
}
function openSettings(){
  if (ui.tab !== 'settings') prevTab = ui.tab;
  closeSheet(); ui.tab = 'settings'; render(); window.scrollTo(0, 0);
}
function settingItem(it){
  const hint = it.hint ? `<div class="tiny">${it.hint}</div>` : '';
  if (it.type === 'plates') return `<div class="sitem"><div class="slabel">${it.label}${hint}</div><div class="opts plateopts" role="group" aria-label="${it.label}">${PLATE_KG.map(p =>
    `<button class="chip" data-plate="${p}" aria-pressed="${settings.plates.includes(p)}"><i class="pdot pc-${plateColor(p)}" aria-hidden="true"></i>${fmtIn(p)} kg</button>`).join('')}</div></div>`;
  if (it.type === 'toggle') return `<label class="srow"><span>${it.label}${hint}</span>
    <input type="checkbox" class="switch" data-settoggle="${it.key}" data-on="${it.on}" data-off="${it.off}" ${settings[it.key] === it.on ? 'checked' : ''}></label>`;
  if (it.type === 'number') return `<div class="srow"><label for="set_${it.key}" style="flex:1"><b style="font-weight:600">${it.label}</b>${hint}</label>
    <input class="in" id="set_${it.key}" data-setnum="${it.key}" ${kpf('int', `set-${it.key}`)} placeholder="${it.placeholder || ''}" value="${settings[it.key] ?? ''}" style="max-width:120px;text-align:center"></div>`;
  if (it.type === 'sportpal'){
    const opts = [['classic', 'Klassískt', 'Rólegir, skýrir litir'], ['hraun', 'Hraun og ís', 'Íslensk náttúra: hraun, jökull, mosi og hverir'], ['orka', 'Orka', 'Sterkir og líflegir litir'], ['nordurljos', 'Norðurljós', 'Grænt, blágrænt, fjólublátt og bleikt'],
      ['solarlag', 'Sólarlag', 'Hlýir litir: rauðir, appelsínugulir og bleikir'], ['jokull', 'Jökull', 'Mildir og hógværir litir']];
    const show = [...new Set([...settings.sports, 'lift', 'run', 'swim', 'walk', 'hike', 'bike'])].filter(k => TYPES[k]).slice(0, 6);
    return `<div class="sitem"><div class="slabel">${it.label}<div class="tiny">${it.hint}</div></div><div class="sppal" role="radiogroup" aria-label="${it.label}">
      ${opts.map(([v, n, d]) => `<button class="spopt" role="radio" data-set="sportPalette" data-val="${v}" aria-pressed="${settings.sportPalette === v}" aria-checked="${settings.sportPalette === v}" data-sportpal="${v}">
        <span class="sw" aria-hidden="true">${show.map(k => `<i style="background:var(--c-${k})"></i>`).join('')}</span><span><b>${n}</b><span class="tiny">${d}</span></span></button>`).join('')}</div></div>`;
  }
  if (it.type === 'weekstyle'){
    const sample = [[{ type: 'lift', durationMin: 58 }], [{ type: 'run', distance: 5.2, durationMin: 29 }], [], [{ type: 'run', distance: 3.1, durationMin: 22 }, { type: 'swim', distance: 800, durationMin: 25 }]];
    const names = { dots: 'Punktar', bars: 'Súlurit', tiles: 'Flísar', rings: 'Hringir' }, keep = settings.weekStyle;
    const opts = ['dots', 'bars', 'tiles', 'rings'].map(v => {
      let prev;
      if (v === 'bars') prev = `<span class="wsbars">${[[58, 'lift'], [29, 'run'], [0, 'run'], [47, 'swim']].map(([m, k]) => `<i style="height:${Math.max(4, Math.round(m / 60 * 30))}px;background:${tc(k)}"></i>`).join('')}</span>`;
      else { settings.weekStyle = v; prev = sample.map((l, i) => weekCell(l, i === 1, '', today())).join(''); settings.weekStyle = keep; }
      return `<button class="wsopt" data-set="weekStyle" data-val="${v}" aria-pressed="${weekStyleOf() === v}"><span class="wsprev ws-${v}">${prev}</span><b>${names[v]}</b><span class="tiny">${v === 'dots' ? 'Sjálfgefið' : '&nbsp;'}</span></button>`; }).join('');
    return `<div class="sitem"><div class="slabel">${it.label}${hint}</div><div class="wsgrid">${opts}</div></div>`;
  }
  if (it.type === 'monthstyle') return `<div class="sitem"><div class="slabel">${it.label}${hint}</div><div class="wsgrid">${MONTH_STYLES.map(([v, n]) =>
    `<button class="wsopt" data-set="monthStyle" data-val="${v}" aria-pressed="${monthStyleOf() === v}">${monthPreview(v, ['lift', 'run', 'swim'].map(tc))}<b>${n}</b><span class="tiny">${v === 'calendar' ? 'Sjálfgefið' : '&nbsp;'}</span></button>`).join('')}</div>
    ${settings.homeHidden.includes('month') ? '<p class="tiny mo-off">Spjaldið er falið núna. Kveiktu á „Mánuðurinn“ undir „Forsíðan“ til að sjá það.</p>' : ''}</div>`;
  if (it.type === 'palette'){
    const dark = prefersDark(settings);
    return `<div class="sitem"><div class="slabel">${it.label}</div><div class="swatches" role="group" aria-label="${it.label}">${PALETTES.map(p => { const c = dark ? p.dark : p.light;
      return `<button class="swatch" data-set="palette" data-val="${p.id}" aria-pressed="${settings.palette === p.id}"><span style="background:radial-gradient(circle at 25% 20%, ${c[1]}, transparent 62%), radial-gradient(circle at 85% 30%, ${c[2]}, transparent 60%), radial-gradient(circle at 40% 95%, ${c[3]}, transparent 65%), ${c[0]}"></span>${p.name}</button>`; }).join('')}</div></div>`;
  }
  return `<div class="sitem"><div class="slabel">${it.label}${hint}</div><div class="opts" role="group" aria-label="${it.label}">${it.options.map(([v, l]) =>
    `<button class="chip" data-set="${it.key}" data-val="${v}" aria-pressed="${String(settings[it.key]) === v}">${l}</button>`).join('')}</div></div>`;
}
function renderSettings(){
  const partner = partnerId();
  view.innerHTML = `
    <div class="set-top"><button class="roundbtn glass" data-act="setback" aria-label="Til baka">${ICON.l}</button><h1>Stillingar</h1></div>

    <div class="sec-h">Prófíll</div>
    <div class="glass sgroup">
      <div class="prof">${avatar(me.uid, 84, pname(me.uid))}
        <div class="acts"><button class="btn primary" data-act="photopick">${photoOf(me.uid) ? 'Skipta um mynd' : 'Velja mynd'}</button>
          ${photoOf(me.uid) ? `<button class="btn ghost danger" data-act="photoremove">Fjarlægja mynd</button>` : `<span class="tiny">Annars birtist upphafsstafurinn þinn</span>`}</div></div>
      ${state.profiles.map((p, i) => `<div class="sitem"><label class="slabel" for="pn${i}" style="display:block">${p.id === me.uid ? 'Nafnið þitt' : 'Nafn maka'}</label>
        <div style="padding:0 16px 14px"><input class="in" id="pn${i}" data-pidname="${esc(p.id)}" value="${esc(p.name)}"></div></div>`).join('')}
      <div style="padding:12px 16px"><button class="btn primary block" data-act="savenames">Vista nöfn</button></div>
    </div>

    <div class="sec-h">Um þig</div>
    <div class="glass sgroup">
      <div class="aboutbar flat">
        <div><div class="l">Aldur</div><div class="v">${ageOf(about && about.birthDate) != null ? `${ageOf(about.birthDate)} <small>ára</small>` : '–'}</div></div>
        <div><div class="l">Hæð</div><div class="v">${about && about.heightCm ? `${nf(about.heightCm)} <small>cm</small>` : '–'}</div></div>
        <div><div class="l">Kyn</div><div class="v sm">${about && about.sex ? (SEXES.find(([v]) => v === about.sex) || [, '–'])[1] : '–'}</div></div>
      </div>
      <div class="srow"><span>Upplýsingar og markmið<div class="tiny">Aðeins þú sérð þetta</div></span><button class="btn" data-act="aboutedit">Breyta</button></div>
      <div class="srow"><span>Mælingar og framþróun<div class="tiny">${measurements.length ? `${measurements.length} mælingar skráðar` : 'Þyngd, fituprósenta, ummál, hvíldarpúls'}</div></span><button class="btn" data-act="bodyopen">Opna</button></div>
    </div>

    <div class="sec-h">Útlit</div>
    <div class="glass sgroup">${SCHEMA.appearance.map(settingItem).join('')}</div>

    <div class="sec-h">Forsíðan</div>
    ${cardList()}

    <div class="sec-h">Flipar neðst</div>
    <div class="glass sgroup">${OPTIONAL_TABS.map(t => `<label class="srow"><span>${t.name}</span>
      <input type="checkbox" class="switch" data-tabtoggle="${t.id}" ${settings.tabsHidden.includes(t.id) ? '' : 'checked'}></label>`).join('')}</div>

    ${food ? food.settings() : ''}
    <div class="sec-h">Íþróttir</div>
    <div class="glass sgroup">
      <div class="sitem"><div class="slabel">Íþróttir sem birtast við skráningu<div class="tiny">Hinar eru alltaf aðgengilegar undir „Fleiri íþróttir“.</div></div></div>
      ${Object.keys(TYPES).map(k => `<label class="srow"><span class="sportrow"><i style="background:${tc(k)}"></i>${TYPES[k].name}<span class="tiny">${TYPES[k].hint}</span></span>
        <input type="checkbox" class="switch" data-sporttoggle="${k}" ${sportOn(k) ? 'checked' : ''}></label>`).join('')}
    </div>

    <div class="sec-h">Skráning</div>
    <div class="glass sgroup">${SCHEMA.logging.map(settingItem).join('')}</div>

    <div class="sec-h">Vinir og maki</div>
    <div class="glass sgroup">
      <div class="sitem"><div class="slabel">Hvað sjá vinir af æfingunum þínum?<div class="tiny">Vinir sjá ekkert nema þú leyfir það. Makinn sér alltaf allt.</div></div>
        <div class="visopts" role="radiogroup" aria-label="Hvað sjá vinir">${Object.entries(VIS).map(([k, o]) => `<button class="visopt" role="radio" data-vis="${k}" aria-checked="${visOf(me.uid) === k}" aria-pressed="${visOf(me.uid) === k}">
          <span class="rd" aria-hidden="true"></span><span><b>${o.name}</b><span class="tiny">${o.desc}</span></span></button>`).join('')}</div>
        ${profOf(me.uid).shareFrom && ['summary', 'full'].includes(visOf(me.uid)) ? `<p class="tiny" style="padding:0 16px 12px;margin:0">Deilt frá ${fmtDate(profOf(me.uid).shareFrom.slice(0, 10))}, eldri æfingum er ekki deilt. <button class="linkbtn" data-act="visall">Deila líka eldri</button></p>` : ''}</div>
      ${myPerson ? `<div class="srow"><span>Vinakóðinn þinn<div class="tiny">${esc(myPerson.code)}</div></span><button class="btn" data-act="sharecode">Deila</button></div>` : ''}
      ${partner ? '' : `<div class="srow"><span>Maki<div class="tiny">Enginn tengdur ennþá</div></span><button class="btn" data-act="invite">Bjóða</button></div>`}
      ${partner && Store.leaveHousehold ? `<div class="srow"><span>Maki<div class="tiny">${esc(pname(partner))}. Þið sjáið allar æfingar hvort hjá öðru.</div></span><button class="btn danger" data-act="splitopen">Slíta tengingu</button></div>` : ''}
    </div>

    <div class="sec-h">Gögn</div>
    <div class="glass sgroup">
      <div class="srow"><span>Flytja út gögn<div class="tiny">Excel, CSV eða fullt afrit (JSON)</div></span><button class="btn primary" data-act="exportopen">Opna</button></div>
      <div class="srow"><span>Lesa inn afrit<div class="tiny">Úr prufuútgáfunni eða eldra afriti</div></span><label class="btn" style="display:grid;place-items:center">Velja skrá<input type="file" accept=".json,application/json" id="importFile" hidden></label></div>
    </div>

    <div class="sec-h">Hjálp og ábendingar</div>
    <div class="glass sgroup">
      <button class="srow fbrow" data-act="newsopen"><span class="fbic" aria-hidden="true">✨</span><span>Nýjungar í útgáfu ${NEWS}<div class="tiny">Þyngdarhjól þegar þú skráir lyftingar</div></span>${ICON.r}</button>
      <button class="srow fbrow" data-act="fbopen" data-v="idea"><span class="fbic" aria-hidden="true">💡</span><span>Senda hugmynd<div class="tiny">Viðbót eða breyting sem væri gaman að sjá</div></span>${ICON.r}</button>
      <button class="srow fbrow" data-act="fbopen" data-v="bug"><span class="fbic" aria-hidden="true">🐞</span><span>Tilkynna villu<div class="tiny">Eitthvað virkar ekki eins og það á að gera</div></span>${ICON.r}</button>
      <button class="srow fbrow" data-act="fbopen" data-v="other"><span class="fbic" aria-hidden="true">💬</span><span>Annað<div class="tiny">Hrós, spurning eða annað</div></span>${ICON.r}</button>
    </div>

    ${!standalone() ? `<div class="sec-h">App</div>
    <div class="glass sgroup"><button class="srow fbrow" data-act="installhelp"><span class="fbic" aria-hidden="true">📲</span><span>Setja upp á heimaskjá<div class="tiny">Opnast eins og app og virkar án nets</div></span>${ICON.r}</button></div>` : ''}

    <div class="sec-h">Persónuvernd</div>
    <div class="glass sgroup">
      <label class="srow"><span>Nafnlaus notkunartölfræði<div class="tiny">Hjálpar til við að bæta appið, t.d. hvaða íþróttir, æfingar og útlit eru mest notuð og hve oft appinu er deilt. Aðeins samtölur eru sendar, aldrei nafn þitt, æfingarnar sjálfar eða mælingar.</div></span>
        <input type="checkbox" class="switch" data-settoggle="analytics" data-on="on" data-off="off" ${settings.analytics !== 'off' ? 'checked' : ''}></label>
    </div>

    <div class="sec-h">Aðgangur</div>
    <div class="glass sgroup">
      <div class="srow"><span>Innskráð${me.email ? `<div class="tiny">${esc(me.email)}</div>` : ''}</span><button class="btn danger" data-act="signout">Skrá út</button></div>
      ${Store.deleteAccount ? `<div class="srow"><span>Eyða aðgangi<div class="tiny">Aðgangurinn og öll gögnin þín hverfa endanlega</div></span><button class="btn danger" data-act="delopen">Eyða</button></div>` : ''}
    </div>
    <button class="btn ghost block kbonly" style="margin-top:12px" data-act="kbhelp">Flýtilyklar á lyklaborði</button>
    <div class="soon">Fleiri stillingar bætast hér við eftir því sem appið stækkar.<br>${state.sessions.length} æfingar skráðar. Útgáfa ${APP_VERSION} · <a href="../?kynning">Um Æfingabókina</a><br><span class="tiny">Vöðvakortið byggir á <a href="https://www.z-anatomy.com" target="_blank" rel="noopener">Z-Anatomy</a> (CC BY-SA 4.0).</span></div>`;
  const f = $('#importFile'); if (f) f.addEventListener('change', importFile);
  setupReorder($('#homeorder'));
}
/* Spjöld forsíðunnar: röð og sýnileiki á einum stað. Sami listi er í Stillingum og í glugganum „Raða spjöldum“ á forsíðunni.
   Næringin er aðeins með hjá þeim sem hafa hana og rofinn hennar er stillingin `food`. */
let cardDrag = false;
function cardList(id = 'homeorder'){
  const wide = window.matchMedia && window.matchMedia('(min-width: 1000px) and (orientation: landscape)').matches;
  return `<p class="tiny hohint">Dragðu í ${GRIP} til að breyta röðinni og slökktu á því sem þú vilt ekki sjá.${wide ? ' <span>Á breiðum skjá eru dálkarnir tveir og röðin gildir í hvorum fyrir sig.</span>' : ''}</p>
    <div class="glass sgroup" id="${id}">${settings.homeCards.filter(id => id !== 'food' || food).map(id => { const c = HOME_CARDS.find(x => x.id === id), f = id === 'food', on = f ? settings.food !== 'off' : !settings.homeHidden.includes(id);
      return `<div class="orow ${on ? '' : 'off'}" data-hc="${id}"><button type="button" class="handle" aria-label="Færa ${c.name}. Notaðu örvatakkana upp og niður." data-hc="${id}">${GRIP}</button><span>${c.name}</span>
        <input type="checkbox" class="switch" ${f ? 'data-settoggle="food" data-on="on" data-off="off"' : `data-homecard="${id}"`} aria-label="Sýna ${c.name}" ${on ? 'checked' : ''}></div>`; }).join('')}</div>`;
}
function openCards(){ openSheet('Raða spjöldum', `${cardList('cardorder')}<button class="btn block" style="margin-top:12px" data-act="cardstyle">Breyta útliti spjalda</button>`); setupReorder($('#cardorder')); }
/* Dregið með fingri eða mús: röðin sem haldið er í fylgir fingrinum, hinar víkja og glugginn eða síðan skrunar við brúnirnar.
   Skjalinu er ekki breytt fyrr en sleppt er. Örvatakkar gera það sama á lyklaborði. */
function setupReorder(list){
  if (!list) return;
  const all = () => [...list.querySelectorAll('.orow')], calm = calmMq;
  const commit = () => {
    /* Spjald sem er ekki í listanum (næringin áður en hún er sótt) heldur sæti sínu */
    const seen = all().map(r => r.dataset.hc); let i = 0; const order = settings.homeCards.map(id => seen.includes(id) ? seen[i++] : id);
    if (order.join() === settings.homeCards.join()) return;
    settings = normalize({ ...settings, homeCards: order }); writeLocal(settings);
    clearTimeout(setSaveT); if (me && Store.saveSettings) setSaveT = setTimeout(() => Store.saveSettings(me.uid, settings).catch(() => {}), 600);
    if (ui.tab === 'home') render();   /* forsíðan á bak við gluggann breytist um leið */
  };
  const slide = (row, dy) => { if (calm() || Math.abs(dy) < 1 || !row.animate) return; row.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.22,.8,.28,1)' }); };
  list.querySelectorAll('.handle').forEach(h => {
    h.addEventListener('pointerdown', e => {
      if (e.button > 0 || cardDrag) return; e.preventDefault(); h.focus({ preventScroll: true });
      const row = h.closest('.orow'), rows = all(), from = rows.indexOf(row), box = rows.map(r => { const b = r.getBoundingClientRect(); return [b.top, b.height]; });
      const sheet = h.closest('#sheet'), top = () => sheet ? sheet.scrollTop : window.scrollY, y0 = e.clientY, s0 = top(); let y = y0, to = from, raf = 0;
      cardDrag = true; row.classList.add('dragging'); list.classList.add('reordering'); try { h.setPointerCapture(e.pointerId); } catch(_){} try { navigator.vibrate && navigator.vibrate(8); } catch(_){}
      const paint = () => {
        const lim = [box[0][0] - box[from][0], box[rows.length - 1][0] + box[rows.length - 1][1] - box[from][0] - box[from][1]], dy = Math.max(lim[0], Math.min(lim[1], y - y0 + top() - s0)), t0 = box[from][0] + dy, b0 = t0 + box[from][1], half = i => box[i][0] + box[i][1] / 2;
        to = rows.reduce((n, r, i) => i > from && b0 > half(i) ? n + 1 : i < from && t0 < half(i) ? n - 1 : n, from);   /* röð víkur þegar farið er yfir miðju hennar */
        row.style.transform = `translateY(${dy}px)`;
        rows.forEach((r, i) => { if (i !== from) r.style.transform = i > from && i <= to ? `translateY(${-box[from][1]}px)` : i < from && i >= to ? `translateY(${box[from][1]}px)` : ''; });
      };
      /* Skrunar aðeins á meðan endi listans er utan skjásins (í síma þarf hann að komast upp fyrir valmyndina neðst) */
      const edge = () => { raf = 0; const m = sheet ? 80 : 120, b = sheet ? sheet.getBoundingClientRect() : { top: 0, bottom: window.innerHeight }, l = list.getBoundingClientRect(), up = b.top + m - y, dn = y - (b.bottom - m);
        const v = up > 0 && l.top < b.top + m ? -up : dn > 0 && l.bottom > b.bottom - m ? dn : 0; if (!v) return;
        const was = top(); (sheet || window).scrollBy(0, Math.max(-14, Math.min(14, v / 5))); if (top() !== was){ paint(); raf = requestAnimationFrame(edge); } };
      const move = ev => { y = ev.clientY; paint(); if (!raf && window.requestAnimationFrame) raf = requestAnimationFrame(edge); };
      const up = ev => {
        ['pointermove', 'pointerup', 'pointercancel'].forEach((n, i) => h.removeEventListener(n, i ? up : move)); if (raf) cancelAnimationFrame(raf);
        const was = row.getBoundingClientRect().top, off = ev.type === 'pointercancel';
        rows.forEach(r => r.style.transform = ''); row.classList.remove('dragging'); list.classList.remove('reordering');
        if (!off && to !== from) list.insertBefore(row, to > from ? rows[to].nextSibling : rows[to]);
        slide(row, was - row.getBoundingClientRect().top); cardDrag = false;
        try { h.focus({ preventScroll: true }); } catch(_){}
        if (!off) commit(); if (pendingRender) softRender();
      };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
    h.addEventListener('keydown', e => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault(); const row = h.closest('.orow'), o = e.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling; if (!o) return;
      const a = row.getBoundingClientRect().top, b = o.getBoundingClientRect().top;
      if (e.key === 'ArrowUp') list.insertBefore(row, o); else list.insertBefore(o, row);
      slide(row, a - row.getBoundingClientRect().top); slide(o, b - o.getBoundingClientRect().top);
      h.focus(); commit();
    });
  });
}
async function invite(){
  /* Fyrri maki fór úr heimilinu og það er læst: boðið þarf kóða. Ekki beðið eftir skrifinu, deiligluggi símans opnast aðeins beint eftir smellinn. */
  if (household && household.locked && !household.invite){ household.invite = Store.newKey(); Store.setInvite(hid, household.invite).catch(fail('Boð')); }
  const link = inviteLink(), text = 'Vertu með í Æfingabókinni minni';
  try {
    if (navigator.share){ await navigator.share({title: 'Æfingabókin', text, url: link}); trackShare('partner'); return; }
  } catch(e){ if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(link); trackShare('partner'); toast('Hlekkur afritaður'); }
  catch(e){ openSheet('Boðshlekkur', `<p class="muted" style="margin-top:0">Sendu makanum þennan hlekk:</p><input class="in" readonly value="${esc(link)}">`); }
}

/* ---------- Slíta tengingu við maka og eyða aðgangi (3.17) ----------
   Verkið sjálft er í store.js (`leaveHousehold`, `deleteAccount`). Hér er hlustun stöðvuð á meðan, svo hálfflutt gögn sjáist ekki og appið
   skrifi ekkert til baka sem verið er að eyða. */
function openSplit(){
  const p = partnerId(); if (!p) return;
  if (draft) return toast('Vistaðu eða lokaðu æfingunni sem er í vinnslu fyrst');
  const n = esc(pname(p)), fr = social.friends.find(f => f.uid === p);
  openSheet('Slíta tengingu við maka', `<p style="margin-top:0">Þú og ${n} hættið strax að sjá æfingar hvort hjá öðru.</p>
    <ul class="plainlist">
      <li>Þú heldur öllum þínum æfingum, markmiðum og mælingum, og ${n} heldur sínum.</li>
      <li>Æfingaheiti sem þið bjugguð til fylgja ykkur báðum.</li>
      <li>${n} fær enga tilkynningu, en sér að þú ert ekki lengur í appinu sem maki.</li>
      <li>Ekki er hægt að tengjast aftur sem makar á sömu aðgöngum. Þið getið samt verið vinir í appinu.</li>
    </ul>
    ${fr ? `<label class="srow" style="padding:12px 0"><span>Hætta líka að vera vinir í appinu<div class="tiny">Annars sjáið þið áfram það sem þið deilið með vinum.</div></span><input type="checkbox" class="switch" id="splitfr" checked></label>` : ''}
    <p class="tiny">Ef þú notar appið í fleiri tækjum skaltu opna það þar fyrst, svo allt sem þú hefur skráð sé komið inn.</p>
    <button class="cta dangerbg" data-act="splitgo">Slíta tengingu</button><button class="btn ghost block" style="margin-top:8px" data-act="sheetclose">Hætta við</button>`);
}
/* Hlustun og biðtímar stöðvast. `gate` = 'work': skjár sem segir hvað er í gangi. */
function pauseApp(msg){
  closeSheet(); clearTimeout(syncT); clearTimeout(setSaveT); detachAll(); gate = 'work'; gateMsg = msg; render(); window.scrollTo(0, 0);
}
let quietStart = false;   /* engir kynningargluggar eða uppgjör beint á eftir */
const keepOpen = e => { e.preventDefault(); e.returnValue = ''; };   /* vafrinn spyr áður en síðunni er lokað í miðju kafi */
async function doSplit(){
  const p = partnerId(), box = $('#splitfr'), fr = box && box.checked ? social.friends.find(f => f.uid === p) : null; if (!p) return;
  if (navigator.onLine === false) return toast('Þetta er aðeins hægt með netsambandi');
  if (Store.saveSettings) Store.saveSettings(me.uid, settings).catch(() => {});   /* `pauseApp` stöðvar vistun sem bíður */
  quietStart = true; pauseApp('Æfingarnar þínar eru fluttar. Ekki loka appinu á meðan.'); window.addEventListener('beforeunload', keepOpen);
  const was = hid;
  try { await Store.leaveHousehold(me.uid, was); if (fr) await Store.removeFriend(fr.fid); }
  catch (e){ console.error(e); }
  window.removeEventListener('beforeunload', keepOpen);
  LS.set(activeKey(), null); ui.tab = 'home'; await afterAuth(me);
  if (hid && hid !== was) toast('Tengingunni hefur verið slitið'); else openSheet('Það tókst ekki að slíta tengingunni', `<p style="margin-top:0">Ekkert hefur tapast og þið eruð enn tengd. Athugaðu netsambandið og reyndu aftur í Stillingum.</p><button class="cta" data-act="sheetclose">Loka</button>`);
}
let delErr = '';
function openDelete(){
  const p = partnerId(), pw = me.provider === 'password';
  openSheet('Eyða aðgangi', `<p style="margin-top:0">Þetta er ekki hægt að taka til baka. Eftirfarandi hverfur endanlega:</p>
    <ul class="plainlist">
      <li>Allar æfingarnar þínar, markmið, mælingar og stillingar.</li>
      <li>Nafn, mynd, netfang og vinakóði, og tengslin við vini.</li>
      <li>Hrós og athugasemdir frá þér hjá vinum, og áskoranir sem þú stofnaðir.</li>
    </ul>
    ${p ? `<p>${esc(pname(p))} heldur sínum æfingum.</p>` : ''}
    <p class="tiny">Nafnlausar samtölur um notkun standa eftir. Þær tengjast þér ekki.</p>
    <div class="srow" style="padding:12px 0"><span>Viltu eiga afrit?<div class="tiny">Excel, CSV eða fullt afrit (JSON)</div></span><button class="btn" data-act="exportopen">Flytja út</button></div>
    ${pw ? `<div class="ff"><label for="delpw">Lykilorðið þitt</label><input class="in" id="delpw" type="password" autocomplete="current-password"></div>` : ''}
    <label class="srow" style="padding:12px 0"><span>Ég skil að gögnin koma ekki aftur</span><input type="checkbox" class="switch" id="delok"></label>
    <div class="autherr" id="delerr" role="alert" ${delErr ? '' : 'hidden'}>${esc(delErr)}</div>
    <button class="cta dangerbg" data-act="delgo" id="delgo" disabled>${pw ? 'Eyða aðgangi' : 'Staðfesta með Google og eyða'}</button><button class="btn ghost block" style="margin-top:8px" data-act="sheetclose">Hætta við</button>`);
  delErr = ''; const c = $('#delok'); c.addEventListener('change', () => { $('#delgo').disabled = !c.checked; });
}
async function doDelete(){
  const f = $('#delpw'), box = $('#delerr'), b = $('#delgo'), say = t => { if (box.isConnected){ box.textContent = t; box.hidden = !t; b.disabled = false; } };
  if (navigator.onLine === false) return say('Þetta er aðeins hægt með netsambandi.');
  if (f && !f.value) return say('Sláðu inn lykilorðið þitt.');
  b.disabled = true; box.hidden = true;
  try { await Store.reauth(f ? f.value : null); }   /* fyrsta kallið eftir smellinn: Google-glugginn opnast ekki annars */
  catch (e){ const c = String((e && e.code) || '');
    return say(/popup-closed|cancelled-popup|user-cancelled/.test(c) ? '' : /user-mismatch/.test(c) ? 'Þetta er ekki sami Google-reikningur og þú notar í appinu.'
      : /wrong-password|invalid-credential|invalid-login/.test(c) ? 'Lykilorðið er rangt.' : /popup-blocked|operation-not-supported/.test(c) ? 'Vafrinn lokaði á Google-gluggann. Skráðu þig út og aftur inn og eyddu aðganginum strax á eftir.' : authErrorText(e)); }
  runDelete();
}
async function runDelete(){
  const u = me; draft = null; saveDraft(); pauseApp('Gögnunum þínum er eytt. Ekki loka appinu á meðan.'); window.addEventListener('beforeunload', keepOpen);
  /* Rétt áður en aðganginum sjálfum er eytt, því síðan endurræsist um leið (store.js) */
  const last = () => { window.removeEventListener('beforeunload', keepOpen);
    try { Object.keys(localStorage).filter(k => k.startsWith('aefingabokin.') && k !== 'aefingabokin.wipe').forEach(k => localStorage.removeItem(k)); sessionStorage.setItem('aefingabokin.gone', '1'); } catch(e){} };
  try { await Store.deleteAccount(u.uid, s => { if (s === 'last') last(); });
    if (gate === 'work'){ me = null; authMode = 'start'; authInfo = goneTxt(); gate = 'login'; render(); }
  } catch (e){ console.error(e); window.removeEventListener('beforeunload', keepOpen); goneTxt(); gate = 'delfail'; render(); }
}
/* Síðan endurræsist þegar aðganginum hefur verið eytt: skilaboðin bíða í flipanum */
const goneTxt = () => { try { if (!sessionStorage.getItem('aefingabokin.gone')) return ''; sessionStorage.removeItem('aefingabokin.gone'); } catch(e){ return ''; } return 'Aðganginum þínum og öllum gögnunum hefur verið eytt.'; };

let downloadsCap = null;
if (window.claude && typeof window.claude.use === 'function') window.claude.use('downloads').then(d => { downloadsCap = d; }).catch(() => {});
async function exportData(){
  const data = JSON.stringify({version: 4, profiles: state.profiles, customExercises: state.customExercises, sessions: state.sessions, about, measurements, goals: myGoals, ...(food ? { food: await food.data() } : {}), exportedAt: new Date().toISOString()}, null, 2);
  deliverFile(new Blob([data], {type: 'application/json'}), `aefingabokin-${today()}.json`);
}
let importData = null;
function importFile(e){
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      if (!Array.isArray(d.sessions) || !Array.isArray(d.profiles)) throw 0;
      importData = d;
      const opts = sel => `<option value="">Sleppa</option>` + state.profiles.map(p => `<option value="${esc(p.id)}" ${p.id === sel ? 'selected' : ''}>${esc(pname(p.id))}</option>`).join('');
      openSheet('Hver á hvaða æfingar?', `<p class="muted" style="margin-top:0">Í afritinu eru ${d.sessions.length} æfingar. Veldu hvert þær eiga að fara.</p>
        ${d.profiles.map((p, i) => { const n = d.sessions.filter(s => s.profileId === p.id).length;
          const guess = (state.profiles.find(q => (q.name || '').trim().toLowerCase() === (p.name || '').trim().toLowerCase()) || state.profiles[i] || {}).id;
          return `<label class="f" for="map${i}">${esc(p.name || 'Án nafns')} (${n} æfingar)</label><select class="in" id="map${i}" data-map="${esc(p.id)}">${opts(guess)}</select>`; }).join('')}
        <button class="cta" data-act="doimport">Lesa inn</button>`);
    } catch(err){ toast('Skráin er ekki afrit úr Æfingabókinni'); }
  };
  r.readAsText(f);
}
async function doImport(){
  const map = {};
  document.querySelectorAll('[data-map]').forEach(s => { if (s.value) map[s.dataset.map] = s.value; });
  /* Aðeins heilar æfingar fara í gagnagrunninn: æfing án dagsetningar eða með gölluðum settum felldi áður Vikuna og Söguna */
  const wellFormed = s => s && typeof s.id === 'string' && s.id && typeof s.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.date) && !isNaN(parseYmd(s.date)) && typeof s.type === 'string';
  const all = (Array.isArray(importData.sessions) ? importData.sessions : []).filter(s => s && map[s.profileId]);
  const sessions = all.filter(wellFormed).map(s => {
    const c = JSON.parse(JSON.stringify(s)); c.profileId = map[s.profileId]; c.createdBy = c.createdBy || me.uid;
    if (c.exercises != null) c.exercises = (Array.isArray(c.exercises) ? c.exercises : []).filter(e => e && typeof e === 'object').map(e => ({ ...e, sets: (Array.isArray(e.sets) ? e.sets : []).filter(st => st && typeof st === 'object') }));
    Object.keys(c).forEach(k => c[k] === undefined && delete c[k]); return c; });
  const skipped = all.length - sessions.length;
  const exercises = (importData.customExercises || []).filter(x => x && x.id);
  closeSheet(); toast('Les inn…');
  try { await Store.importAll(hid, sessions, exercises); toast(`${sessions.length} æfingar lesnar inn${skipped ? `, ${skipped} gölluðum sleppt` : ''}`); }
  catch(e){ console.error(e); toast('Innlestur tókst ekki'); }
}
let toastT;
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); }

function tick(){
  if (!draft || gate !== 'app') return;
  if (draft.timed && !timedIv) timedRun();   /* niðurtalning heldur áfram eftir að appið er opnað aftur */
  if (kp) kp.tick();
  const sEl = view.querySelector('[data-timer="session"]'); if (sEl && draft.startedAt) sEl.textContent = fmtClock(Date.now() - draft.startedAt);
  const rEl = view.querySelector('[data-timer="rest"]');
  if (rEl && draft.lastSetAt){ const ms = Date.now() - draft.lastSetAt, box = rEl.closest('[data-rest]');
    if (ms > 15 * 60000) box.style.display = 'none'; else rEl.textContent = fmtClock(ms);
    const tgt = +box.dataset.target; if (tgt && ms >= tgt * 1000 && !box.classList.contains('ready')){ box.classList.add('ready'); const h = box.querySelector('[data-resthint]'); if (h) h.textContent = 'Tilbúin(n) í næsta sett';
      if (navigator.vibrate && draft.lastBuzz !== draft.lastSetAt){ draft.lastBuzz = draft.lastSetAt; try { navigator.vibrate([180, 80, 180]); } catch(e){} } } }
}
const tickTimer = setInterval(tick, 1000);

/* ---------- Innskráning og heimili ---------- */
async function loadAbout(){
  if (!Store.getAbout) return;
  try { about = await Store.getAbout(me.uid); } catch(e){ console.warn('about', e); }
}
async function loadSettings(){
  if (!Store.getSettings) return;
  try {
    const remote = await Store.getSettings(me.uid), last = LS.get('aefingabokin.uid'); LS.set('aefingabokin.uid', me.uid);
    if (!remote && last && last !== me.uid) settings = normalize({ palette: settings.palette, theme: settings.theme, lang: settings.lang });   /* nýr notandi á tæki sem annar átti: aðeins útlit og tungumál fylgja */
    if (remote){ settings = normalize(remote); applyAppearance(settings); writeLocal(settings); }
    else Store.saveSettings(me.uid, settings).catch(() => {});
  } catch(e){ console.warn('settings', e); }
}
function setSetting(key, value){
  if (!newSignup && ['weekStyle', 'palette', 'theme', 'sportPalette'].includes(key)) trackAppearance(key, settings[key], value);
  settings = normalize({ ...settings, [key]: value }); commitSettings();
  if (key === 'lang'){ applyLang(value); render(); }
}
function commitSettings(){
  applyAppearance(settings); writeLocal(settings);
  clearTimeout(setSaveT);
  if (me && Store.saveSettings) setSaveT = setTimeout(() => Store.saveSettings(me.uid, settings).catch(e => console.warn(e)), 600);
  render();
}
function toggleIn(list, id, on){ const set = new Set(list); on ? set.add(id) : set.delete(id); return [...set]; }
function clearParam(name){
  try { const u = new URL(location.href); u.searchParams.delete(name); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch(e){}
}
function clearJoinParam(){ joinTarget = null; clearParam('join'); }
/* ---------- Hreinsun gagna sem koma að utan ----------
   Maki, vinir og afrit (JSON) geta skrifað hvað sem er í reitina: öryggisreglurnar sjá aðeins hver skrifar, ekki innihaldið. Hér verða tölureitir
   alltaf tölur, textareitir alltaf texti og tegundir aðeins þær sem appið þekkir, um leið og gögnin berast. Þannig kemst HTML ekki inn í gegnum reit
   sem á að vera tala, og gölluð gögn frá einum fella ekki skjáinn hjá öðrum. Texti er auk þess alltaf settur í HTML með `esc`. Próf: dev/test-oryggi.mjs. */
const has_ = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v), isDay = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const objs = l => Array.isArray(l) ? l.filter(isObj) : [];
function fixNums(o, keys){ keys.forEach(k => { if (o[k] != null && typeof o[k] !== 'number') o[k] = num(o[k]); }); return o; }
function fixStrs(o, keys){ keys.forEach(k => { if (o[k] != null && typeof o[k] !== 'string') o[k] = typeof o[k] === 'object' ? '' : String(o[k]); if (o[k] in {}) o[k] = ''; }); return o; }
const ACT_NUM = ['distance', 'durationMin', 'avgHr', 'elevation', 'runs', 'rounds', 'score', 'par', 'points', 'balls', 'longest', 'resTime', 'resRounds', 'resReps', 'exerciseCount', 'setCount', 'volume'];
const ACT_STR = ['type', 'sub', 'title', 'notes', 'result', 'course', 'pool', 'box', 'grade', 'wod', 'wodDesc', 'wodFormat', 'resScore', 'rx', 'pb', 'intensity', 'effort', 'effortAuto', 'createdAt', 'source'];
function cleanExs(list){
  return objs(list).map(e => {
    fixStrs(e, ['exId', 'name', 'note']);
    if (e.ss != null && !/^[A-H]$/.test(e.ss)) delete e.ss;
    if (isObj(e.t)){ fixNums(e.t, ['sets', 'lo', 'hi', 'rest', 'kg', 'reps']); if (e.t.trend && !/^[+−-]?[\d.,]+ kg$/.test(e.t.trend)) e.t.trend = ''; } else delete e.t;
    e.sets = objs(e.sets).map(st => { fixNums(st, ['kg', 'reps', 'sec', 'add', 'bw']); if (st.type != null && !['warm', 'drop', 'fail'].includes(st.type)) delete st.type; return st; });
    return e;
  });
}
/* Æfing (eigin, maka eða úr afriti) og yfirlit æfingar frá vini: sömu reitir */
function cleanSess(x){
  fixNums(x, ACT_NUM); fixStrs(x, ACT_STR); if (!x.type) x.type = 'other';
  if (x.type === 'yoga' && x.sub === 'pilates') x.type = 'pilates';   /* var undirflokkur í jóga fram að 3.18 */
  if (x.intensity && !has_(INTENSITY, x.intensity)) x.intensity = null;
  if (x.effort && !has_(EFFORT, x.effort)) x.effort = null;
  if (x.effortAuto && !has_(EFFORT, x.effortAuto)) delete x.effortAuto;
  if (x.wodFormat && !has_(WOD_FORMATS, x.wodFormat)) x.wodFormat = null;
  if (x.prs != null) x.prs = objs(x.prs).map(p => { fixStrs(p, ['key', 'name']); p.key = p.key || ''; if (!has_(PB_KIND, p.kind)) p.kind = 'reps'; return fixNums(p, ['value', 'rounds', 'reps']); });
  if (x.spa != null) x.spa = objs(x.spa).filter(t => has_(SPA, t.kind)).map(t => fixNums(t, ['min', 'n']));
  if (x.cardio != null) x.cardio = objs(x.cardio).map(c => { if (!has_(MACHINES, c.machine)) c.machine = 'other'; if (!has_(CARDIO_WHEN, c.when)) c.when = 'pre'; return fixNums(c, ['min', 'dist', 'kcal']); });
  if (x.stretch != null) x.stretch = isObj(x.stretch) ? fixNums(x.stretch, ['min']) : null;
  if (x.plan != null){ if (isObj(x.plan)){ fixStrs(x.plan, ['goal', 'level', 'combo']); x.plan.groups = (Array.isArray(x.plan.groups) ? x.plan.groups : []).filter(g => has_(GROUPS, g)); } else delete x.plan; }
  if (x.exercises != null) x.exercises = cleanExs(x.exercises);
  if (x.detail != null){ if (isObj(x.detail)){ fixStrs(x.detail, ['notes', 'wodDesc']); if (x.detail.exercises != null) x.detail.exercises = cleanExs(x.detail.exercises); } else x.detail = null; }
  if (x.kudos != null && !isObj(x.kudos)) x.kudos = {};
  return x;
}
const cleanActs = l => objs(l).filter(x => isDay(x.date)).map(cleanSess);   /* án dagsetningar er ekki hægt að sýna æfingu */
const cleanGoals = l => objs(l).map(g => { fixStrs(g, ['type', 'activity', 'metric', 'exId', 'exName', 'text', 'status', 'achievedAt', 'deadline', 'start', 'end']); fixNums(g, ['kg', 'reps', 'target', 'distance', 'timeMin']);
  if (g.tags != null) g.tags = (Array.isArray(g.tags) ? g.tags : []).filter(t => typeof t === 'string'); if (g.kudos != null && !isObj(g.kudos)) g.kudos = {}; if (g.progress != null && !isObj(g.progress)) g.progress = {}; return g; });
const cleanNotes = l => objs(l).filter(c => typeof c.at === 'string' && !isNaN(new Date(c.at))).map(c => fixStrs(c, ['from', 'name', 'text', 'what', 'sid', 'kind']));
const PHOTO_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
const cleanPerson = p => { fixStrs(p, ['name', 'code']); if (p.photo != null && !(typeof p.photo === 'string' && PHOTO_OK.test(p.photo))) delete p.photo; return p; };
function applyData(data){
  if (data.household){
    household = data.household;
    const profs = household.profiles = isObj(household.profiles) ? household.profiles : {};
    Object.keys(profs).forEach(k => { if (isObj(profs[k])) fixStrs(profs[k], ['name', 'visibility', 'shareFrom']); else delete profs[k]; });
    state.profiles = (household.members || []).map(id => ({id, name: (profs[id] && profs[id].name) || ''}));
  }
  if (data.sessions) state.sessions = cleanActs(data.sessions);
  if (data.exercises) state.customExercises = objs(data.exercises).map(e => fixStrs({...e, custom: true}, ['name', 'g', 'alias', 'kind'])).filter(e => e.name).map(e => ({...e, g: e.g || 'Mínar æfingar'}));
  if (me) state.profiles.forEach(p => { if (p.id !== me.uid && Store.getPerson) loadPerson(p.id); });
  if (draft && household && me && !(household.members || []).includes(draft.profileId)) draft.profileId = me.uid;   /* makinn fór á meðan æfing var skráð á hann */
  const saved = LS.get(activeKey());
  state.active = state.profiles.some(p => p.id === saved) ? saved : me.uid;
}
function attach(tab){
  attachGoals();
  if (Store.subscribeInbox && !inboxUnsub) inboxUnsub = Store.subscribeInbox(me.uid, list => { inbox = cleanNotes(list); if (ui.tab === 'home') softRender(); }, e => console.warn('inbox', e));
  if (Store.subscribeMeasurements && !measUnsub)
    measUnsub = Store.subscribeMeasurements(me.uid, list => { measurements = list; if (ui.tab === 'progress' || ui.tab === 'settings' || food) softRender(); }, e => console.warn('measurements', e));
  attachFood();
  draft = loadDraft();
  ui.tab = draft ? 'log' : tab || (settings.startTab === 'log' ? 'log' : 'home');
  gate = 'loading'; render();
  if (unsub){ unsub(); unsub = null; }
  unsub = Store.subscribe(hid, data => {
    if (((data.household && data.household.profiles || {})[me.uid] || {}).gone) return void rejoin();
    applyData(data);
    if (!household || !data.sessions) return;           // bíðum eftir fyrstu gögnum
    if (!socialStarted){ socialStarted = true; attachSocial(); setTimeout(activePing, 2000); }
    refreshSharedSubs(); scheduleSync();
    if (gate !== 'app'){ gate = 'app'; render();
      if (friendParam){ const c = friendParam; friendParam = null; clearParam('vinur'); trackArrival(freshUser ? 'friend_new' : 'friend_old'); setTimeout(() => openFriendInvite(c), 300); }
      else if (!quietStart) setTimeout(() => { maybeShowNews(); setTimeout(maybeShowYear, 600); setTimeout(maybePoll, 1200); }, 900);
    } else softRender();
  }, async err => { console.error(err);
    if (/permission-denied/.test(err.code || '') && me && await rejoin()) return;
    if (gate !== 'app'){ gate = 'error'; gateMsg = 'Náði ekki í gögnin. Athugaðu netsambandið.'; render(); } else toast('Samstilling rofnaði'); });
}
/* Tengingunni við maka var slitið í öðru tæki: aðgangurinn á nú annað heimili. Skilar false ef svo er ekki. */
let rejoining = null;
function rejoin(){
  if (rejoining) return rejoining;
  const was = hid; clearTimeout(syncT);
  rejoining = (async () => { let now; try { now = await Store.loadMembership(me.uid); } catch(e){ return false; }
    if (gate === 'work' || hid !== was) return true;
    if (now && now !== was){ await afterAuth(me); return true; }
    if (!now && Store.refreshUser) Store.refreshUser().catch(() => {});   /* aðganginum var eytt í öðru tæki: Firebase skráir þá út */
    return false; })().finally(() => { rejoining = null; });
  return rejoining;
}
/* ---------- Næring (prufa) ----------
   Aðeins hjá aðgöngum sem stjórnandi hleypir inn með skjali í prufa/{netfang}. Aðrir sækja hvorki kóðann né vörulistann og sjá ekkert. */
let food = null, foodRun = 0;
async function attachFood(){
  if (food || !Store.foodAccess || !me || !me.email) return;
  const run = ++foodRun;
  try {
    if (await Store.foodAccess(me.email) !== true) return;
    const m = await import('./naering-ui.js'); if (run !== foodRun || !me) return;
    food = m.createFood({ me: me.uid, Store, esc, num, today, ymd, parseYmd, addDays, toast, fail, ageOf, kmOf, minsOf, kpf, exName, newId: uid, privacy: privacyNote(),
      sessName: titleOf, liftHistory: id => liftHistory(id, me.uid), sessions: () => state.sessions.filter(s => s.profileId === me.uid), measurements: () => measurements, about: () => about, settings: () => settings, set: setSetting,
      openSheet, closeSheet, sheetOpen, tab: () => ui.tab, render, refresh(){ if (gate === 'app' && ['home', 'naering', 'settings'].includes(ui.tab)) softRender(); },
      go(t){ if (ui.tab !== 'settings') prevTab = ui.tab; ui.tab = t; render(); },
      saveAbout(v){ about = { ...(about || {}), ...v, updatedAt: new Date().toISOString() }; Store.saveAbout(me.uid, about).catch(fail('Vistun')); },
      /* Þyngd úr næringunni: mæling dagsins er leiðrétt ef hún er til, annars verður til ný */
      putWeight(v){ const i = measurements.reduce((b, x, k) => x.date === today() && Number(x.weight) > 0 && (b < 0 || String(x.createdAt || '') >= String(measurements[b].createdAt || '')) ? k : b, -1), m = i >= 0 ? { ...measurements[i], ...v } : { id: uid(), date: today(), createdAt: new Date().toISOString(), ...v };
        if (i >= 0) measurements[i] = m; else measurements.push(m); Store.putMeasurement(me.uid, m).catch(fail('Vistun mælingar')); } });
  } catch (e){ console.warn('næring', e); }
}
function detachAll(){
  clearTimeout(syncT);   /* tómur æfingalisti má ekki ná að samstillast: þá hyrfu yfirlit vina */
  if (unsub){ unsub(); unsub = null; }
  detachSocial();
  foodRun++; if (food){ food.stop(); food = null; }
  if (measUnsub){ measUnsub(); measUnsub = null; } about = null; measurements = []; detachGoals();
  if (inboxUnsub){ inboxUnsub(); inboxUnsub = null; } inbox = []; stopComments(); commentsBy = {};
  household = null; state = { profiles: [], active: null, customExercises: [], sessions: [] };
}
async function afterAuth(user){
  detachAll();
  if (!user){ me = null; hid = null; gate = 'login'; authInfo = goneTxt() || authInfo; render(); return; }
  me = user; gate = 'loading'; render();
  try { hid = await Store.loadMembership(me.uid); }
  catch(e){ console.error(e); gate = 'error'; gateMsg = 'Náði ekki sambandi við gagnagrunninn. Athugaðu netið og reyndu aftur.'; render(); return; }
  if (!hid){ gate = 'onboard'; render(); return; }
  await loadSettings();
  await loadAbout();
  if (joinTarget && joinTarget !== hid) toast('Þú ert nú þegar í öðru heimili');
  clearJoinParam();
  if (settings.setup){ newSignup = freshUser = true; gate = settings.setup; render(); return; }      /* uppsetningin var ekki kláruð */
  attach();
}

/* ---------- Atburðir ---------- */
/* Haldið inni á + og −: talan heldur áfram að breytast, fyrst hægt og svo hraðar */
const HOLD_ACTS = new Set(['step', 'diststep', 'spastep', 'cdstep', 'stretchstep']);
let holdT = null, holdBtn = null, holdN = 0, holdFired = false;
function holdStop(){ clearTimeout(holdT); holdT = null; holdBtn = null; }
function holdTick(){
  if (!holdBtn || !holdBtn.isConnected) return holdStop();
  holdFired = true; holdN++; holdBtn.click();
  if (holdN % 5 === 0 && navigator.vibrate) try { navigator.vibrate(8); } catch(e){}
  holdT = setTimeout(holdTick, holdN < 6 ? 160 : holdN < 16 ? 90 : 45);
}
document.addEventListener('pointerdown', e => {
  holdFired = false;   /* ný snerting: eldra hald (t.d. sem endaði í skruni án smells) má ekki gleypa þennan smell */
  const b = e.target.closest('button[data-act]'); if (!b || !HOLD_ACTS.has(b.dataset.act) || (e.button && e.button !== 0)) return;
  holdStop(); holdBtn = b; holdN = 0; holdFired = false; holdT = setTimeout(holdTick, 420);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => document.addEventListener(ev, e => { if (ev !== 'pointerleave' || e.target === holdBtn) holdStop(); }, true));
window.addEventListener('blur', holdStop);
document.addEventListener('visibilitychange', holdStop);
document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('button[data-act]') && HOLD_ACTS.has(e.target.closest('button[data-act]').dataset.act)) e.preventDefault(); });
/* Haldið inni á æfingu í flipunum (eða hægri smellur): valmynd til að skipta út eða fjarlægja. Skrun til hliðar hættir við. */
(() => {
  let t = null, x0 = 0, y0 = 0;
  const chipOf = e => e.target.closest && e.target.closest('.chip[data-act="curex"], .ssmini[data-act="curex"]');
  const stop = () => { clearTimeout(t); t = null; };
  document.addEventListener('pointerdown', e => {
    stop(); const b = chipOf(e); if (!b || e.button) return;
    x0 = e.clientX; y0 = e.clientY;
    const ei = +b.dataset.ei, at = i => draft && draft.exercises && draft.exercises[i], ex = at(ei);
    t = setTimeout(() => { t = null; if (!ex || at(ei) !== ex || sheetOpen()) return;   /* skjárinn má endurteiknast á meðan haldið er inni */ holdFired = true; if (navigator.vibrate) try { navigator.vibrate(12); } catch(_){} openExMenu(ei); }, 480);
  });
  document.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) stop(); });
  ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, stop, true)); window.addEventListener('blur', stop);
  document.addEventListener('contextmenu', e => { const b = chipOf(e); if (!b) return; e.preventDefault(); if (t) holdFired = true; stop(); if (!sheetOpen()) openExMenu(+b.dataset.ei); });
})();
/* Smellurinn sem kemur þegar fingri er sleppt eftir að hafa haldið inni telur ekki aukalega */
document.addEventListener('click', e => { if (holdFired && e.isTrusted){ holdFired = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
document.addEventListener('click', async e => {
  const b = e.target.closest('button, [data-act]');
  if (!b || !b.closest('#reactPop')) { if (document.getElementById('reactPop') && !(b && (b.dataset.kudos || b.dataset.gkudos))) closeReact(); }
  if (!b) return;
  const d = b.dataset;
  if (d.react !== undefined && b.closest('#reactPop')){ giveReact(d.react); return; }
  if (d.tab){ ui.tab = d.tab; render(); exTop(); return; }
  if (d.pid){ if (d.pid !== state.active){ nextFx = 'swap'; ui.planPreview = null; } setActive(d.pid);   /* óbyrjað plan er reiknað fyrir hinn prófílinn */ if (draft && isNewDraft()){ draft.profileId = d.pid; draft.bwRaw = null; (draft.exercises || []).forEach(x => { if (!x.sets.length && !x.t) x.cur = suggestion(x); }); saveDraft(); } render(); return; }
  if (d.newtype){ ui.moreOpen = false; startDraft(d.newtype); return; }
  if (d.edit){ const s = state.sessions.find(x => x.id === d.edit); if (s){ if (!okToDrop()) return; closeSheet(); if (s.profileId !== state.active) setActive(s.profileId); startDraft(s.type, s); } return; }
  if (d.wday){ const [pid, day] = d.wday.split('|'); openDay(pid, day); return; }
  if (d.pickex){ pickExercise(d.pickex); return; }
  if (d.newex){ const name = d.newex.trim(); if (!name) return; const ex = {id: 'c_' + uid(), name, g: 'Mínar æfingar', custom: true};
    const kind = guessKind(name); if (kind !== 'reps') ex.kind = kind;   /* t.d. „Hollow hold“ í tíma, „Upphífingar með teygju“ með eigin þyngd */
    state.customExercises.push(ex); Store.putExercise(hid, ex).catch(fail('Vistun æfingar'));
    bump('custom', { names: { [name.toLowerCase().slice(0, 40)]: 1 } }); pickExercise(ex.id); return; }
  if (d.hf){ ui.histFilter = d.hf; render(); return; }
  if (d.pm){ ui.progMode = d.pm; render(); return; }
  if (d.pt){ ui.progType = d.pt; render(); return; }
  if (d.set){ setSetting(d.set, d.val); return; }
  if (d.plate){ const p = Number(d.plate), list = settings.plates.includes(p) ? settings.plates.filter(x => x !== p) : [...settings.plates, p];
    if (!list.length) return toast('Veldu að minnsta kosti eina plötu');
    setSetting('plates', list); return; }
  if (d.move){ const arr = settings.homeCards.slice(), i = arr.indexOf(d.move), j = i + (+d.dir);
    if (i >= 0 && j >= 0 && j < arr.length){ [arr[i], arr[j]] = [arr[j], arr[i]]; setSetting('homeCards', arr); } return; }
  if (d.fm){ ui.fMode = d.fm; render(); return; }
  if (d.bm2){ ui.bodyMetric = d.bm2; render(); return; }
  if (d.pbk){ openPbEntry(d.pbk); return; }
  if (d.pool !== undefined && b.closest('#poollist')){ draft.pool = d.pool || null; saveDraft(); closeSheet(); render(); return; }
  if (d.gopen){ const [u, id] = d.gopen.split('|'); openGoal(u, id); return; }
  if (d.profile){ openProfile(d.profile); return; }
  if (d.gkudos){ const [u, id] = d.gkudos.split('|'); openReact(b, 'goal', u, id); return; }
  if (d.brange){ ui.bodyRange = d.brange; render(); return; }
  if (d.measure){ openMeasure(d.measure); return; }
  if (d.bm){ ui.boardMetric = d.bm; render(); return; }
  if (d.kudos){ const [u, id] = d.kudos.split('|'); openReact(b, 'session', u, id); return; }
  if (d.fdetail){ const [u, id] = d.fdetail.split('|'); openFriendDetail(u, id); return; }
  if (d.vis){ changeVisibility(d.vis); return; }
  switch (d.act){
    case 'signin': authErr = ''; authInfo = ''; authBusy = true; render();
      try { await Store.signIn(); } catch(err){ authErr = authErrorText(err); }
      authBusy = false; if (gate === 'login') render(); break;
    case 'authmode': { const f = $('#au_email'); if (f) authEmail = f.value.trim(); const n = $('#au_name'); if (n) pendingName = n.value.trim();
      authMode = d.m; authErr = ''; authInfo = ''; authShowPw = false; render(); const first = view.querySelector('input'); if (first && d.m !== 'start') first.focus(); break; }
    case 'pwtoggle': { const pw = $('#au_pw'); authShowPw = !authShowPw; if (pw){ pw.type = authShowPw ? 'text' : 'password'; } b.textContent = authShowPw ? 'Fela' : 'Sýna'; b.setAttribute('aria-label', authShowPw ? 'Fela lykilorð' : 'Sýna lykilorð'); break; }
    case 'signout': closeSheet(); if (draft && !confirm('Óvistuð skráning hverfur. Skrá út samt?')) break;
      /* Útskráning eyðir gögnunum úr tækinu (store.js), líka því sem hefur ekki náð að sendast */
      if (Store.allSent && !await Store.allSent() && !confirm('Síðustu breytingar hafa ekki náð að sendast, líklega vegna netsins. Ef þú skráir þig út núna tapast þær. Skrá út samt?')) break;
      authMode = 'start'; authErr = ''; authInfo = ''; draft = null; saveDraft(); await Store.signOut(); break;
    case 'splitopen': openSplit(); break;
    case 'splitgo': doSplit(); break;
    case 'delopen': openDelete(); break;
    case 'delgo': doDelete(); break;
    case 'delagain': runDelete(); break;
    case 'reload': location.reload(); break;
    case 'dropdraft': if (confirm('Henda æfingunni sem var í vinnslu?')){ draft = null; saveDraft(); ui.tab = 'home'; render(); window.scrollTo(0, 0); } break;
    case 'create': case 'join': {
      const name = ($('#myname').value || '').trim(); if (!name) return toast('Settu inn nafn');
      b.disabled = true;
      try {
        hid = d.act === 'create' ? await Store.createHousehold(me, name) : await Store.joinHousehold(me, joinTarget, name);
        clearJoinParam(); await loadSettings(); newSignup = freshUser = true; if (d.act === 'join'){ bump('totals', { couples: 1 }); trackArrival('partner'); }
        setupName = name; setupTo('look'); if (d.act === 'join') toast('Velkomin í heimilið');
      } catch(err){ console.error(err); b.disabled = false;
        if (d.act === 'join' && navigator.onLine !== false && /permission|not-found/.test(err.code || '')){ setupName = name; clearJoinParam(); render(); }   /* hlekkurinn er ónýtur: hægt að byrja án hans */
        toast(d.act === 'join' ? 'Gat ekki gengið í heimilið. Er hlekkurinn réttur og ekki þegar tveir í því?' : 'Gat ekki stofnað heimili'); }
      break; }
    case 'invite': invite(); break;
    case 'sheetclose': closeSheet(); break;
    case 'langtoggle': setSetting('lang', curLang === 'en' ? 'is' : 'en'); render(); break;
    case 'sumopen': openSummary(); break;
    case 'yearopen': openYear(+d.y || yrShown()); break;
    case 'yrplay': openYearReview(+d.y); break;
    case 'exguide': openExGuide(d.id); break;
    case 'sharecard': shareCard(); break;
    case 'sharestyle': ui.shareStyle = d.k; try { localStorage.setItem(SHARE_KEY, d.k); } catch(e){}
      document.querySelectorAll('[data-act="sharestyle"]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.k === d.k))); break;
    case 'poolregion': openPoolRegion(d.v); break;
    case 'repeat': { const src = state.sessions.find(x => x.id === d.id); if (src) draftFrom(src); break; }
    case 'tpluse': { const t = (settings.templates || []).find(x => x.id === d.id); if (t) draftFrom(t); break; }
    case 'tplopen': openSaveTemplate(); break;
    case 'tplsave': saveTemplate(); break;
    case 'tplmanage': openTemplates(); break;
    case 'tpldel': setSetting('templates', (settings.templates || []).filter(x => x.id !== d.id)); openTemplates(); toast('Sniðmáti eytt'); break;
    case 'verifyhide': ui.verifyHidden = true; render(); break;
    case 'verifyresend': (Store.resendVerification ? Store.resendVerification() : Promise.resolve()).then(() => toast(`Póstur sendur á ${me.email}`)).catch(fail('Sending')); break;
    case 'verifycheck': (Store.refreshUser ? Store.refreshUser() : Promise.resolve(true)).then(ok => { if (ok){ me.emailVerified = true; if (Store.ensurePerson) Store.ensurePerson(me, pname(me.uid)).catch(() => {}); toast('Netfangið er staðfest. Takk!'); render(); } else toast('Ekki staðfest ennþá. Athugaðu líka ruslpóstinn.'); }).catch(fail('Athugun')); break;
    case 'planopen': openPlanSetup(); break;
    case 'planclose': ui.planPreview = null; render(); break;
    case 'plgroup': { const o = planSetup; if (o.combo){ o.combo = null; o.groups = []; } const i = o.groups.indexOf(d.v);
      if (i >= 0) o.groups.splice(i, 1); else { o.groups.push(d.v); if (o.groups.length > 2) o.groups.shift(); } openPlanSetup(); break; }
    case 'plcombo': planSetup.combo = planSetup.combo === d.v ? null : d.v; if (planSetup.combo) planSetup.groups = []; openPlanSetup(); break;
    case 'plgoal': planSetup.goal = d.v; openPlanSetup(); break;
    case 'pllevel': planSetup.level = d.v; openPlanSetup(); break;
    case 'plmins': planSetup.mins = +d.v; openPlanSetup(); break;
    case 'plbuild': buildFromSetup({ ...planSetup, shuffle: 0 }); break;
    case 'planrepeat': { const lp = mySessions().filter(x => x.plan).sort(byDateDesc)[0]; if (!lp) break; const pl = lp.plan;
      planSetup = { groups: pl.combo ? [] : pl.groups, combo: pl.combo || null, goal: pl.goal, level: pl.level, mins: pl.mins || 45 };
      buildFromSetup({ ...planSetup, shuffle: 0 }); break; }
    case 'planswap': openPlanSwap(+d.i); break;
    case 'planpick': planReplace(+d.i, d.id); break;
    case 'planrm': ui.planPreview.items.splice(+d.i, 1); render(); break;
    case 'planadd': openPlanAdd(); break;
    case 'planaddpick': { const P = ui.planPreview, role = EXMETA[d.id].kind === 'c' ? 'acc' : 'iso', rx = rxFor(P.opt.goal, role, P.opt.level);
      P.items.push({ exId: d.id, name: EXMETA[d.id].name, role, slot: 'extra', alts: [], ...prescribe(d.id, rx, planHist(d.id)) }); closeSheet(); render(); break; }
    case 'planshuffle': { const P = ui.planPreview; P.opt.shuffle = (P.opt.shuffle || 0) + 1; buildFromSetup(P.opt, P.items); toast('Nýjar aukaæfingar'); break; }
    case 'planstart': startPlan(); break;
    case 'logday': if (!okToDrop()) break; closeSheet(); if (d.lpid !== state.active) setActive(d.lpid); draft = null; saveDraft(); ui.presetDate = d.lday; ui.tab = 'log'; render(); window.scrollTo(0, 0); break;
    case 'diststep': case 'distpre': {
      const st = distStep(), cur = num(draft.distRaw) || 0;
      let v = d.act === 'distpre' ? +d.v : Math.max(0, Math.round((cur + st * +d.dir) / st) * st);
      v = Math.round(v * 100) / 100; draft.distRaw = v ? fmtIn(v) : '';
      const inp = $('#dist'); if (inp) inp.value = draft.distRaw;
      document.querySelectorAll('[data-act="distpre"]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.v === v)));
      saveDraft(); updatePace(); break; }
    case 'install': startInstall(); break;
    case 'installhelp': openInstallHelp(); break;
    case 'outside': { const app = inApp(); if (app) openOutside(app); break; }   /* hlekkurinn sjálfur (href) reynir að opna vafrann */
    case 'outcopy': { const link = location.origin + location.pathname + location.search;
      try { await navigator.clipboard.writeText(link); toast('Hlekkur afritaður'); }
      catch(err){ if (!$('#outlink')) b.insertAdjacentHTML('afterend', `<input class="in" id="outlink" style="margin-top:10px" readonly value="${esc(link)}">`); $('#outlink').select(); } break; }
    case 'installtab': openInstallHelp(d.v); break;
    case 'installlater': LS.set('aefingabokin.installDismissed', '1'); render(); toast('Þú finnur þetta líka í Stillingum'); break;
    case 'poolpick': openPoolPicker(); break;
    case 'fbopen': fbDraft.text = ''; openFeedback(d.v); break;
    case 'fbtype': { const tx = $('#fbtext'); if (tx) fbDraft.text = tx.value; const ct = $('#fbcontact'); if (ct) fbDraft.contact = ct.checked; openFeedback(d.v); break; }
    case 'fbsend': sendFeedback(); break;
    case 'pollpick': pollPick = d.v; document.querySelectorAll('.pollopt').forEach(x => x.setAttribute('aria-checked', String(x.dataset.v === d.v))); $('[data-act="pollsend"]').disabled = false; break;
    case 'pollsend': sendPoll(); break;
    case 'homeedit': openCards(); break;
    case 'cardstyle': closeSheet(); $('#settingsBtn').click(); { const el = view.querySelector('[data-set="weekStyle"]'); if (el) el.closest('.sitem').scrollIntoView({ block: 'start' }); } break;
    case 'cmsend': sendComment(d.owner, d.sid); break;
    case 'cmquick': { const t = $('#cmtext'); if (t){ t.value = d.q; t.focus(); updateCount(); } break; }
    case 'cmdel': if (confirm('Eyða athugasemd?')){ const key = `${d.owner}/${d.sid}`; const c = (commentsBy[key] || []).find(x => x.id === d.cid);
      commentsBy[key] = (commentsBy[key] || []).filter(x => x.id !== d.cid); Store.deleteComment(d.owner, d.sid, d.cid, c && c.from === me.uid).catch(fail('Eyðing')); refreshComments(); } break;
    case 'cmopen': openOwnComments(d.sid); break;
    case 'importopen': pickImportFile(); break;
    case 'importhelp': openImportHelp(); break;
    case 'imphelptab': openImportHelp(d.v); break;
    case 'imprange': importState.range = d.v; renderImportPreview(); break;
    case 'impgo': doImport_(); break;
    case 'visfrom': applyVisibility(d.v, d.all === '1' ? null : new Date().toISOString()); break;
    case 'visall': applyVisibility(visOf(me.uid), null); break;
    case 'sharepick': setSessionShare(d.id, d.v); closeSheet(); render(); toast(d.v === 'none' ? 'Æfing vistuð, ekki deilt' : 'Æfing vistuð og deilt með vinum'); break;
    case 'sessshare': setSessionShare(d.id, d.v); if (draft && draft.id === d.id){ draft.share = d.v; saveDraft(); } render(); toast(d.v === 'none' ? 'Vinir sjá ekki þessa æfingu' : 'Vinir sjá þessa æfingu'); break;
    case 'invitesend': { const u = d.uid;
      if (social.incoming.some(r => r.from === u)) Store.respondRequest(me.uid, u, true).catch(fail('Samþykki'));
      else Store.sendRequest(me.uid, pname(me.uid), u).catch(fail('Beiðni'));
      closeSheet(); toast('Vinabeiðni send'); break; }
    case 'kudosopen': openKudosSheet(); break;
    case 'setback': ui.tab = prevTab && prevTab !== 'settings' ? prevTab : 'home'; render(); window.scrollTo(0, 0); break;
    case 'addfriend': openAddFriend(''); break;
    case 'photopick': pickPhoto(); break;
    case 'goalsopen': ui.tab = ui.peek = 'progress'; ui.progMode = 'goals'; render(); window.scrollTo(0, 0); break;
    case 'goalnew': openGoalNew(); break;
    case 'goalpreset': goalDraft = newGoalDraft(JSON.parse(JSON.stringify(GOAL_PRESETS[+d.i].g))); openGoalForm(); break;
    case 'goaltype': goalDraft = newGoalDraft({ type: d.t, ...(d.t === 'runtime' ? { distance: 10, timeMin: 50 } : d.t === 'strength' ? { exId: 'x_bekkpressa', kg: null } : d.t === 'total' ? { metric: 'distance', target: 500 } : {}) }); openGoalForm(); break;
    case 'gfset': if (!goalDraft) break; readGoalForm(); goalDraft[d.k] = d.k === 'distance' ? parseFloat(d.v) : d.v;
      if (d.k === 'activity' && !actHasDist(d.v) && goalDraft.metric === 'distance'){ goalDraft.metric = 'sessions'; goalDraft.target = goalDraft.type === 'weekly' ? 3 : 100; }
      if (d.k === 'metric') goalDraft.target = d.v === 'sessions' ? (goalDraft.type === 'weekly' ? 3 : 100) : d.v === 'minutes' ? (goalDraft.type === 'weekly' ? 150 : 3000) : (goalDraft.activity === 'swim' ? (goalDraft.type === 'weekly' ? 2000 : 50000) : (goalDraft.type === 'weekly' ? 20 : 500));
      openGoalForm(); break;
    case 'goalsave': saveGoal(); break;
    case 'goaledit': { const g = myGoals.find(x => x.id === d.id); if (g){ goalDraft = JSON.parse(JSON.stringify(g)); openGoalForm(); } break; }
    case 'goalarch': { const g = myGoals.find(x => x.id === d.id); if (g){ const st = g.status === 'archived' ? 'active' : 'archived'; g.status = st;
      Store.putGoal(me.uid, { id: g.id, status: st }, true).catch(fail('Breyting')); scheduleSync(); closeSheet(); render(); toast(st === 'archived' ? 'Markmið geymt' : 'Markmið virkt aftur'); } break; }
    case 'goaldel': if (confirm('Eyða markmiðinu?')){ myGoals = myGoals.filter(x => x.id !== d.id); Store.deleteGoal(me.uid, d.id).catch(fail('Eyðing')); closeSheet(); render(); toast('Markmiði eytt'); } break;
    case 'focusedit': openFocus(); break;
    case 'focustag': { const t = d.t, tags = goalDraft.tags; const i = tags.indexOf(t);
      if (i >= 0) tags.splice(i, 1); else if (tags.length < 3) tags.push(t); else { toast('Mest 3 merki'); break; }
      b.setAttribute('aria-pressed', String(i < 0)); break; }
    case 'focussave': saveFocus(); break;
    case 'closecel': { const c = b.closest('.celebrate'); if (c) c.remove(); break; }
    case 'aboutsex': b.parentElement.querySelectorAll('[data-act="aboutsex"]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); break;
    case 'aboutedit': openAbout(); break;
    case 'aboutsave': if (saveAboutFrom(false)){ closeSheet(); render(); toast('Upplýsingar vistaðar'); } break;
    case 'sportpick': b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); break;
    case 'sportsnext': { const sel = setupSports();
      if (!sel.length) return toast('Veldu að minnsta kosti eina íþrótt');
      setSettingQuiet('sports', sel); setupTo(sel.includes('lift') ? 'gym' : 'about'); break; }
    case 'setupnext': { const L = setupSteps(); setupTo(L[L.indexOf(gate) + 1] || 'done'); break; }
    case 'setupback': { if (gate === 'sports'){ const sel = setupSports(); if (sel.length) setSettingQuiet('sports', sel); } const L = setupSteps(); setupTo(L[Math.max(0, L.indexOf(gate) - 1)]); break; }
    case 'setupskip': setupEnd(); break;
    case 'setupgo': setupEnd(d.v); break;
    case 'aboutonboard': if (saveAboutFrom(true)){ trackSignup(); setupTo('done'); } break;
    case 'aboutskip': trackSignup(); setupTo('done'); break;
    case 'measurenew': openMeasure(null); break;
    case 'measuresave': saveMeasure(d.id || null); break;
    case 'measuredel': if (confirm('Eyða þessari mælingu?')){ measurements = measurements.filter(x => x.id !== d.id); Store.deleteMeasurement(me.uid, d.id).catch(fail('Eyðing')); closeSheet(); render(); toast('Mælingu eytt'); } break;
    case 'bodyopen': ui.tab = ui.peek = 'progress'; ui.progMode = 'body'; render(); window.scrollTo(0, 0); break;
    case 'photosave': savePhoto(); break;
    case 'photoremove': removePhoto(); break;
    case 'sharecode': shareFriendCode(); break;
    case 'sendreq': sendFriendRequest(); break;
    case 'acceptreq': Store.respondRequest(me.uid, d.from, true).then(() => toast('Nýr vinur')).catch(fail('Samþykki')); bump('totals', { friendships: 1 }); social.incoming = social.incoming.filter(r => r.from !== d.from); render(); break;
    case 'declinereq': Store.respondRequest(me.uid, d.from, false).catch(fail('Höfnun')); social.incoming = social.incoming.filter(r => r.from !== d.from); render(); break;
    case 'cancelreq': Store.cancelRequest(me.uid, d.to).catch(fail('Afturköllun')); social.outgoing = social.outgoing.filter(r => r.to !== d.to); openAddFriend(''); break;
    case 'unfriend': if (confirm('Fjarlægja vin? Þið hættið að sjá æfingar hvors annars.')){ Store.removeFriend(d.fid).catch(fail('Fjarlæging')); social.friends = social.friends.filter(f => f.fid !== d.fid); refreshSharedSubs(); closeSheet(); render(); } break;
    case 'fwprev': ui.fWeekOffset--; render(); break;
    case 'fwnext': if (ui.fWeekOffset < 0){ ui.fWeekOffset++; render(); } break;
    case 'newch': openNewChallenge(); break;
    case 'createch': createChallenge(); break;
    case 'leavech': if (confirm('Hætta í áskoruninni?')){ Store.leaveChallenge(d.cid, me.uid).catch(fail('Breyting')); chAll = chAll.filter(c => c.id !== d.cid); knownChallenges(); render(); } break;
    case 'delch': if (confirm('Eyða áskoruninni fyrir alla?')){ Store.deleteChallenge(d.cid).catch(fail('Eyðing')); chAll = chAll.filter(c => c.id !== d.cid); knownChallenges(); render(); } break;
    case 'newlog': ui.tab = 'log'; render(); window.scrollTo(0, 0); break;
    case 'mprev': ui.monthOffset--; nextFx = 'mop'; render(); break;
    case 'mnext': if (ui.monthOffset < 0){ ui.monthOffset++; nextFx = 'mon'; render(); } break;
    case 'wprev': ui.weekOffset--; nextFx = 'wkp'; render(); break;
    case 'wnext': if (ui.weekOffset < 0){ ui.weekOffset++; nextFx = 'wkn'; render(); } break;
    case 'pickex': openExPicker(); break;
    case 'exjump': { const l = $('#exlist'), h = [...l.querySelectorAll('[data-grp]')].find(x => x.dataset.grp === d.g); if (!h) break; exJumped = d.g;
      l.scrollTop += h.getBoundingClientRect().top - l.getBoundingClientRect().top - 4; break; }
    case 'curex': leaveEdit(); if (draft.dropOf != null) endDropSilently(); draft.cur = +d.ei; saveDraft(); render(); exTop(); break;
    case 'settype': draft.setType = d.v; saveDraft(); render(); break;
    case 'dropend': endDrop(); break;
    case 'ssopen': openSsPair(); break;
    case 'sspick': ssPair(d.id); break;
    case 'ssunpair': ssUnpair(); break;
    case 'step': step(d.k, +d.d); break;
    case 'doneset': doneSet(); break;
    case 'whmode': whMode(d.v); break;
    case 'whkg': whSetKg(+d.v); break;
    case 'whgear': openGear(); break;
    case 'whgearset': { const ex = curEx(); if (!ex) break; setSettingQuiet('gearEx', { ...settings.gearEx, [ex.exId]: d.v }); closeSheet(); render(); break; }
    case 'whbar': { const ex = curEx(); if (!ex) break; setSettingQuiet('barEx', { ...settings.barEx, [ex.exId]: d.v }); closeSheet(); render(); break; }
    case 'bwmode': { const ex = curEx(); if (!ex || !ex.cur) break; ex.cur.mode = d.v; if (d.v === 'body') ex.cur.kg = ''; saveDraft(); render(); break; }
    case 'secpre': { const ex = curEx(); if (!ex || !ex.cur) break; ex.cur.sec = secRaw(+d.v); const inp = view.querySelector('input[data-cur="sec"]'); if (inp) inp.value = ex.cur.sec; saveDraft(); paintTimedLbl(); break; }
    case 'timedgo': timedStart(); break;
    case 'timedstop': timedStop(); break;
    case 'timedcancel': draft.timed = null; timedHalt(); saveDraft(); render(); break;
    case 'timedsound': { const on = !soundOn(); LS.set('aefingabokin.tmsound', on ? 'on' : 'off'); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Hljóð á' : 'Hljóð af'; if (on) beep(880, 90); break; }
    case 'exkind': { const ex = curEx(), c = ex && (state.customExercises || []).find(e => e.id === ex.exId); if (!c || ex.sets.length || !['reps', 'bw', 'time'].includes(d.v)) break;
      c.kind = d.v; Store.putExercise(hid, c).catch(fail('Vistun æfingar')); ex.cur = suggestion(ex); saveDraft(); render(); break; }
    case 'donelast': doneLast(); break;
    case 'editset': { if (draft.dropOf != null) endDropSilently(); if (draft.editSet != null && draft.editSet !== +d.si) leaveEdit();
      const ex = curEx(), st = ex.sets[+d.si]; if (draft.editSet == null){ draft.editPrev = { ...ex.cur }; draft.editTouched = !!ex.touched; }
      draft.editSet = +d.si; ex.cur = curOf(ex, st); ex.touched = false; if (st.add != null && num(st.bw)) draft.bwRaw = fmtIn(st.bw); saveDraft(); render(); exTop(); break; }
    case 'canceledit': dropEdit(); saveDraft(); render(); break;
    case 'editdropstop': break;
    case 'rmset': { const ex = curEx(), inDrop = draft.dropOf != null; dropEdit(); if (inDrop) endDropSilently(); ex.sets.splice(+d.si, 1); draft.setType = 'normal';
      if (inDrop){ const lw = ex.sets.filter(x => x.type !== 'warm').slice(-1)[0]; ex.cur = lw ? keptCur(ex, lw) : suggestion(ex); ex.touched = false; }   /* léttari þyngd droppsins fylgir ekki í næsta sett */
      if (!ex.cur) ex.cur = suggestion(ex); saveDraft(); render(); break; }
    case 'rmex': removeExercise(draft.cur); break;
    case 'exremove': removeExercise(+d.ei); break;
    case 'exswap': openExPicker(+d.ei); break;
    case 'setsport': draft.type = d.t; if (!subsOf(d.t) || !(draft.sub in subsOf(d.t))) draft.sub = firstSub(d.t); saveDraft(); render(); break;
    case 'setsub': draft.sub = d.s || null; saveDraft(); render(); break;
    case 'pbopen': openPbPicker(); break;
    case 'pbback': openPbPicker(); break;
    case 'pbsave': savePb(); break;
    case 'pbrm': draft.prs.splice(+d.i, 1); saveDraft(); render(); break;
    case 'pbcustom': openSheet('Annað personal best', `<div class="ff"><label for="pbname">Heiti</label><input class="in" id="pbname" placeholder="t.d. Wall walk eða Assault bike 50 cal" value="${esc((pbQuery || '').trim())}"></div>
      <div class="ff"><span class="flabel">Hvernig er það mælt?</span><div class="opts" style="padding:0">${['kg', 'time', 'reps'].map((k, i) => `<button class="chip" data-act="pbkind" data-v="${k}" aria-pressed="${i === 0}">${PB_KIND[k]}</button>`).join('')}</div></div>
      <button class="cta" data-act="pbcustomgo">Áfram</button><button class="btn ghost block" style="margin-top:8px" data-act="pbback">Til baka í listann</button>`); break;
    case 'pbkind': document.querySelectorAll('[data-act="pbkind"]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); break;
    case 'pbcustomgo': { const nm = ($('#pbname').value || '').trim(); if (!nm) { toast('Gefðu því heiti'); break; }
      const kb = document.querySelector('[data-act="pbkind"][aria-pressed="true"]'); openPbEntry(null, { name: nm.slice(0, 40), kind: kb ? kb.dataset.v : 'kg' }); break; }
    case 'wodpick': { const bm = BENCHMARKS[d.v]; draft.wod = d.v; if (bm){ draft.wodFormat = bm.f; if (!draft.wodDesc) draft.wodDesc = bm.d; } saveDraft(); render(); break; }
    case 'wodfmt': draft.wodFormat = d.v; saveDraft(); render(); break;
    case 'wodrx': draft.rx = d.v; saveDraft(); render(); break;
    case 'straddset': { const ex = draft.exercises[+d.ei]; ex.sets.push({ ...(ex.sets[ex.sets.length - 1] || { kg: '', reps: '' }) }); saveDraft(); render(); break; }
    case 'strmset': { const ex = draft.exercises[+d.ei]; ex.sets.splice(+d.si, 1); if (!ex.sets.length) draft.exercises.splice(+d.ei, 1); saveDraft(); render(); break; }
    case 'strm': draft.exercises.splice(+d.ei, 1); saveDraft(); render(); break;
    case 'setint': draft.intensity = draft.intensity === d.v ? '' : d.v; saveDraft(); render(); break;
    case 'spaopen': draft.spaOpen = true; saveDraft(); render(); break;
    case 'stretchon': draft.stretchOn = true; if (draft.stretchRaw == null || draft.stretchRaw === '') draft.stretchRaw = minRaw(lastStretchMin(draft.profileId)); saveDraft(); render(); break;
    case 'stretchoff': draft.stretchOn = false; saveDraft(); render(); break;
    case 'stretchstep': { const v = parseDur(draft.stretchRaw) || 0; draft.stretchRaw = String(Math.max(0, Math.round(v) + (+d.d)));
      const inp = view.querySelector('[data-field="stretchRaw"]'); if (inp) inp.value = draft.stretchRaw; saveDraft(); break; }
    case 'spaadd': { draft.spa = draft.spa || []; const last = [...draft.spa].reverse().find(x => x.kind === d.k);
      draft.spa.push({ kind: d.k, raw: last ? last.raw : SPA[d.k].def }); saveDraft(); render();
      const ins = view.querySelectorAll('[data-spa]'); if (ins.length) ins[ins.length - 1].scrollIntoView({ block: 'center' }); break; }
    case 'sparm': draft.spa.splice(+d.i, 1); saveDraft(); render(); break;
    case 'spastep': { const x = draft.spa[+d.i], v = parseDur(x.raw) || 0, step = v < 5 ? 0.5 : 1;
      const nv = Math.max(0, Math.round((v + (+d.d) * step) * 2) / 2); x.raw = Math.abs(nv - Math.round(nv)) > 0.01 ? fmtDur(nv) : String(nv);
      const inp = view.querySelector(`[data-spa="${d.i}"]`); if (inp) inp.value = x.raw; saveDraft(); updatePace(); break; }
    case 'cdadd': { if (!MACHINES[d.k]) break; draft.cardio = draft.cardio || []; const w = d.w === 'post' ? 'post' : 'pre';
      const prev = [...draft.cardio].reverse().find(x => x.machine === d.k), old = (lastCardio(w) || []).find(x => x.machine === d.k);
      draft.cardio.push({ when: w, machine: d.k, raw: prev ? prev.raw : old ? minRaw(old.min) : MACHINES[d.k].def, distRaw: '', kcalRaw: '', at: draft.startedAt ? (Date.now() - draft.startedAt) / 60000 : null });
      if (w === 'pre') draft.cdPre = true; saveDraft(); render();
      const ins = view.querySelectorAll('[data-cd]'), j = draft.cardio.length - 1, inp = view.querySelector(`[data-cd="${j}"]`) || ins[ins.length - 1]; if (inp) inp.scrollIntoView({ block: 'center' }); break; }
    case 'cdsame': { const w = d.w === 'post' ? 'post' : 'pre', at = draft.startedAt ? (Date.now() - draft.startedAt) / 60000 : null;
      draft.cardio = (draft.cardio || []).concat((lastCardio(w) || []).map(x => cardioDraftOf(x, at)));
      if (w === 'pre') draft.cdPre = true; saveDraft(); render(); break; }
    case 'cdrm': draft.cardio.splice(+d.i, 1); saveDraft(); render(); break;
    case 'cdstep': { const x = draft.cardio[+d.i]; if (!x) break; const v = parseDur(x.raw) || 0;
      x.raw = String(Math.max(0, Math.round(v) + (+d.d)));
      const inp = view.querySelector(`[data-cd="${d.i}"]`); if (inp) inp.value = x.raw; saveDraft(); cardioLongUpdate(); break; }
    case 'kbhelp': openShortcuts(); break;
    case 'newsopen': openNews(); break;
    case 'newsok': closeSheet(); break;
    case 'cdpreopen': draft.cdPre = true; saveDraft(); render(); break;
    case 'cdfirst': closeSheet(); if (draft){ draft.cdPre = true; saveDraft(); } render(); window.scrollTo(0, 0); break;
    case 'seteffort': draft.effort = d.e || ''; saveDraft(); updatePace(); break;
    case 'cancel': {
      if (draftHasData() && !confirm('Henda þessari skráningu?')) break;
      draft = null; saveDraft(); ui.tab = 'home'; render(); break; }
    case 'savelog': saveLog(); break;
    case 'dellog': if (confirm('Eyða þessari æfingu? Það er ekki hægt að afturkalla.')){ const id = draft.id;
      const owner = draft.profileId, held = goalsHeld(); state.sessions = state.sessions.filter(s => s.id !== id); goalsRecheck(held); Store.deleteSession(hid, id).catch(fail('Eyðing'));
      if (Store.deleteShared) Store.deleteShared(owner, id).catch(() => {});
      draft = null; saveDraft(); ui.tab = 'history'; render(); toast('Æfingu eytt'); } break;
    case 'hme': ui.histBoth = false; render(); break;
    case 'hboth': ui.histBoth = true; render(); break;
    case 'savenames':
      document.querySelectorAll('[data-pidname]').forEach(inp => { const id = inp.dataset.pidname, name = inp.value.trim();
        const p = state.profiles.find(x => x.id === id); if (p && p.name !== name){ p.name = name; Store.setProfileName(hid, id, name).catch(fail('Vistun nafns'));
          if (id === me.uid && Store.setPersonName) Store.setPersonName(id, name).catch(() => {}); } });
      closeSheet(); render(); toast('Nöfn vistuð'); break;
    case 'export': exportData(); break;
    case 'exportopen': openExport(); break;
    case 'exscope': ui.exScope = d.v; openExport(); break;
    case 'exfmt': ui.exFmt = d.v; openExport(); break;
    case 'excsv': exportCsv(d.t); break;
    case 'exxlsx': exportXlsx(); break;
    case 'doimport': doImport(); break;
  }
});
$('#settingsBtn').addEventListener('click', openSettings);
/* Mælir hve mikið pláss flipastikan tekur neðst (með upphækkaða Skrá-hnappnum og öryggissvæði símans),
   svo hægt sé að skruna öllu efni upp fyrir hana, líka þegar letur er stækkað í stillingum símans */
/* Sleðinn í valmyndinni: staða og stærð valins flipa sem CSS-breytur (sjá „Hreyfing“ í index.html). „Skrá“ og Stillingar hafa engan sleða. */
function tabInd(t){
  const b = t.querySelector('button[aria-current="page"]:not(.tab-log)');
  if (!b || b.hidden || !b.offsetWidth){ t.style.setProperty('--ti-o', '0'); return; }
  const st = t.style;
  st.setProperty('--ti-x', `${b.offsetLeft}px`); st.setProperty('--ti-y', `${b.offsetTop}px`);
  st.setProperty('--ti-w', `${b.offsetWidth}px`); st.setProperty('--ti-h', `${b.offsetHeight}px`); st.setProperty('--ti-o', '1');
  if (!t.classList.contains('ind')) setTimeout(() => t.classList.add('ind'), 60);   /* fyrsta staðsetning án hreyfingar */
}
function measureTabs(){
  const t = document.querySelector('.tabs'); if (!t) return;
  tabInd(t);
  if (window.matchMedia && window.matchMedia('(min-width: 840px), (min-width: 700px) and (min-height: 600px)').matches){ document.documentElement.style.setProperty('--tabspace', '0px'); return; }
  const r = t.getBoundingClientRect();
  const raised = t.querySelector('.tab-log .plus'), top = raised ? Math.min(r.top, raised.getBoundingClientRect().top) : r.top;
  const space = r.height && getComputedStyle(t).display !== 'none' ? Math.ceil(window.innerHeight - top) : 0;
  if (space > 0) document.documentElement.style.setProperty('--tabspace', `${space}px`);
  else document.documentElement.style.removeProperty('--tabspace');
}
window.addEventListener('resize', measureTabs);
if (window.visualViewport) window.visualViewport.addEventListener('resize', measureTabs);
if (window.ResizeObserver){ const ro = new ResizeObserver(measureTabs); const tb = document.querySelector('.tabs'); if (tb) ro.observe(tb); }
setTimeout(measureTabs, 300);
/* „Klára æfingu“: skráir settið ef tölur eru í reitunum, og fer svo í næstu æfingu (eða opnar val á næstu) */
function doneLast(){
  if (whl) whl.settle();
  if (!commitEdit()) return;
  const ex = curEx(); if (!ex) return;
  /* „Næsta æfing“ skráir tölurnar á skjánum sem sett aðeins ef ekkert sett er komið, eða ef notandinn breytti þeim eftir síðasta skráða sett.
     Annars eru þetta bara tillögur að næsta setti og ekki á að skrá þær (ábending 29. nóv.: auka sett skráðist við „Næsta æfing“). */
  if (exKind(ex) !== 'time' && num(ex.cur.reps) && (!ex.sets.length || ex.touched)){ const n = ex.sets.length; doneSet(); if (ex.sets.length === n) return; }
  else if (!ex.sets.length) return toast('Skráðu að minnsta kosti eitt sett fyrst');
  if (draft.dropOf != null) endDropSilently();
  const g = ssGroup(draft.exercises, draft.cur); if (g) draft.cur = g.idx[g.idx.length - 1];
  if (draft.cur < draft.exercises.length - 1){ draft.cur++; saveDraft(); render(); exTop(); toast(`Næst: ${curEx().name || exName(curEx().exId)}`); }
  else { saveDraft(); render(); openExPicker(); }
}
/* Netsamband: allt vistast í símanum og sendist þegar netið kemur */
const netbar = document.createElement('div'); netbar.className = 'netbar'; netbar.setAttribute('role', 'status');
netbar.innerHTML = `<span class="nd" aria-hidden="true"></span><span><b>Ekkert netsamband.</b> Það sem þú skráir vistast í símanum og sendist sjálfkrafa þegar netið kemur.</span>`;
document.body.appendChild(netbar);
const netUpdate = () => { netbar.classList.toggle('show', navigator.onLine === false && gate === 'app'); };
window.addEventListener('offline', netUpdate);
window.addEventListener('online', () => { netUpdate(); if (gate === 'app') toast('Netið er komið. Samstilli…'); });
setTimeout(netUpdate, 500); setInterval(netUpdate, 4000);
/* Innskráning með netfangi */
document.addEventListener('submit', async e => {
  const f = e.target; if (!f || f.id !== 'authform') return;
  e.preventDefault(); if (authBusy) return;
  const mode = f.dataset.mode, email = ($('#au_email').value || '').trim(), pw = $('#au_pw') ? $('#au_pw').value : '', nameEl = $('#au_name');
  authEmail = email; if (nameEl) pendingName = nameEl.value.trim();
  authErr = ''; authInfo = '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { authErr = 'Sláðu inn gilt netfang.'; return render(); }
  if (mode === 'signup' && !pendingName) { authErr = 'Sláðu inn nafnið þitt.'; return render(); }
  if (mode === 'signup' && pw.length < 8) { authErr = 'Lykilorðið þarf að vera minnst 8 stafir.'; return render(); }
  if (mode === 'signin' && !pw) { authErr = 'Sláðu inn lykilorð.'; return render(); }
  authBusy = true; render();
  try {
    if (mode === 'signup'){ await Store.signUpEmail(pendingName, email, pw); setTimeout(() => toast(`Við sendum staðfestingarpóst á ${email}`), 1500); }
    else if (mode === 'signin') await Store.signInEmail(email, pw);
    else { await Store.resetPassword(email); authInfo = `Ef ${email} er skráð færðu póst með hlekk til að velja nýtt lykilorð. Athugaðu líka ruslpóstinn.`; }
  } catch(err){ authErr = authErrorText(err) || 'Það tókst ekki. Reyndu aftur.'; }
  authBusy = false; if (gate === 'login') render();
});
/* Talnareitir (þyngd, endurtekningar, tími o.fl.): talan er valin þegar ýtt er á reitinn, svo ný tala skrifast beint yfir hana.
   Safari og sumir Android-vafrar afvelja aftur við mouseup rétt eftir focus, því er það stöðvað í stutta stund. */
const isNumIn = t => t && t.tagName === 'INPUT' && (!!t.dataset.kp || /^(decimal|numeric)$/.test(t.getAttribute('inputmode') || ''));
let numFocusAt = 0;
document.addEventListener('focusin', e => { const t = e.target; if (whl && t.dataset && t.dataset.cur && t.closest('.whl')) whl.setMode(t.dataset.cur); });
document.addEventListener('focusin', e => {
  const t = e.target; if (!isNumIn(t) || !t.value || (kp && kp.quiet)) return;
  numFocusAt = Date.now(); try { t.select(); } catch(_){}
  const v0 = t.value;   /* ekki velja aftur ef búið er að slá inn (t.d. hratt á talnaborði appsins) */
  setTimeout(() => { if (document.activeElement === t && t.value === v0) try { t.setSelectionRange(0, t.value.length); } catch(_){ try { t.select(); } catch(__){} } }, 0);
});
document.addEventListener('mouseup', e => { if (isNumIn(e.target) && Date.now() - numFocusAt < 400) e.preventDefault(); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'cmtext'){ updateCount(); return; }
  if (t.id === 'fbtext'){ fbDraft.text = t.value; const c = $('#fbcount'); if (c) c.textContent = `${t.value.length} / 1500`; const b = $('[data-act="fbsend"]'); if (b) b.disabled = !t.value.trim(); return; } if (!draft || !view.contains(t)) return;
  if (t.dataset.cur){ const ex = curEx(); if (ex){ ex.cur[t.dataset.cur] = t.value; ex.touched = true; whTyped(t.dataset.cur); saveDraft(); if (t.dataset.cur === 'kg') paintBwTot(); if (t.dataset.cur === 'sec') paintTimedLbl(); } return; }
  if (t.dataset.sei != null){ const ex = (draft.exercises || [])[+t.dataset.sei]; if (ex && ex.sets[+t.dataset.ssi]){ ex.sets[+t.dataset.ssi][t.dataset.sk] = t.value; saveDraft(); } return; }
  if (t.dataset.spa != null){ const x = (draft.spa || [])[+t.dataset.spa]; if (x){ x.raw = t.value; saveDraft(); updatePace(); } return; }
  if (t.dataset.cd != null){ const x = (draft.cardio || [])[+t.dataset.cd]; if (x){ x.raw = t.value; saveDraft(); cardioLongUpdate(); } return; }
  if (t.dataset.cdd != null){ const x = (draft.cardio || [])[+t.dataset.cdd]; if (x){ x.distRaw = t.value; saveDraft(); } return; }
  if (t.dataset.cdc != null){ const x = (draft.cardio || [])[+t.dataset.cdc]; if (x){ x.kcalRaw = t.value; saveDraft(); } return; }
  if (t.dataset.durp){
    if (t.value.includes(':')){ draft.durRaw = t.value; draft.durParts = null; }
    else { const p = { ...durParts(), [t.dataset.durp]: t.value }; p.raw = draft.durRaw = durJoin(p); draft.durParts = p; }
    saveDraft(); updatePace(); return;
  }
  const f = t.dataset.field; if (!f || (f === 'date' && !t.value)) return;   /* tæmdur dagsetningarreitur: dagurinn sem var gildir áfram */
  if (f === 'distance'){ draft.distRaw = t.value; document.querySelectorAll('[data-act="distpre"]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.v === num(t.value)))); } else if (f === 'dur') draft.durRaw = t.value; else if (f === 'hr') draft.hrRaw = t.value; else draft[f] = t.value;
  if (f === 'bwRaw') paintBwTot();
  if (f === 'course' && draft.type === 'golf' && !num(draft.par)){
    const prev = state.sessions.filter(x => x.type === 'golf' && x.sub === draft.sub && x.par && (x.course || '').toLowerCase() === t.value.trim().toLowerCase()).sort(byDateDesc)[0];
    if (prev){ draft.par = String(prev.par); const pi = $('#cf_par'); if (pi) pi.value = draft.par; }
  }
  saveDraft(); updatePace();
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset || {};
  if (t.id === 'pex'){ ui.progEx = t.value; render(); return; }
  if (d.durp && draft){ const p = durParts(); [['h', '#durh'], ['m', '#dur'], ['s', '#durs']].forEach(([k, sel]) => { const el = $(sel); if (el && el !== document.activeElement) el.value = p[k]; }); if (t.value.includes(':')) t.value = p[d.durp]; return; }
  if (d.cur === 'sec' && draft){ const v = parseSec(t.value), ex = curEx(); if (v != null && ex && ex.cur){ ex.cur.sec = t.value = secRaw(v); saveDraft(); paintTimedLbl(); } return; }
  if (d.impi != null && importState){ importState.items[+d.impi].pick = t.checked; const from = importState.range === 'all' ? '0000' : ymd(addDays(new Date(), -parseInt(importState.range, 10))), n = importState.items.filter(x => x.pick && x.date >= from).length;
    const go = $('[data-act="impgo"]'); if (go){ go.disabled = !n; go.textContent = `Lesa inn ${n} ${n % 10 === 1 && n % 100 !== 11 ? 'æfingu' : 'æfingar'}`; } return; }
  if (d.homecard || d.settoggle === 'food'){ const r = t.closest('.orow'); if (r) r.classList.toggle('off', !t.checked); }
  if (d.settoggle){ setSetting(d.settoggle, t.checked ? d.on : d.off); return; }
  if (d.setnum){ const v = num(t.value); setSetting(d.setnum, v); if (t.value && settings[d.setnum] == null) toast('Gildið er utan marka'); return; }
  if (d.gshare){ const g = myGoals.find(x => x.id === d.gshare); if (g){ g.shared = t.checked; Store.putGoal(me.uid, { id: g.id, shared: t.checked }, true).catch(fail('Breyting')); render(); toast(t.checked ? 'Vinir og maki sjá markmiðið' : 'Aðeins þú sérð markmiðið'); } return; }
  if (d.sporttoggle){ const on = t.checked, list = toggleIn(settings.sports, d.sporttoggle, on);
    if (!list.length){ t.checked = true; return toast('Veldu að minnsta kosti eina íþrótt'); }
    setSetting('sports', Object.keys(TYPES).filter(k => list.includes(k))); return; }
  if (d.homecard){ setSetting('homeHidden', toggleIn(settings.homeHidden, d.homecard, !t.checked)); return; }
  if (d.tabtoggle){ setSetting('tabsHidden', toggleIn(settings.tabsHidden, d.tabtoggle, !t.checked)); return; }
});
document.addEventListener('focusout', () => { if (pendingRender) setTimeout(() => { if (pendingRender) softRender(); }, 0); });
document.addEventListener('keydown', e => {
  const t = e.target; if (!t.dataset || !t.dataset.cur) return;
  if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.altKey){ e.preventDefault(); doneSet(); }
  /* Örvar upp og niður breyta þyngd eða endurtekningum um eitt skref, eins og + og − */
  else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.metaKey && !e.ctrlKey && !e.altKey){ e.preventDefault(); step(t.dataset.cur, e.key === 'ArrowUp' ? 1 : -1); t.select(); }
});
/* Flýtilyklar fyrir lyklaborð (spjaldtölvur, Fold með lyklaborði, tölvur). Virka ekki á meðan skrifað er í reit,
   nema vistun (Ctrl/⌘ + S eða Ctrl/⌘ + Enter). */
const KB_TABS = { '1': 'home', '2': 'friends', '3': 'log', '4': 'history', '5': 'progress' };
const isTyping = t => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
document.addEventListener('keydown', e => {
  if (gate !== 'app' || e.defaultPrevented) return;
  const mod = e.metaKey || e.ctrlKey;
  if (mod && !e.altKey && !e.shiftKey && (e.key === 's' || e.key === 'S' || e.key === 'Enter') && draft && ui.tab === 'log' && !sheetOpen()){ e.preventDefault(); saveLog(); return; }
  if (mod || e.altKey || isTyping(e.target) || sheetOpen()) return;
  if (KB_TABS[e.key]){ const b = document.querySelector(`.tabs [data-tab="${KB_TABS[e.key]}"]`); if (b && !b.hidden){ e.preventDefault(); b.click(); } return; }
  if ((e.key === 'n' || e.key === 'N') && !draft){ e.preventDefault(); ui.tab = 'log'; ui.planPreview = null; render(); window.scrollTo(0, 0); return; }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && ui.tab === 'home'){ const b = view.querySelector(`[data-act="${e.key === 'ArrowLeft' ? 'wprev' : 'wnext'}"]`); if (b && !b.disabled){ e.preventDefault(); b.click(); } return; }
  if (e.key === '?'){ e.preventDefault(); openShortcuts(); }
});
function openShortcuts(){
  const k = (...keys) => keys.map(x => `<kbd>${x}</kbd>`).join(' ');
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || ''), M = mac ? '⌘' : 'Ctrl';
  const rows = [[k('1') + ' – ' + k('5'), 'Skipta um flipa: Vikan, Vinir, Skrá, Saga, Framfarir'], [k('N'), 'Ný æfing'],
    [k('←') + ' ' + k('→'), 'Fyrri eða næsta vika á forsíðunni'], [k('Enter'), 'Skrá settið (í þyngd eða endurtekningum)'],
    [k('↑') + ' ' + k('↓'), 'Breyta þyngd eða endurtekningum um eitt skref'], [k(M, 'S'), 'Vista eða ljúka æfingu'],
    [k('Esc'), 'Loka glugga'], [k('Tab'), 'Fara á milli hnappa og reita'], [k('?'), 'Sýna þennan lista']];
  openSheet('Flýtilyklar', `<table class="kbtable"><tbody>${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>
    <p class="tiny" style="margin-top:12px">Flýtilyklarnir virka ekki á meðan skrifað er í reit, nema vistun.</p>`);
}

/* ---------- Nýtt í appinu ----------
   Birtist einu sinni eftir uppfærslu hjá öllum sem hafa notað appið áður (ekki nýjum notendum strax eftir skráningu).
   Séð útgáfa vistast í stillingum notandans, svo kynningin kemur ekki aftur á öðru tæki. */
const NEWS = '3.15';
const NW_FOLD = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M12 4v16"/></svg>';
const NW_GEAR = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
/* ---------- Spurning um þyngdarhjólið (3.16.2) ----------
   Birtist einu sinni á hverjum reikningi frá og með `from`, aðeins hjá þeim sem hafa snúið hjólinu síðustu `days` daga á þessu tæki.
   Svarið er nafnlaust: talning í metrics (`poll`), og textinn, ef einhver er, fer með ábendingunum. Ný spurning: nýtt `id`. */
const POLL = { id: 'wheel', from: '2027-01-09', to: '2027-02-28', days: 14 };
const POLL_OPTS = [['great', 'Mjög gott'], ['good', 'Gott'], ['ok', 'Í lagi'], ['old', 'Vil frekar − og + takkana']];
const whUseKey = () => 'aefingabokin.whused.' + me.uid;
let whDay = '', pollPick = '';
function whUsed(){ const t = today(); if (whDay === t || !me) return; whDay = t; LS.set(whUseKey(), t); }
function pollDue(){
  const t = today(), last = me && LS.get(whUseKey());
  return gate === 'app' && statsOn() && t >= POLL.from && t <= POLL.to && !settings.asked.includes(POLL.id) && !!last && last >= ymd(addDays(new Date(), -POLL.days));
}
function maybePoll(){
  if (!pollDue() || draft) return;   /* aldrei í miðri skráningu */
  if (sheetOpen() || document.querySelector('.celebrate, .yr')) return setTimeout(maybePoll, 4000);
  setSettingQuiet('asked', [...settings.asked, POLL.id]);
  bump('totals', { poll: { [`${POLL.id}_shown`]: 1 } });
  openPoll();
}
function openPoll(){
  pollPick = '';
  openSheet('Hvernig finnst þér þyngdarhjólið?', `<p class="muted" style="margin-top:0">Þú hefur notað það undanfarið til að velja þyngdir og sjá plöturnar fara á stöngina.</p>
    <div role="radiogroup" aria-label="Svar">${POLL_OPTS.map(([k, l]) => `<button class="shareopt pollopt" role="radio" aria-checked="false" data-act="pollpick" data-v="${k}"><b>${l}</b></button>`).join('')}</div>
    <div class="ff"><label for="polltext">Hvað mætti vera betra? (valfrjálst)</label><textarea class="in" id="polltext" rows="3" maxlength="500"></textarea></div>
    <button class="cta" data-act="pollsend" disabled>Senda svar</button>
    <p class="tiny" style="text-align:center;margin-top:10px">Svarið er nafnlaust og þú færð spurninguna aðeins einu sinni.</p>`);
}
function sendPoll(){
  if (!pollPick) return;
  const text = ($('#polltext').value || '').trim(), old = pollPick === 'old';
  bump('totals', { poll: { [`${POLL.id}_${pollPick}`]: 1 } });
  if (text && Store.sendFeedback) Store.sendFeedback({ type: 'other', text: text.slice(0, 500), version: APP_VERSION, platform: platformOf(), installed: standalone(), screen: `Könnun um þyngdarhjólið: ${(POLL_OPTS.find(o => o[0] === pollPick) || [])[1]}` }).catch(fail('Sending'));
  openSheet('Takk fyrir!', `<p class="muted" style="margin-top:0">${old ? 'Þú getur slökkt á hjólinu í Stillingum undir Skráning. Þá koma − og + takkarnir í staðinn.' : 'Svarið er komið til skila.'}</p><button class="btn block" data-act="sheetclose">Loka</button>`);
}
function maybeShowNews(){
  if (gate !== 'app' || !me || settings.news === NEWS) return;
  if (sheetOpen() || document.querySelector('.celebrate')) return setTimeout(maybeShowNews, 4000);
  const used = !!settings.news || state.sessions.some(x => x.profileId === me.uid);
  setSettingQuiet('news', NEWS);
  if (used) openNews();
}
function openNews(){
  const row = (ic, t, d) => `<li><span class="nwi" aria-hidden="true">${ic}</span><span><b>${t}</b><span class="tiny">${d}</span></span></li>`;
  openSheet('Nýtt í Æfingabókinni', `<div class="news">
    ${tourHtml()}
    <p class="nwver">Útgáfa ${APP_VERSION}</p>
    <h3 class="nwh">Snúðu hjólinu og hladdu stöngina</h3>
    <p class="nwlead">Þegar þú skráir lyftingar velur þú nú þyngdina með hjóli og plöturnar renna á stöngina. Prófaðu hjólið hér að ofan.</p>
    <ul class="nwlist">
      ${row('<i class="pdot pc-red"></i>', 'Réttar plötur', 'Appið reiknar hvað fer á hvora hlið og notar aðeins plöturnar sem þú hefur valið í Stillingum.')}
      ${row(sportIcon('lift', 20), 'Handlóð, ketilbjöllur og tæki', 'Handlóð og ketilbjöllur stækka, pinninn færist í lóðastaflanum og plötutæki hlaðast báðum megin. Þú skiptir um búnað með hnappinum fyrir ofan myndina.')}
      ${row('<i class="pdot" style="background:#E0A100"></i>', 'Metið á hjólinu', 'Gylltur punktur sýnir þyngsta settið þitt og blár það sem þú tókst síðast.')}
      ${row(NW_GEAR, 'Viltu frekar slá inn?', 'Ýttu á töluna og talnaborðið opnast. Þú getur slökkt á hjólinu í Stillingum.')}
    </ul>
    <button class="btn primary block nwok" data-act="newsok">Í lagi</button></div>`);
  newsWheel();
}
/* Lifandi hjól í kynningunni: spilar sjálft þar til það er snert. Tengist ekki skráningunni. */
const tourHtml = () => `<div class="nwwh whl">
      <div class="nwgear" aria-hidden="true"></div>
      <canvas class="whg" aria-hidden="true"></canvas>
      <div class="nwnum" aria-hidden="true"><span class="whn" data-whn="kg"></span><span class="u">kg</span></div>
      <div class="whbox"><canvas class="whdial" tabindex="0" role="slider"></canvas></div>
    </div>`;
let nwTour = null;
function newsWheel(n = document.querySelector('#sheet .nwwh')){
  if (!n) return;
  if (typeof window.ResizeObserver !== 'function'){ n.remove(); return; }
  if (nwTour) nwTour.stop();
  const g = n.querySelector('.nwgear'), names = ['Stöng', 'Handlóð', 'Tæki með pinna', 'Plötutæki', 'Ketilbjalla']; let was = -1;
  nwTour = wheelTour(n, { platesFor, dark: () => prefersDark(settings), scene: i => { if (i !== was){ was = i; g.textContent = i18nTr(names[i]); } } });
  nwTour.play(0);
}

whl = typeof window.ResizeObserver === 'function' ? createWheel({ plates: whPlates, pick: whPick, dark: () => prefersDark(settings) }) : null;
kp = createKeypad({
  selector: 'input[data-kp]', wideQuery: '(min-width: 700px)',
  enabled: () => (gate === 'app' || gate === 'about') && settings.keypad !== 'off',
  ctx: kpCtx, act: kpAct, rest: kpRest, cover: px => { kpCover = px; measureKb(); }
});

/* ---------- Ræsing ---------- */
if (!Store.configured){ gate = 'config'; render(); }
else { render(); Store.onAuthChange(afterAuth); }

return { stop(){ clearInterval(tickTimer); clearTimeout(syncT); if (unsub) unsub(); if (measUnsub) measUnsub(); detachGoals(); detachSocial(); } };
}
