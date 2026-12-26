/* =====================================================================
   Þyngdarhjólið (frá útgáfu 3.15)
   Hjól sem er dregið til hliðar til að velja þyngd eða endurtekningar, og teikning af búnaðinum fyrir ofan:
     bar    stöng, plöturnar renna inn á hana í litakóða platnanna
     db     handlóð sem stækka með þyngdinni
     stack  tæki með pinna í lóðastafla
     kb     ketilbjalla (sides: 1) eða tvær (sides: 2), í keppnislitum, stækkar með þyngdinni
     plate  tæki sem plötum er hlaðið á, báðum megin (sides: 2) eða á einn stað (sides: 1)

   ui.js á tölurnar og textana: það býr til HTML-ið, kallar á set() eftir hverja teikningu og fær valið gildi í o.pick().
   Hér er aðeins teikning, hreyfing og snerting. Gildi er aðeins sent til baka þegar notandinn hreyfir hjólið,
   aldrei þegar hjólið færist sjálft að tölu sem kom annars staðar frá (talnaborð, tillaga, næsta sett).
   Teiknað er í 226 px hárri mynd sem er sköluð að stærð strigans. Lykkjan gengur aðeins á meðan eitthvað hreyfist.
   ===================================================================== */

/* o: { plates(kg, C) → [25, 10, …] á hverja hlið, pick(mode, gildi), dark(), og valkvætt: el (litirnir lesnir þaðan), font, quiet (enginn titringur) } */
export function createWheel(o){
  const VH = 226, GAP = 15, K = .3;                    /* K: hve mikið sést framan á plöturnar */
  const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const still = () => !!(mq && mq.matches);
  const fmt = n => String(Math.round(n * 100) / 100).replace('.', ',');
  const buzz = p => { if (!o.quiet && navigator.vibrate) try { navigator.vibrate(p); } catch(e){} };
  const FONT = o.font || '"Plus Jakarta Sans",-apple-system,"Segoe UI",sans-serif';

  /* ---------- Litir og stærðir ---------- */
  const RED = ['#4a0707', '#8f1512', '#dc2f2a', '#ff8a80'], BLUE = ['#08123f', '#132c8c', '#2450dd', '#86a6ff'], YEL = ['#4d3500', '#a67a05', '#f0c62b', '#fff0a0'],
    GRN = ['#0a2e10', '#1a6226', '#33953f', '#93e09a'], WHT = ['#4d5259', '#9aa1ab', '#e9ecf0', '#ffffff'], STL = ['#2c3138', '#636b76', '#a9b0ba', '#eef1f5'];
  /* [radíus, þykkt, [skuggi, dökkt, grunnur, ljóst], stafir] */
  const PL = {
    25: [92, 23, RED, '#fff'], 20: [92, 20, BLUE, '#fff'], 15: [92, 17, YEL, '#3a2a00'], 10: [92, 14, GRN, '#fff'], 5: [64, 13, WHT, '#30363e'],
    2.5: [51, 11, RED, '#fff'], 2: [47, 10, BLUE, '#fff'], 1.5: [43, 9, YEL, '#3a2a00'], 1.25: [40, 9, STL, '#23282f'], 1: [37, 8, GRN, '#fff'], 0.5: [32, 7, WHT, '#30363e']
  };
  const HUBC = ['#2f353d', '#6b737e', '#b7bec8', '#f7f9fb'], RUB = ['#08090b', '#191c21', '#30353d', '#7d8794'];
  const STEEL = [[0, '#6d7580'], [.22, '#f6f8fa'], [.45, '#b3bac4'], [.8, '#59616c'], [1, '#3b424b']];
  const FRAME = [[0, '#20252c'], [.3, '#6a7380'], [.55, '#3a414b'], [1, '#14181d']], PADC = [[0, '#0d0f12'], [.18, '#3b424c'], [.5, '#262b32'], [1, '#0b0d10']];
  let col = null;
  function colors(){
    const cs = getComputedStyle(o.el || document.documentElement), v = n => cs.getPropertyValue(n).trim(), dark = !!o.dark();
    col = { dark, ink: v('--ink') || '#000', acc: v('--c-lift') || '#2F62D8', line: v('--glass-line') || '#fff', hair: v('--hair') || '#ccc', base: v('--bg-base') || '#fff',
      gold: dark ? '#F5D06B' : '#B07A00', shadow: dark ? 'rgba(0,0,0,.55)' : 'rgba(14,27,44,.26)' };
  }

  /* ---------- Grunnform ---------- */
  const grad = (g, x0, y0, x1, y1, st) => { const l = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([p, c]) => l.addColorStop(p, c)); return l; };
  const oval = (g, x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, 7); };
  const rrect = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
  function arcText(g, s, r, size, c, flip, turn){
    g.font = `800 ${size}px ${FONT}`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = [...s].map(x => g.measureText(x).width + 1), tot = w.reduce((a, b) => a + b, 0); let a = -tot / 2 / r;
    [...s].forEach((x, i) => { const h = w[i] / r; g.save(); g.rotate((flip ? Math.PI : 0) + (turn || 0) + a + h / 2); g.fillText(x, 0, -r); g.restore(); a += h; });
  }
  /* Plata séð aðeins á ská: brúnin vinstra megin, framhliðin hægra megin. x er bakhliðin. mir: -1 þegar teiknað er í spegilmynd, svo stafirnir snúi rétt */
  function disc(g, x, y, R, T, c, ink, label, hub, mir, turn){
    const rx = R * K, f = x + T;
    g.beginPath(); g.ellipse(x, y, rx, R, 0, Math.PI / 2, Math.PI * 1.5); g.lineTo(f, y - R); g.ellipse(f, y, rx, R, 0, -Math.PI / 2, Math.PI / 2); g.closePath();
    g.fillStyle = grad(g, 0, y - R, 0, y + R, [[0, c[1]], [.1, c[2]], [.24, c[3]], [.38, c[2]], [.72, c[1]], [1, c[0]]]); g.fill();
    g.lineWidth = 1; for (const q of [.3, .7]){ g.beginPath(); g.ellipse(x + T * q, y, rx, R, 0, Math.PI / 2, Math.PI * 1.5); g.strokeStyle = 'rgba(0,0,0,.24)'; g.stroke(); }
    oval(g, f, y, rx, R); g.fillStyle = grad(g, f - rx, y - R, f + rx, y + R, [[0, c[3]], [.22, c[2]], [.62, c[2]], [1, c[1]]]); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = 1.1; oval(g, f, y, rx - .6, R - .6); g.stroke();
    oval(g, f, y, rx * .87, R * .87); g.fillStyle = grad(g, f, y - R, f, y + R, [[0, c[1]], [.4, c[2]], [1, c[2]]]); g.fill(); g.strokeStyle = 'rgba(0,0,0,.28)'; g.stroke();
    oval(g, f, y, rx * .46, R * .46); g.fillStyle = grad(g, f, y - R * .5, f, y + R * .5, [[0, c[2]], [1, c[1]]]); g.fill(); g.strokeStyle = 'rgba(255,255,255,.26)'; g.stroke();
    if (label){ g.save(); g.translate(f, y); g.scale(K * (mir || 1), 1); const s = Math.max(11, R * .2); arcText(g, label, R * .665, s, ink, false, turn); arcText(g, label, R * .665, s, ink, true, turn); g.restore(); }
    if (hub){ oval(g, f, y, rx * hub, R * hub); g.fillStyle = grad(g, f - rx * hub, y - R * hub, f + rx * hub, y + R * hub, [[0, '#fbfcfd'], [.35, '#8b939e'], [.55, '#e3e7ec'], [1, '#575f6a']]); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.stroke(); }
  }
  function rod(g, a, b, y, r, cap){
    if (b <= a) return;
    g.beginPath(); g.moveTo(a, y - r); g.lineTo(b, y - r); g.ellipse(b, y, r * K, r, 0, -Math.PI / 2, Math.PI / 2); g.lineTo(a, y + r); g.closePath(); g.fillStyle = grad(g, 0, y - r, 0, y + r, STEEL); g.fill();
    if (cap){ oval(g, b, y, r * K, r); g.fillStyle = '#cfd5dc'; g.fill(); oval(g, b, y, r * K * .5, r * .5); g.fillStyle = '#7a828d'; g.fill(); }
  }
  /* Rifflað grip */
  function knurl(g, a, b, y, r, st){ g.save(); g.beginPath(); g.rect(a, y - r, b - a, r * 2); g.clip(); g.strokeStyle = 'rgba(20,26,34,.22)'; g.lineWidth = 1; g.beginPath(); for (let i = a - r * 2; i < b + r; i += st){ g.moveTo(i, y - r); g.lineTo(i + r * 1.2, y + r); g.moveTo(i + r * 1.2, y - r); g.lineTo(i, y + r); } g.stroke(); g.restore(); }
  function tube(g, x, y, w, h, st, r){ rrect(g, x, y, w, h, r); g.fillStyle = w > h ? grad(g, 0, y, 0, y + h, st) : grad(g, x, 0, x + w, 0, st); g.fill(); }
  function pad(g, x, y, w, h, r){ tube(g, x, y, w, h, PADC, r); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1; rrect(g, x + 4.5, y + 4.5, w - 9, h - 9, Math.max(2, r - 4)); g.stroke(); }
  function radial(g, x, y, w, sy, c0){ g.save(); g.translate(x, y); g.scale(1, sy); const r = g.createRadialGradient(0, 0, 0, 0, 0, w); r.addColorStop(0, c0); r.addColorStop(1, c0.replace(/[\d.]+\)$/, '0)')); g.fillStyle = r; g.beginPath(); g.arc(0, 0, w, 0, 7); g.fill(); g.restore(); }
  const shade = (g, x, y, w) => radial(g, x, y, w, .09, col.shadow);

  /* ---------- Staða og fjaðrir ---------- */
  const sp = x => ({ x, t: x, v: 0 });
  const spring = (s, k, c, dt) => { s.v += (-(s.x - s.t) * k - s.v * c) * dt; s.x += s.v * dt; };
  let C = null, root = null, el = {}, W = 380;
  let clip = sp(500), clipAt = 500, clipOn = false, sparks = [], bounce = sp(0), disks = [], droop = sp(0), db = sp(0), pin = sp(1), lift = sp(0), glow = sp(0), tilt = sp(0), tint = null, swing = 0;
  let mode = 'kg', pos = 0, vel = 0, to = null, mine = false, drag = false, glide = null, busy = false, t0 = 0, typedT = 0, sizer = null, held = false;
  const pull = () => C && C.sides === 1 ? 1 : 2;

  /* Hvar plöturnar byrja og hvar pinninn endar. Plötutæki með tveimur örmum er speglað um miðjuna. */
  const startX = () => C.gear === 'plate' ? W / 2 + (pull() === 2 ? 38 : -34) : Math.max(W * .27, W / 2 - 125);
  const endX = () => C.gear === 'plate' ? (pull() === 2 ? Math.min(W - 24, W / 2 + 190) : Math.min(W * .84, W / 2 + 160)) : Math.min(W * .9, W / 2 + 200);
  const kgNow = () => C.kg.v || 0;
  function load(kg){
    const want = o.plates(kg, C) || [], room = endX() - startX() - 44, sum = want.reduce((a, p) => a + PL[p][1] + 1.5, 0), z = Math.min(1, room / Math.max(1, sum));
    const old = disks.filter(d => !d.out), used = new Set(); let x = startX() + 13;
    want.forEach((p, i) => {
      let d = old.find(q => q.p === p && !used.has(q));
      if (!d){ d = { p, x: W + 60 + i * 26, v: -500, z, fresh: true }; disks.push(d); }
      used.add(d); d.t = x; d.zt = z; x += (PL[p][1] + 1.5) * z;
    });
    old.filter(q => !used.has(q)).forEach(d => { d.out = true; d.t = W + 90; });
    clipAt = want.length ? x + 1 : W + 70;
    droop.t = Math.min(1, kg / 300);
  }
  function setGear(){
    if (!C) return;
    const kg = kgNow();
    if (C.gear === 'bar' || C.gear === 'plate') load(kg);
    if (C.gear === 'db') db.t = Math.min(1.15, kg / 80);
    if (C.gear === 'stack'){ const n = Math.floor(kg / C.unit + 1e-9); if (n !== pin.t && lift.t) lift.v -= 5; pin.t = n; lift.t = kg > 0 ? 1 : 0; }
    if (C.gear === 'kb'){ const t = Math.min(1.1, kg / 48); if (Math.abs(t - db.t) > 1e-6 && !still()) tilt.v = Math.max(-1.7, Math.min(1.7, tilt.v + (t > db.t ? 1 : -1) * .75)); db.t = t; }
    const rec = C.kg.best > 0 && kg > C.kg.best && C.record ? 1 : 0; if (rec && !glow.t && mine) burst(); glow.t = rec;
    if (still()) rest();
  }
  /* Allt á sinn stað án hreyfingar */
  function rest(){ clip.t = clipAt; clipOn = true; disks = disks.filter(d => !d.out); disks.forEach(d => { d.x = d.t; d.z = d.zt; d.v = 0; d.fresh = false; }); for (const s of [bounce, droop, db, pin, lift, glow, clip, tilt]){ s.x = s.t; s.v = 0; } tint = null; swing = 0; }

  /* ---------- Teikningar ---------- */
  function drawBar(g, w){
    const y = VH / 2 - 6, gx = startX(), end = endX(), on = [...disks].sort((a, b) => a.x - b.x);
    const far = on.filter(d => !d.out).reduce((m, d) => Math.max(m, Math.min(d.x, d.t)), gx);
    if (glow.x > .01) radial(g, (gx + far) / 2 + 14, y, 190, .54, `rgba(245,190,60,${(.34 * glow.x).toFixed(3)})`);
    shade(g, (gx + far) / 2 + 10, VH - 12, 70 + (far - gx) * .7);
    g.save(); g.translate(0, bounce.x); g.translate(gx, y); g.rotate(droop.x * .022 + bounce.x * .0012); g.translate(-gx, -y);
    rod(g, -30, gx, y, 6.5); knurl(g, -30, gx - 14, y, 6.5, 4);
    disc(g, gx - 2, y, 21, 11, HUBC, '', '', 0); rod(g, gx + 9, end, y, 11, true);
    plateRow(g, on, gx, y, end, 1, 1);
    if (clip.x < W + 60){ disc(g, clip.x, y, 19, 10, ['#0b0d10', '#23282f', '#4a525d', '#aeb7c2'], '', '', 0); g.fillStyle = col.acc; rrect(g, clip.x + 1, y - 29, 7, 14, 3); g.fill(); if (clip.x + 10 < end) rod(g, clip.x + 10, end, y, 11, true); }
    drawSparks(g);
    g.restore();
  }
  /* Plöturnar innan frá og út, með pinnanum í gegn */
  function plateRow(g, on, gx, y, end, q, mir){
    for (const d of on){
      const [R0, T, c, ink] = PL[d.p], t = T * d.z, R = R0 * q;
      if (d.x > gx + 20){ g.save(); g.globalAlpha = .28; oval(g, d.x - 3, y + 2, R * K, R); g.fillStyle = '#000'; g.fill(); g.restore(); }
      disc(g, d.x, y, R, t, c, ink, `${fmt(d.p)} KG`, .24, mir, still() ? 0 : (d.x - d.t) * .012);      /* platan veltur á stönginni á leiðinni */
      if (d.x + t < end) rod(g, d.x + t, end, y, 11 * q, true);
    }
  }
  /* Gullneistar þegar farið er yfir metið */
  function burst(){ if (still()) return; const x = C.gear === 'bar' ? (startX() + Math.min(clipAt, W)) / 2 + 12 : W / 2; for (let i = 0; i < 22; i++){ const a = Math.random() * Math.PI * 2, v = 110 + Math.random() * 190; sparks.push({ x: x + Math.cos(a) * 24, y: VH / 2 - 6 + Math.sin(a) * 74, vx: Math.cos(a) * v * .7, vy: Math.sin(a) * v - 40, l: 1, r: 1.2 + Math.random() * 2 }); } }
  function drawSparks(g){ if (!sparks.length) return; g.save(); g.fillStyle = col.dark ? '#FFD76A' : '#D99A00'; for (const s of sparks){ g.globalAlpha = Math.max(0, s.l); g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill(); } g.restore(); }
  function drawDb(g, w){
    const s = Math.sqrt(Math.max(.004, db.x)), R = 30 + 58 * s, T = 18 + 36 * s, y = VH / 2 - 4 + bounce.x, gap = 104, x0 = (w - gap - T * 2) / 2 - 2;
    if (glow.x > .01) radial(g, w / 2, y, 200, .5, `rgba(245,190,60,${(.34 * glow.x).toFixed(3)})`);
    shade(g, w / 2, VH - 12, 120 + 40 * s);
    const head = (x, lab) => {
      disc(g, x, y, R * .9, T * .2, RUB, '', '', 0); disc(g, x + T * .2, y, R, T * .6, RUB, '', '', 0); disc(g, x + T * .8, y, R * .9, T * .2, RUB, '', '', 0);
      const f = x + T, r = R * .9; g.strokeStyle = col.acc; g.lineWidth = 3; oval(g, f, y, r * K * .8, r * .8); g.stroke();
      if (lab){ g.save(); g.translate(f, y); g.scale(K * 1.5, 1); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${r * (lab.length > 3 ? .36 : lab.length > 2 ? .44 : .54)}px ${FONT}`; g.fillText(lab, 0, 1); g.restore(); }
    };
    head(x0, ''); const a = x0 + T, b = a + gap;
    disc(g, a - 1, y, 17, 6, HUBC, '', '', 0); rod(g, a + 5, b + 6, y, 11.5); knurl(g, a + 14, b - 6, y, 11.5, 4.5);
    head(b, kgNow() ? fmt(kgNow()) : ''); drawSparks(g);
  }
  function drawStack(g, w){
    const N = C.rows, gap = 1, sh = (VH - 42) / N - gap, bw = Math.min(176, w * .48), x = (w - bw) / 2, up = lift.x * 13 + bounce.x * .4, bot = VH - 10, top = bot - N * (sh + gap), n = Math.round(pin.x), lab = N > 34 ? 4 : 2;
    if (glow.x > .01) radial(g, w / 2, VH / 2, 200, .54, `rgba(245,190,60,${(.34 * glow.x).toFixed(3)})`);
    for (const rx of [x - 20, x + bw + 13]){ g.fillStyle = grad(g, rx, 0, rx + 8, 0, STEEL); g.fillRect(rx, 0, 7, VH - 6); }
    g.fillStyle = '#7d8590'; g.fillRect(w / 2 - 1.5, 0, 3, Math.max(0, top - (n ? up : 0)));
    for (let i = N - 1; i >= 0; i--){
      const on = i < n, yy = top + i * (sh + gap) - (on ? up : 0);
      rrect(g, x, yy, bw, sh, 1.6); g.fillStyle = grad(g, 0, yy, 0, yy + sh, on ? [[0, '#fff'], [.3, '#cdd4dc'], [1, '#7f8893']] : [[0, '#5b636e'], [.3, '#373d46'], [1, '#1c2026']]); g.fill();
      if ((i + 1) % lab === 0){ g.fillStyle = on ? '#222831' : 'rgba(255,255,255,.72)'; g.font = `800 7px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(String((i + 1) * C.unit), x + 8, yy + sh / 2 + .5); }
      g.fillStyle = on ? '#4a525d' : '#0c0e11'; oval(g, w / 2, yy + sh / 2, 1.9, 1.9); g.fill();
    }
    const left = Math.round((kgNow() % C.unit) * 100) / 100;     /* það sem gengur ekki upp í lóðin: lítið aukalóð ofan á */
    if (left > .01){ const c = RED, yy = top - (n ? up : 0) - 9; rrect(g, w / 2 - 26, yy, 52, 8, 3); g.fillStyle = grad(g, 0, yy, 0, yy + 8, [[0, c[3]], [.35, c[2]], [1, c[1]]]); g.fill(); g.fillStyle = '#fff'; g.font = `800 7px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`+${fmt(left)}`, w / 2, yy + 4.5); }
    if (pin.x > .4){ const py = top + (pin.x - 1) * (sh + gap) + sh / 2 - up; rod(g, w / 2, x + bw + 4, py, 2.4); g.beginPath(); g.arc(x + bw + 10, py, 9, 0, 7); g.fillStyle = col.acc; g.fill(); g.beginPath(); g.arc(x + bw + 7.5, py - 3, 3, 0, 7); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill(); }
    drawSparks(g);
  }
  /* Plötutæki séð framan á: grind og sæti í miðju, armur og pinni hvoru megin (eða einn) */
  function drawPlate(g, w){
    const h = VH, y = h * .5, cx = w / 2, gx = startX(), end = endX(), on = [...disks].sort((a, b) => a.x - b.x), two = pull() === 2, bx = two ? cx : gx - 40;
    if (glow.x > .01) radial(g, two ? cx : cx + 20, y, 210, .5, `rgba(245,190,60,${(.34 * glow.x).toFixed(3)})`);
    shade(g, two ? cx : cx + 12, h - 9, two ? 165 : 130);
    tube(g, bx - 46, h - 18, 92, 9, FRAME, 5); tube(g, bx - 6, 10, 12, h - 24, FRAME, 5); tube(g, bx - 34, 12, 68, 9, FRAME, 5);
    const arm = m => {
      g.save(); if (m < 0){ g.translate(2 * cx, 0); g.scale(-1, 1); }
      g.translate(0, bounce.x); g.lineCap = 'round'; g.lineJoin = 'round';
      for (const [lw, c] of [[13, '#14181d'], [10, '#4b535e'], [3, '#8d97a4']]){ g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(bx + 24, 20 - bounce.x); g.lineTo(gx - 6, y - 34); g.lineTo(gx - 6, y); g.stroke(); }
      disc(g, gx - 8, y, 20, 10, HUBC, '', '', 0); rod(g, gx + 4, end, y, 9.5, true);
      plateRow(g, on, gx, y, end, .86, m); g.restore();
    };
    if (two) arm(-1); arm(1);
    if (C.mach === 'row'){ pad(g, bx - 23, h * .27, 46, h * .27, 12); pad(g, bx - 27, h * .7, 54, 20, 9); }
    else if (C.mach === 'leg'){ pad(g, bx - 26, h * .16, 52, h * .4, 12); pad(g, bx - 30, h * .58, 60, 22, 10); g.save(); g.translate(0, bounce.x * 1.6); tube(g, bx - 34, h * .77, 68, 17, [[0, '#0d0f12'], [.25, '#59626e'], [1, '#0b0d10']], 8.5); g.fillStyle = col.acc; for (const q of [bx - 34, bx + 29]){ rrect(g, q, h * .77, 5, 17, 3); g.fill(); } g.restore(); }
    else { pad(g, bx - 21, h * .2, 42, h * .5, 12); pad(g, bx - 27, h * .72, 54, 20, 9); }
    drawSparks(g);
  }
  /* Ketilbjöllur í keppnislitum (4 kg á milli). Þyngdirnar þar á milli hafa lit þeirrar léttari og dökkan hring. */
  const KBC = [[74, 83, 96], [22, 160, 160], [224, 70, 143], [36, 80, 221], [240, 198, 43], [124, 66, 200], [47, 154, 61], [240, 124, 30], [217, 43, 38], [124, 133, 145], [232, 236, 240], [160, 168, 180], [203, 160, 52]];
  const kbCol = kg => !kg ? KBC[0] : kg > 50 ? [48, 54, 63] : KBC[Math.max(1, Math.floor(kg / 4 + 1e-9))];
  const mixc = (a, b, q) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * q)).join(',')})`;
  function kbell(g, cx, base, q, rot, up){
    const kg = kgNow(), R = (36 + 41 * Math.sqrt(Math.max(0, db.x))) * q, c = tint || kbCol(kg), K0 = [0, 0, 0], K1 = [255, 255, 255], lum = (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255, odd = kg > 0 && kg <= 50 && kg % 4 > .01;
    const ay = base - 330, foot = R * .34;
    shade(g, cx + Math.sin(rot.a) * -330 * .9, VH - 11, R * (1.45 - up * .012));
    g.save(); g.translate(0, bounce.x - up);
    if (rot.a){ g.translate(cx, ay); g.rotate(rot.a); g.translate(-cx, -ay); }
    if (tilt.x){ const px = cx + Math.sign(tilt.x) * foot; g.translate(px, base); g.rotate(tilt.x); g.translate(-px, -base); }      /* vaggar á brúninni */
    const cy = base - R * .94, ty = cy - R * 1.52, hw = R * .54, hb = R * .68, t = R * .26, rr = R * .34;
    /* Handfangið: stál með mjúkum hornum */
    const horn = () => { g.beginPath(); g.moveTo(cx - hb, cy - R * .5); g.lineTo(cx - hw - R * .06, ty + rr); g.quadraticCurveTo(cx - hw, ty, cx - hw + rr, ty); g.lineTo(cx + hw - rr, ty); g.quadraticCurveTo(cx + hw, ty, cx + hw + R * .06, ty + rr); g.lineTo(cx + hb, cy - R * .5); };
    g.lineCap = 'butt'; g.lineJoin = 'round';
    for (const [w, s] of [[1, '#3b424b'], [.84, '#808995'], [.56, '#b3bac4'], [.24, '#eef1f5']]){ g.save(); g.translate(-(1 - w) * t * .16, -(1 - w) * t * .2); horn(); g.lineWidth = t * w; g.strokeStyle = s; g.stroke(); g.restore(); }
    /* Kúlan, flöt að neðan */
    const ball = k => { const a = Math.asin(.94 / 1); g.beginPath(); g.arc(cx, cy, R * k, Math.PI - a, a); g.closePath(); };
    ball(1); let f = g.createRadialGradient(cx - R * .38, cy - R * .46, R * .06, cx - R * .1, cy - R * .1, R * 1.22);
    f.addColorStop(0, mixc(c, K1, .62)); f.addColorStop(.26, mixc(c, K1, .12)); f.addColorStop(.6, mixc(c, K0, .16)); f.addColorStop(1, mixc(c, K0, .7)); g.fillStyle = f; g.fill();
    g.save(); g.clip();
    for (const m of [-1, 1]){ const hx = cx + m * hb * .97, hy = cy - R * .7, h = g.createRadialGradient(hx, hy, t * .2, hx, hy, t * 1.15); h.addColorStop(0, 'rgba(0,0,0,.42)'); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.beginPath(); g.arc(hx, hy, t * 1.15, 0, 7); g.fill(); }          /* þar sem handfangið gengur inn */
    f = g.createRadialGradient(cx - R * .3, cy - R * .34, R * 1.02, cx - R * .3, cy - R * .34, R * 1.46); f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(1, 'rgba(255,255,255,.3)'); g.fillStyle = f; ball(1); g.fill();                /* endurkast frá gólfinu */
    g.restore();
    /* Merkið framan á */
    g.beginPath(); g.arc(cx, cy + R * .06, R * .6, 0, 7); g.fillStyle = grad(g, 0, cy - R * .55, 0, cy + R * .66, [[0, mixc(c, K0, .3)], [1, mixc(c, K0, .06)]]); g.fill();
    g.lineWidth = odd ? R * .085 : 1.4; g.strokeStyle = odd ? (lum < .2 ? '#e9ecf0' : '#15181d') : 'rgba(255,255,255,.4)'; g.stroke();
    if (kg){ const s = fmt(kg); g.fillStyle = lum > .6 ? '#1f242b' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${R * (s.length > 3 ? .4 : s.length > 2 ? .5 : .62)}px ${FONT}`; g.fillText(s, cx, cy + R * .02); g.font = `800 ${R * .17}px ${FONT}`; g.globalAlpha = .85; g.fillText('KG', cx, cy + R * .43); g.globalAlpha = 1; }
    g.save(); g.translate(cx - R * .44, cy - R * .56); g.rotate(-.7); g.scale(1, .5); f = g.createRadialGradient(0, 0, 0, 0, 0, R * .3); f.addColorStop(0, 'rgba(255,255,255,.75)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, R * .3, 0, 7); g.fill(); g.restore();
    g.restore();
  }
  function drawKb(g, w){
    const two = pull() === 2, p = swing, a = p ? .27 * Math.sin(2 * Math.PI * p) * Math.sin(Math.PI * p) : 0, up = p ? 15 * Math.sin(Math.PI * p) : 0, q = two ? .84 : 1, dx = two ? Math.min(w * .24, 86) : 0;
    if (glow.x > .01) radial(g, w / 2, VH / 2 + 6, 205, .52, `rgba(245,190,60,${(.34 * glow.x).toFixed(3)})`);
    for (const m of two ? [-1, 1] : [0]) kbell(g, w / 2 + m * dx, VH - 14, q, { a }, up);
    drawSparks(g);
  }
  const DRAW = { kb: drawKb, bar: drawBar, db: drawDb, stack: drawStack, plate: drawPlate };

  /* ---------- Hjólið: brún á stórri plötu sem snýst undir fingrinum ---------- */
  const list = () => C[mode].list;
  /* Sæti gildis á hjólinu. Tala sem er á milli þrepa (t.d. slegin inn) lendir á milli strikanna og breytist ekki. */
  function posOf(v){
    const L = list(); if (!(v > L[0])) return 0; if (v >= L[L.length - 1]) return L.length - 1;
    let i = 0; while (L[i + 1] <= v) i++;
    return i + (v - L[i]) / (L[i + 1] - L[i]);
  }
  function drawDial(g, w, h){
    const L = list(), top = Math.round(h * .22), R = Math.max(250, w * .72), cx = w / 2, cy = top + R, da = GAP / R, D = C[mode], tall = h > 118;
    g.beginPath(); g.arc(cx, cy, R, 0, 7);
    const f = g.createLinearGradient(0, top, 0, h); if (col.dark){ f.addColorStop(0, 'rgba(255,255,255,.10)'); f.addColorStop(.16, 'rgba(0,0,0,.22)'); f.addColorStop(1, 'rgba(0,0,0,.42)'); } else { f.addColorStop(0, 'rgba(255,255,255,.95)'); f.addColorStop(.3, 'rgba(255,255,255,.55)'); f.addColorStop(1, 'rgba(14,27,44,.13)'); }
    g.fillStyle = f; g.fill(); g.lineWidth = 1.5; g.strokeStyle = col.line; g.stroke();
    g.beginPath(); g.arc(cx, cy, R - (tall ? 58 : 50), 0, 7); g.strokeStyle = col.hair; g.stroke();
    const a0 = Math.max(0, Math.floor(pos - 34)), a1 = Math.min(L.length - 1, Math.ceil(pos + 34));
    for (let i = a0; i <= a1; i++){
      const a = (i - pos) * da, v = L[i], st = (L[i + 1] ?? v) - v || v - (L[i - 1] ?? v), every = mode === 'reps' || st <= 1 ? 5 : 10, big = Math.abs(v / every - Math.round(v / every)) < 1e-6;
      const fade = Math.max(0, 1 - Math.abs(a) / .66), past = i <= pos + .01; if (!fade) continue;
      g.save(); g.translate(cx, cy); g.rotate(a); g.globalAlpha = fade * (past ? 1 : .5); g.strokeStyle = col.ink; g.lineCap = 'round'; g.lineWidth = big ? 2.8 : 1.8; g.beginPath(); g.moveTo(0, -R + 9); g.lineTo(0, -R + (big ? 26 : 19)); g.stroke();
      const crowd = L[1] - L[0] >= every && (pos > .5 ? i === 0 : i === 1);   /* 0 og léttasta stöngin standa hlið við hlið: aðeins önnur talan er skrifuð */
      if (big && !crowd){ g.globalAlpha = fade * .92; g.fillStyle = col.ink; g.font = `${Math.abs(a) < .02 ? 800 : 700} ${(13 + 4 * Math.max(0, 1 - Math.abs(i - pos) / 2.5)).toFixed(1)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(fmt(v), 0, -R + 44); }
      g.restore();
    }
    /* Punktar: síðast (blár) og metið (gylltur) */
    for (const [v, c] of [[D.last, col.acc], [D.best, col.gold]]){ if (!(v > 0)) continue; const a = (posOf(v) - pos) * da, fade = Math.min(1, Math.max(0, 1 - Math.abs(a) / .66) * 1.6); if (!fade) continue;
      g.save(); g.translate(cx, cy); g.rotate(a); g.globalAlpha = fade; g.fillStyle = c; g.beginPath(); g.arc(0, -R - 7, 4, 0, 7); g.fill(); g.restore(); }
    g.fillStyle = glow.x > .5 && mode === 'kg' ? col.gold : col.acc; rrect(g, cx - 2.5, top - 14, 5, 45, 2.5); g.fill();
  }

  /* ---------- Teiknilykkja ---------- */
  function fit(c){
    const r = Math.min(2.5, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, pw = Math.round(w * r), ph = Math.round(h * r);
    if (!w || !h) return null;
    if (c.width !== pw || c.height !== ph){ c.width = pw; c.height = ph; }
    const g = c.getContext('2d'); if (!g) return null;
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h];
  }
  function paint(){
    if (!C || !root || !root.isConnected) return;
    const a = fit(el.gear); if (a){ const [g, w, h] = a, s = h / VH, nw = w / s; if (Math.abs(nw - W) > .5){ W = nw; relay(); } g.scale(s, s); DRAW[C.gear](g, W); }
    const b = fit(el.dial); if (b) drawDial(...b);
  }
  /* Breidd spjaldsins breyttist (t.d. talnaborðið opnaðist við hliðina): plöturnar fylgja stönginni strax */
  function relay(){ if (C.gear !== 'bar' && C.gear !== 'plate') return; load(kgNow()); for (const d of disks) if (!d.fresh && !d.out){ d.x = d.t; d.z = d.zt; d.v = 0; } if (!disks.some(d => d.fresh)){ clip.x = clip.t = clipAt; clip.v = 0; } if (still()) rest(); }
  function wake(){ if (!busy){ busy = true; t0 = 0; requestAnimationFrame(frame); } }
  const moving = (s, d, v) => Math.abs(s.x - s.t) > d || Math.abs(s.v) > v;
  function frame(t){
    if (!root || !root.isConnected || !C){ busy = false; return; }
    const dt = t0 ? Math.min(.032, (t - t0) / 1000) : .016; t0 = t; let more = drag;
    if (glide){                                               /* sýning: hjólið snýst eins og því sé snúið með fingri */
      const q = Math.min(1, (glide.s += dt) / glide.d), e = q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2; pos = glide.a + (glide.b - glide.a) * e; mine = true; emit(); mine = false; if (q === 1) glide = null; more = true;
    }
    if (!drag && to != null){
      const s = { x: pos, t: to, v: vel }; for (let k = 0; k < 2; k++) spring(s, 210, 27, dt / 2); pos = s.x; vel = s.v;
      if (Math.abs(s.x - s.t) < .004 && Math.abs(s.v) < .03){ pos = to; to = null; vel = 0; }
      if (mine) emit(); if (to == null) mine = false; more = true;
    }
    for (const d of disks) for (let k = 0; k < 2; k++){
      const far = Math.abs(d.x - d.t); spring(d, 190, 23, dt / 2); d.z += ((d.zt ?? d.z) - d.z) * .12;
      if (d.fresh && far < 5){ d.fresh = false; bounce.v += 26 + d.p * 3.2; for (const q of disks) if (q !== d && !q.out && q.t < d.t) q.v -= 26; clip.v += 60; }          /* platan lendir og stöngin tekur við */
    }
    disks = disks.filter(d => !(d.out && d.x > W + 50));
    /* Lásinn fer af á meðan plötum er skipt og smellur á þegar þær eru komnar */
    { const off = disks.some(d => d.fresh || d.out); clip.t = off ? W + 70 : clipAt; if (off) clipOn = false; else if (!clipOn && Math.abs(clip.x - clip.t) < 4){ clipOn = true; bounce.v += 34; } }
    for (let k = 0; k < 2; k++){ spring(bounce, 420, 17, dt / 2); spring(droop, 90, 16, dt / 2); spring(db, 230, 18, dt / 2); spring(pin, 260, 26, dt / 2); spring(lift, 200, 17, dt / 2); spring(glow, 60, 14, dt / 2); spring(clip, 210, 25, dt / 2); }
    if (C.gear === 'kb'){
      for (let k = 0; k < 2; k++) spring(tilt, 150, 6.5, dt / 2);
      const T = kbCol(kgNow()); if (!tint) tint = [...T]; let far = 0; tint = tint.map((x, i) => { const d = T[i] - x; far = Math.max(far, Math.abs(d)); return x + d * Math.min(1, dt * 14); }); if (far > .6) more = true; else tint = [...T];
      if (swing){ swing += dt / 1.25; more = true; if (swing >= 1){ swing = 0; bounce.v += 70; tilt.v += .7; } }                              /* bjallan sveiflast og lendir */
      if (moving(tilt, .0008, .006)) more = true;
    }
    if (sparks.length){ for (const s of sparks){ s.vy += 420 * dt; s.vx *= .985; s.x += s.vx * dt; s.y += s.vy * dt; s.l -= dt * 1.35; } sparks = sparks.filter(s => s.l > 0); more = true; }
    if (disks.some(d => moving(d, .05, .5) || Math.abs((d.zt ?? d.z) - d.z) > .002) || moving(bounce, .05, .5) || moving(clip, .05, .5) || [droop, db, pin, lift, glow].some(s => moving(s, .002, .02))) more = true;
    paint(); if (more) requestAnimationFrame(frame); else busy = false;
  }

  /* ---------- Talan sjálf rúllar ---------- */
  function roll(n, s){
    const old = n.dataset.s; if (old === s) return; n.dataset.s = s;
    n.classList.toggle('nil', !s); n.classList.toggle('long', s.length > 4); n.classList.toggle('xlong', s.length > 5);
    const v = s || '0', sep = c => c < '0' || c > '9', was = old == null ? null : old || '0';
    if (was == null || was.length !== v.length || [...was].some((c, i) => sep(c) !== sep(v[i])))
      n.innerHTML = [...v].map(c => sep(c) ? `<span>${c === '<' ? '' : c}</span>` : `<span class="whd"><i>${[...'0123456789'].map(x => `<span>${x}</span>`).join('')}</i></span>`).join('');
    [...v].forEach((c, i) => { if (!sep(c)) n.children[i].firstChild.style.transform = `translateY(-${+c * 10}%)`; });
  }
  function numbers(){ if (!root) return; for (const k of ['kg', 'reps']){ const n = root.querySelector(`[data-whn="${k}"]`); if (n) roll(n, C[k].txt); } aria(); }
  function aria(){
    const L = list(), d = el.dial, v = C[mode].v || 0;
    if (d.dataset.m !== mode){ d.dataset.m = mode; d.setAttribute('aria-label', mode === 'kg' ? 'Þyngd í kg' : 'Endurtekningar'); }
    d.setAttribute('aria-valuemin', L[0]); d.setAttribute('aria-valuemax', L[L.length - 1]); d.setAttribute('aria-valuenow', v);
    d.setAttribute('aria-valuetext', mode === 'kg' ? `${fmt(v)} kg` : `${v} reps`);
  }

  /* ---------- Val ---------- */
  function emit(){
    const L = list(), i = Math.max(0, Math.min(L.length - 1, Math.round(pos))), v = L[i], D = C[mode];
    if (D.v === v && (D.txt || !v)) return;
    D.v = v; D.txt = v ? fmt(v) : ''; buzz(v === D.last || v === D.best ? 16 : 6);
    if (mode === 'kg') setGear();
    o.pick(mode, v); numbers();
  }
  function go(i){
    glide = null;
    const L = list(); to = Math.max(0, Math.min(L.length - 1, i)); mine = true;
    if (still()){ pos = to; to = null; vel = 0; emit(); mine = false; }
    wake();
  }
  function glideTo(v, sec){ if (!C) return; const b = posOf(v); if (still()){ go(b); return; } to = null; vel = 0; glide = { a: pos, b, d: sec, s: 0 }; wake(); }
  function step(dir){ const p = mine && to != null ? to : pos; go(dir > 0 ? Math.floor(p + 1e-6) + 1 : Math.ceil(p - 1e-6) - 1); }
  function setMode(k){ if (k === mode || !C) return; settle(); mode = k; to = null; vel = 0; pos = posOf(C[k].v); marks(); aria(); wake(); }
  function marks(){ root.querySelectorAll('.whv').forEach(x => x.classList.toggle('on', x.dataset.k === mode)); }
  /* Hjólið er enn á ferð en notandinn ýtti á „Skrá“: talan sem það stefnir á gildir */
  function settle(){ if (!C || !mine || to == null) return; pos = to; to = null; vel = 0; mine = false; emit(); }

  /* ---------- Snerting ---------- */
  function bind(){
    const c = el.dial; let id = null, x0 = 0, lx = 0, lt = 0, live = false, caught = false;
    c.addEventListener('pointerdown', e => {
      if (e.button || id != null) return; glide = null; held = true;
      const a = document.activeElement; if (a && a.matches && a.matches('input, textarea')) a.blur();      /* talnaborðið lokast þegar gripið er í hjólið */
      id = e.pointerId; try { c.setPointerCapture(id); } catch(_){}
      caught = to != null && Math.abs(vel) > 1; if (caught){ to = null; mine = false; }      /* fingur á ferð stöðvar hjólið */
      vel = 0; x0 = lx = e.clientX; lt = e.timeStamp; live = false;
    });
    c.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      if (!live){ if (Math.abs(e.clientX - x0) < 5) return; live = true; drag = true; to = null; mine = false; lx = e.clientX; lt = e.timeStamp; wake(); return; }
      const dx = e.clientX - lx, dt = Math.max(1, e.timeStamp - lt) / 1000, L = list(); lx = e.clientX; lt = e.timeStamp;
      let s = dx / GAP; if (pos < 0 || pos > L.length - 1) s *= .3;                  /* mótstaða við endana */
      pos = Math.max(-3, Math.min(L.length + 2, pos - s)); vel = vel * .6 - dx / GAP / dt * .4; emit();
    });
    const end = e => {
      if (e.pointerId !== id) return; id = null; held = false;
      if (!live){ drag = false; if (e.type === 'pointerup'){ if (caught) go(Math.round(pos)); else { const r = c.getBoundingClientRect(); go(Math.round(pos + (e.clientX - r.left - r.width / 2) / GAP)); } } else if (caught) go(Math.round(pos)); return; }
      drag = false; if (e.timeStamp - lt > 90) vel = 0; vel = Math.max(-400, Math.min(400, vel)); go(Math.round(pos + vel * .13));
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('keydown', e => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 4, PageDown: -4 }[e.key]; if (!s || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); if (Math.abs(s) === 1) step(s); else go(Math.round(mine && to != null ? to : pos) + s); });
    root.querySelectorAll('[data-whstep]').forEach(b => {
      let h = 0; const dir = +b.dataset.whstep, stop = () => { clearTimeout(h); h = 0; };
      b.addEventListener('pointerdown', e => { if (e.button) return; step(dir); h = setTimeout(function rep(){ if (!b.isConnected) return; step(dir); h = setTimeout(rep, 80); }, 420); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => b.addEventListener(t, stop));
      b.addEventListener('click', e => { if (!e.detail) step(dir); }); b.addEventListener('contextmenu', e => e.preventDefault());
    });
  }

  /* ---------- Fyrir ui.js ---------- */
  /* cfg: { key, gear, sides, mach, bar, record, unit, rows, kg: { v, txt, list, last, best }, reps: { … } }
     key: æfingin. Ný æfing (eða annar búnaður) byrjar upp á nýtt og plöturnar renna inn; annars heldur hreyfingin áfram. */
  function set(node, cfg){
    clearTimeout(typedT);
    if (!node || !cfg){ if (sizer) sizer.disconnect(); root = null; C = null; glide = null; drag = false; to = null; mine = false; return; }
    const fresh = !C || C.key !== cfg.key || C.gear !== cfg.gear || C.sides !== cfg.sides, other = !C || C.key !== cfg.key, moved = node !== root;
    const run = !fresh && mine && to != null ? to : null;
    C = cfg; colors();
    if (moved){
      held = false; root = node; el = { gear: node.querySelector('.whg'), dial: node.querySelector('.whdial') }; drag = false; bind();
      if (sizer) sizer.disconnect(); sizer = new ResizeObserver(() => { if (C && root && root.isConnected) wake(); });
      sizer.observe(el.gear); sizer.observe(el.dial); W = el.gear.clientWidth / (el.gear.clientHeight || 1) * VH || W;
    }
    if (other) mode = 'kg';
    if (fresh){ glide = null; disks = []; sparks = []; clip = sp(W + 70); clipOn = false; bounce = sp(0); db = sp(0); pin = sp(0); lift = sp(0); glow = sp(0); tilt = sp(0); tint = null; swing = 0; to = null; vel = 0; mine = false; pos = posOf(C[mode].v); if (!still()) pos = Math.max(0, pos - 9); }      /* hjólið snýst inn að tölunni */
    marks(); numbers(); setGear();
    if (run == null && !drag){ const p = posOf(C[mode].v); mine = false; if (still() || Math.abs(p - pos) < .002){ pos = p; to = null; vel = 0; } else to = p; }
    wake();
  }
  /* Tala breyttist utan hjólsins (talnaborð, örvatakkar). Beðið er örstutt á meðan verið er að slá inn. */
  function typed(k, v, txt){
    if (!C || !root) return; const D = C[k]; D.v = v || 0; D.txt = txt || ''; numbers();
    clearTimeout(typedT); typedT = setTimeout(() => { if (!C) return; if (k === 'kg') setGear(); if (mode === k && !drag){ mine = false; const p = posOf(D.v); if (still()){ pos = p; to = null; } else to = p; } wake(); }, 240);
  }
  /* Sett skráð: lóðunum er lyft */
  function bump(){ if (!C || still()) return; if (C.gear === 'kb'){ swing = .001; wake(); return; } bounce.v = -330; disks.forEach((d, i) => { if (!d.out) d.v += 34 + i * 12; }); clip.v += 90; if (C.gear === 'stack') lift.v = 26; wake(); }
  /* Lítil kyrrmynd af búnaði (valglugginn) */
  function thumb(c, cfg, plates){
    const keep = [C, disks, bounce, droop, db, pin, lift, glow, W, clip, sparks, clipAt, tilt, tint, swing]; if (!col) colors();
    try {
      C = cfg; bounce = sp(0); droop = sp(0); db = sp(.3); pin = sp(12); lift = sp(1); glow = sp(0); disks = []; sparks = []; clip = sp(999); tilt = sp(0); tint = null; swing = 0; if (cfg.gear === 'kb') db = sp(cfg.kg.v / 48);
      const a = fit(c); if (!a) return; const [g, w, h] = a, s = h / VH; W = w / s; g.scale(s, s);
      if (plates){ let x = startX() + 13; disks = plates.map(p => { const d = { p, x, t: x, v: 0, z: 1, zt: 1 }; x += PL[p][1] + 1.5; return d; }); }
      DRAW[C.gear](g, W);
    } finally { [C, disks, bounce, droop, db, pin, lift, glow, W, clip, sparks, clipAt, tilt, tint, swing] = keep; }
  }
  const themed = () => { if (!C || !root || !root.isConnected) return; colors(); wake(); };
  new MutationObserver(themed).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-palette'] });
  { const q = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null; if (q && q.addEventListener) q.addEventListener('change', themed); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (C) wake(); });
  return { set, typed, setMode, settle, bump, thumb, glideTo, moving: () => !!C && (held || drag || (mine && to != null)), get mode(){ return mode; } };
}

