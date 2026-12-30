# Próf á öryggisreglunum og því sem eyðir gögnum

Keyrir `firestore.rules` og raunverulegt `app/js/store.js` í Chrome á móti Firestore-hermi á tölvunni sjálfri. Ekkert fer í Firebase:
öll önnur lén eru lokuð í prófinu og innskráningin er gervi. Keyrið þetta alltaf þegar `firestore.rules` eða slit/eyðing í `store.js` breytist.

## Það sem þarf
- Java 21 (JRE dugar, t.d. frá adoptium.net). Þarf ekki að setja upp, nóg að afþjappa og vísa á `Contents/Home/bin/java`.
- Hermirinn: `~/.cache/firebase/emulators/cloud-firestore-emulator-v1.22.0.jar` (`firebase setup:emulators:firestore` sækir hann).
- `playwright-core` og Chrome. `PLAYWRIGHT` vísar á möppuna `node_modules/` (með skástriki aftast).

## Ræsa
```
sed 's/NETFANG_STJORNANDA/stjori@daemi.is/' firestore.rules > /tmp/ny.rules
java -jar ~/.cache/firebase/emulators/cloud-firestore-emulator-v1.22.0.jar --host 127.0.0.1 --port 8181 --rules /tmp/ny.rules
```
Reglunum er breytt? Þá þarf að búa skrána til aftur og endurræsa herminn. Hver keyrsla tæmir herminn sinn, svo tvö próf mega ekki nota sama port í einu.

## Prófin (`HERMIR=8181 PLAYWRIGHT=… node dev/reglur/<skrá>`)
- `reglur.mjs` – hvað er leyft og bannað (51 atriði). Reglurnar fyrir 3.17 falla á 20 þeirra.
- `haetta.mjs slit|stort|eyda|eydaein` – flutningur úr sameiginlegu heimili og eyðing aðgangs, stöðvað í hverju skrefi og haldið áfram. Með `seint` á eftir
  kemst skrifið á netþjóninn en staðfestingin týnist. `stort` er með 1130 æfingar.
- `eldri.mjs` – eldri útgáfa appsins (3.16.5, `ELDRI=<commit>`) á nýju reglunum, og boð í læst heimili.
- `taeki.mjs` – allt appið: notandi í tveimur tækjum, maki og vinur með opið á meðan. `MYNDIR=<mappa>` vistar skjámyndir.

- `naering.mjs` – hver kemst í næringarprufuna, matardagbókin og sameiginlega vöruskráin með atkvæðum (133 atriði). Þarf ekki vafra.
- `naering-app.mjs a|n|skjair|api` – allt appið með næringunni: vanur notandi (136 atriði), nýr notandi (40), sex skjástærðir (142) og handahófskennd notkun (`api`: `FRAE` er fræið, `SKREF` fjöldi smella,
  `BREIDD` og `HAED` skjárinn). Hægt að keyra samtímis á þremur hermum.

`ALLT=1` sýnir líka það sem stenst, `SJA=1` sýnir skilaboð úr vafranum.
