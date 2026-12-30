/* =====================================================================
   Gagnalag Æfingabókarinnar: Firebase Auth + Firestore.
   Viðmótið (ui.js) talar aðeins við hlutinn sem createFirebaseStore skilar.

   Gagnalíkan í Firestore:
     users/{uid}                      { householdId, settings, about }  about: fæðingardagur, kyn, hæð, markmið (einkamál)
     users/{uid}/goals/{id}           markmið og áhersla (_focus); vinir og maki sjá aðeins þau sem eru shared
     feedback/{id}                   ábendingar, hugmyndir og villur frá notendum (aðeins stjórnandi les)
     metrics/{totals|custom|cohorts|day-YYYY-MM-DD|week-YYYY-Www}  nafnlausar samtölur fyrir stjórnborðið (/admin)
     users/{uid}/measurements/{id}    mælingar: þyngd, fituprósenta, ummál o.fl. (aðeins notandinn sjálfur)
     users/{uid}/food/{id}            næring (prufa): d-ÁÁÁÁ-MM-DD (dagur), plan (áætlun) og v-… (eigin vörur), aðeins notandinn sjálfur
     foods/{strikamerki}              vara af umbúðum sem nýtist öllum, án upplýsinga um hver skráði hana
     prufa/{netfang}                  aðgangar sem fá að prófa næringuna (aðeins skrifað í Firebase-stjórnborðinu)
     households/{hid}                 { owner, members: [uid, uid], profiles: { uid: { name } }, createdAt }
     households/{hid}/sessions/{id}   ein æfing (lyftingar, hlaup, sund …)
     households/{hid}/exercises/{id}  æfingar sem þið búið til sjálf
     people/{uid}                     { name, code, photo }  nafn, vinakóði og prófílmynd (256 px JPEG)
     codes/{CODE}                     { uid }         fletting á vinakóða
     emails/{netfang}                 { uid }         fletting á netfangi (aðeins nákvæm, ekki listi)
     users/{uid}/shared/{id}/comments/{c}  athugasemdir vina og maka við æfingu
     users/{uid}/inbox/{id}           tilkynningar, t.d. ný athugasemd
     users/{uid}/shared/{id}          yfirlit æfingar sem vinir sjá (með smáatriðum ef notandi velur „Allt“)
     requests/{til}_{frá}             vinabeiðni
     friendships/{a}_{b}              vinátta, uid í stafrófsröð
     challenges/{id}                  áskorun: { title, metric, target, start, end, owner, members, names, progress }
   ===================================================================== */
import { firebaseConfig } from './firebase-config.js';

const V = '10.12.2'; // Fest útgáfa af Firebase JS SDK
const CDN = `https://www.gstatic.com/firebasejs/${V}`;

/* Útskráning hreinsar tækið: Firestore geymir afrit af öllum æfingum, mælingum og markmiðum í vafranum (svo appið virki án nets) og það
   lá þar áfram eftir útskráningu, læsilegt þeim sem notar tölvuna eða símann næst. Afritinu er aðeins hægt að eyða áður en gagnagrunnurinn
   fer í gang, svo útskráning setur þetta merki, endurræsir síðuna og `wipeLocal` eyðir afritinu í ræsingunni. */
const WIPE = 'aefingabokin.wipe';
const flag = { get(){ try { return localStorage.getItem(WIPE); } catch(e){ return null; } }, set(on){ try { on ? localStorage.setItem(WIPE, '1') : localStorage.removeItem(WIPE); } catch(e){} } };
const within = (p, ms) => Promise.race([Promise.resolve(p).then(() => true, () => false), new Promise(r => setTimeout(r, ms, false))]);

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function makeCode(){
  const r = new Uint32Array(6); crypto.getRandomValues(r);
  return Array.from(r, n => CODE_CHARS[n % CODE_CHARS.length]).join('');
}

export const isConfigured = !!(firebaseConfig && firebaseConfig.apiKey && !String(firebaseConfig.apiKey).startsWith('SETTU'));

