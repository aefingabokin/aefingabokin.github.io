# Æfingabókin – leiðbeiningar fyrir Claude Code

Íslenskt æfingaapp (PWA) fyrir Aron og konuna hans og vinahópa. Allt viðmót og allur texti er á íslensku.
Vefslóð: https://aefingabokin.github.io (GitHub Pages, stofnunin `aefingabokin`, gagnasafnið `aefingabokin.github.io`, grein `main`).
Forsíðan (kynningarsíðan) er í rótinni og appið sjálft í `app/` (síðan 3.14.1). Allar slóðir hér að neðan undir `js/` og `img/` eru í `app/`.

## Uppbygging
- `app/index.html` – allir stílar (CSS) og grunnskel appsins. Engin byggingarskref: hreint ES-module JavaScript.
- `js/ui.js` – allt viðmót og rökfræði (stór skrá). `js/store.js` – Firebase (Auth + Firestore). `js/settings.js` – stillingar.
- `js/coach.js` – æfingaplan/einkaþjálfari (vöðvaflokkar, plön, markmið, tvöföld framvinda).
- `js/importers.js` – innlestur úr úrum (Garmin, Strava, Apple Health, GPX/TCX). `js/pools.js` – 128 sundlaugar.
- `js/wheel.js` – þyngdarhjólið og teikningar af búnaði (3.15), án tengsla við önnur skjöl. Líka notað á forsíðunni (`wheelTour`).
- `js/manudur.js` – mánaðarspjaldið á Vikunni (3.19): reikningar og fjögur útlit.
- `js/vafri.js` – þekkir innbyggða vafra (Instagram o.fl., 3.16.4). Líka notað á forsíðunni.
- `js/keypad.js` – talnaborð appsins (3.7) og plötureikningur. `ui.js` sér um samhengið (`kpCtx`) og aðgerðirnar (`kpAct`).
- `admin/` + `app/js/admin.js`, `app/js/admin-view.js` – stjórnborð (aðeins nafnlausar samtölur í `metrics/`).
- `firestore.rules` – öryggisreglur. Í opna kóðanum stendur `NETFANG_STJORNANDA`; raunverulega netfangið er aðeins í reglunum sem eru birtar í Firebase. Aldrei setja raunverulegt netfang í gagnasafnið.
- `sw.js` – service worker, liggur í rótinni og nær yfir bæði forsíðuna og `app/`. **Hækka `CACHE` (aefingabokin-vNN) í hverri útgáfu** svo símar sæki nýjar skrár, og bæta nýjum js-skrám í `SHELL` (sem `./app/js/…`).
- `manifest.webmanifest` – í rótinni: `id` "/" (sama auðkenni og fyrir flutninginn), `start_url` "./app/", `scope` "./".

## Firebase
Verkefni `aefingabokin` (Spark, ókeypis). Firestore í eur3, innskráning með netfangi og Google. Engin Firebase Storage
(prófílmyndir eru base64 í Firestore). Cloud Functions/tilkynningar þyrftu Blaze.

## Sýnishorn og prófanir (`dev/`)
- `python3 dev/build_demo.py` býr til sjálfstætt sýnishorn með tilbúnum gögnum (`dev/demo_store.js` kemur í stað Firebase,
  `dev/demo_nav.js` er „Skoða skjái“-valmyndin). Úttak: `dev/out/aefingabokin-synishorn.html`. Ný js-eining þarf líka að
  fara inn í `build_demo.py` (eins og `keypad.js`).
- `node dev/test-*.js` / `.mjs` – jsdom-prófanir (þarf `npm i --no-save jsdom xlsx`). Þær gera ráð fyrir appinu í rótinni, svo þær eru keyrðar í
  flötu afriti: `rsync -a app/ T/ && rsync -a dev T/` og afrit af `js`, `img`, `index.html` í `T/gh/` og `T/dev/gh/`, svo `python3 dev/build_demo.py`
  (finnur sjálft `app/`). Prófanirnar eiga að enda á `errors []`; test-import, test-admin og test-fb falla vegna gagna sem vantar.

## Venjur
- Íslenska alls staðar í viðmóti, gæsalappir „ “ og bandstrik – í bilum (4–6). Engin emoji í viðmóti nema í hrósum og merkjum.
- Íþróttalitir sem CSS-breytur `--c-<íþrótt>` með ljósum og dökkum útgáfum. Glerútlit, rofar í One UI-stíl.
- Útlit vikurits: `dots` (sjálfgefið), `bars`, `tiles`, `rings`. „Litir íþrótta“ er falið í stillingum í bili.
- Allt þarf að virka í síma (412 px), á opnum Galaxy Fold (≥700 px), með valmynd vinstra megin (≥840 px) og á breiðum skjá (≥1000 px).

## Forsíða / kynningarsíða (`index.html` í rótinni)
Kynningarsíða á aefingabokin.github.io, ein sjálfstæð `index.html`, öll í dökku (síðan 26. des. 2026, val Arons úr fjórum tillögum). Litir: `--ground` #170E14,
djúpfjólublátt, vín og blágrænt í `--deep` (stór svæði) og `--night` (valdir flipar, tákn, spjöld). Engir pastellitir (ósk Arons). Fyrirsagnir í Anybody, texti í Hanken Grotesk.
Skjámyndir úr appinu og ljósmyndir (gerðar með gervigreind, Aron má nota þær) eru í `myndir/`.
Engar fullyrðingar um „besta appið“; allt sem síðan segir þarf að standast kóðann. Nafn Arons á ekki að vera á síðunni.
- Tvær hreyfingar sem skrunið stýrir, báðar í skriftunni „Hreyfingarnar tvær“ neðst: `#lod` (plötur hlaðast á stöng, talan kremst, stöngin lyftist) og `#arid`
  (WebGL-norðurljós, hver geisli er dagur í dæmi um ár, súmmað niður í eitt sett). Textarnir eru venjulegt HTML í `.ord`, eitt `div` á hvert skref (8 og 6 skref; fjöldinn er bundinn í kóðanum).
  Lykkjurnar teikna aðeins það sem er í sýn. Án WebGL hverfur `#arid`; með „minnka hreyfingu“ skiptir allt um stöðu án sveiflu. Hæðin er `100dvh` vegna vafrastikunnar í símum.
- `#lod` er til í tveimur uppsetningum, sama skilyrði í CSS og skriftunni (`STACK`): háir og mjóir skjáir hafa textann efst og töluna neðst; breiðir skjáir (fartölvur) hafa
  textann í dálki vinstra megin og stöng og tölu hægra megin. `lay(w,h)` reiknar staðina út frá breidd **og hæð**, svo talan lendir aldrei á textanum. Athuga alltaf lága skjái
  (1366×650, 1512×767, 1280×580) þegar einhverju er breytt; aðrir kaflar eiga líka að rúmast undir hausnum þar (hæðir með `vh` í `.rack`, `.gp` og `.panel .phone`).
- Plöturnar `myndir/lod/*.webp` eru teiknaðar í Blender með `dev/heimasida/plotur.py`. Deilimyndin `myndir/deila-sidu.jpg` er tekin af síðunni með `dev/heimasida/deila.mjs`.
- Skriftan efst í `<head>` sendir notendur appsins beint í `app/`: opnað af heimaskjá (standalone), einhver `aefingabokin.*`-lykill í
  localStorage (appið setur `aefingabokin.app` við hverja ræsingu), eða `?join=`/`?vinur=` (gamlir boðshlekkir). `?kynning` sýnir síðuna samt
  (hlekkurinn „Um Æfingabókina“ neðst í stillingum appsins).
