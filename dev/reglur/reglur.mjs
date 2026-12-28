/* Hvað reglurnar leyfa og banna. a og b eru makar í H1, c er einn í H9, d er ókunnugur, f er vinur a. */
import { start, seed, clear, tally } from './grunnur.mjs';
const V = await start(), { ok, end } = tally();
const base = { 'households/H1': { owner: 'a', members: ['a', 'b'], profiles: { a: { name: 'A' }, b: { name: 'B' } } }, 'households/HA': { owner: 'a', members: ['a'], profiles: { a: { name: 'A' } } }, 'households/H9': { owner: 'c', members: ['c'], profiles: { c: { name: 'C' } } },
  'users/a': { householdId: 'H1' }, 'users/b': { householdId: 'H1' }, 'users/c': { householdId: 'H9' }, 'users/f': { householdId: null }, 'households/H1/sessions/s1': { profileId: 'a' }, 'households/H1/sessions/s2': { profileId: 'b' }, 'users/a/shared/s1': { date: '2026-12-01' }, 'users/b/shared/s2': { date: '2026-12-01' },
  'people/a': { name: 'A', code: 'AAAAAA' }, 'people/b': { name: 'B', code: 'BBBBBB' }, 'codes/AAAAAA': { uid: 'a' }, 'codes/BBBBBB': { uid: 'b' }, 'emails/a@daemi.is': { uid: 'a' }, 'friendships/a_f': { members: ['a', 'f'] },
  'feedback/f1': { type: 'bug', text: 'x', uid: 'a' }, 'feedback/f2': { type: 'bug', text: 'nafnlaust' }, 'challenges/k1': { owner: 'f', members: ['f', 'a', 'b'], names: { a: 'A', b: 'B', f: 'F' }, progress: { a: 5, b: 7, f: 9 }, title: 'T' } };
const reset = async (x = {}) => { await clear(); await seed({ ...base, ...x }); };
/* fn keyrir í vafra notandans með F, db, D (skjal), del (eyða reit) */
const run = async (u, fn, arg) => (await V.as(u)).evaluate(async ([src, arg]) => { const F = window.F, D = p => F.doc(window.db, ...p.split('/')), C = p => F.collection(window.db, ...p.split('/')), del = F.deleteField(), batch = () => F.writeBatch(window.db);
  try { const r = await Promise.race([(0, eval)(`(${src})`)({ F, D, C, del, batch, arg }), new Promise((_, no) => setTimeout(() => no({ code: 'timeout' }), 8000))]); return { ok: true, r: typeof r === 'object' || r === undefined ? null : r }; } catch (e){ return { ok: false, c: e.code || String(e) }; } }, [fn.toString(), arg]);
const yes = async (t, u, fn, arg) => { const r = await run(u, fn, arg); ok(`leyft: ${t}`, r.ok, r); return r.r; }, no = async (t, u, fn, arg) => { const r = await run(u, fn, arg); ok(`bannað: ${t}`, !r.ok && /permission-denied/.test(r.c), r); };
const out = (o = {}) => ({ members: ['b'], owner: 'b', locked: true, ...o });
const leave = ({ F, D, del, batch, arg }) => { const b = batch(), h = { ...arg.h }; Object.keys(h).forEach(k => { if (h[k] === '__del') h[k] = del; }); b.update(D('households/H1'), h); if (arg.user) b.set(D('users/a'), arg.user, { merge: true }); if (arg.gone) b.delete(D('users/a')); return b.commit(); };
const P = { 'profiles.a': '__del' }, moved = { householdId: 'HA' };

await reset();
await no('fara án þess að skipta um heimili (yrði áfram maki)', 'a', leave, { h: out(P) });
await no('fara án þess að læsa', 'a', leave, { h: { members: ['b'], owner: 'b', ...P }, user: moved });
await no('fara og vera áfram eigandi', 'a', leave, { h: { ...out(P), owner: 'a' }, user: moved });
await no('fara og skilja sinn prófíl eftir', 'a', leave, { h: out(), user: moved });
await no('fara og eyða prófíl makans', 'a', leave, { h: { ...out(P), 'profiles.b': '__del' }, user: moved });
await no('fara og skilja eftir boðskóða sem sá sem fór þekkir', 'a', leave, { h: { ...out(P), invite: 'X'.repeat(24) }, user: moved });
await no('henda makanum út', 'a', leave, { h: { members: ['a'], owner: 'a', locked: true, 'profiles.b': '__del' }, user: moved });
await no('ókunnugur hendir einhverjum út', 'd', leave, { h: out(P) });
await no('eyða heimili sem tveir eru í', 'a', ({ F, D }) => F.deleteDoc(D('households/H1')));
await yes('makar sjá æfingar hvort annars fyrir slit', 'b', async ({ F, D }) => (await F.getDocFromServer(D('users/a/shared/s1'))).exists());
await yes('fara, læsa og skipta um heimili í einu skrifi', 'a', leave, { h: out(P), user: moved });
await no('sá sem fór les gamla heimilið', 'a', ({ F, D }) => F.getDocFromServer(D('households/H1')));
await no('sá sem fór les æfingar makans', 'a', ({ F, C }) => F.getDocsFromServer(C('households/H1/sessions')));
await no('sá sem fór les yfirlit makans', 'a', ({ F, D }) => F.getDocFromServer(D('users/b/shared/s2')));
await no('sá sem varð eftir les yfirlit þess sem fór', 'b', ({ F, D }) => F.getDocFromServer(D('users/a/shared/s1')));
await no('sá sem varð eftir skrifar yfirlit hjá þeim sem fór', 'b', ({ F, D }) => F.setDoc(D('users/a/shared/s1'), { date: 'x' }));
const join = ({ F, D, arg }) => F.updateDoc(D('households/' + arg.h), { members: F.arrayUnion(arg.u), [`profiles.${arg.u}`]: { name: 'N' }, ...(arg.x || {}) });
await no('sá sem fór gengur aftur inn með gamla hlekknum', 'a', join, { h: 'H1', u: 'a' });
await no('… með tómum kóða', 'a', join, { h: 'H1', u: 'a', x: { joinKey: '' } });
await no('ókunnugur gengur í læst heimili', 'd', join, { h: 'H1', u: 'd' });
await no('… og reynir að opna lásinn um leið', 'd', join, { h: 'H1', u: 'd', x: { locked: false } });
await yes('sá sem varð eftir býr til boðskóða', 'b', ({ F, D }) => F.updateDoc(D('households/H1'), { invite: 'KODI'.repeat(6) }));
await no('rangur kóði', 'a', join, { h: 'H1', u: 'a', x: { joinKey: 'RANG'.repeat(6) } });
await no('réttur kóði en breytir nafni makans', 'd', join, { h: 'H1', u: 'd', x: { joinKey: 'KODI'.repeat(6), 'profiles.b': { name: 'hæ' } } });
await yes('réttur kóði', 'd', join, { h: 'H1', u: 'd', x: { joinKey: 'KODI'.repeat(6) } });
await no('þriðji inn í fullt heimili', 'c', join, { h: 'H1', u: 'c', x: { joinKey: 'KODI'.repeat(6) } });

