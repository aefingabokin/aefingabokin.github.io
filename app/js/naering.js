/* Næringarvélin: hrein reikniföll án tengsla við viðmót eða Firebase, svo hún geti farið óbreytt í app/js/ og verið prófuð ein og sér.
   Þyngd í kg, orka í kcal, næringarefni í grömmum. Dagsetningar eru strengir (ÁÁÁÁ-MM-DD) í tímaröð, einn dagur í hverri færslu. */
export const KG = 7700;                       /* orka í einu kg af líkamsþyngd, algeng nálgun */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), r5 = v => Math.round(v / 5) * 5, r10 = v => Math.round(v / 10) * 10, mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, med = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : 0; };
export const kcalOf = m => 4 * m.p + 4 * m.c + 9 * m.f;
export const bmiOf = (kg, cm) => kg / (cm / 100) ** 2;

/* ---------- 1. Fyrsta ágiskun ---------- */
/* Grunnbrennsla: Mifflin-St Jeor, eða Cunningham (1991) út frá fitulausum massa þegar fituprósenta er þekkt. Kyn óþekkt: meðaltal beggja. */
export function restKcal(p){
  if (p.fat) return { kcal: 370 + 21.6 * lean(p), by: 'fitulaus massi' };
  const b = 10 * p.kg + 6.25 * p.cm - 5 * p.age;
  return { kcal: b + (p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78), by: 'aldur, hæð og þyngd' };
}
/* Fitulaus massi. Án fituprósentu er hún áætluð með formúlu Deurenbergs (BMI, aldur, kyn): gróf, aðeins notuð í öryggismörk og prótein hjá þyngra fólki. */
export function lean(p){ const f = p.fat || clamp(1.2 * bmiOf(p.kg, p.cm) + 0.23 * p.age - 10.8 * (p.sex === 'male' ? 1 : p.sex === 'female' ? 0 : 0.5) - 5.4, 6, 55); return p.kg * (1 - f / 100); }
export const DAILY = { sit: [1.35, 'Sit mest allan daginn'], mix: [1.5, 'Til skiptis á fótum og sitjandi'], feet: [1.6, 'Á fótum mestallan daginn'], hard: [1.75, 'Líkamleg vinna'] };
/* Orka æfingar umfram hvíld (MET − 1). Hlaup og ganga eftir vegalengd þegar hún er til. */
const MET = { lift: 4, crossfit: 7, run: 9.5, walk: 3.5, hike: 6, swim: 7, bike: 7, yoga: 2.5, pilates: 3, golf: 4.3, class: 6.5, ball: 7, racket: 6.5, row: 7, climb: 5.8, combat: 7.5, dance: 5.5, ski: 7, other: 5 };
export function sessionKcal(s, kg){ if (s.type === 'run' && s.km) return s.km * kg * 0.95; if (s.type === 'walk' && s.km) return s.km * kg * 0.5; return ((MET[s.type] || 5) - 1) * kg * (s.min || 0) / 60; }
export const firstGuess = (p, trainPerDay = 0) => restKcal(p).kcal * DAILY[p.daily || 'sit'][0] + trainPerDay;

/* ---------- 2. Vélin lærir: raunveruleg orkuþörf úr þyngd og skráningu ---------- */
/* Kalman-sía með tveimur óþekktum stærðum, sannri þyngd og orkuþörf, og óvissu beggja. Á hverjum degi: þyngd += (borðað − þörf) / 7700.
   Dagur: { date, kg?, kcal?, full? }. Vanti skráningu er miðað við meðaltal nýlegra daga með mikilli óvissu. Sama ágiskunin er notuð alla dagana í gatinu, svo skekkjan
   safnast upp: óvissan vex því með fjölda daga í öðru veldi (dagur k í gati bætir við 2k − 1 sinnum dagsóvissunni) og frá þriðja degi er dagsóvissan nær tvöföld,
   því fólk sleppir helst skráningu þegar það borðar öðruvísi en venjulega (frí, veislur). Stakir dagar sem vantar breyta engu um þetta.
   `from` er dagurinn sem nýtt markmið byrjaði: vatn og glýkógen hreyfa vigtina þá í um tvær vikur og hún segir minna um orku. */
