/* =====================================================================
   Mánuðurinn (3.19): spjald á forsíðunni sem sýnir hvaða daga var æft og hve margir dagar komu í röð.
   Fjögur útlit: dagatal (sjálfgefið), púls, hringur og tala. Valið er í Stillingum (settings.monthStyle).
   `monthData` reiknar, `monthHtml` teiknar. Einingin þekkir hvorki DOM, Firebase né ui.js; ui.js á textana,
   litina og smellina (`data-wday` opnar daginn eins og í vikuritinu, `mprev`/`mnext` fletta).
   ===================================================================== */
export const MONTH_STYLES = [['calendar', 'Dagatal'], ['pulse', 'Púls'], ['ring', 'Hringur'], ['count', 'Tala']];

const moPad = n => String(n).padStart(2, '0');
const moIso = d => `${d.getFullYear()}-${moPad(d.getMonth() + 1)}-${moPad(d.getDate())}`;
const moShift = (s, n) => { const [y, m, d] = s.split('-').map(Number); return moIso(new Date(y, m - 1, d + n)); };

/* list: [{ date, type, min }] hjá einum notanda, t: dagurinn í dag (ÁÁÁÁ-MM-DD).
   Röð er dagar í röð með æfingu. Hún er talin í heild þótt hún nái yfir mánaðamót, svo „lengsta röðin“ í janúar getur hafist í desember. */
export function monthData(list, y, m, t){
  const by = {}; list.forEach(s => { if (s && s.date) (by[s.date] = by[s.date] || []).push(s); });
  const n = new Date(y, m + 1, 0).getDate(), first = moIso(new Date(y, m, 1)), last = moIso(new Date(y, m, n));
  const D = [...Array(n)].map((_, i) => { const date = moIso(new Date(y, m, i + 1)), l = by[date] || [];
    return { i: i + 1, date, list: l, on: l.length > 0, fut: date > t, today: date === t, min: l.reduce((a, s) => a + (s.min || 0), 0) }; });
  D.forEach((x, i) => { x.prev = x.on && !!by[moShift(x.date, -1)]; x.next = x.on && !!by[moShift(x.date, 1)]; });
  const runs = []; Object.keys(by).filter(d => d <= t).sort().forEach(d => { const r = runs[runs.length - 1]; if (r && moShift(r.to, 1) === d){ r.to = d; r.n++; } else runs.push({ from: d, to: d, n: 1 }); });
  const here = runs.filter(r => r.to >= first && r.from <= last), best = here.reduce((a, r) => !a || r.n >= a.n ? r : a, null), end = runs[runs.length - 1];
  const now = first <= t && t <= last, yday = moShift(t, -1);
  return { y, m, n, D, now, past: now ? D.filter(x => !x.fut).length : last < t ? n : 0, lead: (new Date(y, m, 1).getDay() + 6) % 7,
    days: D.filter(x => x.on).length, sessions: D.reduce((a, x) => a + x.list.length, 0), best,
    cur: now && end && end.to >= yday ? end.n : 0,      /* dagurinn í dag telur ekki gegn þér fyrr en hann er liðinn */
    older: Object.keys(by).some(d => d < first) };
}