- „Setja upp“ í horninu: kerfisgluggi vafrans ef hann býðst (beforeinstallprompt), annars leiðbeiningar eftir vafra. „Opna appið“ fer í `app/`.
- `heimasida/index.html` er aðeins framvísun á `../?kynning` (eldri hlekkir).
- Service workerinn skilar forsíðunni úr afriti strax (og uppfærir hana í bakgrunni), svo uppsett öpp sem opna `/` án nets komist í appið.

## Staða (útgáfa 3.19, CACHE v94)
3.19: mánaðarspjald á Vikunni og uppröðun spjalda sem sést. Þarf ekki nýjar reglur í Firebase.
- `js/manudur.js` (engin DOM-tenging): `monthData` reiknar dagana og raðirnar (röð telst í heild þótt hún nái yfir mánaðamót, og dagurinn í dag rýfur hana ekki), `monthHtml` teiknar útlitin fjögur:
  `calendar` (sjálfgefið), `pulse`, `ring`, `count` (`settings.monthStyle`). Klasarnir byrja á `mo-`, útlitið sjálft á `mos-`. Spjaldið lagar sig að eigin breidd (`@container`), ekki skjánum.
  Litur punktanna í dagatalinu er 12% dekkri í ljósu útliti (`--mo-dk`) svo talan nái 4,5:1 í öllum þemum.
- Spjöldin á Vikunni: `cardList()` er sami listi í Stillingum og í glugganum „Raða spjöldum“ (hnappur neðst á Vikunni). Engin breytingahamur lengur, handfang og rofi sjást alltaf. `setupReorder` breytir skjalinu
  ekki fyrr en sleppt er; örvatakkar virka á handfanginu. Næringin (`food`) er í röðinni en aðeins sýnd þeim sem hafa hana, og rofinn hennar er `settings.food`, aldrei `homeHidden`.
- Nýtt spjald: bæta í `HOME_CARDS` og `DEFAULTS.homeCards`; hjá eldri notendum lendir það á eftir spjaldinu sem er á undan því í sjálfgefnu röðinni (`normalize`). Á breiðum skjá ræður `SIDE` dálkinum.
- Tölfræði: `look.monthStyle_<útlit|off>` í vikuskjalinu. Próf: dev/test-manudur.mjs og dev/test-reorder.js. Drátt með fingri og mús verður að skoða í alvöru Chrome.
3.18: næringin (prufa) og Pilates. **Nýju reglurnar um `foods` og atkvæði (`m-…`) þurfa að vera komnar í Firebase til að vörugrunnurinn virki**; án þeirra virkar allt annað og varan vistast aðeins hjá notandanum. 3.17.2 á nýju reglunum: sama.
- Endurtenging: Firestore reynir áskrift sem fær villu ekki aftur. `listen()` í naering-ui.js tengist á ný (1,5 s, tvöfaldast upp í mínútu; strax við `online`, þegar appið er opnað aftur eða ýtt er á „Byrja“). Á meðan `lost` er
  svarinu úr afritinu í tækinu sleppt, annars gæti tómt afrit þurrkað áætlunina af skjánum.
- Tillögur: 46 máltíðir í `MEALS` (gogn.js) með aðalhráefni (`h`) og eldun (`ad` → `ELDUN`). Aðferð sem þarf olíu bætir henni við tölurnar (`cook`). `suggest` velur þrjár úr ólíku hráefni, síður það sem var borðað síðustu tvo daga,
  og dagurinn breytir röðinni. „Ekki sýna aftur“ fer í `fela` í áætluninni. Það sem heiti máltíðar nefnir má ekki vera 0 g (próf í test-naering).
- Skannahnappur á deginum og við leitarreitinn (`skanna`) opnar myndavélina beint; hún var áður tveimur þrepum inni og fannst ekki.
- Vörugrunnurinn: eitt atkvæði á aðgang, `kjosa` í naering.js ákveður og reglurnar krefjast þess sama (`breyting`). Leiðrétting bíður sem `alt` þar til tveir (þrír ef gömlu tölurnar voru staðfestar) hafa skráð sömu tölur. `no` = merkt röng.
  Leiðrétting á vöru úr lista appsins fer í `foods/` og gildir fram yfir listann þegar annar hefur staðfest hana. Handskráning tekur strikamerki. Sá sem eyðir næringargögnunum sínum getur greitt atkvæði aftur.
- Eyðing aðgangs hreinsar `shared` aftur rétt fyrir síðasta skrifið: annað opið tæki gat skilið eftir eitt yfirlit (sást einu sinni í `taeki.mjs` undir álagi).
- Pilates er sér íþrótt (`pilates`, `--c-pilates`). Eldri æfingar (`yoga` með `sub: 'pilates'`) verða að `pilates` í `cleanSess`. Þau sem hafa þegar valið íþróttir sjá hana undir „Fleiri íþróttir“ þar til hún er valin í Stillingum.
3.17.2: lagfæring á næringunni (prufa). „Byrja“ svaraði „Næ ekki sambandi við gögnin þín“ hjá þeim sem höfðu opnað appið áður og áttu enga áætlun: afritið í tækinu svaraði fyrst og svar netþjónsins
breytti engu skjali, svo það barst aldrei (`subscribeFood` hlustar nú með `includeMetadataChanges` og sleppir því sem breytir hvorki skjali né `fromCache`). Hermirinn og ný vafralota sýna þetta ekki nema appið
sé opnað tvisvar; prófið `uppsetning` í naering-app.mjs gerir það nú. **Lestur sem bíður eftir svari netþjóns (`fromCache === false`) þarf alltaf `includeMetadataChanges`.**
3.17.1: næring í prufu (sjá kaflann „Næring (prufa)“ neðar). Aðrir notendur sjá enga breytingu og sækja ekkert af næringarskránum. Reglurnar fyrir hana (`prufa`, `users/{uid}/food`, `foods`) fóru í Firebase 28. des. 2026,
á undan appinu; tvö netföng eru í `prufa`. Ný útgáfa af næringunni þarf nýtt `CACHE` eins og annað, því service workerinn geymir næringarskrárnar eftir fyrstu notkun.
3.17 (CACHE v90, í loftinu 28. des. 2026): slíta tengingu við maka og eyða aðgangi (Stillingar). **Nýju reglurnar þurfa að vera komnar í Firebase áður en appið er birt**: það skrifar reiti sem eldri reglur hafna. Eldri útgáfa virkar á nýju reglunum.
- Slit (`leaveHousehold` í store.js): sá sem slítur flytur eigin æfingar og öll æfingaheiti í nýtt heimili, hinn heldur því gamla. Röðin: nýtt heimili (`users/{uid}.moving`) → afrit → talning á netþjóni →
  `householdId` skipt og `leaving` sett → eigin æfingum eytt úr gamla og útganga í sama skrifi. Engu er eytt fyrr en talningin stemmir. `loadMembership` klárar `leaving` við næstu ræsingu.