export const WATER = { n: 14, sd: 0.12, kg: 0.6 };   /* vatnstap fyrstu dagana: varlega áætlað, rest fer í óvissuna */
export function learn(days, p, guess, opt = {}){
  const out = [], good = days.filter(d => d.kcal && !partial(d, days)).map(d => d.kcal), first = days.filter(d => d.kg).slice(0, 3).map(d => d.kg);
  let w = first.length ? med(first) : p.kg, e = guess, a = 0.5, b = 0, c = (opt.guessSd || 330) ** 2, seen = [], gap = 0;   /* samdreifni [[a,b],[b,c]] */
  const R = (p.sex === 'female' ? 0.95 : 0.8) ** 2, at = opt.from ? days.findIndex(d => d.date >= opt.from) : 0, start = at < 0 ? days.length : at;   /* markmið sem byrjar í dag: enginn dagur enn */
  days.forEach((d, i) => {
    const ok = d.kcal && !partial(d, days), eat = ok ? d.kcal : seen.length ? mean(seen.slice(-14)) : good.length ? mean(good) : e, sd = ok ? 0.1 * eat + 60 : gap >= 2 ? 900 : 480, since = i - start, water = since >= 0 && since < WATER.n ? WATER.sd * (1 - since / WATER.n) : 0, drift = since >= 0 && since < WATER.n && opt.goal ? (opt.goal === 'lose' ? -WATER.kg : opt.goal === 'gain' ? WATER.kg / 2 : 0) * (Math.exp(-since / 4) - Math.exp(-(since + 1) / 4)) : 0;
    if (ok) seen.push(d.kcal); gap = ok ? 0 : gap + 1;
    w += (eat - e) / KG + drift; const g = -1 / KG;                                            /* spá */
    a += 2 * g * b + g * g * c + (ok ? 1 : 2 * gap - 1) * (sd / KG) ** 2 + 0.035 ** 2 + water ** 2; b += g * c; c += 14 ** 2;
    if (d.kg){ const s = a + R, k1 = a / s, k2 = b / s, y = clamp(d.kg - w, -2.5, 2.5); w += k1 * y; e += k2 * y; c -= k2 * b; b -= k1 * b; a -= k1 * a; }   /* leiðrétt með vigtinni */
    out.push({ date: d.date, w, e, sd: Math.sqrt(c), raw: d.kg || null, kcal: d.kcal || null, ok: !!ok });
  });
  return out;
}
/* Dagur sem virðist hálfskráður: undir helmingi af miðgildi, nema notandinn segi daginn fullskráðan */
export function partial(d, days){ if (!d.kcal || d.full === true) return false; if (d.full === false) return true; const m = med(days.filter(x => x.kcal).map(x => x.kcal)); return d.kcal < m * 0.5; }
/* Breyting á þyngd á viku, sem hlutfall, úr síðustu tveimur vikum af leitni */
export function rate(trend, n = 14){ const t = trend.slice(-n - 1); if (t.length < 8) return null; return (t[t.length - 1].w - t[0].w) / (t.length - 1) * 7 / t[0].w; }

/* ---------- 3. Öryggi: hverjum er ekki sett orkumarkmið ---------- */
export function gate(p){
  const b = bmiOf(p.kg, p.cm);
  if (p.age < 18) return { stop: true, id: 'ung', t: 'Undir 18 ára setur appið engin orku- eða þyngdarmarkmið. Þú færð hugmyndir að mat fyrir og eftir æfingar.' };
  if (p.pregnant) return { stop: true, id: 'medganga', t: 'Á meðgöngu og með barn á brjósti þarf persónulega ráðgjöf. Appið reiknar ekki markmið en sýnir hugmyndir að mat.' };
  if (p.history) return { stop: true, id: 'saga', t: 'Þá sleppum við tölum. Þú getur fengið hugmyndir að máltíðum og venjum án hitaeininga, þyngdar og markmiða.' };
  if (p.ill) return { stop: true, id: 'veikindi', t: 'Sykursýki, nýrnasjúkdómar og fleira breyta því hvað hentar. Fáðu markmiðin hjá lækni eða næringarfræðingi. Hér eru hugmyndir að mat án talna.' };
  if (p.goal === 'lose' && b < 20) return { stop: false, goal: 'keep', id: 'lettur', t: 'Þú ert nú þegar í léttari kantinum miðað við hæð. Appið setur ekki markmið um þyngdartap hér en getur hjálpað þér að styrkjast.' };
  return { stop: false, goal: p.goal };
}

/* ---------- 4. Markmiðin ---------- */
export const PACE = { lose: [[0.0025, 'Rólega'], [0.005, 'Jafnt og þétt'], [0.0075, 'Ákveðið']], gain: [[0.001, 'Rólega'], [0.002, 'Jafnt og þétt'], [0.003, 'Ákveðið']] };
export const STYLE = { even: [0.3, 'Jafnt'], carb: [0.25, 'Meiri kolvetni'], fat: [0.38, 'Meiri fita'] };
/* Lægsta markmið sem appið setur í þyngdartapi, óháð útreikningi: algeng viðmið fyrir fólk sem er ekki undir eftirliti fagfólks. */
export const MIN = { female: 1200, male: 1500, other: 1350 };
/* Mæld orkuþörf undir 1,1 × grunnbrennslu stenst ekki hjá fólki á fótum. Hún þýðir nær alltaf að skráningin nær ekki öllu sem er borðað. */
export const needLow = (p, need) => !Number.isFinite(need) || need < restKcal(p).kcal * 1.1;
/* need = orkuþörf á dag að meðaltali (með æfingum), train = orka æfinga á dag að meðaltali. `fixed` er tala sem vikufundurinn ákvað (annars reiknuð úr hraðanum).
   Öryggið gildir um öll markmið: þörfin er aldrei talin lægri en 1,1 × grunnbrennsla (`skraning` í notes) og markmiðið fer aldrei undir grunnbrennslu. */