/* H: { esc, color(tegund), title, label(dagur), pid, unit(n, 'day'|'week'|'sess'), range(from, to), weeks, wd: [7 stafir], icons: { l, r }, of(n) } */
export function monthHtml(M, style, H){
  const kinds = x => [...new Set(x.list.map(s => s.type))].slice(0, 2);
  const split = (x, col = H.color) => { const c = kinds(x).map(col); return c.length > 1 ? `linear-gradient(135deg, ${c[0]} 50%, ${c[1]} 50%)` : c[0]; };
  const deep = k => `color-mix(in srgb, ${H.color(k)}, #000 var(--mo-dk, 0%))`;      /* aðeins dekkri undir tölunum í ljósu útliti svo þær lesist (4,5:1) */
  const day = (x, cls, st, inner) => `<button type="button" class="${cls}${x.today ? ' tdy' : ''}" style="--i:${x.i - 1};${st || ''}" data-wday="${H.esc(H.pid)}|${x.date}" aria-label="${H.esc(H.label(x))}" title="${H.esc(H.label(x))}">${inner || ''}</button>`;
  const stat = (n, u, l) => `<div class="mo-st"><b>${n} <small>${H.unit(n, u)}</small></b><span>${l}</span></div>`;
  const best = M.best ? M.best.n : 0;
  /* Tölurnar í þeirri röð sem þær skipta mestu; hvert útlit sýnir þær sem rúmast */
  const S = { days: () => stat(M.days, 'day', 'með æfingu'), cur: M.cur > 1 && (() => stat(M.cur, 'day', 'í röð núna')), best: best > 1 && (() => stat(best, 'day', 'lengsta röðin')),
    weeks: M.now && H.weeks > 0 && (() => stat(H.weeks, 'week', 'í röð')), sess: () => stat(M.sessions, 'sess', 'alls') };
  const same = M.cur > 1 && M.cur === best;      /* röðin núna er sú lengsta: óþarfi að sýna sömu tölu tvisvar */
  const pick = (keys, k) => keys.filter(x => S[x] && !(x === 'best' && same && keys.includes('cur'))).slice(0, k).map(x => S[x]()).join('');
  const empty = M.sessions ? '' : `<p class="mo-none">${M.now ? 'Fyrsti punkturinn kemur þegar þú skráir æfingu.' : 'Engin æfing skráð í þessum mánuði.'}</p>`;
  let b;

  if (style === 'pulse'){
    /* Ein súla á dag, há eftir tíma (fullt í 2 klst. í mesta lagi), punktur á hvíldardegi */
    const top = Math.min(120, Math.max(60, ...M.D.map(x => x.min))), seg = x => { const k = kinds(x), c = k.map(H.color); if (c.length < 2) return c[0];
      const a = x.list.filter(s => s.type === k[0]).reduce((q, s) => q + (s.min || 0), 0), p = Math.round(100 * Math.min(.8, Math.max(.2, x.min ? a / x.min : .5))); return `linear-gradient(to top, ${c[0]} ${p}%, ${c[1]} ${p}%)`; };
    const r = best > 1 ? M.best : null, f = r && (M.D.find(x => x.date === r.from) || M.D[0]).i, l = r && (M.D.find(x => x.date === r.to) || M.D[M.n - 1]).i, td = M.now ? M.past : 0;
    b = `<div class="mo-two">${pick(['days', 'cur', 'weeks', 'sess'], 2)}</div>
      <div class="mo-bars" style="--n:${M.n}">${M.D.map(x => x.on ? day(x, 'mo-b', '', `<i style="height:${Math.round(20 + 80 * Math.min(1, x.min / top))}%;background:${seg(x)}"></i>`) : `<span class="mo-b${x.fut ? ' fut' : ''}${x.today ? ' tdy' : ''}" style="--i:${x.i - 1}"><s></s></span>`).join('')}
        ${r ? `<u style="grid-column:${f} / ${l + 1}"></u>` : ''}
        ${M.D.map(x => x.i === td || (x.i % 7 === 1 && Math.abs(x.i - td) > 2) ? `<em${x.i === td ? ' class="tdy"' : ''} style="grid-column:${x.i}">${x.i}</em>` : '').join('')}</div>
      ${r ? `<p class="mo-key"><i></i><span>${H.range(r)}</span></p>` : ''}${empty}`;
  } else if (style === 'ring'){
    /* Mánuðurinn í hring, 1. dagur efst; bogi tengir daga í röð */
    const R = 41, at = i => { const a = (i - .5) / M.n * 2 * Math.PI - Math.PI / 2; return [50 + R * Math.cos(a), 50 + R * Math.sin(a)].map(v => +v.toFixed(2)); };
    b = `<div class="mo-rw"><div class="mo-ring"><svg viewBox="0 0 100 100" aria-hidden="true">${M.D.filter(x => x.next && x.i < M.n).map(x => { const p = at(x.i), q = at(x.i + 1); return `<path d="M${p}A${R} ${R} 0 0 1 ${q}"/>`; }).join('')}</svg>
        ${M.D.map(x => { const [l, t] = at(x.i), p = `left:${l}%;top:${t}%`; return x.on ? day(x, 'mo-p', p, `<i style="background:${split(x)}"></i>`) : `<span class="mo-p${x.fut ? ' fut' : ''}${x.today ? ' tdy' : ''}" style="--i:${x.i - 1};${p}"><s></s></span>`; }).join('')}
        <div class="mo-mid"><b>${M.days}</b><span>${H.of(M.past)}</span></div></div>
      <div class="mo-col">${pick(['cur', 'best', 'weeks', 'sess'], 3)}</div></div>${empty}`;
  } else if (style === 'count'){
    /* Stór tala og vikurnar sem dálkar */
    const run = M.cur > 1, hero = run ? M.cur : M.days, line = (n, u, l) => `<span>${n} ${H.unit(n, u)}</span> <span>${l}</span>`,
      small = [run && line(M.days, 'day', 'með æfingu'), best > 1 && !same && `<span>Lengsta röðin:</span> <span>${best} ${H.unit(best, 'day')}</span>`, M.now && H.weeks > 0 && line(H.weeks, 'week', 'í röð')].filter(Boolean).slice(0, 2);
    b = `<div class="mo-cw"><div class="mo-hero"><b>${hero}</b><strong><span>${H.unit(hero, 'day')}</span> <span>${run ? 'í röð' : 'með æfingu'}</span></strong>
        ${small.map(x => `<small>${x}</small>`).join('')}</div>
      <div class="mo-mx" style="--w:${Math.ceil((M.lead + M.n) / 7)}">${H.wd.map((x, i) => `<i translate="no" aria-hidden="true" style="grid-area:${i + 1} / 1">${x}</i>`).join('')}
        ${M.D.map(x => { const k = M.lead + x.i - 1, p = `grid-area:${k % 7 + 1} / ${Math.floor(k / 7) + 2}`; return x.on ? day(x, 'mo-c', p, `<i style="background:${split(x)}"></i>`) : `<span class="mo-c${x.fut ? ' fut' : ''}${x.today ? ' tdy' : ''}" style="--i:${x.i - 1};${p}"><i></i></span>`; }).join('')}</div></div>${empty}`;
  } else {
    b = `<div class="mo-calw"><div class="mo-cal">${H.wd.map(x => `<i translate="no" aria-hidden="true">${x}</i>`).join('')}${M.D.map(x => { const wd = (M.lead + x.i - 1) % 7, c = `mo-d${x.on ? ' on' : ''}${x.fut ? ' fut' : ''}${x.prev && (x.i > 1 || wd) ? ' pv' : ''}${x.next && (x.i < M.n || wd < 6) ? ' nx' : ''}`, p = x.i === 1 ? `grid-column:${M.lead + 1}` : '';
        return x.fut && !x.on ? `<span class="${c}" style="--i:${x.i - 1};${p}"><em>${x.i}</em></span>` : day(x, c, p, `<em${x.on ? ` style="background:${split(x, deep)}"` : ''}>${x.i}</em>`); }).join('')}</div>
      <div class="mo-sts">${empty || pick(['days', 'best', 'weeks', 'sess'], 3)}</div></div>`;
  }
  return `<section class="glass mo mos-${style}" aria-label="${H.esc(H.title)}"><div class="week-head"><b>${H.esc(H.title)}</b>
      <div class="navbtns"><button data-act="mprev" aria-label="Fyrri mánuður" ${M.older ? '' : 'disabled'}>${H.icons.l}</button><button data-act="mnext" aria-label="Næsti mánuður" ${M.now ? 'disabled' : ''}>${H.icons.r}</button></div></div>
    <div class="mo-body">${b}</div></section>`;
}