export async function createFirebaseStore(){
  if (!isConfigured) return { configured: false };

  const [{ initializeApp }, A, F] = await Promise.all([
    import(`${CDN}/firebase-app.js`),
    import(`${CDN}/firebase-auth.js`),
    import(`${CDN}/firebase-firestore.js`)
  ]);

  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  auth.languageCode = 'is';   // tölvupóstar frá Firebase á íslensku þar sem það er í boði
  let db;
  try {
    // Gögnin geymast líka í símanum svo appið virki án netsambands í ræktinni
    db = F.initializeFirestore(app, {
      localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }),
      ignoreUndefinedProperties: true
    });
  } catch (e) {
    db = F.initializeFirestore(app, { ignoreUndefinedProperties: true });
  }
  if (flag.get()){
    await within(auth.authStateReady(), 3000);
    /* Einhver skráður inn (t.d. í öðrum flipa): afritið er hans og ósend skráning gæti verið í því */
    if (auth.currentUser || await within(F.clearIndexedDbPersistence(db), 4000)) flag.set(false);
  }

  const hhRef = hid => F.doc(db, 'households', hid);
  const sessCol = hid => F.collection(db, 'households', hid, 'sessions');
  const exCol = hid => F.collection(db, 'households', hid, 'exercises');
  const userRef = uid => F.doc(db, 'users', uid), sub = (uid, ...p) => F.collection(db, 'users', uid, ...p);

  /* ---------- Slíta tengingu við maka og eyða aðgangi (3.17) ----------
     Allt hér les beint af netþjóninum (afritið í símanum getur verið gamalt) og bíður eftir staðfestingu á hverju skrefi, því næsta skref eyðir
     því sem það fyrra flutti. Án nets stöðvast það með villu í stað þess að bíða endalaust. Öll skrefin má endurtaka ef þau stöðvast í miðju kafi. */
  const must = (p, ms = 30000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error('timeout'), { code: 'timeout' })), ms))]);
  const rows = async q => (await must(F.getDocsFromServer(q))).docs;
  const row = async ref => { const d = await must(F.getDocFromServer(ref)); return d.exists() ? d.data() : null; };
  async function inBatches(items, put){
    for (let i = 0; i < items.length; i += 400){ const b = F.writeBatch(db); items.slice(i, i + 400).forEach(x => put(b, x)); await must(b.commit()); }
  }
  const wipeDocs = docs => inBatches(docs, (b, d) => b.delete(d.ref));
  async function eachOf(list, n, fn){ const q = list.slice(); await Promise.all([...Array(n)].map(async () => { while (q.length) await fn(q.shift()); })); }
  const denied = e => /permission-denied|not-found/.test((e && e.code) || '');
  const ownIn = (hid, uid) => rows(F.query(sessCol(hid), F.where('profileId', '==', uid)));

  /* Seinni hlutinn: eigin æfingar úr gamla heimilinu og svo út úr því. `users/{uid}.leaving` stendur þar til þessu er lokið, svo ræsing appsins klárar
     þetta ef netið datt út. Æfing sem barst í gamla heimilið á meðan (t.d. úr öðru tæki) er færð yfir en ekki hent. */
  async function finishLeaving(uid, from, to){
    const mine = await ownIn(from, uid);
    if (mine.length){
      const there = new Set((await ownIn(to, uid)).map(d => d.id));
      await inBatches(mine.filter(d => !there.has(d.id)), (b, d) => b.set(F.doc(sessCol(to), d.id), d.data()));
    }
    /* Síðustu 450 fara í sama skrifi og útgangan. Annað tæki notandans sem er opið á gamla heimilinu sér þá aldrei æfingarnar hverfa, aðeins að
       aðgangurinn er farinn; annars héldi það að þeim hefði verið eytt og eyddi yfirlitum vina ásamt hrósum. `gone` segir því það sama ef þær eru fleiri. */
    const first = mine.slice(450);
    if (first.length){ await must(F.updateDoc(hhRef(from), { [`profiles.${uid}.gone`]: true })); await wipeDocs(first); }
    await leave(uid, from, b => { mine.slice(0, 450).forEach(d => b.delete(d.ref)); b.set(userRef(uid), { leaving: F.deleteField() }, { merge: true }); });
  }
  /* Heimilið læsist (`locked`): sá sem fer þekkir auðkenni þess og gæti annars gengið aftur inn. Sjá `leaves` og `joins` í firestore.rules. */
  async function leave(uid, hid, also){
    const h = await row(hhRef(hid)), b = F.writeBatch(db), rest = ((h && h.members) || []).filter(x => x !== uid);
    if (rest.length) b.update(hhRef(hid), { members: rest, owner: rest[0], [`profiles.${uid}`]: F.deleteField(), locked: true, invite: F.deleteField(), joinKey: F.deleteField() });
    also(b, rest.length > 0); await must(b.commit());
  }

  return {
    configured: true,

    onAuthChange(cb){ let had = false;
      return A.onAuthStateChanged(auth, u => {
        if (!u && had) return location.reload();   /* skráð út hér eða í öðrum flipa: gagnagrunnurinn þarf að ræsast upp á nýtt og tækið hreinsast þá um leið */
        had = !!u; if (u) flag.set(false);
        cb(u ? { uid: u.uid, name: u.displayName || '', email: u.email || '',
          emailVerified: !!u.emailVerified, provider: ((u.providerData || [])[0] || {}).providerId || 'password' } : null); }); },
    /* Staðfesting netfangs (aðeins fyrir aðgang með netfangi og lykilorði) */
    resendVerification(){ return auth.currentUser ? A.sendEmailVerification(auth.currentUser) : Promise.resolve(); },
    async refreshUser(){ if (!auth.currentUser) return false; await auth.currentUser.reload(); const ok = !!auth.currentUser.emailVerified;
      if (ok) await auth.currentUser.getIdToken(true).catch(() => {});   /* öryggisreglurnar sjá staðfestinguna strax */
      return ok; },
    /* Google: sprettigluggi, en framsending ef vafrinn lokar á glugga (t.d. í sumum símum) */
    async signIn(){
      const p = new A.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
      try { await A.signInWithPopup(auth, p); }
      catch (e){ if (e && /popup-blocked|operation-not-supported/.test(e.code || '')) return A.signInWithRedirect(auth, p); throw e; }
    },
    /* Netfang og lykilorð */
    async signUpEmail(name, email, password){
      const cred = await A.createUserWithEmailAndPassword(auth, email, password);
      if (name) await A.updateProfile(cred.user, { displayName: name });
      A.sendEmailVerification(cred.user).catch(() => {});
    },
    signInEmail(email, password){ return A.signInWithEmailAndPassword(auth, email, password); },
    resetPassword(email){ return A.sendPasswordResetEmail(auth, email); },
    /* Er allt sem var skráð komið á netþjóninn? (false ef netið vantar: þá er það aðeins til í þessu tæki) */
    allSent(){ return within(F.waitForPendingWrites(db), 3000); },
    /* Eyðing aðgangs krefst nýrrar staðfestingar: lykilorð eða Google-gluggi. Verður að vera fyrsta kallið eftir smellinn, annars lokar vafrinn á gluggann. */
    async reauth(password){
      const u = auth.currentUser;
      if (((u.providerData || [])[0] || {}).providerId === 'password') return void await must(A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, password || '')));
      const p = new A.GoogleAuthProvider(); p.setCustomParameters({ login_hint: u.email || '' });
      try { await A.reauthenticateWithPopup(u, p); }
      catch (e){ if (!(/popup-blocked|operation-not-supported/.test(e.code || '') && Date.now() - new Date(u.metadata.lastSignInTime) < 240000)) throw e; }   /* nýkomin inn: Firebase tekur það gilt */
    },
    async signOut(){ flag.set(true); try { await A.signOut(auth); } catch(e){ flag.set(false); throw e; } },

    async loadMembership(uid){
      const snap = await F.getDoc(F.doc(db, 'users', uid)), u = snap.exists() ? snap.data() : {}, hid = u.householdId || null;
      if (u.leaving && hid && u.leaving !== hid) finishLeaving(uid, u.leaving, hid).catch(e => console.warn('leaving', e));
      return hid;
    },

    /* Slíta tengingu við maka: eigin æfingar (og eigin æfingaheiti, sem bæði eiga) flytjast í nýtt heimili. Makinn heldur sínu í því gamla. */
    async leaveHousehold(uid, from){
      const u = await row(userRef(uid)), h = await row(hhRef(from));
      if (!u || u.householdId !== from || !h || (h.members || []).length < 2) return u && u.householdId;
      const to = u.moving || F.doc(F.collection(db, 'households')).id;   /* `moving`: fyrri tilraun sem stöðvaðist */
      if (!u.moving){
        const b = F.writeBatch(db);
        b.set(hhRef(to), { owner: uid, members: [uid], profiles: { [uid]: (h.profiles || {})[uid] || { name: '' } }, split: true, createdAt: F.serverTimestamp() });   /* split: forsíðan hvetur ekki til að bjóða maka */
        b.set(userRef(uid), { moving: to }, { merge: true }); await must(b.commit());
      }
      const [mine, ex, old] = await Promise.all([ownIn(from, uid), rows(exCol(from)), u.moving ? rows(sessCol(to)) : []]), ids = new Set(mine.map(d => d.id));
      await wipeDocs(old.filter(d => !ids.has(d.id)));
      await inBatches([...mine.map(d => [sessCol(to), d]), ...ex.map(d => [exCol(to), d])], (b, [col, d]) => b.set(F.doc(col, d.id), d.data()));
      const n = (await must(F.getCountFromServer(sessCol(to)))).data().count;
      if (n !== mine.length) throw Object.assign(new Error(`afrit ${n} af ${mine.length}`), { code: 'copy-mismatch' });   /* engu er eytt nema allt sé komið yfir */
      await must(F.setDoc(userRef(uid), { householdId: to, moving: F.deleteField(), leaving: from }, { merge: true }));
      await finishLeaving(uid, from, to).catch(e => console.warn('leaving', e));   /* æfingarnar eru komnar yfir; næsta ræsing klárar restina */
      return to;
    },
    /* Boðskóði í læst heimili (sá sem varð eftir býður nýjum maka) */
    setInvite(hid, key){ return F.updateDoc(hhRef(hid), { invite: key }); },
    newKey(){ return makeCode() + makeCode() + makeCode() + makeCode(); },

    /* Eyða aðgangi. Kallað á eftir `reauth`. Fyrst það sem notandinn á hjá öðrum (á meðan tengslin leyfa lestur), svo hans eigið, síðast aðgangurinn. */
    async deleteAccount(uid, step = () => {}){
      const u = (await row(userRef(uid))) || {}, hid = u.householdId || null;
      if (u.leaving && hid && u.leaving !== hid) await finishLeaving(uid, u.leaving, hid);
      if (u.moving){ await wipeDocs(await rows(sessCol(u.moving))); await wipeDocs(await rows(exCol(u.moving))); await must(F.deleteDoc(hhRef(u.moving))); await must(F.setDoc(userRef(uid), { moving: F.deleteField() }, { merge: true })); }
      const h = hid ? await row(hhRef(hid)) : null, others = ((h && h.members) || []).filter(x => x !== uid);
      const pals = await rows(F.query(F.collection(db, 'friendships'), F.where('members', 'array-contains', uid)));
      step('others');
      for (const p of new Set([...others, ...pals.flatMap(d => d.data().members).filter(x => x !== uid)])) try {
        const [acts, goals] = await Promise.all([rows(sub(p, 'shared')), rows(F.query(sub(p, 'goals'), F.where('shared', '==', true)))]);
        for (const d of [...acts, ...goals]) if ((d.data().kudos || {})[uid]) await must(F.updateDoc(d.ref, { [`kudos.${uid}`]: F.deleteField() }));
        await eachOf(acts, 12, async a => { for (const c of await rows(F.query(F.collection(a.ref, 'comments'), F.where('from', '==', uid)))){
          /* Tilkynningin á undan: hún finnst aðeins út frá athugasemdinni, svo hún yrði annars eftir ef þetta stöðvast á milli. Hún gæti líka verið farin. */
          await must(F.deleteDoc(F.doc(sub(p, 'inbox'), c.id))).catch(e => { if (!denied(e)) throw e; }); await must(F.deleteDoc(c.ref)); } });
      } catch (e){ if (!denied(e)) throw e; console.warn('others', p, e); }   /* einn sem hefur lokað á lestur stöðvar ekki eyðinguna */
      for (const c of await rows(F.query(F.collection(db, 'challenges'), F.where('members', 'array-contains', uid)))){
        const d = c.data(); await must(d.owner === uid ? F.deleteDoc(c.ref) : F.updateDoc(c.ref, { members: F.arrayRemove(uid), [`progress.${uid}`]: F.deleteField(), [`names.${uid}`]: F.deleteField() }));
      }
      const req = F.collection(db, 'requests');
      await wipeDocs([...await rows(F.query(req, F.where('to', '==', uid))), ...await rows(F.query(req, F.where('from', '==', uid))), ...pals]);
      await wipeDocs(await rows(F.query(F.collection(db, 'feedback'), F.where('uid', '==', uid))));
      step('own');
      const acts = await rows(sub(uid, 'shared'));
      await eachOf(acts, 12, async a => wipeDocs(await rows(F.collection(a.ref, 'comments'))));
      /* Æfingarnar á undan yfirlitunum: annað opið tæki notandans býr yfirlitin til aftur á meðan æfingarnar eru til */
      if (h){ await wipeDocs(others.length ? await ownIn(hid, uid) : await rows(sessCol(hid))); if (!others.length) await wipeDocs(await rows(exCol(hid))); }
      await wipeDocs(acts); for (const k of ['shared', 'goals', 'measurements', 'inbox']) await wipeDocs(await rows(sub(uid, k)));
      await wipeDocs(await rows(sub(uid, 'food')).catch(e => { if (denied(e)) return []; throw e; }));   /* næringin: reglurnar fyrir hana gætu vantað */
      /* Síðasta skrifið: allt eða ekkert */
      const me = await row(F.doc(db, 'people', uid)), mail = auth.currentUser.email ? F.doc(db, 'emails', auth.currentUser.email.toLowerCase()) : null, code = me && me.code ? F.doc(db, 'codes', me.code) : null;
      const last = b => { b.delete(userRef(uid)); if (me) b.delete(F.doc(db, 'people', uid)); };
      if (mail && ((await row(mail)) || {}).uid === uid) await must(F.deleteDoc(mail));
      if (code && ((await row(code)) || {}).uid === uid) await must(F.deleteDoc(code));
      await wipeDocs(await rows(sub(uid, 'shared')));   /* aftur: annað opið tæki gæti hafa átt óskrifað yfirlit þegar æfingunum var eytt */
      if (h) await leave(uid, hid, (b, left) => { if (!left) b.delete(hhRef(hid)); last(b); });
      else { const b = F.writeBatch(db); last(b); await must(b.commit()); }
      step('last'); flag.set(true); try { await must(A.deleteUser(auth.currentUser)); } catch (e){ flag.set(false); throw e; }   /* onAuthChange endurræsir síðuna og hreinsar tækið */
    },

    async getSettings(uid){
      const snap = await F.getDoc(F.doc(db, 'users', uid));
      return snap.exists() ? (snap.data().settings || null) : null;
    },
    saveSettings(uid, settings){ return F.setDoc(F.doc(db, 'users', uid), { settings }, { merge: true }); },

    /* Persónuupplýsingar og mælingar: aðeins notandinn sjálfur hefur aðgang (sjá firestore.rules) */
    async getAbout(uid){
      const snap = await F.getDoc(F.doc(db, 'users', uid));
      return snap.exists() ? (snap.data().about || null) : null;
    },
    saveAbout(uid, about){ return F.setDoc(F.doc(db, 'users', uid), { about }, { merge: true }); },
    /* ---------- Næring (prufa, sjá naering-ui.js) ----------
       Aðeins fyrir aðganga sem stjórnandi hleypir inn: skjalið prufa/{netfang} er búið til í Firebase-stjórnborðinu og enginn getur skrifað það úr appinu.
       true/false, eða null ef ekki náðist í svarið (netlaust). */
    async foodAccess(email){
      try { return (await F.getDoc(F.doc(db, 'prufa', email.toLowerCase()))).exists(); }
      catch (e){ return denied(e) ? false : null; }
    },
    /* Dagar frá `since` og svo áætlunin og eigin vörur. cb fær allt saman í einum lista. */
    subscribeFood(uid, since, cb, onError){
      const col = sub(uid, 'food'), cur = [null, null], fc = [true, true], emit = () => cur[0] && cur[1] && cb([...cur[0], ...cur[1]], fc[0] || fc[1]), map = s => s.docs.map(d => ({ ...d.data(), id: d.id }));   /* seinna gildið: true á meðan svarið er aðeins úr afritinu í tækinu */
      /* includeMetadataChanges: þegar afritið í tækinu er þegar rétt breytir svar netþjónsins engu skjali, aðeins `fromCache`. Án þessa bærist það svar aldrei og appið héldi að það væri sambandslaust.
         Annað sem breytir engu skjali (t.d. staðfesting á eigin skrifi) er látið eiga sig eins og áður. */
      const on = (i, q) => F.onSnapshot(q, { includeMetadataChanges: true }, s => { const c = !!s.metadata.fromCache; if (cur[i] && c === fc[i] && !s.docChanges().length) return; cur[i] = map(s); fc[i] = c; emit(); }, onError);
      const u1 = on(0, F.query(col, F.where('date', '>=', since))), u2 = on(1, F.query(col, F.where('kind', 'in', ['plan', 'vara'])));
      return () => { u1(); u2(); };
    },
    /* Einn dagur: hver matur er sér reitur í `items`, svo skráning úr tveimur tækjum sama dag rekst ekki á. null = fjarlægja. */
    putFoodDay(uid, date, items, more){
      const it = Object.fromEntries(Object.entries(items || {}).map(([k, v]) => [k, v === null ? F.deleteField() : v]));
      return F.setDoc(F.doc(sub(uid, 'food'), 'd-' + date), { kind: 'dagur', date, ...(items ? { items: it } : {}), ...more }, { merge: true });
    },
    putFood(uid, d){ return F.setDoc(F.doc(sub(uid, 'food'), d.id), d); },
    async wipeFood(uid){ await wipeDocs(await rows(sub(uid, 'food'))); },
    async allFood(uid){ return (await rows(sub(uid, 'food'))).map(d => ({ ...d.data(), id: d.id })); },   /* fyrir afritið: allir dagar frá upphafi, beint af netþjóni */
    /* Vörur sem notendur hafa skráð af umbúðum (foods/{strikamerki}): aðeins varan, aldrei hver skráði hana */
    async getProduct(code){ const d = await must(F.getDoc(F.doc(db, 'foods', code)), 5000); return d.exists() ? d.data() : null; },
    /* Eitt atkvæði á aðgang: `kjosa` (naering.js) ákveður hvað breytist og atkvæðið geymist hjá notandanum sjálfum, í sama skrifi. Enginn annar sér hver kaus eða skráði. */
    voteProduct(uid, code, v, kjosa){
      const a = F.doc(db, 'foods', code), b = F.doc(sub(uid, 'food'), 'm-' + code);
      return F.runTransaction(db, async t => { const [x, y] = [await t.get(a), await t.get(b)], o = kjosa(x.exists() ? x.data() : null, v, y.exists() ? y.data().v || 'x' : null);
        if (o.d){ t.set(a, o.d); if (!y.exists()) t.set(b, { kind: 'mat', v: o.r }); } return o.r; });
    },

    subscribeMeasurements(uid, cb, onError){
      return F.onSnapshot(F.collection(db, 'users', uid, 'measurements'), s => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), onError);
    },
    putMeasurement(uid, m){ return F.setDoc(F.doc(db, 'users', uid, 'measurements', m.id), m); },
    deleteMeasurement(uid, id){ return F.deleteDoc(F.doc(db, 'users', uid, 'measurements', id)); },

    async createHousehold(user, name){
      const ref = F.doc(F.collection(db, 'households'));
      await F.setDoc(ref, { owner: user.uid, members: [user.uid], profiles: { [user.uid]: { name } }, createdAt: F.serverTimestamp() });
      await F.setDoc(F.doc(db, 'users', user.uid), { householdId: ref.id, joinedAt: new Date().toISOString() }, { merge: true });
      return ref.id;
    },

    async joinHousehold(user, target, name){
      const [hid, key] = String(target).split('.');   /* `auðkenni.boðskóði` ef heimilið er læst (sjá leaveHousehold) */
      // Ekki hægt að lesa heimilið fyrr en maður er orðinn meðlimur, svo við uppfærum beint
      await F.updateDoc(hhRef(hid), { members: F.arrayUnion(user.uid), [`profiles.${user.uid}`]: { name }, ...(key ? { joinKey: key } : {}) });
      await F.setDoc(F.doc(db, 'users', user.uid), { householdId: hid, joinedAt: new Date().toISOString() }, { merge: true });
      return hid;
    },

    /* Hlustar á heimilið, æfingarnar og eigin æfingar. cb fær alltaf heildarstöðuna. */
    subscribe(hid, cb, onError){
      const cur = { household: null, sessions: null, exercises: null };
      const emit = () => cb({ ...cur });
      const fail = e => onError && onError(e);
      const u1 = F.onSnapshot(hhRef(hid), s => { cur.household = s.exists() ? s.data() : null; emit(); }, fail);
      const u2 = F.onSnapshot(sessCol(hid), s => { cur.sessions = s.docs.map(d => ({ ...d.data(), id: d.id })); emit(); }, fail);
      const u3 = F.onSnapshot(exCol(hid), s => { cur.exercises = s.docs.map(d => ({ ...d.data(), id: d.id })); emit(); }, fail);
      return () => { u1(); u2(); u3(); };
    },

    putSession(hid, s){ return F.setDoc(F.doc(sessCol(hid), s.id), s); },
    deleteSession(hid, id){ return F.deleteDoc(F.doc(sessCol(hid), id)); },
    putExercise(hid, ex){ return F.setDoc(F.doc(exCol(hid), ex.id), ex); },
    setProfileName(hid, uid, name){ return F.updateDoc(hhRef(hid), { [`profiles.${uid}.name`]: name }); },

    /* ---------- Vinir ---------- */
    async ensurePerson(user, name){
      const ref = F.doc(db, 'people', user.uid);
      // Svo vinir geti fundið þig með netfanginu (aðeins nákvæm fletting, enginn listi)
      if (user.email) F.setDoc(F.doc(db, 'emails', user.email.toLowerCase()), { uid: user.uid }).catch(() => {});
      const snap = await F.getDoc(ref);
      if (snap.exists() && snap.data().code){
        if (name && snap.data().name !== name) await F.updateDoc(ref, { name });
        return { ...snap.data(), name: name || snap.data().name };
      }
      for (let i = 0; i < 6; i++){
        const code = makeCode();
        try {
          await F.setDoc(F.doc(db, 'codes', code), { uid: user.uid });   // hafnað ef kóðinn er frátekinn
          await F.setDoc(ref, { name, code }, { merge: true });
          return { name, code };
        } catch (e){ if (i === 5) throw e; }
      }
    },
    /* Prófílmynd: smækkuð JPEG-mynd (data-URL) geymd beint á prófílnum, null fjarlægir hana */
    setPhoto(uid, dataUrl){ return F.setDoc(F.doc(db, 'people', uid), { photo: dataUrl ? dataUrl : F.deleteField() }, { merge: true }); },
    setPersonName(uid, name){ return F.setDoc(F.doc(db, 'people', uid), { name }, { merge: true }); },
    async getPerson(uid){ const s = await F.getDoc(F.doc(db, 'people', uid)); return s.exists() ? s.data() : null; },
    async lookupEmail(email){ const s = await F.getDoc(F.doc(db, 'emails', email.toLowerCase())); return s.exists() ? s.data().uid : null; },
    async lookupCode(code){ const s = await F.getDoc(F.doc(db, 'codes', code)); return s.exists() ? s.data().uid : null; },
    sendRequest(fromUid, fromName, toUid){
      return F.setDoc(F.doc(db, 'requests', `${toUid}_${fromUid}`), { from: fromUid, to: toUid, fromName, createdAt: F.serverTimestamp() });
    },
    async respondRequest(meUid, fromUid, accept){
      /* Saman í einu skrifi: áður gat beiðnin orðið eftir ef appinu var lokað án nets á milli skrefanna */
      const w = F.writeBatch(db);
      if (accept){
        const [a, b] = [meUid, fromUid].sort();
        w.set(F.doc(db, 'friendships', `${a}_${b}`), { members: [a, b], since: F.serverTimestamp() });
      }
      w.delete(F.doc(db, 'requests', `${meUid}_${fromUid}`));
      await w.commit();
    },
    cancelRequest(fromUid, toUid){ return F.deleteDoc(F.doc(db, 'requests', `${toUid}_${fromUid}`)); },
    /* Beiðnin sem vináttan varð til úr fer líka: sá sem samþykkti hana gæti hafa skilið hana eftir viljandi og stofnað vináttuna aftur
       eftir að hann var fjarlægður, án þess að spyrja. (Reglurnar hafna því að eyða skjali sem er ekki til, það skiptir engu.) */
    removeFriend(fid){
      const me = auth.currentUser && auth.currentUser.uid, other = String(fid).split('_').find(x => x !== me);
      if (me && other) [`${other}_${me}`, `${me}_${other}`].forEach(id => F.deleteDoc(F.doc(db, 'requests', id)).catch(() => {}));
      return F.deleteDoc(F.doc(db, 'friendships', fid));
    },
    subscribeSocial(uid, cb, onError){
      const cur = { incoming: null, outgoing: null, friendships: null };
      const emit = () => cb({ ...cur });
      const map = s => s.docs.map(d => ({ ...d.data(), id: d.id }));
      const u1 = F.onSnapshot(F.query(F.collection(db, 'requests'), F.where('to', '==', uid)), s => { cur.incoming = map(s); emit(); }, onError);
      const u2 = F.onSnapshot(F.query(F.collection(db, 'requests'), F.where('from', '==', uid)), s => { cur.outgoing = map(s); emit(); }, onError);
      const u3 = F.onSnapshot(F.query(F.collection(db, 'friendships'), F.where('members', 'array-contains', uid)), s => { cur.friendships = map(s); emit(); }, onError);
      return () => { u1(); u2(); u3(); };
    },
    subscribeShared(uid, sinceDate, cb, onError){
      const col = F.collection(db, 'users', uid, 'shared');
      const q = sinceDate ? F.query(col, F.where('date', '>=', sinceDate)) : col;
      return F.onSnapshot(q, s => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), onError);
    },
    /* Aldrei `kudos: {}` hér: tómt kort í merge-skrifi kemur í stað reitsins og þurrkaði út hrós sem var komið
       (t.d. þegar eldri æfingu maka var breytt). Lesendur nota `kudos || {}` og reglurnar `get('kudos', {})`. */
    putShared(uid, data){
      return F.setDoc(F.doc(db, 'users', uid, 'shared', data.id), data, { merge: true });
    },
    deleteShared(uid, id){ return F.deleteDoc(F.doc(db, 'users', uid, 'shared', id)); },
    setKudos(ownerUid, sid, fromUid, name){
      return F.updateDoc(F.doc(db, 'users', ownerUid, 'shared', sid), { [`kudos.${fromUid}`]: name ? name : F.deleteField() });
    },
    setSharing(hid, uid, vis, shareFrom){ return F.updateDoc(hhRef(hid), { [`profiles.${uid}.visibility`]: vis, [`profiles.${uid}.shareFrom`]: shareFrom || null }); },
    setVisibility(hid, uid, vis){ return F.updateDoc(hhRef(hid), { [`profiles.${uid}.visibility`]: vis }); },

    /* ---------- Markmið ---------- */
    // Eigin markmið: öll. Annarra: aðeins þau sem eru merkt shared (reglurnar krefjast þess í fyrirspurninni)
    subscribeGoals(uid, own, cb, onError){
      const col = F.collection(db, 'users', uid, 'goals');
      return F.onSnapshot(own ? col : F.query(col, F.where('shared', '==', true)), s => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), onError);
    },
    putGoal(uid, g, merge){ return F.setDoc(F.doc(db, 'users', uid, 'goals', g.id), g, { merge: !!merge }); },
    deleteGoal(uid, gid){ return F.deleteDoc(F.doc(db, 'users', uid, 'goals', gid)); },
    setGoalKudos(ownerUid, gid, fromUid, name){
      return F.updateDoc(F.doc(db, 'users', ownerUid, 'goals', gid), { [`kudos.${fromUid}`]: name ? name : F.deleteField() });
    },

    /* ---------- Nafnlaus notkunartölfræði ----------
       Aðeins samtölur (tölur án nafna eða auðkenna) í metrics/. Aðeins stjórnandi getur lesið þær. */
    bump(docId, counts){
      const inc = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? F.increment(v) : inc(v)]));
      return F.setDoc(F.doc(db, 'metrics', docId), inc(counts), { merge: true });
    },
    async getUserMeta(uid){ const s = await F.getDoc(F.doc(db, 'users', uid)); return s.exists() ? { joinedAt: s.data().joinedAt || null } : {}; },

    /* ---------- Athugasemdir og tilkynningar ---------- */
    subscribeComments(owner, sid, cb, onError){
      const q = F.query(F.collection(db, 'users', owner, 'shared', sid, 'comments'), F.orderBy('at'));
      return F.onSnapshot(q, s => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), onError);
    },
    async addComment(owner, sid, c, note){
      const w = F.writeBatch(db);
      w.set(F.doc(db, 'users', owner, 'shared', sid, 'comments', c.id), c);
      if (note) w.set(F.doc(db, 'users', owner, 'inbox', c.id), note);
      await w.commit();
    },
    async deleteComment(owner, sid, cid, fromMe){
      await F.deleteDoc(F.doc(db, 'users', owner, 'shared', sid, 'comments', cid));
      if (fromMe) F.deleteDoc(F.doc(db, 'users', owner, 'inbox', cid)).catch(() => {});
    },
    subscribeInbox(uid, cb, onError){
      const q = F.query(F.collection(db, 'users', uid, 'inbox'), F.orderBy('at', 'desc'), F.limit(30));
      return F.onSnapshot(q, s => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), onError);
    },
    async markRead(uid, ids){
      const b = F.writeBatch(db); ids.forEach(id => b.update(F.doc(db, 'users', uid, 'inbox', id), { read: true })); await b.commit();
    },

    /* Ábendingar og villutilkynningar: aðeins stjórnandi les þær */
    sendFeedback(fb){ return F.setDoc(F.doc(F.collection(db, 'feedback')), { ...fb, at: new Date().toISOString(), status: 'new' }); },

    /* ---------- Áskoranir ---------- */
    subscribeChallenges(uid, cb, onError){
      return F.onSnapshot(F.query(F.collection(db, 'challenges'), F.where('members', 'array-contains', uid)),
        s => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), onError);
    },
    createChallenge(c){ const ref = F.doc(F.collection(db, 'challenges')); return F.setDoc(ref, { ...c, progress: {}, createdAt: F.serverTimestamp() }).then(() => ref.id); },
    setProgress(cid, uid, value){ return F.updateDoc(F.doc(db, 'challenges', cid), { [`progress.${uid}`]: value }); },
    leaveChallenge(cid, uid){ return F.updateDoc(F.doc(db, 'challenges', cid), { members: F.arrayRemove(uid), [`progress.${uid}`]: F.deleteField(), [`names.${uid}`]: F.deleteField() }); },
    deleteChallenge(cid){ return F.deleteDoc(F.doc(db, 'challenges', cid)); },

    /* Innlestur úr afriti (JSON úr fyrri útgáfu), í skömmtum */
    async importAll(hid, sessions, exercises){
      const items = [
        ...sessions.map(s => [F.doc(sessCol(hid), s.id), s]),
        ...exercises.map(e => [F.doc(exCol(hid), e.id), e])
      ];
      for (let i = 0; i < items.length; i += 400){
        const b = F.writeBatch(db);
        items.slice(i, i + 400).forEach(([ref, data]) => b.set(ref, data));
        await b.commit();
      }
    }
  };
}