export function targets(p, need, train = 0, fixed){
  const g = gate(p), goal = g.goal || 'keep', notes = [], ffm = lean(p), rest = restKcal(p).kcal;
  if (needLow(p, need)){ need = rest * 1.1; notes.push('skraning'); }
  const pace = goal === 'lose' ? -clamp(p.pace ?? 0.005, 0, 0.01) : goal === 'gain' ? clamp(p.pace ?? 0.002, 0, 0.005) : 0;
  let kcal = Number.isFinite(fixed) ? fixed : need + pace * p.kg * KG / 7;
  if (goal === 'gain' && !Number.isFinite(fixed)) kcal = Math.min(kcal, need * 1.15);   /* föst tala frá fundi nálgast þakið í skrefum */
  /* Gólf í þyngdartapi: grunnbrennsla, fasta lágmarkið, 70% af þörf, og hjá grönnu fólki 30 kcal á kg af fitulausum massa eftir æfingar. Aldrei yfir þörfinni sjálfri. */
  const thin = 1 - ffm / p.kg < (p.sex === 'male' ? 0.15 : 0.25), floor = Math.min(need, Math.max(rest, MIN[p.sex] || MIN.other, thin ? 30 * ffm + train : 0, need * 0.7)), lo = goal === 'lose' ? floor : rest;
  if (kcal < lo){ kcal = lo; notes.push('golf'); }
  kcal = r10(kcal); if (kcal < lo) kcal = Math.ceil(lo / 10) * 10;
  /* Prótein. Þyngra fólk: miðað við fitulausan massa svo talan verði ekki óraunhæf. */
  const lifts = p.lifts !== false, per = goal === 'lose' ? (lifts ? 2 : 1.6) : goal === 'gain' ? 1.8 : lifts ? 1.6 : p.age >= 65 ? 1.3 : 1.2, protein = r5(Math.min(per * p.kg, (goal === 'lose' ? 2.7 : 2.4) * ffm));
  let fat = Math.max(kcal * STYLE[p.style || 'even'][0] / 9, 0.6 * p.kg, kcal * 0.2 / 9);
  let carb = (kcal - protein * 4 - fat * 9) / 4;
  if (carb < 100){ fat = Math.max((kcal - protein * 4 - 400) / 9, kcal * 0.2 / 9); carb = Math.max(0, (kcal - protein * 4 - fat * 9) / 4); notes.push('kolvetni'); }
  const f = r5(fat), c = Math.max(0, r5((kcal - protein * 4 - f * 9) / 4));
  return { goal, kcal, p: protein, c, f, fibre: Math.round(kcal * 4.184 / 1000 * 3), need: r10(need), rest: r10(rest), floor: Math.ceil(floor / 10) * 10, pace: (kcal - need) * 7 / KG / p.kg, perKg: protein / p.kg, notes, gate: g,
    zone: { p: [Math.max(r5(protein * 0.9), 0), r5(protein * 1.15)], c: [r5(c * 0.85), r5(c * 1.15)], f: [r5(f * 0.8), r5(f * 1.2)], kcal: [r10(kcal * 0.95), r10(kcal * 1.05)] } };
}
/* Kolvetnin fylgja æfingunum: sama vikusumma, meira á þungum dögum. today er orka æfinga dagsins (kcal) og week orka æfinga hvers dags síðustu vikur.
   Færslan er mest −12% og +15% af markmiðinu. Þegar mörkin bíta er öllum dögum hliðrað (`o`) svo summan haldist, og dagurinn fer aldrei undir gólfið. */
export function forDay(t, today, week){
  const m = mean(week), lo = -0.12 * t.kcal, hi = 0.15 * t.kcal, raw = x => (x - m) * 0.6, min = Math.min(t.kcal, Math.max(t.rest || 0, t.floor || 0)); let o = 0;
  for (let i = 0; i < 8 && week.length > 1; i++) o += mean(week.map(x => clamp(raw(x) - o, lo, hi)));
  const c = Math.max(Math.min(60, t.c), r5(t.c + clamp(raw(today) - o, lo, hi) / 4), t.c + Math.ceil((min - t.kcal) / 20) * 5), k = r10(t.kcal + (c - t.c) * 4);
  return { ...t, c, kcal: k, shift: c - t.c, zone: { ...t.zone, c: [r5(c * 0.85), r5(c * 1.15)], kcal: [r10(k * 0.95), r10(k * 1.05)] } };
}