/* Smámynd fyrir valið í Stillingum. c: litir [lyftingar, hlaup, sund] */
export function monthPreview(style, c){
  const on = [0, 2, 3, 4, 7, 9, 10, 11, 12, 15, 17, 18], col = i => c[[0, 1, 0, 2, 1][i % 5]], svg = s => `<svg class="mo-pv" viewBox="0 0 96 56" aria-hidden="true">${s}</svg>`;
  if (style === 'pulse') return svg([...Array(21)].map((_, i) => { const x = 3 + i * 4.5, h = 14 + (i * 13) % 26; return on.includes(i) ? `<rect x="${x - 1.5}" y="${46 - h}" width="3" height="${h}" rx="1.5" style="fill:${col(i)}"/>` : `<circle cx="${x}" cy="45" r="1" class="o"/>`; }).join('') + '<rect x="41.8" y="50" width="16.6" height="2" rx="1" class="k"/>');
  if (style === 'ring') return svg([...Array(21)].map((_, i) => { const a = i / 21 * 2 * Math.PI - Math.PI / 2, x = (48 + 23 * Math.cos(a)).toFixed(1), y = (28 + 23 * Math.sin(a)).toFixed(1); return on.includes(i) ? `<circle cx="${x}" cy="${y}" r="3" style="fill:${col(i)}"/>` : `<circle cx="${x}" cy="${y}" r="1.1" class="o"/>`; }).join('') + '<text x="48" y="33.5" text-anchor="middle" font-size="16">12</text>');
  if (style === 'count') return svg('<text x="6" y="39" font-size="32">4</text>' + [...Array(21)].map((_, i) => `<circle cx="${46 + Math.floor(i / 5) * 9.6}" cy="${8 + (i % 5) * 10}" r="3.8" ${on.includes(i) ? `style="fill:${col(i)}"` : 'class="r"'}/>`).join(''));
  return svg([[2, 4], [9, 12], [17, 18]].map(([a, b]) => `<rect x="${9 + a % 7 * 13}" y="${6 + Math.floor(a / 7) * 18}" width="${(b - a) * 13}" height="7" class="r"/>`).join('') + [...Array(21)].map((_, i) => { const x = 9 + i % 7 * 13, y = 9.5 + Math.floor(i / 7) * 18; return on.includes(i) ? `<circle cx="${x}" cy="${y}" r="5" style="fill:${col(i)}"/>` : `<circle cx="${x}" cy="${y}" r="1.4" class="o"/>`; }).join(''));
}