await reset();
await yes('eldri útgáfa: ganga í ólæst heimili', 'd', join, { h: 'H9', u: 'd' });
await reset(); await no('ganga í heimili og breyta nafni þess sem er fyrir', 'd', join, { h: 'H9', u: 'd', x: { 'profiles.c': { name: 'hæ' } } });
await no('eyða heimili annars', 'd', ({ F, D }) => F.deleteDoc(D('households/H9')));
await yes('eyða eigin heimili', 'c', ({ F, D }) => F.deleteDoc(D('households/H9')));
await yes('hætta alveg: notandi, nafn og útganga í einu skrifi', 'a', ({ F, D, del, batch }) => { const b = batch(); b.delete(D('users/a')); b.delete(D('people/a')); b.update(D('households/H1'), { members: ['b'], owner: 'b', locked: true, 'profiles.a': del }); return b.commit(); });

await reset();
await no('vísa á heimili sem maður er ekki í', 'a', ({ F, D }) => F.setDoc(D('users/a'), { householdId: 'H9' }, { merge: true }));
await no('eyða nafni annars', 'a', ({ F, D }) => F.deleteDoc(D('people/b'))); await no('of stór mynd', 'a', ({ F, D }) => F.setDoc(D('people/a'), { photo: 'data:image/png;base64,' + 'A'.repeat(210000) }, { merge: true }));
await yes('breyta og eyða eigin nafni', 'a', async ({ F, D }) => { await F.setDoc(D('people/a'), { name: 'Á' }, { merge: true }); await F.deleteDoc(D('people/a')); });
await no('eyða kóða annars', 'a', ({ F, D }) => F.deleteDoc(D('codes/BBBBBB'))); await no('breyta kóða', 'a', ({ F, D }) => F.updateDoc(D('codes/AAAAAA'), { uid: 'b' })); await yes('eyða eigin kóða', 'a', ({ F, D }) => F.deleteDoc(D('codes/AAAAAA'))); await yes('eyða eigin netfangi', 'a', ({ F, D }) => F.deleteDoc(D('emails/a@daemi.is')));
ok('eigin ábendingar: aðeins ein', (await yes('leita að eigin ábendingum', 'a', async ({ F, C }) => (await F.getDocsFromServer(F.query(C('feedback'), F.where('uid', '==', 'a')))).size)) === 1);
await no('lesa allar ábendingar', 'a', ({ F, C }) => F.getDocsFromServer(C('feedback'))); await no('leita að ábendingum annars', 'b', ({ F, C }) => F.getDocsFromServer(F.query(C('feedback'), F.where('uid', '==', 'a')))); await no('eyða nafnlausri ábendingu', 'a', ({ F, D }) => F.deleteDoc(D('feedback/f2'))); await no('breyta eigin ábendingu', 'a', ({ F, D }) => F.updateDoc(D('feedback/f1'), { text: 'y' }));
await yes('stjórnandi les allar', 'stjori', ({ F, C }) => F.getDocsFromServer(C('feedback')).then(s => s.size)); await yes('eyða eigin ábendingu', 'a', ({ F, D }) => F.deleteDoc(D('feedback/f1')));
const quit = ({ F, D, del, arg }) => { const x = { ...arg }; Object.keys(x).forEach(k => { if (x[k] === '__del') x[k] = del; }); return F.updateDoc(D('challenges/k1'), { members: F.arrayRemove('a'), ...x }); };
await no('hætta í áskorun og breyta tölu annars', 'a', quit, { 'progress.a': '__del', 'progress.b': 0 }); await no('hætta og breyta nafni annars', 'a', quit, { 'names.b': 'hæ' }); await no('hætta og breyta titli', 'a', quit, { title: 'hæ' });
await yes('hætta og taka sitt með', 'a', quit, { 'progress.a': '__del', 'names.a': '__del' }); await yes('eldri útgáfa: hætta án þess að snerta nöfn', 'b', ({ F, D, del }) => F.updateDoc(D('challenges/k1'), { members: F.arrayRemove('b'), 'progress.b': del }));
end('reglur'); await V.close(); process.exit();
