/* Matur sem máltíðirnar nota. Annar almennur matur er í matur.js. Næringargildi í 100 g: `o` = Open Food Facts (ODbL), annars USDA FoodData Central (almenningseign), sótt 26. og 27. des. 2026.
   Kolvetni eru án trefja eins og á evrópskum miðum (USDA telur þær með). `g` er flokkurinn í FLOKKAR. Skammtastærðir eru áætlaðar. */
const F = (n, kcal, p, c, f, fi, u, x = {}) => ({ n, kcal, p, c, f, fi, u, ...x });
export const FOODS = {
  skyr: F('Skyr, hreint', 58, 9.8, 4.3, 0.2, 0, [['dós', 170], ['stór dós', 500]], { o: 1 }), skyrv: F('Vanilluskyr', 56, 9.8, 3.7, 0.2, 0, [['dós', 170]], { o: 1 }), hledsla: F('Hleðsla, súkkulaði', 65, 8.4, 6.7, 0.5, 0, [['ferna', 265]], { o: 1, code: '5690527215008' }),
  hard: F('Harðfiskur, þorskur', 352, 82.3, 0, 2.5, 0, [['handfylli', 20], ['poki', 100]], { o: 1, fish: 1, code: '5690350410069' }), kota: F('Kotasæla', 100, 11, 3, 4.9, 0, [['msk', 25], ['hálf dós', 100]], { o: 1, code: '5690516040659' }), ostur: F('Samlokuostur', 330, 25, 0, 26, 0, [['sneið', 12]], { o: 1 }),
  nymjolk: F('Nýmjólk', 67, 3.3, 4.7, 3.9, 0, [['glas', 250]], { o: 1 }), lettmjolk: F('Léttmjólk', 46, 3.4, 4.7, 1.5, 0, [['glas', 250]], { o: 1 }), smjorvi: F('Smjörvi', 702, 0.6, 0.4, 78, 0, [['tsk', 5], ['msk', 14]], { o: 1 }), braud: F('Heimilisbrauð', 254, 8.6, 47, 2.8, 3.3, [['sneið', 35]], { o: 1 }),
  cheerios: F('Cheerios', 391, 13.1, 63.6, 7, 10.7, [['skál', 40]], { o: 1 }), skinka: F('Skinka', 113, 11, 6.1, 4.8, 0, [['sneið', 15]], { o: 1 }), lifur: F('Lifrarpylsa', 305, 8.1, 15, 24, 0, [['sneið', 40]], { o: 1, code: '5690564103351' }), dodlur: F('Döðlur', 325, 2.3, 76.8, 3, 12.1, [['stykki', 8]], { o: 1 }), mais: F('Maískökur', 383, 7, 85, 1.4, 1.7, [['kaka', 9]], { o: 1 }), hafram: F('Haframjólk', 50, 0.9, 8.5, 1.2, 0, [['glas', 250]], { o: 1 }),
  egg: F('Egg, soðið', 155, 12.6, 1.1, 10.6, 0, [['egg', 50]]), kjuk: F('Kjúklingabringa, elduð', 165, 31, 0, 3.6, 0, [['bringa', 150]]), thorsk: F('Þorskur, eldaður', 105, 22.8, 0, 0.9, 0, [['flak', 180]], { fish: 1 }), ysa: F('Ýsa, elduð', 90, 20, 0, 0.6, 0, [['flak', 180]], { fish: 1 }), lax: F('Lax, eldaður', 206, 22.1, 0, 12.4, 0, [['sneið', 150]], { fish: 1 }),
  lamb: F('Lambalæri, eldað og fituhreinsað', 181, 27.7, 0, 7, 0, [['sneið', 60]]), hakk: F('Nautahakk 10%, eldað', 217, 26.1, 0, 11.8, 0, [['skammtur', 120]]), hris: F('Hrísgrjón, soðin', 130, 2.7, 27.8, 0.3, 0.4, [['bolli', 160]]), kart: F('Kartöflur, soðnar', 86, 1.7, 18.2, 0.1, 1.8, [['kartafla', 80]]), hafrar: F('Haframjöl', 379, 13.2, 57.6, 6.5, 10.1, [['dl', 40]]),
  banani: F('Banani', 89, 1.1, 20.2, 0.3, 2.6, [['stykki', 118]]), epli: F('Epli', 52, 0.3, 11.4, 0.2, 2.4, [['stykki', 160]]), kal: F('Spergilkál, soðið', 35, 2.4, 3.9, 0.4, 3.3, [['skammtur', 100]]), rug: F('Rúgbrauð', 228, 6.1, 42.8, 2.4, 5.5, [['sneið', 35]], { o: 1 }), olia: F('Ólífuolía', 884, 0, 0, 100, 0, [['tsk', 5], ['msk', 14]]), hnetus: F('Hnetusmjör', 598, 22.2, 17.3, 51.4, 5, [['msk', 16]])
};
const HOPAR = { 0: 'kart kal', 1: 'banani epli dodlur', 2: 'skinka lamb hakk', 3: 'kjuk', 4: 'hard thorsk ysa lax', 5: 'skyr skyrv hledsla kota ostur nymjolk lettmjolk egg', 6: 'braud cheerios mais hris hafrar rug', 8: 'hnetus', 9: 'smjorvi olia', 11: 'hafram', 13: 'lifur' };
for (const [i, t] of Object.entries(HOPAR)) for (const k of t.split(' ')) FOODS[k].g = +i;
const st = (a, z, s) => { const r = []; for (let v = a; v <= z; v += s) r.push(v); return r; };
/* Eldunaraðferðir: [heiti, leiðbeining, olía í grömmum]. Olían bætist við máltíðina og tölurnar þegar aðferðin er valin. Hitastig alifugla er 75 °C í kjarna. Tímar eru um það bil. */
export const ELDUN = {
  kjuk: [['Baka', 'Í ofni við 200 °C í 20–25 mínútur. Tilbúið þegar kjarnhitinn er 75 °C.', 0], ['Steikja', 'Á pönnu við meðalhita, 6–8 mínútur á hvorri hlið. Tilbúið þegar kjarnhitinn er 75 °C.', 5], ['Grilla', 'Á heitu grilli, 6–8 mínútur á hvorri hlið. Tilbúið þegar kjarnhitinn er 75 °C.', 0], ['Sjóða', 'Í soði við vægan hita í 15–20 mínútur. Tilbúið þegar kjarnhitinn er 75 °C.', 0]],
  bitar: [['Steikja', 'Skerðu kjötið í bita og steiktu á vel heitri pönnu í 8–10 mínútur, þar til það er gegnsteikt. Grænmetið fer út í síðustu mínúturnar.', 5], ['Baka', 'Kjöt og grænmeti á plötu í ofni við 200 °C í 20–25 mínútur. Tilbúið þegar kjarnhitinn í kjötinu er 75 °C.', 0]],
  fiskur: [['Sjóða', 'Settu fiskinn í sjóðandi saltvatn, taktu pottinn af hitanum og láttu standa í 8–10 mínútur. Tilbúinn þegar hann losnar í flögur.', 0], ['Baka', 'Í ofni við 180 °C í 12–15 mínútur. Tilbúinn þegar hann losnar í flögur.', 0], ['Steikja', 'Á pönnu við meðalhita, 3–4 mínútur á hvorri hlið.', 5]],
  lax: [['Baka', 'Í ofni við 200 °C í 12–15 mínútur, með sítrónu og dilli.', 0], ['Steikja', 'Á pönnu, 4–5 mínútur á roðhliðinni og 2–3 á hinni.', 5], ['Grilla', 'Á roðinu á heitu grilli í 8–10 mínútur.', 0]],
  kjot: [['Steikja', 'Á vel heitri pönnu, 2–4 mínútur á hvorri hlið eftir þykkt. Láttu kjötið hvíla í 5 mínútur.', 5], ['Grilla', 'Á heitu grilli, 3–4 mínútur á hvorri hlið. Láttu kjötið hvíla í 5 mínútur.', 0]],
  laeri: [['Baka', 'Heilt læri í ofni við 160 °C, um 50 mínútur á hvert kíló. Láttu það hvíla í 15 mínútur.', 0], ['Grilla', 'Sneiðar á heitu grilli, 3–4 mínútur á hvorri hlið.', 0], ['Steikja', 'Sneiðar á heitri pönnu, 3–4 mínútur á hvorri hlið.', 5]],
  svin: [['Baka', 'Brúnaðu lundina og settu í ofn við 180 °C í 15–20 mínútur. Tilbúin við 70 °C í kjarna.', 0], ['Steikja', 'Í sneiðum á pönnu, 3–4 mínútur á hvorri hlið.', 5]],
  hakk: [['Steikja', 'Á heitri pönnu í 8–10 mínútur, þar til ekkert bleikt er eftir. Fitan úr hakkinu dugar.', 0], ['Baka', 'Mótaðu bollur og bakaðu við 200 °C í 15–20 mínútur, þar til þær eru gegneldaðar.', 0]],
  egg: [['Sjóða', '6 mínútur fyrir lint egg, 9–10 fyrir harðsoðið.', 0], ['Steikja', 'Á pönnu við vægan hita í 3–4 mínútur.', 5], ['Hræra', 'Þeyttu eggin og hrærðu á pönnu við vægan hita í 2–3 mínútur.', 5]],
  grautur: [['Sjóða', 'Hafrar og vökvi í potti við vægan hita í 5 mínútur.', 0], ['Örbylgja', 'Í djúpri skál í 2 mínútur. Hrærðu og láttu standa í eina.', 0], ['Yfir nótt', 'Blandaðu í krukku að kvöldi og geymdu í ísskáp.', 0]],
  raekjur: [['Steikja', 'Hitaðu soðnar rækjur á pönnu með hvítlauk í 1–2 mínútur.', 5], ['Kaldar', 'Láttu þær þiðna í ísskáp og settu beint á diskinn.', 0]],
  tofu: [['Steikja', 'Þerraðu tófúið, skerðu í teninga og steiktu í 8–10 mínútur, þar til það er stökkt.', 5], ['Baka', 'Í teningum í ofni við 200 °C í 25 mínútur.', 0]],
  pottur: [['Sjóða', 'Allt saman í einum potti við vægan hita í 15–20 mínútur. Kryddaðu með broddkúmeni og chili.', 0]],
  sosa: [['Sjóða', 'Brúnaðu hakkið á pönnu, helltu pastasósunni yfir og láttu malla við vægan hita í 10–15 mínútur. Sjóddu spagettíið á meðan.', 0]],
  wok: [['Steikja', 'Skerðu kjúklinginn í bita og steiktu á vel heitri pönnu í 8–10 mínútur, þar til hann er gegnsteiktur. Grænmetið og soðnar núðlurnar fara út í síðustu mínúturnar.', 5]],
  chili: [['Sjóða', 'Brúnaðu hakkið í potti, settu allt hitt út í og láttu malla við vægan hita í 20 mínútur.', 0]],
  omel: [['Steikja', 'Þeyttu eggin, helltu á heita pönnu með sveppunum og steiktu við vægan hita í 4–5 mínútur. Osturinn fer síðast.', 0]],
  falafel: [['Baka', 'Hitaðu falafelið í ofni við 200 °C í 10 mínútur og settu í volgt pítubrauð.', 0]],
  hita: [['Hita', 'Í potti við vægan hita eða í örbylgju, þar til rétturinn er heitur í gegn.', 0]]
};
/* `h` er aðalhráefnið: tillögurnar þrjár eiga helst að vera úr ólíku hráefni. `ad` vísar í ELDUN. u… og o… eru úr matur.js. Skammtarnir eru prófaðir allir saman, svo hafa fáa kosti í meðlæti. 0 g aðeins í því sem er ekki nefnt í heitinu. */
const Ma = (id, h, name, at, ad, items) => ({ id, h, name, at: at.split(' '), ...(ad ? { ad } : {}), items });
const KJ = st(100, 220, 20), FI = st(140, 300, 20), KO = st(80, 320, 40), KA = st(80, 400, 40), GR = [100, 150], OL = [0, 5, 10];
export const MEALS = [
  Ma('m1', 'skyr', 'Skyr með höfrum og banana', 'morgun milli', '', [['skyr', [170, 250, 340]], ['hafrar', [20, 40]], ['banani', [60, 118]]]),
  Ma('m2', 'hafrar', 'Hafragrautur og egg', 'morgun', 'grautur', [['hafrar', [40, 60, 80]], ['lettmjolk', [0, 100, 200]], ['egg', [50, 100, 150]]]),
  Ma('m3', 'braud', 'Rúgbrauð með eggi og osti', 'morgun hadegi', 'egg', [['rug', [35, 70, 105]], ['egg', [50, 100, 150]], ['ostur', [12, 24, 36]]]),
  Ma('m4', 'jogurt', 'Grísk jógúrt með berjum og granóla', 'morgun milli', '', [['u170903', [150, 200, 300]], ['u171711', [50, 100]], ['u171646', [20, 40, 60]]]),
  Ma('m5', 'hafrar', 'Hafragrautur með eplum og möndlum', 'morgun', 'grautur', [['hafrar', [40, 60, 80]], ['lettmjolk', [100, 200, 300]], ['epli', [80, 160]], ['u170567', [10, 20]]]),
  Ma('m6', 'egg', 'Egg og avókadó á súrdeigsbrauði', 'morgun hadegi', 'egg', [['egg', [100, 150, 200]], ['u172675', [40, 80]], ['u171705', [30, 50, 70]]]),
  Ma('m7', 'kota', 'Kotasæla með berjum og hnetum', 'morgun milli', '', [['kota', [150, 200, 250]], ['u167762', [80, 150]], ['u170187', [10, 20]]]),
  Ma('m8', 'ab', 'AB-mjólk með múslí og rúsínum', 'morgun', '', [['o5694230157013', [200, 300, 400]], ['u171646', [30, 50, 70]], ['u168165', [15, 30]]]),
  Ma('m9', 'protein', 'Próteinhafrar með banana', 'morgun', 'grautur', [['hafrar', [40, 60, 80]], ['u173180', [15, 30]], ['lettmjolk', [100, 200]], ['banani', [60, 118]]]),
  Ma('h1', 'kjuk', 'Kjúklingur, hrísgrjón og spergilkál', 'hadegi kvold', 'kjuk', [['kjuk', KJ], ['hris', KO], ['kal', GR], ['olia', OL]]),
  Ma('h2', 'kota', 'Kotasæla á rúgbrauði og epli', 'hadegi milli', '', [['kota', [100, 150, 200, 250]], ['rug', [35, 70, 105]], ['epli', [80, 160]]]),
  Ma('h3', 'kjuk', 'Kjúklingavefja með grænmeti', 'hadegi kvold', 'bitar', [['kjuk', st(80, 200, 20)], ['u167535', [50, 100, 150]], ['u170108', [50, 100]], ['u171304', [20, 40]]]),
  Ma('h4', 'tunfiskur', 'Túnfisksalat með kjúklingabaunum', 'hadegi', '', [['u173709', st(80, 200, 40)], ['u173800', [80, 120, 160, 200]], ['u170457', [100]], ['olia', [0, 5, 10, 14]]]),
  Ma('h5', 'baunir', 'Linsubaunasúpa með brauði', 'hadegi kvold', 'pottur', [['u172421', st(150, 350, 50)], ['u170051', [100, 200]], ['u170394', [50, 100]], ['u172688', [40, 80]]]),
  Ma('h6', 'raekjur', 'Rækjur, hrísgrjónanúðlur og grænmeti', 'hadegi kvold', 'raekjur', [['u175180', st(100, 240, 20)], ['u168914', st(100, 300, 50)], ['u170010', [50, 100]], ['u174277', [10]]]),
  Ma('h7', 'kalkun', 'Kalkúnn, kínóa og ofnbakað grænmeti', 'hadegi kvold', 'kjuk', [['u171496', KJ], ['u168917', [80, 120, 160, 200, 240]], ['u170108', [100, 150]], ['olia', OL]]),
  Ma('h8', 'egg', 'Eggjakaka með sveppum og osti', 'hadegi kvold', 'omel', [['u172187', st(150, 300, 50)], ['u169253', [50, 100]], ['ostur', [12, 24, 36]], ['u172688', [0, 40, 80]]]),
  Ma('h9', 'fiskur', 'Plokkfiskur með rúgbrauði', 'hadegi kvold', 'hita', [['o5694311802740', st(200, 450, 50)], ['rug', [35, 70, 105]], ['smjorvi', [0, 5, 10]]]),
  Ma('h10', 'kjotsupa', 'Kjötsúpa og flatkaka', 'hadegi kvold', 'hita', [['o5690599004371', st(250, 550, 50)], ['o5690708900006', [45, 90]], ['u170394', [0, 50]]]),
  Ma('h11', 'lax', 'Reyktur lax á rúgbrauði með eggi', 'hadegi morgun', 'egg', [['o2354172', [40, 60, 80, 100]], ['rug', [35, 70, 105]], ['egg', [50, 100]]]),
  Ma('h12', 'baunir', 'Hummus, falafel og grænmeti í pítu', 'hadegi', 'falafel', [['u172455', [60, 90, 120]], ['u174289', [30, 50]], ['u174915', [30, 60]], ['u168409', [80]]]),
  Ma('k1', 'ysa', 'Ýsa með kartöflum og smjöri', 'kvold hadegi', 'fiskur', [['ysa', FI], ['kart', KA], ['smjorvi', [5, 10, 15]], ['kal', [0, 100]]]),
  Ma('k2', 'lax', 'Lax, kartöflur og spergilkál', 'kvold', 'lax', [['lax', KJ], ['kart', KA], ['kal', GR]]),
  Ma('k3', 'lamb', 'Lambalæri með kartöflum', 'kvold', 'laeri', [['lamb', st(100, 240, 20)], ['kart', KA], ['kal', GR], ['smjorvi', OL]]),
  Ma('k4', 'hakk', 'Hakk og hrísgrjón', 'kvold hadegi', 'hakk', [['hakk', st(80, 200, 20)], ['hris', KO], ['kal', [0, 100]]]),
  Ma('k5', 'thorsk', 'Þorskur, hrísgrjón og spergilkál', 'kvold', 'fiskur', [['thorsk', FI], ['hris', KO], ['kal', [100]], ['olia', [0, 5, 10, 14]]]),
  Ma('k6', 'kjuk', 'Kjúklingur með sætri kartöflu og salati', 'kvold hadegi', 'kjuk', [['kjuk', KJ], ['u168483', st(100, 350, 50)], ['u169387', [40]], ['olia', OL]]),
  Ma('k7', 'hakk', 'Spagettí með kjötsósu', 'kvold', 'sosa', [['u174028', st(80, 200, 20)], ['u169737', st(120, 320, 40)], ['u171192', [100, 150]], ['u171247', [0, 10]]]),
  Ma('k8', 'naut', 'Nautasteik, bökuð kartafla og strengjabaunir', 'kvold', 'kjot', [['u174007', KJ], ['u170093', st(100, 350, 50)], ['u169141', [100]], ['smjorvi', OL]]),
  Ma('k9', 'svin', 'Svínalund með kartöflumús', 'kvold', 'svin', [['u168250', KJ], ['u168555', st(100, 300, 50)], ['u170394', [80, 120]]]),
  Ma('k10', 'silungur', 'Silungur, bygg og grænmeti', 'kvold', 'lax', [['u173718', KJ], ['u170285', st(100, 300, 50)], ['u169291', [100]], ['olia', [0, 5]]]),
  Ma('k11', 'kjuk', 'Wok með kjúklingi og eggjanúðlum', 'kvold hadegi', 'wok', [['kjuk', KJ], ['u169732', st(100, 300, 50)], ['u170108', [100]], ['u174277', [10, 15]]]),
  Ma('k12', 'tofu', 'Tófú, hrísgrjón og spergilkál', 'kvold hadegi', 'tofu', [['u172448', st(150, 350, 50)], ['hris', st(80, 280, 40)], ['kal', GR], ['u174277', [10]]]),
  Ma('k13', 'baunir', 'Chili með svörtum baunum og hakki', 'kvold', 'chili', [['u174028', [60, 80, 100, 140]], ['u173735', [80, 120, 160, 200]], ['u170051', [150]], ['hris', [0, 80, 120, 160, 200]]]),
  Ma('k14', 'raekjur', 'Rækjupasta með tómötum og hvítlauk', 'kvold', 'raekjur', [['u175180', st(100, 240, 20)], ['u169737', st(120, 320, 40)], ['u170051', [150]], ['olia', [0, 5, 10]]]),
  Ma('k15', 'thorsk', 'Þorskur með sætri kartöflu og salati', 'kvold', 'fiskur', [['thorsk', FI], ['u168483', st(100, 350, 50)], ['u169249', [80]], ['olia', [0, 5, 10]]]),
  Ma('k16', 'koli', 'Rauðspretta með kartöflum og smjöri', 'kvold', 'fiskur', [['u174197', FI], ['kart', KA], ['smjorvi', [5, 10, 15]], ['u169141', [0, 100]]]),
  Ma('s1', 'hard', 'Harðfiskur með smjöri', 'milli', '', [['hard', [20, 30, 40, 50]], ['smjorvi', [5, 10, 15]]]),
  Ma('s2', 'hledsla', 'Hleðsla og banani', 'milli', '', [['hledsla', [265]], ['banani', [60, 118]]]),
  Ma('s3', 'skyr', 'Skyr og epli', 'milli morgun', '', [['skyrv', [170, 340]], ['epli', [80, 160]]]),
  Ma('s4', 'braud', 'Hrökkbrauð með kotasælu og agúrku', 'milli', '', [['u172739', [12, 24, 36]], ['kota', [50, 100, 150]], ['u168409', [50]]]),
  Ma('s5', 'hnetur', 'Epli með hnetusmjöri', 'milli', '', [['epli', [80, 160]], ['hnetus', [16, 32]]]),
  Ma('s6', 'baunir', 'Edamame-baunir með salti', 'milli', 'hita', [['u168411', [80, 120, 160, 200]]]),
  Ma('s7', 'baunir', 'Gulrætur og hummus', 'milli', '', [['u170393', [100, 150]], ['u174289', [30, 50, 70]]]),
  Ma('s8', 'egg', 'Egg og ávöxtur', 'milli', 'egg', [['egg', [50, 100]], ['u169097', [100, 150]]]),
  Ma('s9', 'protein', 'Próteinhristingur með berjum', 'milli morgun', '', [['u173180', [25, 35]], ['lettmjolk', [200, 300]], ['u167762', [80, 150]]])
];
export const SRC = {
  lally10: ['Lally o.fl. 2010, hvernig venja verður til', 'https://core.ac.uk/download/70653523.pdf'],
  singh24: ['Singh o.fl. 2024, hve lengi venja er að festast', 'https://pubmed.ncbi.nlm.nih.gov/39685110/'],
  adri11: ['Adriaanse o.fl. 2011, ef–þá áætlanir og hollur matur', 'https://www.aprifel.com/fr/resume-scientifique/do-implementation-intentions-help-to-eat-a-healthy-diet-a-systematic/'],
  licht92: ['Lichtman o.fl. 1992, vantalinn matur', 'https://pubmed.ncbi.nlm.nih.gov/1454084/'],
  peos21: ['Peos o.fl. 2021, vikuhlé frá þyngdartapi', 'https://pubmed.ncbi.nlm.nih.gov/33467235/'],
  siedler23: ['Siedler o.fl. 2023, hlé hjá konum sem lyfta', 'https://pubmed.ncbi.nlm.nih.gov/37181269/'],
  baak19: ['van Baak og Mariman 2019, að halda þyngdinni', 'https://pubmed.ncbi.nlm.nih.gov/31443231/'],
  oneill23: ['O’Neill o.fl. 2023, nákvæmni formúla um grunnbrennslu', 'https://pubmed.ncbi.nlm.nih.gov/37632665/'], morton18: ['Morton o.fl. 2018, prótein og styrktarþjálfun', 'https://pubmed.ncbi.nlm.nih.gov/28698222/'], issn17: ['ISSN 2017, prótein og hreyfing', 'https://pubmed.ncbi.nlm.nih.gov/28642676/'], schoen18: ['Schoenfeld og Aragon 2018, prótein í máltíð', 'https://pubmed.ncbi.nlm.nih.gov/29497353/'],
  helms14: ['Helms o.fl. 2014, að léttast og halda vöðvum', 'https://pubmed.ncbi.nlm.nih.gov/24864135/'], helms23: ['Helms o.fl. 2023, stærð orkuafgangs', 'https://pubmed.ncbi.nlm.nih.gov/37914977/'], acsm16: ['ACSM, AND og DC 2016, næring og árangur', 'https://pubmed.ncbi.nlm.nih.gov/26917108/'], reds: ['Alþjóðaólympíunefndin 2023, orkuskortur í íþróttum', 'https://pubmed.ncbi.nlm.nih.gov/37752011/'],
  nnr23: ['Norrænar næringarráðleggingar 2023', 'https://pub.norden.org/nord2023-003/'], landl: ['Ráðleggingar landlæknis um mataræði', 'https://island.is/mataraedi-radleggingar-landlaeknis'], burke11: ['Burke o.fl. 2011, að skrá mat', 'https://pubmed.ncbi.nlm.nih.gov/21185970/'], eikey21: ['Eikey 2021, matarforrit og átröskun', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8485346'],
  mf: ['MacroFactor, nákvæmni vélarinnar (eigin mæling þeirra)', 'https://macrofactor.com/algorithm-accuracy/'], photo: ['HealthDay 2026, próf á myndaskráningu', 'https://www.healthday.com/health-news/nutrition/how-accurate-are-photo-based-calorie-apps-4-are-put-to-the-test'], off: ['Open Food Facts, leiðbeiningar og leyfi', 'https://openfoodfacts.github.io/openfoodfacts-server/api/'], isgem: ['Matís, ÍSGEM: skýringar og afhending gagna', 'https://matis.is/wp-content/uploads/Isgem_Skyringar-fyrir-notendur_2023-1.pdf'], usda: ['USDA FoodData Central', 'https://fdc.nal.usda.gov/']
};