- Heimili sem einhver fór úr er `locked`: auðkennið (gamli boðshlekkurinn) dugar ekki lengur, þá þarf `invite`-kóða sem sá sem varð eftir býr til (`?join=auðkenni.kóði`, skrifað sem `joinKey`). `split` á nýja heimilinu
  og `locked` á því gamla fela spjaldið „Bjóddu maka“ á forsíðunni. Ekki er hægt að tengjast aftur sem makar: aðgangur sem á heimili getur ekki gengið í annað.
- Önnur opin tæki notandans færast sjálf (`rejoin`, við `permission-denied` eða `profiles.{uid}.gone`). **Tómur æfingalisti má aldrei ná í `syncShared`**, þá eyðast yfirlit og hrós vina; þess vegna hreinsar `detachAll` biðtímann.
- Eyðing (`deleteAccount`, á eftir `reauth`): fyrst hrós, athugasemdir og áskoranir hjá maka og vinum, svo eigin gögn (æfingar á undan yfirlitum), síðast notandaskjal og heimili í einu skrifi og loks aðgangurinn sjálfur.
  Má endurtaka hvar sem það stöðvast (`gate` = 'delfail'). Hrós og athugasemdir hjá þeim sem eru ekki lengur vinir eða maki standa eftir: reglurnar leyfa ekki lestur þar. **Nýtt safn eða reitur með uid eða nafni þarf að fara í `deleteAccount`.**
- Reglurnar herða líka: sá sem gengur í heimili eða hættir í áskorun breytir aðeins sínum reitum. Próf: dev/test-haetta.mjs (viðmót) og `dev/reglur/` (reglurnar og store.js í hermi, sjá LESTU.md þar).
- Táknin í „Hjálp og ábendingar“ voru teygð (150 px) af `.srow>span`; lagað. Prófanir: 45 af 50, sömu fimm þekktar.
3.16.5: öryggisyfirferð. Próf: dev/test-oryggi.mjs (49 próf í allt, 44 standast, sömu fimm þekktar falla).
- Gögn að utan (maki, vinir, afrit) eru hreinsuð um leið og þau berast: `cleanActs`/`cleanSess`, `cleanExs`, `cleanGoals`, `cleanNotes`, `cleanPerson` í ui.js. Reglurnar í Firebase sjá hver skrifar, ekki
  hvað stendur í reitunum. **Nýr reitur á æfingu sem fer í HTML þarf að fara í `ACT_NUM`/`ACT_STR` eða fá sína hreinsun**, og texti fer alltaf um `esc`. Áður komst HTML inn um `par` og `score` í golfi.
- Öryggisstefna (CSP) í `<meta>` efst í `app/index.html` og `admin/index.html`: aðeins kóði af eigin síðu, Firebase, Google-innskráningu og Excel-hlutanum keyrir. **Ný ytri slóð þarf að fara í stefnuna.**
  Skriftan neðst í `app/index.html` er leyfð með sha256-gildi: ef henni er breytt fellur prófið og skrifar rétta gildið. Enginn `onclick` í HTML. Sýnishornið er án stefnunnar (build_demo.py).
- Útskráning eyðir afriti gagnanna úr vafranum (`WIPE` í store.js) og drögum, og varar við ef eitthvað hefur ekki náð að sendast (`allSent`). Áður lágu allar æfingar og mælingar eftir í tækinu.
- Vinabeiðni sem er orðin að vináttu er eytt, annars gat sá sem var fjarlægður stofnað vináttuna aftur óspurður. Excel-hlutinn er með heilleikapróf (`SRI`). Texti í CSV verður ekki að formúlu.
- Slit við maka og eyðing aðgangs komu í 3.17. Eftir standa stærðarmörk í reglunum á hrós, nöfn og ábendingar.
3.16.4: innbyggðir vafrar í öðrum öppum (Instagram, Facebook, Messenger, Threads, TikTok, Snapchat, LinkedIn og óþekkt „webview“). Þar lokar Google á innskráningu og ekki er hægt að
setja appið á heimaskjá. Þetta á við um þá sem smella á auglýsingu og um vina- og makaboð sem eru opnuð í Messenger.
- `js/vafri.js`: `inApp()` (null í venjulegum vafra og í uppsettu appi) og `outsideUrl()` (`x-safari-https:` í iPhone, `intent:` í Android). Engin örugg leið er til að opna vafrann sjálfkrafa,
  svo leiðbeiningarnar (`openOutside`) opnast alltaf um leið og ýtt er á hlekkinn. Boðskóðinn í slóðinni fylgir með.
- Innskráning: `outCard` kemur í stað Google-hnappsins, netfang virkar áfram. „Setja upp á heimaskjá“ sýnir leiðbeiningarnar í stað skrefanna. Forsíðan gerir það sama í „Setja upp“ (`outside`).
- Lagað á forsíðunni: „Setja upp núna“ sást alltaf, líka í iPhone þar sem hnappurinn gerir ekkert (`.btn` yfirskrifaði `hidden`). Próf: dev/test-vafri.mjs. Prófanir: 43 af 48, sömu fimm þekktar.
3.16.3: forsíðan löguð fyrir fartölvuskjái (sjá „Forsíða“ að ofan) og allur texti hennar yfirfarinn með humanizer. Í appinu breyttist aðeins hjólið: „0“ og „20“ runnu saman
á kvarðanum þegar stöngin var tóm (`crowd` í `drawDial`), nú er aðeins önnur talan skrifuð.
3.16.2: tölfræði um útlit og deilingar, og spurning um þyngdarhjólið. Allt nafnlausar samtölur, háð rofanum „Nafnlaus notkunartölfræði“. Þarf ekki nýjar reglur í Firebase.
- `look` í `metrics/week-…`: þema, birta og vikurit hjá hverjum sem opnar appið, einu sinni í viku (`activePing`). `appearance` í `totals` (val frá upphafi) er til vara á stjórnborðinu.
- `shares` og `arrivals` í `metrics/day-…` (`trackShare`, `trackArrival`): vinahlekkur, boð til maka, mynd af viku/ári; og hverjir koma inn um hlekk. Hætt við deilingu telst ekki.
- `POLL` í ui.js: spurning um hjólið frá 9. janúar til 28. febrúar 2027, einu sinni á reikning (`settings.asked`), aðeins hjá þeim sem hafa snúið hjólinu síðustu 14 daga
  á því tæki (`whUsed`, localStorage). Aldrei í miðri skráningu. Svör í `totals.poll`, textinn fer nafnlaus með ábendingunum. Ný spurning: nýtt `id`. Próf: dev/test-tolfraedi.mjs.
- Stjórnborð: `.abars .av` erfði hvítan lit af prófílmyndunum (`.av`), svo tölurnar sáust ekki í ljósu útliti. Lagað. Prófanir: 42 af 47, sömu fimm þekktar og í 3.16.1.
3.16.1: villuleit á öllu appinu (þrír sjálfstæðir yfirlestrar, handahófskennd notkun í Chrome, allir skjáir á báðum málum). Flestar villurnar eiga próf í `dev/test-villur.mjs` (villurnar í plani, hjóli og drop voru sannreyndar með sérstökum skriftum, ekki í safninu).
- Lyftingar: sett sem er opið í breytingu vistast með „Vista“ og þegar skipt er um æfingu (`commitEdit`/`leaveEdit`/`dropEdit`). Hjólið er ekki teiknað upp á nýtt á meðan því er haldið
  (`whl.moving()`). Æfingaplön skila aukaþyngd/léttingu í eigin þyngd rétt. „Síðast“ miðar við dagsetningu æfingarinnar. Lyftingar úr úri má vista án setta.
