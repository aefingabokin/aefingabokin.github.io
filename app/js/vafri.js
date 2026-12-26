/* Innbyggðir vafrar í öðrum öppum (Instagram, Facebook, Messenger …). Þar lokar Google á innskráningu og ekki er hægt að setja appið á heimaskjá,
   svo fólk þarf að komast í sinn eigin vafra. Engin leið er örugg til þess: hlekkurinn úr outsideUrl virkar aðeins sums staðar,
   svo leiðbeiningarnar þurfa alltaf að sjást um leið. Notað af appinu og forsíðunni, án tengsla við önnur skjöl. */
const APPS = [
  [/Barcelona/, 'Threads'], [/Instagram/, 'Instagram'], [/FBAN\/Messenger|FB_IAB\/(?:MESSENGER|Orca)|Orca-Android/i, 'Messenger'], [/FBAN|FBAV|FB_IAB|IABMV/, 'Facebook'],
  [/musical_ly|BytedanceWebview|TikTok/i, 'TikTok'], [/Snapchat/, 'Snapchat'], [/LinkedInApp/, 'LinkedIn']
];
/* null í venjulegum vafra og í uppsettu appi, annars { name, ios }. name er tómt ef appið þekkist ekki. */
export function inApp(){
  const nav = navigator, ua = nav.userAgent || '';
  const ios = /iphone|ipad|ipod/i.test(ua) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1), android = /android/i.test(ua);
  if (!ios && !android) return null;
  try { if (nav.standalone === true || matchMedia('(display-mode: standalone)').matches) return null; } catch (e) {}
  const hit = APPS.find(a => a[0].test(ua));
  if (hit) return { name: hit[1], ios };
  return (android ? /; wv\)/.test(ua) : !/Safari\//.test(ua)) ? { name: '', ios } : null;
}
/* Slóð sem biður símann að opna síðuna í vafra: Safari í iPhone, sjálfgefni vafrinn í Android */
export function outsideUrl(app, url = location.href){
  const u = new URL(url), to = u.host + u.pathname + u.search;
  return app.ios ? `x-safari-${u.protocol}//${to}`
    : `intent://${to}#Intent;scheme=${u.protocol.slice(0, -1)};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`;
}