/* Hjólið spilað sjálft, fyrir „Nýtt í appinu“ og forsíðuna: sama hjól og í skráningunni, með tilbúnum tölum.
   node: .whl með .whg, .whdial og [data-whn="kg"]. o: { platesFor, dark, el, font, scene(i, kg), again }.
   Sýningin hættir þegar hjólið er snert; again: ms þar til hún byrjar aftur (sleppt: byrjar ekki aftur). */
export function wheelTour(node, o){
  const list = (from, max) => { const L = [0]; if (from) L.push(from); let v = from; while (v < max){ v = Math.round((v + (v < 20 ? 1 : 2.5)) * 4) / 4; if (v >= 20 && v % 2.5) v = Math.ceil(v / 2.5) * 2.5; L.push(v); } return L; };
  const all = [25, 20, 15, 10, 5, 2.5, 1.25], SC = [
    { gear: 'bar', bar: 20, max: 400, last: 80, best: 100, from: 20, seq: [80, 142.5, 97.5] },
    { gear: 'db', max: 80, last: 27.5, best: 32.5, from: 10, seq: [27.5, 40] },
    { gear: 'stack', max: 150, last: 60, best: 70, from: 20, seq: [60, 85] },
    { gear: 'plate', max: 400, last: 120, best: 150, from: 20, seq: [120, 180] },
    { gear: 'kb', sides: 1, max: 48, last: 16, best: 20, from: 8, seq: [16, 24], list: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48] }];
  let i = 0, k = 0, t = 0, alive = true, on = false, held = false;
  const w = createWheel({ quiet: true, el: o.el, font: o.font, dark: o.dark, pick: (m, v) => { if (o.scene) o.scene(i, v); },
    plates: (kg, C) => { const r = o.platesFor(kg, C.gear === 'bar' ? 20 : 0, all); return r.state === 'ok' ? r.per : r.state === 'near' && r.lo > 20 ? o.platesFor(r.lo, C.gear === 'bar' ? 20 : 0, all).per || [] : []; } });
  const calm = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const later = (f, ms) => { clearTimeout(t); t = setTimeout(() => { if (alive && node.isConnected && on) f(); else if (!node.isConnected) stop(); }, ms); };
  function put(kg){ const S = SC[i]; w.set(node, { key: 'syning' + i, gear: S.gear, sides: S.sides || 2, bar: 20, mach: 'chest', unit: 5, rows: 30, record: true,
    kg: { v: kg, txt: String(kg).replace('.', ','), list: S.list = S.list || list(S.bar || 0, S.max), last: S.last, best: S.best }, reps: { v: 8, txt: '8', list: [0, 8], last: 0, best: 0 } }); if (o.scene) o.scene(i, kg); }
  function next(){ const S = SC[i]; if (held) return;
    if (k < S.seq.length){ const v = S.seq[k++]; w.glideTo(v, k === 1 ? 1.5 : 1.9); later(next, 3100); }
    else { i = (i + 1) % SC.length; k = 0; put(SC[i].from); later(next, 700); } }
  function play(n){ on = true; held = false; if (n != null) i = n; k = 0; put(calm() ? SC[i].seq[0] : SC[i].from); if (!calm()) later(next, 700); }
  function hold(){ held = true; clearTimeout(t); if (o.again && !calm()) later(() => { held = false; k = SC[i].seq.length; next(); }, o.again); }
  function pause(){ on = false; clearTimeout(t); }
  function stop(){ alive = false; clearTimeout(t); w.set(null); }
  node.addEventListener('pointerdown', e => { if (e.target.closest('canvas, [data-whstep]')) hold(); }); node.addEventListener('keydown', hold);
  return { play, pause, resume(){ if (on) return; on = true; if (!held && !calm()) later(next, 300); else if (held) hold(); }, stop };
}