- Öryggi: lyklar úr `metrics/` fara varðir í HTML á stjórnborðinu (`sportVar`). `knownChallenges`: appið sendir framvindu aðeins í áskoranir frá þér, maka og vinum (hver sem er getur
  skráð hvern sem er í áskorun). `cleanSess` hreinsar reiti sem fara beint í HTML. „Yfirlit“ sendir ekki lengur þyngdir úr CrossFit-PB. Reglurnar: `emails` krefst staðfests netfangs.
- Áskrift að vini sem er hafnað er reynd aftur (`retrySub`). Vinabeiðni og athugasemd eru skrifaðar í einni lotu (`writeBatch`). `pushShared` tæmir teygjur/þrektæki sem voru fjarlægð.
- Áramót: `yrShown` (árið sem leið í „Árið þitt“ í janúar), `yrWeeks` (2026 snertir 53 vikur), ársmarkmið í desember eiga við næsta ár, nýr dagur teiknast þegar appið er opnað aftur.
- Innlestur: tvær líkar æfingar úr úri renna ekki saman í eina. ✕ spyr alltaf ef eitthvað er skráð (`draftHasData`). Markmið verður virkt aftur ef æfingin undir því er leiðrétt (`goalsRecheck`).
- Ræsing: „Þetta tekur lengri tíma en venjulega“ með „Reyna aftur“ ef skrár hlaðast ekki (skrifta neðst í `app/index.html`).
- Enska: um 200 textar bættust við (uppgjör ársins, deilimyndir). `i18nWas` geymir upprunalega textann svo skelin verði íslensk aftur. `translate="no"` = texti notenda, aldrei þýddur.
- Prófanir: 41 af 46. Þekkt: test-admin, test-fb og test-import (vantar gögn), test-cf (prófar eldra WOD-form, `wodEditor`, sem er ekki lengur notað) og test-share (fellur aðeins
  24.–31. des. því uppgjör ársins er þá líka opið með sínu útlitsvali).
3.16: ketilbjöllur. Nýr flokkur í `LIB` („Ketilbjöllur“, 25 æfingar; „Ketilbjöllusveifla“ fluttist úr „Alhliða“ með sama auðkenni) með `EXMETA` (`eq: 'kb'`).
- Búnaður `kb1` og `kb2` (bjalla í hvorri hendi, `KB2` í ui.js; þyngdin er á hvorri bjöllu eins og með handlóð). `drawKb` í wheel.js: keppnislitir (`KBC`), þyngdir á milli
  fá lit þeirrar léttari og dökkan hring. Bjallan vaggar þegar þyngd breytist (`tilt`) og sveiflast þegar sett er skráð (`swing`).
- Þyngdir í `KB_LIST` (coach.js): 2 kg á milli upp í 32, svo 4 kg upp í 48. `kgStepOf`/`kpInc` fara á næstu bjöllu óháð skrefinu í Stillingum; æfingaplan og drop líka.
- „Veldu æfingu“ er með flýtihnappa á flokkana (`.exjump`). `NEWS` er enn '3.15' (enginn nýr kynningargluggi). Bóndaganga er ekki með: vantar skráningu á þyngd og vegalengd/tíma saman.
- Heimasíðan sagði „Um 200 æfingar“ en þær voru 110; nú 134 („Yfir 130“). Próf: dev/test-kettlebell.mjs.
3.15.1: `platesFor` velur 20 kg plötur fram yfir 15 kg þegar fjöldi platna er sá sami (80 kg á plötutæki = 2 × 20 á hlið, ósk Arons). Tækið sjálft telst 0 kg.
3.15: þyngdarhjól við skráningu lyftinga, uppsetning nýrra notenda og „Hreint“ sem sjálfgefið þema.
- `createWheel` (wheel.js) teiknar búnaðinn á `.whg` og hjólið á `.whdial`. ui.js á HTML-ið og textana (`whHtml`, `whCfg`, `whText`, `whMount` í lok `render()`)
  og fær valið gildi í `whPick`. Lykkjan gengur aðeins á meðan eitthvað hreyfist. Gildi er aðeins sent til baka þegar notandinn hreyfir hjólið.
- Búnaður (`gearOf`): stöng (hámark 400 kg með stönginni), handlóð (80), tæki með pinna (150), plötutæki báðum megin eða á einn stað (400). Ágiskun eftir
  `EXMETA`/`PLATE2`/`PLATE1`, notandinn breytir með hnappnum í setaspjaldinu og það geymist í `settings.gearEx`. Hjólið nær hærra ef eldra sett er þyngra.
- Plöturnar koma úr `platesFor` með plötum notandans. Gylltur punktur = þyngsta sett, blár = síðast. `settings.wheel` slekkur á hjólinu (gömlu − og + takkarnir).
- Á ekki við: tímaæfingar, eigin þyngd og CrossFit-styrk. Flex-hamur notar talnaborðið eins og áður. jsdom hefur ekki ResizeObserver og fær gömlu takkana.
- `exTop()` skrunar þannig að hjólið og „Skrá sett“ sjáist þegar æfing opnast. `wheelTour` spilar hjólið sjálft: `openNews` (`NEWS = '3.15'`, allir eldri notendur
  sjá gluggann einu sinni), uppsetningin og `#hjol` á forsíðunni. Kynningarhjólið er stöðvað í `closeSheet`.
- Uppsetning (`setupSteps`): `look → front → sports → gym (ef lyftingar) → about → done`, hvert skref er gátt (`gate`). Skrefið geymist í `settings.setup` svo haldið er
  áfram eftir endurræsingu. „Sleppa“ fer beint í appið með sjálfgefnum gildum. Próf: dev/test-setup.mjs.
- `DEFAULTS.palette = 'mono'`; vistaðar stillingar án þema fá áfram `glacier`.
3.14.6: næsta sett heldur alltaf reps úr settinu sem var skráð, líka í æfingaplani (ósk Arons 26. des.; breytir 3.7.1).
  Ef síðasta vinnusett er leiðrétt fylgir næsta sett með, nema notandinn hafi þegar breytt tölum þess.
3.14.5: talnaborð appsins í öllum talnareitum (vegalengd, tími, púls, kaloríur, gufa, markmið, mælingar, PB, stillingar).
- Nýr talnareitur: nota `kpf(tegund, einkvæmt id, hámark stafa)` í ui.js í stað þess að skrifa `inputmode`. Tegundir: `kg` (með −/+),
  `km`/`dec` (komma), `int`, `dur`/`sec` („:“). Aðeins `kg` og `reps` hafa skref. „Næsta“ finnur næsta talnareit í sama spjaldi (`kpFieldNext`).