/* ---------- 5. Vikufundurinn ---------- */
/* Ber saman viku og áætlun og leggur til eina breytingu. Breytir aldrei meira en 150 kcal í einu nema til hækkunar af öryggisástæðum. */
export function review(p, days, now, guess, opt = {}){
  const tr = learn(days, p, guess, opt), last = tr[tr.length - 1];
  if (!last) return { trend: tr, need: r10(guess), sd: 0, rate: null, full: 0, weighed: 0, avg: { kcal: 0, p: 0 }, act: 'bida', next: now, why: 'gogn' };
  const wk = days.slice(-7), full = wk.filter(d => d.kcal && !partial(d, days)), weighed = wk.filter(d => d.kg).length, r = rate(tr), started = opt.from ? days.filter(d => d.date >= opt.from).length : days.length;
  const pp = { ...p, kg: last.w }, low = needLow(pp, last.e), sure = last.sd < 170 && full.length >= 4 && weighed >= 2, train = opt.train || 0;
  const base = { trend: tr, need: r10(last.e), sd: r10(last.sd), rate: r, full: full.length, weighed, low, sure: sure && !low, avg: { kcal: Math.round(mean(full.map(d => d.kcal))), p: Math.round(mean(full.map(d => d.p || 0))) } };
  /* Of hratt þyngdartap: vigtin ein dugar til að hækka, þótt of lítið sé skráð til að treysta mælingunni á þörfinni */
  const fast = r != null && r < -0.011 && started > 21 && weighed >= 2, trust = sure && !low;
  if (!trust && !fast) return { ...base, act: 'bida', next: now, why: full.length < 4 || weighed < 2 ? 'gogn' : low ? 'skraning' : 'ovissa' };
  const nd = trust ? last.e : now.need || guess, ideal = targets(pp, nd, train), max = fast ? 400 : 150, diff = clamp(ideal.kcal - now.kcal, -150, max);
  if (Math.abs(diff) < 50 && !fast) return { ...base, act: 'halda', next: now };
  if (diff < 0 && ideal.goal === 'lose' && r != null && r <= -(p.pace ?? 0.005)) return { ...base, act: 'halda', next: now };   /* léttist þegar á völdum hraða: ekki lækkað */
  const nxt = targets(pp, nd, train, now.kcal + r10(fast ? Math.max(diff, 150) : diff)), d = nxt.kcal - now.kcal;   /* sama þörf og gólf og í `ideal`, aðeins talan sjálf er föst */
  if (!d) return { ...base, act: 'halda', next: now };
  return { ...base, act: d > 0 ? 'haekka' : 'laekka', fast, next: nxt, diff: d };
}

