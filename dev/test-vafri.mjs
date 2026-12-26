/* Innbyggðir vafrar (3.16.4): Instagram, Facebook, Messenger o.fl. þekkjast, venjulegir vafrar og uppsett app ekki, og innskráningin sýnir rétta leið */
import { JSDOM } from 'jsdom';
import fs from 'fs';
const IP = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ', AN = 'Mozilla/5.0 (Linux; Android 15; SM-S936B Build/AP3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36 ';
const UA = {
  igIos: IP + 'Mobile/15E148 Instagram 400.0.0.29.80 (iPhone17,1; iOS 18_5; is_IS; is; scale=3.00; 1206x2622; 740000000)', igAnd: AN + 'Instagram 400.0.0.49.68 Android (35/15; 480dpi; 1080x2340; samsung; SM-S936B)',
  fbIos: IP + 'Mobile/15E148 [FBAN/FBIOS;FBAV/530.0.0.40;FBDV/iPhone17,1]', fbAnd: AN + '[FB_IAB/FB4A;FBAV/530.0.0.48.74;]', msIos: IP + 'Mobile/15E148 [FBAN/MessengerForiOS;FBAV/530.0]', msAnd: AN + '[FB_IAB/MESSENGER;FBAV/530.0;]',
  wvAnd: AN, wvIos: IP + 'Mobile/15E148',
  safari: IP + 'Version/18.5 Mobile/15E148 Safari/604.1', criOS: IP + 'CriOS/140.0.0.0 Mobile/15E148 Safari/604.1', fxiOS: IP + 'FxiOS/140.0 Mobile/15E148 Safari/605.1.15',
  chrome: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', samsung: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
};
const html = fs.readFileSync('./index.html', 'utf8').replace(/<link[^>]*fonts[^>]*>/g, '').replace(/<script type="module"[^>]*><\/script>/, '');
const dom = new JSDOM(html, { url: 'https://aron.github.io/app/?vinur=ABC123', pretendToBeVisual: true });
const w = dom.window; let ua = UA.igIos, sa = false, copied = '';
const nav = new Proxy(w.navigator, { get: (t, k) => k === 'userAgent' ? ua : k === 'standalone' ? sa : k === 'platform' ? 'iPhone' : k === 'clipboard' ? { writeText: async s => { copied = s; } } : typeof t[k] === 'function' ? t[k].bind(t) : t[k] });
for (const k of ['window', 'document', 'localStorage', 'location', 'history', 'URL', 'URLSearchParams', 'FileReader', 'Blob', 'MouseEvent', 'Event', 'MutationObserver', 'NodeFilter']) try { globalThis[k] = w[k]; } catch (e) { Object.defineProperty(globalThis, k, { value: w[k], configurable: true }); }
Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true });
w.scrollTo = () => {}; w.confirm = () => true; globalThis.confirm = () => true;
const errs = []; w.addEventListener('error', e => errs.push(e.message));
let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n); };
const { inApp, outsideUrl } = await import('./gh/js/vafri.js'); const { startApp } = await import('./gh/js/ui.js'); const { setLangActive } = await import('./gh/js/i18n.js');
const name = k => { ua = UA[k]; const a = inApp(); return a && a.name; };
ok('Instagram', name('igIos') === 'Instagram' && name('igAnd') === 'Instagram'); ok('Facebook', name('fbIos') === 'Facebook' && name('fbAnd') === 'Facebook'); ok('Messenger', name('msIos') === 'Messenger' && name('msAnd') === 'Messenger');
ok('óþekkt app', name('wvAnd') === '' && name('wvIos') === '');
for (const k of ['safari', 'criOS', 'fxiOS', 'chrome', 'samsung', 'mac']) ok('venjulegur vafri: ' + k, name(k) === null);
sa = true; ok('uppsett app í iPhone', name('wvIos') === null); sa = false;
ok('slóð í iPhone heldur vinakóða', outsideUrl({ ios: true }) === 'x-safari-https://aron.github.io/app/?vinur=ABC123');
ok('slóð í Android', outsideUrl({ ios: false }).startsWith('intent://aron.github.io/app/?vinur=ABC123#Intent;scheme=https;') && outsideUrl({ ios: false }).endsWith(';end'));
let auth; const Store = { configured: true, onAuthChange(cb){ auth = cb; setTimeout(() => cb(null), 0); } };
const d = document, wait = (ms = 40) => new Promise(r => setTimeout(r, ms)), click = s => { const el = d.querySelector(s); if (!el) throw new Error('missing ' + s); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); };
d.addEventListener('click', e => { if (e.target.closest('a')) e.preventDefault(); });
try {
  ua = UA.igIos; startApp(Store); await wait(100);
  ok('enginn Google-hnappur inni í Instagram', !d.querySelector('[data-act="signin"]') && /inni í Instagram/.test(d.querySelector('.outcard').textContent) && d.querySelector('.outcard a').textContent === 'Opna í Safari');
  ok('ekkert heimaskjársspjald þar', !d.querySelector('.installcard')); ok('netfang er í boði', !!d.querySelector('[data-m="signup"]'));
  click('[data-act="outside"]'); await wait(); ok('leiðbeiningar opnast', d.querySelectorAll('#sheet .isteps li').length === 3);
  click('[data-act="outcopy"]'); await wait(); ok('hlekkur afritast með vinakóða', copied === 'https://aron.github.io/app/?vinur=ABC123');
  setLangActive(true); await wait(); ok('enska', !/[áðéíóúýþæö]/i.test(d.querySelector('#sheet').textContent.replace(/Æfingabókin/g, '')) && /inside Instagram/.test(d.querySelector('.outcard').textContent)); setLangActive(false);
  click('[data-act="authmode"][data-m="signin"]'); await wait(); ok('líka á innskráningarsíðunni', !d.querySelector('[data-act="signin"]') && !!d.querySelector('.authcard .outcard'));
  ua = UA.igAnd; click('[data-act="authmode"][data-m="start"]'); await wait(); ok('Android-hnappur', d.querySelector('.outcard a').textContent === 'Opna í vafranum þínum');
  ua = UA.safari; click('[data-act="authmode"][data-m="signin"]'); click('[data-act="authmode"][data-m="start"]'); await wait(); ok('óbreytt í Safari', !!d.querySelector('[data-act="signin"]') && !d.querySelector('.outcard') && !!d.querySelector('.installcard'));
} catch (e) { bad++; console.log('FAIL', e.message); }
console.log(bad ? `BAD ${bad}` : 'ALL OK', 'errors', errs); process.exit(bad ? 1 : 0);
