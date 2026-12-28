/* Strikamerki af matarumbúðum (EAN-13, EAN-8 og UPC-A) lesin úr myndavélinni. Notað í næringunni.
   Sími með innbyggðan lesara (Chrome á Android) notar hann. iPhone hefur hann ekki, svo hér er líka lesari sem les línur þvert yfir myndina.
   Myndin fer aldrei úr símanum. Próf: dev/test-strikamerki.mjs. */
const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(s => [...s].map(Number)), G = L.map(a => [...a].reverse());
const FIRST = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

export function eanOk(c){
  if (!/^(\d{8}|\d{12,13})$/.test(c)) return false;
  const z = c.padStart(13, '0'); let t = 0; for (let i = 0; i < 12; i++) t += +z[i] * (i % 2 ? 3 : 1);
  return (10 - t % 10) % 10 === +z[12];
}
/* Fjórar rendur → tölustafur. `bias` er hve mikið dökku rendurnar eru of breiðar (í einingum), t.d. í óskýrri mynd. */
function digit(r, i, bias, dark, sets, gap = 0.5){
  let s = 0; for (let k = 0; k < 4; k++) s += r[i + k];
  let best = null, next = 99;
  for (let set = 0; set < sets; set++) for (let n = 0; n < 10; n++){
    const p = (set ? G : L)[n]; let e = 0;
    for (let k = 0; k < 4; k++) e += Math.abs(r[i + k] * 7 / s + (dark === !(k % 2) ? -bias : bias) - p[k]);
    if (!best || e < best.e){ if (best) next = best.e; best = { e, n, set }; } else if (e < next) next = e;
  }
  return best.e < 1.7 && next - best.e >= gap ? best : null;   /* næstbesta mynstrið þarf að vera greinilega verra, annars er giskað */
}
const near = (v, w) => v > w * 0.4 && v < w * 1.75;
/* r: breiddir randa í röð, byrjar á dökkri rönd */
function fromRuns(r){
  for (let i = 0; i + 43 <= r.length; i += 2) for (const [n, half, mods] of [[59, 6, 95], [43, 4, 67]]){
    if (i + n > r.length) continue;
    let sum = 0; for (let k = 0; k < n; k++) sum += r[i + k];
    const m = sum / mods, mid = i + 3 + half * 4, end = i + n - 3; if (m < (half === 4 ? 2.2 : 1.9)) continue;   /* merkið of lítið í mynd: rendurnar renna saman og rangt númer getur staðist vartöluna */
    if ((i && r[i - 1] < m * 3.5) || (i + n < r.length && r[i + n] < m * 3.5)) continue;   /* auður jaðar báðum megin */
    if (![i, i + 1, i + 2, mid, mid + 1, mid + 2, mid + 3, mid + 4, end, end + 1, end + 2].every(k => near(r[k], m))) continue;
    const bias = Math.max(-0.45, Math.min(0.45, ((r[i] + r[i + 2] + r[mid + 1] + r[mid + 3] + r[end] + r[end + 2]) / 6 - (r[i + 1] + r[mid] + r[mid + 2] + r[mid + 4] + r[end + 1]) / 5) / 2 / m));
    let out = '', par = '';
    for (let d = 0; d < half * 2; d++){
      const right = d >= half, x = digit(r, (right ? mid + 5 : i + 3) + (right ? d - half : d) * 4, bias, right, right || half === 4 ? 1 : 2, half === 4 ? 0.9 : 0.5);   /* EAN-8 hefur færri tölur til að styðjast við og fær strangari kröfu */
      if (!x){ out = ''; break; } out += x.n; if (!right) par += x.set ? 'G' : 'L';
    }
    if (!out) continue;
    if (half === 6){ const f = FIRST.indexOf(par); if (f < 0) continue; out = f + out; }
    if (eanOk(out)) return out;
  }
  return null;
}
/* Ein lína af birtugildum. Mörkin fylgja birtunni í kring og brúnirnar eru fundnar á milli punkta, svo mjóar rendur haldi breidd sinni. */
function runs(v, half, part){
  const n = v.length, sum = new Float64Array(n + 1); let lo = 255, hi = 0; for (let i = 0; i < n; i++){ sum[i + 1] = sum[i] + v[i]; if (v[i] < lo) lo = v[i]; if (v[i] > hi) hi = v[i]; }
  const thr = Math.max(5, (hi - lo) * part), d = new Float32Array(n); for (let i = 0; i < n; i++){ const a = Math.max(0, i - half), b = Math.min(n, i + half + 1); d[i] = v[i] - (sum[b] - sum[a]) / (b - a); }
  const edges = []; let dark = null, seen = 0;
  for (let i = 1; i < n; i++){
    const now = d[i] < -thr ? true : d[i] > thr ? false : dark;
    if (now !== dark){ if (dark !== null){ let k = i; while (k > seen + 1 && (d[k - 1] < 0) === now) k--; edges.push([k - 1 + d[k - 1] / ((d[k - 1] - d[k]) || 1), now]); } dark = now; seen = i; }
  }
  while (edges.length && !edges[0][1]) edges.shift();
  const r = []; for (let i = 1; i < edges.length; i++) r.push(edges[i][0] - edges[i - 1][0]);
  return r;
}
const mix = (v, a, k) => { const o = new Float32Array(v.length); for (let i = 0; i < v.length; i++){ const p = v[Math.max(0, i - k)], q = v[Math.min(v.length - 1, i + k)]; o[i] = Math.max(0, Math.min(255, v[i] * (1 - 2 * a) + a * (p + q))); } return o; };
export function readLine(v){
  const n = v.length, forms = [v, mix(mix(v, 0.25, 1), 0.25, 1), mix(v, -1.2, 2), mix(v, -1.2, 3)];   /* eins og hún er, mýkt (suð) og skerpt (óskýr mynd) */
  for (const [f, w, part] of [[0, 5, 0.12], [1, 4, 0.12], [2, 5, 0.12], [0, 3, 0.12], [3, 4, 0.1], [1, 5, 0.06]]){
    const r = runs(forms[f], n >> w, part); if (r.length < 43) continue;
    const b = r.slice().reverse(), hit = fromRuns(r) || fromRuns(b.length % 2 ? b : b.slice(1));   /* líka á hvolfi */
    if (hit) return hit;
  }
  return null;
}
/* Mynd (RGBA): línur þvert yfir miðjuna og svo lóðréttar ef merkið snýr á hlið. Tvær línur þurfa að vera sammála. */
export function readImage(px, w, h){
  const votes = {}, vote = c => c && (votes[c] = (votes[c] || 0) + 1) >= 2 ? c : null, g = o => (px[o] * 77 + px[o + 1] * 150 + px[o + 2] * 29) >> 8;
  for (let k = 0; k < 16; k++){ const y = Math.round(h * (0.5 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.045)), v = new Uint8Array(w); if (y < 1 || y >= h - 1) continue; for (let x = 0; x < w; x++) v[x] = (g((y * w + x) * 4) + g(((y - 1) * w + x) * 4) + g(((y + 1) * w + x) * 4)) / 3; const c = vote(readLine(v)); if (c) return c; }
  for (let k = 0; k < 10; k++){ const x = Math.round(w * (0.5 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.05)), v = new Uint8Array(h); for (let y = 0; y < h; y++) v[y] = g((y * w + x) * 4); const c = vote(readLine(v)); if (c) return c; }
  return null;
}
export const canScan = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
/* Kveikir á myndavélinni í `video` og kallar á found(tölur) einu sinni. Skilar falli sem slekkur. */
export async function startScan(video, found, own = false, alive = () => true){
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
  let on = true, t = 0, last = ''; const stop = () => { on = false; clearTimeout(t); stream.getTracks().forEach(x => x.stop()); video.srcObject = null; };
  if (!video.isConnected){ stop(); return stop; }
  video.setAttribute('playsinline', ''); video.muted = true; video.srcObject = stream; await Promise.race([video.play().catch(() => {}), new Promise(r => setTimeout(r, 1500))]);   /* bíður ekki endalaust ef vélin skilar engri mynd */
  let det = null; if (!own && 'BarcodeDetector' in window) try { const f = await window.BarcodeDetector.getSupportedFormats(), want = ['ean_13', 'ean_8', 'upc_a'].filter(x => f.includes(x)); if (want.includes('ean_13')) det = new window.BarcodeDetector({ formats: want }); } catch (e){ det = null; }
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  const look = async () => {
    if (!on) return; if (!video.isConnected || !alive()) return stop();   /* glugganum var lokað */
    let c = null;
    if (video.readyState >= 2 && video.videoWidth) try {
      if (det){ const r = await det.detect(video); c = (r.map(x => x.rawValue).find(eanOk)) || null; }
      else { const s = Math.min(1, 1280 / video.videoWidth); cv.width = Math.round(video.videoWidth * s); cv.height = Math.round(video.videoHeight * s); cx.drawImage(video, 0, 0, cv.width, cv.height); c = readImage(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height); }
    } catch (e){ det = null; }
    if (c && c !== last){ last = c; c = null; }   /* tvær myndir í röð þurfa að vera sammála, með báðum lesurum */
    if (!on) return; if (c){ let fr = null; try { if (det){ cv.width = video.videoWidth; cv.height = video.videoHeight; cx.drawImage(video, 0, 0); } fr = cv; } catch (_){} stop(); if (navigator.vibrate) try { navigator.vibrate(40); } catch (_){} return found(c, fr); }   /* slökkt á vélinni strax; `fr` er síðasta myndin ef sá sem kallaði vill sýna hana áfram */
    t = setTimeout(look, 110);
  };
  t = setTimeout(look, 110); return stop;
}