/* ---------- 6. Ráðin: eitt í einu, það mikilvægasta fyrst ---------- */
/* x: { p, t (markmið), days (síðustu 14, með máltíðum: meals[{ at, p, c, f, kcal }]), rate, strength (breyting á 1RM á 4 vikum, hlutfall), hardTomorrow (heil setning), fish (grömm á viku), need } */
export function advice(x){
  const { p, t } = x, d = x.days.filter(v => v.kcal && !partial(v, x.days)), w = d.slice(-7), n = w.length, L = [], add = (rank, id, h, b, src) => L.push({ rank, id, h, b, src });
  const f = v => String(Math.round(v)), part = (a, z) => w.map(v => mean([(v.meals || []).filter(m => m.at >= a && m.at < z).reduce((s, m) => s + m.p, 0)])), lowP = w.filter(v => v.p < t.zone.p[0]).length;
  if (x.rate != null && x.rate < -0.011 && x.weeks > 3) add(100, 'hratt', 'Þú léttist hraðar en er gott', 'Meira en 1% á viku eykur líkur á að vöðvar fari með. Bættu við mat, helst kolvetnum í kringum æfingar.', ['helms14']);
  if (x.strength != null && x.strength < -0.05 && t.goal === 'lose') add(90, 'styrkur', 'Styrkurinn er að gefa eftir', `Lyfturnar hafa lækkað um ${f(-x.strength * 100)}% á fjórum vikum. Hægðu á þyngdartapinu í tvær vikur og sjáðu hvort þær koma til baka.`, ['helms14', 'reds']);
  if (n < 3) add(80, 'skra', 'Skráðu það sem þú nennir', 'Fjórir dagar í viku duga vélinni. Ef það er of mikið skaltu skrá próteinið eitt og sér.', ['burke11']);
  if (n >= 4 && lowP >= Math.ceil(n * 0.55)){ const morn = mean(part('00:00', '11:00')), low = morn < 0.25 * p.kg; add(70, 'protein', low ? 'Byrjaðu daginn á próteini' : 'Próteinið vantar oftast upp á', low ? `Morgnarnir gefa þér ${f(morn)} g að meðaltali. Skyrdós eða tvö egg í viðbót færa þig langleiðina í markið.` : `Þú varst undir í ${lowP} af ${n} dögum. Bættu ${f(Math.max(5, r5(mean(w.filter(v => v.p < t.zone.p[0]).map(v => t.p - v.p)))))} g við þá daga, til dæmis með harðfiski eða skyri milli mála.`, ['morton18', 'schoen18']); }
  const we = d.filter(v => /[06]/.test(String(new Date(v.date + 'T12:00').getDay()))), wd = d.filter(v => !we.includes(v));
  if (we.length >= 3 && wd.length >= 5 && mean(we.map(v => v.kcal)) > mean(wd.map(v => v.kcal)) * 1.18) add(55, 'helgar', 'Helgarnar eru aðrar en virku dagarnir', `Um helgar borðar þú um ${f(r10(mean(we.map(v => v.kcal)) - mean(wd.map(v => v.kcal))))} kcal meira á dag. Það má alveg. Ef þú vilt jafna það út er einfaldast að borða aðeins meira á virkum dögum.`, []);
  if (x.hardTomorrow) add(60, 'kolvetni', 'Stór æfing á morgun', `${x.hardTomorrow} Settu kolvetni á diskinn í kvöld, til dæmis kartöflur eða hrísgrjón, og eitthvað létt í fyrramálið.`, ['acsm16']);
  if (n >= 4 && mean(w.map(v => v.fi || 0)) < t.fibre * 0.7) add(45, 'trefjar', 'Trefjarnar vantar', `Þú færð um ${f(mean(w.map(v => v.fi || 0)))} g á dag en ${t.fibre} g er gott viðmið. Rúgbrauð, hafrar og epli telja hratt og halda hungrinu lengur frá.`, ['nnr23']);
  if (x.fish != null && x.fish < 250 && n >= 4) add(35, 'fiskur', 'Meiri fiskur', `Landlæknir mælir með 300–450 g af fiski á viku${x.fish ? ` og þú ert í ${f(r10(x.fish))} g` : ''}. Ýsa og þorskur gefa mikið prótein fyrir fáar hitaeiningar.`, ['landl']);
  if (x.strength != null && x.strength >= -0.02 && t.goal === 'lose' && x.rate != null && x.rate < -0.002) add(20, 'heldur', 'Styrkurinn heldur sér', 'Þú léttist en lyfturnar standa í stað eða hækka. Það er merki um að vöðvarnir séu að haldast.', ['helms14']);
  if (x.now && x.now.h >= 17 && x.now.h < 21 && t.p - x.now.p > t.p * 0.3 && x.now.p > 0) add(75, 'kvoldid', 'Kvöldmaturinn í dag', `Þú átt eftir ${f(t.p - x.now.p)} g af próteini. Vænn skammtur af fiski, kjöti eða baunum fer langt með það og ýmislegt kemur til greina undir „Hvað á ég að borða?“.`, ['issn17']);
  if (!L.length) add(1, 'gott', 'Haltu þessu áfram', 'Vikan er innan marka og ekkert sem þarf að laga núna.', []);
  return L.sort((a, b) => b.rank - a.rank);
}

/* ---------- 7. Hvað á ég að borða? ---------- */
/* Prófar skammtastærðir í hverri máltíð og velur þær sem passa best í það sem er eftir. Prótein vegur mest, umframorka kostar mest.
   Svo eru `n` valdar: hver úr sínu hráefni (`h`) ef hægt er, síður það sem var borðað nýlega (`recent`), aldrei það sem er falið (`hide`), og dagurinn (`seed`) breytir röðinni þar sem litlu munar. `skip` = þegar sýndar. */