- `keypad.js` sendir `change` þegar farið er úr reit (vafrinn gerir það ekki þegar gildi er sett úr kóða).
- Í opnum glugga (`#sheet`): `body.kp-in`, og `cover` lætur `measureKb` lyfta glugganum. Breiður skjár án fasta spjaldsins: `dockSide`.
3.14.4: hnappurinn „Árið þitt 2026“ efst á forsíðu appsins 24.–31. desember (`yearChip`, sömu skilyrði og sjálfvirka uppgjörið en óháð `yearSeen`).
3.14.3: sjötta litaþemað, `wc` („WC“): rautt, svart og hvítt. Engin vörumerki eða nöfn fyrirtækja í þemum.
Það litar líka takkana (`--solid`), svo `--ink*`, `--hair` og `--glass*` eru stillt í þemanu sjálfu, bæði í ljósu og dökku.
3.14.2: leitargluggar og lyklaborð símans. Lyklaborðið leggst yfir síðuna (visualViewport minnkar, ekki innerHeight), svo gluggar sem sitja við
neðri brún lentu á bak við það. `measureKb` í ui.js setur `html.kbd`, `--kb`, `--vvh` og `--vvt`; allir gluggar sitja nú ofan á lyklaborðinu.
Leitargluggar (`openSheet(…, { find: true })`: æfing, sundlaug, PB, bæta við plan) hafa fasta hæð, reitinn fastan efst og listann í `.flist`.
Lyklaborðið víkur þegar listanum er skrunað eða ýtt á leitartakkann. „Búa til“/„Nota“ er neðst í listanum nema ekkert finnist.
Líka: haldið inni á æfingu í flipunum efst í lyftingum (eða hægri smellur) opnar `openExMenu`: skipta út (`swapExercise`, sett fylgja ef
mæliaðferðin er sú sama) eða fjarlægja (`removeExercise`, spyr aðeins ef sett eru skráð). `exSwapAt` segir leitinni að verið sé að skipta út.
3.14.1: kynningarsíðan flutt á aðalslóðina og appið í `app/` (sjá „Forsíða“ að ofan). Prófað: notandi með v75 fær forsíðuna, fer
beint í appið og SW uppfærist í v76; án nets opnar `/` appið úr afriti; nýr gestur sér forsíðuna; standalone og ?join= fara í appið.
3.14: leiðbeiningar með hreyfimynd (prufa). ⓘ við heiti æfingar við skráningu (`guideBtn`, `EX_GUIDE`, `openExGuide` í ui.js) opnar glugga
með myndbandi sem endurtekur sig, vöðvum og 4 lykilatriðum. Í byrjun: Hnébeygja og Réttstöðulyfta. Myndböndin (img/aefingar/*.mp4 + .jpg plakat)
eru gerð úr GIF-myndum sem Aron bjó til í Gemini, með `swift dev/leidbeiningar/tomp4.swift <in.gif> <out.mp4> <pingpong 0|1> <plakat.jpg>`
(réttstöðulyftan fram og til baka svo hún endurtaki sig mjúkt). Service workerinn sleppir .mp4 og Range-beiðnum (hlutasvör mega ekki í afrit).
Ný æfing: bæta færslu í EX_GUIDE og skrám í img/aefingar/.
3.13.1: kvenlíkami á vöðvakortinu (img/vodvakort-kona.png, `render.py … kona`: sama Z-Anatomy-líkan, mjórri axlir og mitti,
breiðari mjaðmir, meiri rass og brjóst sem falla að brjóstvöðvanum). Sýndur þegar `about.sex === 'female'` og spjaldið er fyrir
notandann sjálfan (`mmapFemale`); kyn maka/annarra prófíla er ekki vitað (persónuupplýsingar eru einkamál), þeir fá karllíkamann.
Kvenmyndin er ekki í SHELL (sótt þegar þarf og fer svo í afrit).
3.13 (líka): vöðvakortið á „Vöðvar vikunnar“ er raunveruleg mynd úr Blender (Z-Anatomy, CC BY-SA 4.0; sjá dev/vodvakort/LESTU.md).
`muscleHeat` reiknar hita hvers vöðvahóps: 0–2 dagar frá æfingu = appelsínugult (1–3 sett) eða rautt (4+), 3–6 dagar = hvíld
(blágrænt → fjólublátt eftir settum), 7+ dagar = kalt blátt sem dofnar á 14 dögum. `paintMuscleMap` litar img/vodvakort.png á canvas
og geymir myndirnar eftir lykli. Myndin er í SHELL í sw.js; sýnishornið setur hana inn sem data-URL (build_demo.py). Tilvísun í Stillingum.
„Nýtt í Æfingabókinni“ (`NEWS = '3.13'`) kynnir vöðvakortið og uppgjörið (uppgjörslínan aðeins í desember).
3.13: uppgjör ársins (`openYearReview`, `yearStats`, `yrSlides` í ui.js; stílar „Uppgjör ársins (3.13)“ neðst í index.html).
Sjö skjáir á fullum skjá í anda „story“: inngangur, tíminn (+ km/tonn úr `shareHero`), uppáhaldsíþróttin, besti mánuðurinn,
met ársins (`shareHighlight`), seiglan (lengsta vikuröð innan ársins, uppáhaldsvikudagur, uppáhaldslaug) og deiling (`sharePicker`/`sharecard`).
Ýtt hægra megin = áfram, vinstri þriðjungur = til baka, örvatakkar og Esc; hnappar ‹ › aðeins með mús. Birtist sjálfkrafa einu sinni
24.–31. des. (`maybeShowYear`, keyrir á eftir `maybeShowNews`) ef minnst `YR_MIN` = 5 æfingar á árinu; séð ár í `settings.yearSeen`.
„Spila uppgjör ársins“ efst í „Árið þitt“ (Framfarir → Merki) virkar alla daga. Með „minnka hreyfingu“: engar hreyfingar, konfetti né talning.
Prófað í Chrome (playwright, falsað dagatal 11., 23., 26., 28. og 31. des.); ekkert jsdom-próf enn.
3.12.2: vegalengd og kaloríur í upphitun/niðurlagi á þrektæki nota talnaborð appsins (`data-kp="km"|"m"|"kcal"`, `kpCardioCtx`/`kpCardioNext` í ui.js).
Aron gat ekki slegið inn í þessa reiti með Samsung-lyklaborðinu (tölurnar komu aldrei fram; orsök fannst ekki, ekki hægt að framkalla í Chrome á Mac).
keypad.js tekur nú `c.comma`, `c.arrow` og `c.unit` úr samhenginu (sjálfgefið eins og fyrir kg/reps). „Næsta“ fer í kaloríur, svo í næsta tæki, síðast „Lokið“.
3.12.1: „Næsta æfing“ (`doneLast`) skráir tölurnar á skjánum sem sett aðeins ef ekkert sett er komið í æfingunni eða ef notandinn breytti
þeim (reitur, talnaborð eða ±) eftir síðasta skráða sett (`ex.touched`, núllstillt þegar sett er skráð). Áður skráðist auka sett ef ýtt var á
„Næsta æfing“ strax eftir „Skrá sett“. Prófað í `dev/test-nextex.mjs`.

3.12 (CACHE v70):
3.12: tími í hlaupi, göngu, sundi og öðrum íþróttum með hraða er sleginn inn í þremur reitum, klst, mín og sek (`#durh`, `#dur`, `#durs`,
`durSplit`/`durJoin`, geymt í `draft.durParts` með `raw` svo reitirnir lesist óbreyttir). Tvípunktur í reit (t.d. „1:36:00“) gildir sem allur
tíminn og dreifist á reitina þegar farið er úr honum; „96“ í mín virkar eins og áður. Prófað í `dev/test-dur.mjs`.

3.11 (CACHE v69):
3.11: deilimynd vikunnar og ársins í þremur útlitum sem notandinn velur á milli (`sharePicker`, smámyndir teiknaðar með `paintSharePicks`,
valið í localStorage `aefingabokin.sharestyle`). `drawShare(S, style)` teiknar 1080 × 1920:
- `days`: dagar vikunnar (mánuðir ársins) í lit ríkjandi íþróttar, stærsta talan með samanburði (`shareHero`: steypireyðar, fílar, fólksbílar, maraþon, hringvegurinn).
- `best`: hringur (`shareRing`: vikumarkmið ef til, annars dagar af 7, vikur á árinu) og met tímabilsins (`shareHighlight`: þyngsta sett miðað við fyrri æfingar, CrossFit PB, golfmet; annars lengsta æfingin).
- `poster`: risatala á mettuðum lit ríkjandi íþróttar (`deepRgb`, virkar með öllum litaspjöldum).
Próf: dev/test-share.mjs.

3.10.1 (CACHE v68): „Byrja á upphitun á þrektæki“ efst í „Veldu æfingu“ er áberandi spjald (`.cdfirst`, litur `--c-bike`, tákn í hring, ör).

3.10 (CACHE v67): teygjur eftir æfingu.
- Í hlutanum „Eftir æfinguna“ (`spaEditor`, með gufu og pottum) er „+ Teygjur“ fremst. Vistað sem `s.stretch = { min }`
  (`min` null ef tíminn er tómur). Tillaga að tíma er síðasti teygjutími (`lastStretchMin`, annars 10). Ekki í boði eftir jóga.
- Teygjur birtast fremst í gufu/potta-merkjunum (`spaPills(totals, stretch)`), líka hjá vinum (`sharedOf` sendir `stretch`
  aðeins ef til, svo undirskrift eldri æfinga breytist ekki).
- Hlutfall (`stretchStats`, `stretchCard`): síðustu 4 vikur, breyting frá fyrri 4 vikum í prósentustigum, 8 vikna stólpar,
  allar æfingar og meðaltími. Sýnt undir Framfarir → Lyftingar og hverri íþrótt, aðeins ef teygjur hafa einhvern tíma verið
  skráðar. Telst ekki með (`stretchable`): jóga, laugarferð án sunds, æfingar úr úri nema teygjur séu skráðar á þær.
- Útflutningur æfinga: dálkarnir Teygjur og Teygjur (mín). Kynningarglugginn (`NEWS` enn '3.9') nefnir teygjurnar líka.
- Prófanir: 37 af 40 (`dev/test-stretch.mjs` nýtt). Klasinn `.strow` er frátekinn (CrossFit-styrkur); teygjulínan heitir `.stretchrow`.

3.9 (CACHE v66): tímaæfingar (planki) og eigin þyngd (upphífingar, dýfur).
- `exKind(ex)` í `ui.js`: `'time'` (`KIND_TIME`: Planki, Hliðarplanki, Dauðahang, Veggseta), `'bw'` (`KIND_BW`: Upphífingar,
  Hökulyftur, Dýfur og „með aðstoð“-útgáfurnar) eða `'reps'`. Eigin æfingar fá `kind` af heitinu (`guessKind`) og má breyta
  („Skráð sem“ á meðan engin sett eru skráð). Nýjar tímaæfingar eru ekki í `EXMETA`, svo þær fara ekki í æfingaplön.
- Tímasett: `{ sec }`. Reiturinn er m:ss (`parseSec`: „1:30“/„1.30“ = 90, „1,5“ = 1,5 mín, „45“ = 45 sek), fljótval 0:20–2:00.
  „Telja niður“: `draft.timed = { ei, at, lead: 5, dur }`, reiknað út frá `at` (heldur áfram eftir endurræsingu), píp síðustu
  3 sek (Web Audio, „Hljóð á/af“ í `aefingabokin.tmsound`), titringur, Wake Lock. Skráist sjálft við 0; „Stöðva og skrá“ skráir
  heilar sekúndur sem náðust. „Til þrots“ = skeiðklukka (`dur: null`). Reiturinn heldur áætluðum tíma fyrir næsta sett.
- Eigin þyngd: `{ kg: heildarþyngd, reps, add: +/− kg, bw: líkamsþyngd }`. `kg` er heildarþyngdin svo met, rúmmál, 1RM og línurit
  virka óbreytt. Líkamsþyngd (`draft.bwRaw`) kemur úr nýjustu mælingu eða síðasta setti (`bwGuess`). Eldri sett án `add`:
  `addOf` túlkar kg sem aukaþyngd, eða léttingu í æfingum „með aðstoð“. Samanburður og æfingaplan miða við `add`.
- `realSet` (reps eða sek, ekki upphitun) kemur í stað `num(st.reps)` í talningu, sögu og „Síðast“. Drop er ekki í boði í
  tímaæfingum og eigin þyngd. Útflutningur setta fékk dálkana Tími (sek), Auka-/létting og Líkamsþyngd aftast.
- „Nýtt í Æfingabókinni“ (`NEWS = '3.9'`) kynnir þetta. Prófanir: 36 af 39 (`dev/test-timed.mjs` nýtt, 41 atriði).
- Ekki gert: tímaæfingar í CrossFit-styrktarhluta (`strengthEditor` er enn kg/reps).

3.8: yfirferð á fagmennsku, hreyfing og talnasnið.
- Hreyfing (kaflinn „Hreyfing (3.8)“ neðst í stílunum, breytur `--e-out`, `--e-io`, `--e-in`, `--e-spring`): gluggar renna
  upp/niður og bakgrunnur dofnar (`.sheet` er nú alltaf `display:flex`, falinn með `visibility` + `translate`); dregið niður
  í handfangi/fyrirsögn lokar glugga; nýr skjár rís inn spjald fyrir spjald og hringir/súlur fyllast; sleði í valmyndinni
  fylgir völdum flipa (`tabInd` setur `--ti-x/y/w/h/o` á `.tabs`, `.tabs.ind::before` teiknar); hnappar gefa eftir við snertingu;
  tilkynning rennur upp; hleðsluskjár með merkinu (`.gate.boot` í `index.html`, geymt í `BOOT_HTML`).
- `viewFx(key)` í `render()` ræður hreyfingu skjásins: `enter` þegar lykillinn (gátt/flipi) breytist, annars `nextFx`
  (`swap` við prófílskipti, `wkn`/`wkp` við vikuskipti). Venjuleg endurteikning í miðri hreyfingu setur `--fxd` (neikvæð töf)
  svo hreyfingin heldur áfram í stað þess að byrja aftur. Ný hreyfing á skjá: bæta klasa í `FX` og reglu undir `#view.<klasi>`.
- Umbúðir með `display:contents` (`.hmain`, `.hside`, `.lsplit`, `.lmain`, `.lside`) hreyfast ekki sjálfar; reglurnar miða á börnin.
- Allt slokknar með „minnka hreyfingu“ (`prefers-reduced-motion`, neðst í kaflanum). Nýjar hreyfingar fara líka þangað.
- Talnasnið: Chrome/Android hefur ekki `is-IS` í `Intl.NumberFormat` og féll í enskt snið („97.5 kg“, „1,000 m“).
  `numLocale` velur nú danskt snið (eins og íslenskt: „97,5“, „1.000“) þegar íslenska vantar. Allar tölur fara um `nf`.
- Þjónustuskráin (`sw.js`): eigin skrár bíða mest `NET_WAIT` (3 s) eftir netinu, annars afrit (áður hékk appið í lélegu
  sambandi). Ef síðan sjálf kom úr afriti koma skrárnar hennar líka úr afriti (`cacheModeUntil`) svo útgáfur blandist ekki.
  Aðeins heil svör fara í afrit. Firebase-kóði og letur (fest) flytjast milli útgáfa í `activate`.
- Lagfæringar úr villuleit (sjálfstæð yfirferð á öllum kóðanum):
  - Talnaborð: `touchstart` + `preventDefault` á talnaborðinu. Áður lenti smellurinn eftir „Skrá“/„Fela“ á flipanum undir.
  - Æfing í gangi: `okToDrop()` spyr áður en önnur æfing er opnuð í hennar stað (`startDraft`, `d.edit`, `openDay`, `logday`,
    `buildFromSetup`). Aðeins ný drög með gögnum; breytingar á eldri æfingu sem er lokað með ✕ tapast enn án spurningar.
  - `draft.dropOf` er hreinsað þegar skipt er um eða fjarlægð æfing (`rmex`, `addExercise`, `ssPair`); `rmex` spyr ef sett eru skráð.
  - `renderCrash`: `try/catch` utan um teikningu flipa. Skjár sem hrynur sýnir skýringu, „Reyna aftur“ og „Henda æfingunni sem
    var í vinnslu“. Villan fer áfram sem `error`-atburður á `window` (prófanir sjá hana).
  - `progOf` → `cleanProg`: framvinda markmiða annarra er hreinsuð (áður fór `streak` óvarið í HTML).
  - `saveLog` heldur reitum sem skjárinn sér ekki um (`source`, `importKey`, `avgHr` á lyftingum o.fl.) og vistar `reps`/`rest`
    í `t`. Íþróttaval í skráningu heitir nú `setsport` (tvö `case 'settype'` rákust á).
  - `flashLogged` teiknar ekki allt upp á nýtt ef verið er að skrifa í reit (tók fókusinn og lokaði talnaborðinu).
  - `snapStep`: skref á þyngd lenda á margfeldi af skrefinu. Þyngd sýnd með tveimur aukastöfum (1,25 kg plötur).
  - Hrós á ódeilda æfingu maka býr ekki lengur til yfirlit sem vinir sjá; `putShared` skrifar ekki `kudos: {}` (þurrkaði út hrós).
  - Innlestur afrits sleppir gölluðum æfingum. `confirm` er þýtt (`i18nTr`). Æfing skráð á eldri dag fær ekki klukku.
- Ekki lagað, bíður ákvörðunar: afrit (JSON) endurheimtir ekki mælingar og markmið; nöfn eigin æfinga og lauga fara í
  nafnlausu tölfræðina (`bump('custom', …)`, `t.pools`); hrós maka á ódeildar æfingar þyrfti að geymast á æfingunni sjálfri;
  óvistaðar breytingar á eldri æfingu tapast við ✕; `celebrate` vantar fókus og Escape.
- Prófanir: 35 af 38 standast (`dev/test-motion.mjs` og `dev/test-fixes.mjs` ný; sömu þrjár vantar prófunargögn).
  Hreyfingar og snertingu verður að skoða í alvöru Chrome (`playwright-core` með `hasTouch`, snerting um CDP
  `Input.dispatchTouchEvent`); innbyggði vafrinn í Claude frystir hreyfingar þegar hann er í bakgrunni.

3.7.1: eftir skráð sett byrjar næsta sett á sömu tölum og voru skráðar (`keptCur`; í æfingaplani giltu reps
plansins fram að 3.14.6). Áður var tekið sett frá síðustu æfingu eftir númeri og upphitunarsett talin með, sem gaf ranga þyngd
(t.d. 17,5 kg). `suggestion` telur nú aðeins vinnusett. Breyting á eldra setti (og hætt við) skilar tölunum sem voru í
vinnslu (`draft.editPrev`) og eyðing setts endurstillir þær ekki.

3.7: talnaborð appsins (`js/keypad.js`) í stað lyklaborðs símans í þyngd og endurtekningum lyftinga (líka styrktarhluta):
- Reitirnir eru venjulegir `<input>` með `inputmode="none"` og `data-kp="kg|reps"`, `data-kpid` (finnst aftur eftir teikningu)
  og `data-kpdock` (lyftingaspjaldið: talnaborðið helst opið á breiðum skjá). Aðeins á snertiskjám (`pointer: coarse`).
- Takkar: tölur, komma, eyða, −/+ (sama skref og stepper, `kgStep`), „Næsta“ (þyngd → reps), „Skrá“ (kallar á `doneSet`),
  „Sama“ (reps úr síðasta setti) og fela. Haldið inni á −/+/eyða endurtekur.
- Plötur á stöng (æfingar með `eq: 'bar'` í `EXMETA`, eða „stöng“ í nafni): fæstar plötur á hlið, litakóði 25/2,5 rauð,
  20/2 blá, 15/1,5 gul, 10/1 græn, 5/0,5 hvít, 1,25 stál. Ef þyngdin gengur ekki upp eru næstu þyngdir sýndar sem hnappar.
- Þrjár útgáfur: sími (spjald neðst, lokast eftir „Skrá“), breiður skjá ≥700 px (fast spjald hægra megin, `body.kp-dock`),
  Flex-hamur (`vertical-viewport-segments: 2`, Fold hálfopinn á hlið: settið efst, takkar neðst). Prófað í hermi.
- Stillingar (Skráning): `keypad` on/off, `barKg` (20/15/10), `plates` (plötur í ræktinni), `barEx` (stöng fyrir æfingu,
  valið með „Stöng 20 kg“ á talnaborðinu).
- „Nýtt í Æfingabókinni“: gluggi einu sinni eftir uppfærslu hjá þeim sem hafa skráð æfingu (`settings.news`, `NEWS` í `ui.js`).
  Hækka `NEWS` og skrifa nýjan texta í `openNews` þegar næsta kynning kemur. Einnig undir Stillingar → Hjálp.
- `APP_VERSION` er nú `'3.7'` (fer með villutilkynningum). `dev/build_demo.py` virkar aftur. Prófanir: 33 af 36 standast
  (`dev/test-keypad.mjs` nýtt); sömu þrjár vantar prófunargögn. `test-runs.mjs` og `test-friends.mjs` geta fallið á tíma
  þegar allt er keyrt samhliða en standast ein og sér.

3.6: stórir skjáir samkvæmt Tier 2 hjá Google (Adaptive Optimized):
- Valmynd vinstra megin (navigation rail) frá 840 px í hvaða stöðu sem er (frá 3.6.2 líka 700 px á háum skjá) (áður aðeins ≥1000 px á hlið). `measureTabs` í `ui.js` notar sama mörk.
- Skráning í tveimur dálkum frá 1000 px (`.lsplit` / `.lmain` / `.lside`, `display:contents` á minni skjám svo röðin haldist).
- Mús og snertiplatti: bendill og yfirlitun (`--hov`) aðeins á tækjum með `(hover:hover) and (pointer:fine)`.
- Flýtilyklar (`?` sýnir lista): 1–5 flipar, N ný æfing, ←/→ vikur, ↑/↓ þyngd/reps, Ctrl/⌘+S vistar. Fókus fer inn í glugga og til baka.
- Tier 1 (hálfopinn sími / hjör): aðeins talnaborðið í Flex-ham (3.7). Prófað og í lagi á Galaxy Z Fold8.
- Öryggisreglur (20. nóv.): `people` aðeins `get` (ekki listi); `metrics` hert (teljarar hækka aðeins, flokkar minnka ekki,
  mest 20 reitir í skrifi). Ekki bera saman alla lykla í flokkum: fer yfir 1000 aðgerða hámark reglnanna. Prófað í hermi.
- 3.6.1: nafnadálkur vikurits lagar sig að nafninu frá 700 px (68–140 px) svo nöfn styttist ekki („Hall…“).
- 3.6.2: valmynd vinstra megin líka frá 700 px ef skjárinn er ≥600 px hár (Fold8 Ultra opinn er undir 840 px, t.d. með
  skjáaðdrætti); sími á hlið heldur stikunni neðst. Sama skilyrði í `measureTabs`. Vikurit á forsíðu undir 700 px sýnir
  aðeins mynd/upphafsstaf (`.homewk`, nafnið falið fyrir augu en ekki skjálesara), ekki „Ar…“. Markmiðahringir dreifast
  yfir spjaldið frá 700 px og logarnir standa í sömu hæð.

3.5:
- Upphitun og niðurlag á þrektæki inni í lyftingaæfingu (`s.cardio = [{ when: 'pre'|'post', machine, min, dist?, kcal? }]`,
  `MACHINES` í `ui.js`). Telst ekki sem sér æfing og ekki í sett/magn/met. Næsta skref (bíður samþykkis): sér flokkur „Þrektæki“.
- Talnareitir velja töluna þegar ýtt er á þá, svo ný tala skrifast beint yfir.
- Tæki sem vantaði í æfingasafnið (Technogym o.fl.): rassspyrna og mjaðmalyfta í vél, multi hip, beltishnébeygja o.fl.
  Ný heiti fá líka `EXMETA` í `coach.js` og enskt heiti í `i18n.js`.
- Prófanir: `dev/build_demo.py` les CSS úr eldra sýnishorni sem er ekki lengur til. 32 af 35 prófunum standast;
  `test-admin.js`, seinni hluti `test-fb.js` og `test-import.mjs` vantar prófunargögn (stjórnborðssýnishorn, `samples/`).

Eldri hönnunarvinna (í claude.ai): sýnishorn appsins, merkjatillögur, vikurit-stefnur, tillögur að „Vöðvum vikunnar“,
drop sett og súpersett, og sjö síðna kynningarbæklingur.

## Næring (prufa, í loftinu frá 3.17.1)
Matardagbók, prótein- og orkumarkmið og þjálfun. Sést aðeins hjá netföngum sem stjórnandi setur í `prufa/{netfang}` (litlir stafir) í Firebase-stjórnborðinu.
- `attachFood` í ui.js athugar `Store.foodAccess` eftir innskráningu og sækir `naering-ui.js` með `import()` aðeins ef svarið er já. Aðrir sækja ekkert af þessu, svo skrárnar eru
  viljandi EKKI í `SHELL` (service workerinn geymir þær eftir fyrstu notkun) og ekki í sýnishorninu. Tengingin við appið er hluturinn sem `createFood` fær; einingin snertir ekkert annað í ui.js.
- `naering.js` reikningarnir (engin DOM-tenging), `gogn.js` + `matur.js` almennur matur, `vorur.js` vörur með strikamerkjum (250 KB, sótt þegar leit eða skanni opnast),
  `strikamerki.js` myndavélalesarinn (iPhone hefur ekki `BarcodeDetector`), `naering-stil.js` útlitið. Allir CSS-klasar byrja á `nf-` og smellir nota `data-nf`, svo ekkert rekst á appið.
- Gögn: `users/{uid}/food/` (lýst efst í naering-ui.js), aðeins notandinn sjálfur les þau. Fer með í `deleteAccount` og í JSON-afritið. `foods/{strikamerki}` er sameiginleg vöruskrá án upplýsinga um hver skráði.
- Stillingin `food`: '' (boð á Vikunni), 'on' eða 'off'. Engin notkunartölfræði er send um næringu.
- Engar tölur birtast hjá yngri en 18 ára eða þeim sem merkja við átröskun (`gate`). Ekki kalla þetta næringarráðgjöf: starfsheitið er lögverndað.
- Öryggið í `targets` gildir um öll markmið: aldrei undir hvíldarbrennslu, kolvetni aldrei neikvæð, og í þyngdartapi aldrei undir `MIN` (1.200 kcal hjá konum, 1.500 hjá körlum, 1.350 annars;
  Aron staðfesti tölurnar 28. des. 2026, næringarfræðingur hefur ekki lesið þær). Mæld orkuþörf undir 1,1 × hvíldarbrennslu (`needLow`) þýðir að skráninguna vantar: vikufundurinn bíður þá (`why: 'skraning'`) og lækkar aldrei.
- Orkuþörfin í áætluninni er formúlan (`guess`) þar til vikufundur tekur mælingu inn (`P.meas`). Markmið, hraði, samsetning og hlé reikna tölurnar aftur (`replan`) en hreyfa ekki þörfina.
- Hreyfing í naering-ui.js: gildi sem fjaðra (`av(lykill, gildi)`, máluð á `[data-an]` í `anPaint`), einnota klasar með tímaglugga (`fxOn`/`fx`) svo endurteikning byrji ekki hreyfingu aftur, og `sig()` í `take` svo
  bergmál af eigin skrifi teikni ekki upp á nýtt. Magnhjólið (`dial…`, `DL`) er sama eðlisfræði og þyngdarhjólið. Allt slokknar með „minnka hreyfingu“ (`calm()`).
- Vörulistinn er búinn til með `dev/naering/saekja-vorur.py` og almenni maturinn með `dev/naering/saekja-mat.py` úr `matarlisti.txt`. Leiðréttingar á einstökum vörum fara í `SLEPPA`/`LAGA` þar, ekki beint í skrárnar.
- Óþekkt strikamerki er flett upp hjá Open Food Facts (í `connect-src`), aðeins númerið er sent. Geta þarf heimildar (ODbL) við vörurnar.
- Fyrir almenna útgáfu vantar: ensku, persónuverndartexta og yfirlestur næringarfræðings á reglunum.
- Próf: `dev/test-naering.mjs` (reikningarnir, þarf hvorki vafra né hermi), `dev/reglur/naering.mjs` (reglurnar), `dev/reglur/naering-app.mjs a|n|skjair|api` (allt appið; `api` ýtir af handahófi, `FRAE`, `SKREF`, `BREIDD`, `HAED`),
  `dev/test-strikamerki.mjs` og `dev/test-myndavel.mjs`.
- Áður en prufan er víkkuð út fyrir fáa sem er treyst: reglurnar setja engin mörk á fjölda nýrra vara í `foods/`, og sá sem eyðir atkvæðinu sínu getur kosið aftur.

## Hugmyndir sem bíða (ekki byrja án samþykkis Arons)
Hóp- og vinnustaðakeppnir (í anda Lífshlaupsins), Android-app með Health Connect, tilkynningum og Now Bar á Samsung
(Android 16 Live Updates: æfing í gangi, næsta sett, hvíldartími niðurtalning, „Skrá sett“ af lásskjá; krefst Android-kóða,
ekki hægt í PWA), lengri
æfingaprógrömm (4–12 vikur), sex útlitstillögur að „Vöðvum vikunnar“ (A–F), val á merki appsins, sjálfvirk afritun
og prófunarumhverfi.