const jit = s => { let v = 2166136261; for (const c of s) v = Math.imul(v ^ c.charCodeAt(0), 16777619) >>> 0; v = Math.imul(v ^ v >>> 15, 2246822507) >>> 0; return ((v ^ v >>> 13) >>> 0) / 4294967296; };
export function suggest(left, meals, foods, { at = 'kvold', n = 3, hide = [], skip = [], recent = [], seed = '' } = {}){
  const R = [], goal = { kcal: Math.max(150, left.kcal), p: Math.max(10, left.p), c: Math.max(0, left.c), f: Math.max(0, left.f) };
  for (const m of meals.filter(v => v.at.includes(at) && !hide.includes(v.id) && !skip.includes(v.id))){ let best = null; const go = (i, it, s) => { if (i === m.items.length){ const over = Math.max(0, s.kcal - goal.kcal * 1.03), e = 3 * Math.abs(s.p - goal.p) / goal.p + 1.2 * Math.abs(s.kcal - goal.kcal) / goal.kcal + 5 * over / goal.kcal + 0.4 * Math.abs(s.f - goal.f) / Math.max(20, goal.f) + 0.3 * Math.abs(s.c - goal.c) / Math.max(40, goal.c); if (!best || e < best.e) best = { e, it, s }; return; }
      const [id, sizes] = m.items[i], q = foods[id]; for (const g of sizes){ const k = g / 100; go(i + 1, [...it, [id, g]], { kcal: s.kcal + q.kcal * k, p: s.p + q.p * k, c: s.c + q.c * k, f: s.f + q.f * k, fi: s.fi + (q.fi || 0) * k }); } };
    go(0, [], { kcal: 0, p: 0, c: 0, f: 0, fi: 0 }); R.push({ id: m.id, h: m.h, ad: m.ad, name: m.name, items: best.it, sum: best.s, err: best.e, v: best.e + (recent.includes(m.h) ? 0.3 : 0) + (seed ? 0.45 * jit(seed + m.id) : 0) }); }
  const out = [], cost = m => m.v + (out.some(o => o.h === m.h) ? 0.7 : 0);
  while (out.length < n && R.length){ let k = 0; for (let i = 1; i < R.length; i++) if (cost(R[i]) < cost(R[k])) k = i; out.push(R.splice(k, 1)[0]); }
  return out;
}
/* Eldunaraðferð sem þarf olíu: olían fer í máltíðina, nema hún sé þar fyrir */
export function cook(m, oil, foods){
  const was = (m.items.find(x => x[0] === 'olia') || [0, 0])[1], g = Math.max(was, oil || 0); if (g === was) return m;
  const items = was || m.items.some(x => x[0] === 'olia') ? m.items.map(x => x[0] === 'olia' ? ['olia', g] : x) : [...m.items, ['olia', g]], q = foods.olia, k = (g - was) / 100;
  return { ...m, items, sum: { kcal: m.sum.kcal + q.kcal * k, p: m.sum.p + q.p * k, c: m.sum.c + q.c * k, f: m.sum.f + q.f * k, fi: m.sum.fi } };
}

/* ---------- 7b. Sameiginlega vöruskráin: hvað er rétt þegar skráningum ber ekki saman ---------- */
/* Skjalið foods/{strikamerki}: gildin, ok = aðrir sem hafa borið þau saman við miðann (mest 3), no = merkt rangt (mest 5), og alt = ein leiðrétting sem bíður með altN atkvæðum.
   Hver aðgangur fær eitt atkvæði á vöru. Leiðrétting tekur við þegar nógu margir hafa skráð sömu tölur af miðanum: tveir ef enginn hafði staðfest þær gömlu, annars þrír. Sömu skilyrði eru í firestore.rules. */
const GILDI = ['kcal', 'p', 'c', 'f', 'fi'];
export const samaVara = (a, b) => !!a && !!b && ['p', 'c', 'f'].every(k => Math.abs(a[k] - b[k]) <= Math.max(0.6, Math.max(a[k], b[k]) * 0.05)) && Math.abs(a.kcal - b.kcal) <= Math.max(5, a.kcal * 0.03);
export const tharf = d => Math.min((d.ok || 0) + 2, 3);
/* d: skjalið eða null. v: { t: 'ja' } | { t: 'nei' } | { t: 'gildi', d: { n, b, kcal, p, c, f, fi } }. mine: fyrra atkvæði þessa aðgangs ('ny' eða annað).
   Skilar { r: hvað gerðist, d: nýja skjalið, eða ekkert ef engu á að breyta }. */
export function kjosa(d, v, mine){
  const vals = x => ({ n: x.n, b: x.b || '', ...Object.fromEntries(GILDI.map(k => [k, x[k] || 0])) });
  if (!d) return v.t === 'gildi' && !mine ? { r: 'ny', d: { ...vals(v.d), ok: 0 } } : { r: 'ekkert' };
  const ok = d.ok || 0, no = d.no || 0;
  if (mine) return mine === 'ny' && v.t === 'gildi' && !ok && !no && !d.alt ? { r: 'laga', d: { ...vals(v.d), ok: 0 } } : { r: 'buid' };
  if (v.t === 'gildi' && samaVara(d, v.d)) v = { t: 'ja' };
  if (v.t === 'ja') return ok < 3 ? { r: 'ja', d: { ...d, ok: ok + 1 } } : { r: 'buid' };
  if (v.t === 'gildi'){
    if (!d.alt) return { r: 'alt', d: { ...d, alt: vals(v.d), altN: 1 } };
    if (samaVara(d.alt, v.d)) return d.altN + 1 >= tharf(d) ? { r: 'skipt', d: { ...vals(d.alt), ok: 1 } } : { r: 'alt', d: { ...d, altN: d.altN + 1 } };
  }
  return no < 5 ? { r: 'nei', d: { ...d, no: no + 1 } } : { r: 'buid' };
}
/* Merkt rangt oftar en rétt: tölurnar eru þá ekki notaðar án þess að vara við */
export const grunsamleg = d => (d.no || 0) > (d.ok || 0);

/* ---------- 8. Þjálfunin: hvar er notandinn staddur og hvað er næsta skref? ---------- */
/* Tölurnar 10 dagar, 12 vikur og 5 af 7 eru okkar viðmið, valin varfærnislega. Annað hefur heimild í src. */
export const STAGES = [['kynnast', 'Kynnast'], ['grunnur', 'Grunnur'], ['ferd', 'Á ferð'], ['hle', 'Hlé'], ['halda', 'Halda']];
const MEAL_P = 20; /* ISSN: 20–40 g í máltíð, eða um 0,25 g á kg */
export const dayOk = (id, d, t) => !!d && (id === 'skra' ? !!d.kcal : !d.kcal ? false : id === 'protein' ? d.p >= t.zone.p[0] : id === 'trefjar' ? (d.fi || 0) >= t.fibre * 0.7 : id === 'dreifing' ? (d.meals || []).filter(m => m.p >= MEAL_P).length >= 3 : false);
export function checks(x){
  const { t } = x, w = x.days.slice(-7), n = id => w.filter(d => dayOk(id, d, t)).length, full = w.filter(d => d.kcal), fi = full.length ? mean(full.map(d => d.fi || 0)) : 0, L = [];
  L.push({ id: 'skra', h: 'Matur skráður', v: `${n('skra')} af 7 dögum`, ok: n('skra') >= 4 });
  L.push({ id: 'dreifing', h: 'Prótein í hverri máltíð', v: `${n('dreifing')} af 7 dögum`, ok: n('dreifing') >= 5 });
  L.push({ id: 'protein', h: 'Prótein yfir daginn', v: `${n('protein')} af 7 dögum í góðu bili`, ok: n('protein') >= 4 });
  L.push({ id: 'trefjar', h: 'Trefjar', v: `${Math.round(fi)} g á dag, viðmið ${t.fibre} g`, ok: fi >= t.fibre * 0.7 });
  if (x.fish != null) L.push({ id: 'fiskur', h: 'Fiskur', v: `${Math.round(x.fish / 10) * 10} g á viku, viðmið 300–450 g`, ok: x.fish >= 250 });
  return L;
}
export function stage(x){
  const { p, t, days } = x, full = days.filter(d => d.kcal && !partial(d, days)).length, weeks = days.length / 7, c = checks(x), miss = c.slice(0, 4).filter(v => !v.ok), tr = x.trend || [], slow = tr.length > 28 ? rate(tr, 21) : null;
  if (t.gate?.stop) return null;
  if (x.hle) return 'hle';
  if (full < 10 || weeks < 2) return 'kynnast';
  if (t.goal === 'lose' && x.goalKg && tr.length && tr[tr.length - 1].w <= x.goalKg + 0.3) return 'halda';
  if (t.goal === 'lose' && slow != null && slow > -0.001 && c[0].ok) return 'stopp';
  if (t.goal === 'lose' && (x.deficit ?? weeks) >= 12) return 'hle';
  if (!c[0].ok || miss.length >= 2) return 'grunnur';
  return t.goal === 'keep' ? 'halda' : 'ferd';
}
/* Ef–þá áætlanir: hvenær og hvað. Virka betur til að bæta við hollum mat en til að hætta við óhollan (Adriaanse 2011). */
const PLAN = {
  skra: [['maturinn er kominn á borðið', 'skrái ég hann áður en ég byrja'], ['ég vakna á mánudögum og fimmtudögum', 'stíg ég á vigtina']],
  dreifing: [['ég fæ mér morgunkaffi', 'borða ég skyr eða egg með'], ['ég set hádegismat á diskinn', 'byrja ég á lófa af próteini'], ['ég kaupi í matinn', 'fer harðfiskur eða kotasæla í körfuna']],
  trefjar: [['ég fæ mér brauð', 'vel ég rúgbrauð eða gróft'], ['ég elda kvöldmat', 'fylli ég hálfan diskinn af grænmeti'], ['mig langar í eitthvað seinnipartinn', 'byrja ég á ávexti']],
  fiskur: [['ég skipulegg vikuna', 'set ég fisk á tvo daga'], ['tíminn er naumur', 'nota ég frosinn fisk']],
  ferd: [['stór æfing er á morgun', 'eru kartöflur, hrísgrjón eða pasta í kvöldmat'], ['ég kem heim af æfingu', 'borða ég máltíð með próteini']],
  stopp: [['ég set olíu á pönnuna', 'vigta ég hana fyrst'], ['ég fæ mér annað að drekka en vatn', 'skrái ég það strax']],
  halda: [['ég vakna á sunnudögum', 'stíg ég á vigtina'], ['ég hætti að skrá mat', 'held ég samt próteini í hverri máltíð']]
};
PLAN.protein = PLAN.dreifing; PLAN.hle = PLAN.halda; PLAN.kynnast = PLAN.skra;
const FOCUS = {
  skra: ['Skráðu fjóra daga í viku', 'Það þarf ekki alla daga. Á annasömum dögum dugar lófamálið.', ['burke11']],
  dreifing: ['Prótein í hverri máltíð', 'Að minnsta kosti 20 g í morgunmat, hádegismat og kvöldmat. Það er ein skyrdós og egg, eða einn lófi af fiski eða kjöti.', ['schoen18', 'issn17']],
  protein: ['Meira prótein yfir daginn', null, ['morton18', 'issn17']],
  trefjar: ['Meira af trefjum', 'Rúgbrauð, hafrar, baunir, grænmeti og ávextir. Bættu við smám saman svo maginn venjist.', ['nnr23']],
  fiskur: ['Fiskur á borðið', 'Landlæknir mælir með 300–450 g á viku. Það eru um tvær til þrjár máltíðir.', ['landl']]
};
export function coach(x){
  const s = stage(x), c = checks(x), { t } = x, g = v => String(Math.round(v)), k3 = v => g(v).replace(/(\d)(\d{3})$/, '$1.$2'), full = x.days.filter(d => d.kcal && !partial(d, x.days)).length; if (!s) return null;
  const pick = c.find(v => !v.ok), f = pick && pick.id, F = f && FOCUS[f], o = (h, b, th, tb, next, src, plan, focus) => ({ stage: s, at: s === 'stopp' ? 'ferd' : s, h, b, todo: { h: th, b: tb }, next, src, plan: PLAN[plan], focus, checks: c });
  if (s === 'kynnast') return o('Fyrst kynnumst við', 'Borðaðu eins og venjulega. Appið er að læra hvað þú brennir og breytir engu á meðan.', 'Skráðu matinn og stígðu á vigtina', 'Fjórir dagar og tvær vigtanir í viku duga.', `${Math.min(full, 10)} af 10 skráðum dögum komnir. Þá finnum við fyrstu venjuna.`, ['burke11', 'adri11'], 'kynnast', 'skra');
  if (s === 'grunnur') return o('Nú leggjum við grunninn', 'Eitt atriði í einu, og við byrjum á því sem munar mest um hjá þér.', F[0], F[1] || `Þig vantar um ${g(Math.max(5, t.p - mean(x.days.slice(-7).filter(d => d.kcal).map(d => d.p))))} g á dag. Harðfiskur, kotasæla eða skyr milli mála brúar það.`, 'Þegar þetta gengur fimm daga af sjö tökum við næsta atriði. Venja er oft um tvo mánuði að festast og stakur dagur sem dettur út skemmir ekkert.', [...F[2], 'singh24', 'lally10'], f, f);
  if (s === 'ferd') return o('Þú ert á góðri ferð', 'Grunnurinn heldur. Nú snýst þetta um að borða rétt í kringum æfingarnar og fara yfir tölurnar vikulega.', 'Kolvetnin þar sem þau nýtast', 'Meira daginn fyrir langar og þungar æfingar og sama dag, minna á hvíldardögum. Tölurnar á disknum fylgja æfingunum þínum.', t.goal === 'lose' ? 'Eftir tólf vikur í þyngdartapi stingur appið upp á hléi.' : 'Á vikufundinum sjáum við hvort þyngdin og styrkurinn fara í rétta átt.', ['acsm16', 'helms14'], 'ferd', f);
  if (s === 'stopp') return o('Þyngdin hefur staðið í stað', 'Þrjár vikur án breytinga. Við lækkum ekki strax, því skýringin er oft sú að eitthvað vantar í skráninguna. Þegar þetta var mælt hjá fólki sem léttist ekki var brennslan eðlileg en maturinn vantalinn.', 'Vigtaðu það sem gleymist, í eina viku', 'Olía, sósur, álegg og drykkir. Allt annað má vera óbreytt.', 'Ef þyngdin haggast ekki eftir vikuna leggur vikufundurinn til litla lækkun.', ['licht92'], 'stopp', null);
  if (s === 'hle') return o(x.hle ? 'Þú ert í hléi' : 'Tólf vikur að baki', x.hle ? 'Tölurnar eru á viðhaldi. Vigtin getur hækkað aðeins strax, mest út af vatni.' : 'Þetta er góður tími fyrir hlé. Það flýtir ekki fitutapinu, en hjá fólki sem lyftir dró vikuhlé úr hungri.', x.hle ? 'Haltu próteininu og æfingunum' : 'Ein til tvær vikur á viðhaldi', x.hle ? `Um ${k3(t.kcal)} kcal á dag og ${g(t.p)} g af próteini.` : `Um ${k3(t.need)} kcal á dag. Próteinið og æfingarnar haldast óbreytt.`, 'Eftir hléið velur þú: halda áfram eða skipta yfir í að halda þyngdinni.', ['peos21', 'siedler23'], 'hle', null);
  return o('Nú er verkefnið að halda', 'Meira prótein hjálpar aðeins til við að halda þyngdinni eftir að hún fer niður. Venjurnar gera restina.', 'Haltu próteininu og kíktu á vigtina vikulega', `${g(t.p)} g af próteini á dag. Þú þarft ekki að skrá alla daga lengur.`, 'Á vikufundinum sjáum við hvort jafnaða þyngdin helst á sama stað.', ['baak19'], 'halda', null);
}
