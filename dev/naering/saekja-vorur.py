#!/usr/bin/env python3
"""python3 dev/naering/saekja-vorur.py [mappa með eldri niðurhölum]  -> app/js/vorur.js
Sækir vörur með íslensku strikamerki (569…) og vörur merktar Íslandi úr Open Food Facts, hreinsar og skrifar þétta skrá.
Gögnin eru undir ODbL 1.0: geta þarf heimildar og vorur.js er sjálf undir sama leyfi. Um 50 beiðnir, ein og hálf mínúta. Keyra t.d. mánaðarlega."""
import json,re,subprocess,sys,time,os,datetime,urllib.parse as up,collections as C
K=['energy-kcal_100g','proteins_100g','carbohydrates_100g','fat_100g']
def sott(s):
    P={}; pg=1
    while True:
        u='https://search.openfoodfacts.org/search?'+up.urlencode({'q':s,'page':pg,'page_size':100,'fields':'code,product_name,product_name_is,brands,quantity,serving_quantity,nutriments,countries'}); d={}
        for _ in range(4):
            r=subprocess.run(['curl','-s','-m','30','-A','naering-vorulisti/1.0',u],capture_output=True).stdout
            try: d=json.loads(r); break
            except ValueError: time.sleep(3)
        h=d.get('hits') or []
        for x in h: P[x['code']]=x
        if not h or pg>=d.get('page_count',0): return P
        pg+=1; time.sleep(0.7)
DAGS=datetime.date.fromtimestamp(os.path.getmtime(os.path.join(sys.argv[1],'is569.json'))) if len(sys.argv)>1 else datetime.date.today()
if len(sys.argv)>1: P={**json.load(open(os.path.join(sys.argv[1],'innflutt.json'))),**json.load(open(os.path.join(sys.argv[1],'is569.json')))}
else: P={**sott('countries:"en:iceland" AND NOT code:569*'),**sott('code:569*')}
def ean(c):
    if not re.fullmatch(r'\d{8}|\d{12,13}',c): return None
    z=c.zfill(13); s=sum(int(x)*(3 if i%2 else 1) for i,x in enumerate(z[:12]))
    if len(c)==8: s=sum(int(x)*(1 if i%2 else 3) for i,x in enumerate(c[:7])); return c if (10-s%10)%10==int(c[7]) else None
    return z if (10-s%10)%10==int(z[12]) else None
# Númer sem búðir og kjötvinnslur prenta sjálfar (GS1: 02, 04 og 20-29) enda á þyngd eða verði, svo fyrstu 7 stafirnir einir segja hver varan er.
# 23 = þyngd í grömmum, sama vörunúmer í öllum búðum. 20-22 = verð, númerið gildir aðeins hjá búðinni sjálfri. Önnur eru erlend og ekki nothæf hér.
def lykill(z,x):
    if len(z)==8: return None if z[0] in '02' or (z[:3]=='569' and 'en:iceland' not in str(x.get('countries'))) else z
    if z[:2] in ('20','21','22','23'): return z[:7]
    return None if z[0]=='2' or z[:2] in ('02','04') else z
M={'isey':'Ísey','isey-skyr':'Ísey','ísey':'Ísey','ísey skyr':'Ísey','isey skyr':'Ísey','ms':'MS','kronan':'Krónan','bonus':'Bónus','ss':'SS','kea':'KEA','kjoris':'Kjörís','goa':'Góa','noi-sirius':'Nói Síríus','nói síríus':'Nói Síríus','sirius':'Nói Síríus','kjarnafaeði':'Kjarnafæði','kjarnafaedi':'Kjarnafæði','somi':'Sómi','h-berg':'H-Berg','ora':'Ora','ali':'Ali','isfugl':'Ísfugl','mjolka':'Mjólka','goði':'Goði','godi':'Goði','euroshopper':'Euro Shopper','euro-shopper':'Euro Shopper','nocco':'NOCCO'}
def merki(x):
    b=x.get('brands'); b=(b[0] if isinstance(b,list) and b else b if isinstance(b,str) else '') or ''; b=re.sub(r'^xx:','',b.split(',')[0]).strip(); l=b.lower()
    if l in M: return M[l]
    return ' '.join(w[:1].upper()+w[1:] for w in l.replace('-',' ').split()) if l else ''
# Fiskmáltíð (telur í „fiskur tvisvar í viku“). Graflaxsósa, lýsi, lifur, hrogn, salt og þang teljast ekki, og „lax“ inni í „flax“ eða „fisk“ inni í „kaffiskyr“ ekki heldur.
FISK=re.compile(r'\býs[au]|þorsk|(\b|graf|reyk)lax|salmon|bleikj|silung|\bkarf[ia]\b|steinbít|\blúð[au]\b|fisk|fish|\bcod\b|síld|\bsild\b|herring|makríl|mackerel|sardín|sardin|\btuna\b|rækj|shrimp|prawn|humar|sushi|sjávar?rétt|seafood|squid',re.I)
EKKI=re.compile(r'lax\w*\s?(sós|sauce)|kaffi|liver|leaver|lifur|lýsi|nori|caviar|kavíar|hrogn',re.I)
# Raðir sem standast ekki skoðun (yfirferð 28. des. 2026). SLEPPA: strikamerkið er rangt lesið hjá þeim sem skráði (íslensk vara undir erlendu forskeyti) eða tölurnar eru fyrir skammt.
# LAGA: einn reitur er augljós innsláttarvilla og orkan í sömu röð sýnir rétta gildið (4 kcal á g af próteini og kolvetnum, 9 á g af fitu).
SLEPPA={'7704310416249','5041597094220','5694645000614','5694230423293'}
LAGA={'5690542003482':{1:0.3},'5690541009744':{1:0.7},'5690527362009':{2:3.7},'5690896030455':{'fi':0},'5690558112529':{'fi':0},'8717775811879':{'fi':0}}
# Orkulaus röð er aðeins trúverðug fyrir vatn, sykurlausa drykki, sætuefni og salt.
NULL=re.compile(r'vatn|water|eau\b|kristall|pepsi|cola|coke|zero|max\b|gos|toppur|drykk|orka|energy|ripped|pinky|stevia|sweet|sætu|salt|\bsel\b|mist\b|glacial|iceland|sparkling',re.I)
r=C.Counter(); U=[]; f1=lambda v: round(float(v)+1e-9,1)
for c,x in P.items():
    m=x.get('nutriments') or {}; v=[m.get(k) for k in K]; z=ean(c); n=re.sub(r'\s+',' ',(x.get('product_name_is') or x.get('product_name') or '')).strip(' -–,.')
    if v[0] is None and m.get('energy_100g') is not None: v[0]=m['energy_100g']/4.184
    if not z: r['strikamerki ógilt']+=1; continue
    if z in SLEPPA or (re.match(r'46\d',z) and 'en:iceland' in str(x.get('countries'))): r['rangt strikamerki eða röng röð']+=1; continue   # 460-469 er Rússland: 5 lesið sem 4 í íslensku 569-merki
    for k,g in LAGA.get(z,{}).items():
        if k=='fi': m['fiber_100g']=g
        else: v[k]=g
    z=lykill(z,x)
    if not z: r['erlent búðarmerki']+=1; continue
    if any(a is None for a in v): r['vantar næringargildi']+=1; continue
    if len(n)<2 or re.search(r'[\u0370-\u05ff\u0600-\u06ff\u3000-\u9fff]',n): r['vantar nothæft heiti']+=1; continue
    fi=m.get('fiber_100g') or 0; e=4*v[1]+4*v[2]+9*v[3]+2*fi
    # aðeins heitið ræður: merki eins og „Icelandic Food Company“ má ekki bjarga tómri röð
    if round(v[0])==0 and f1(v[1])+f1(v[2])+f1(v[3])==0 and not NULL.search(n): r['orkulaus matur']+=1; continue
    if min(v)<0 or v[0]>905 or v[1]+v[2]+v[3]>103 or abs(e-v[0])>max(25,0.2*v[0]): r['tölur ganga ekki upp']+=1; continue
    if n.isupper() or n.islower(): n=n[:1].upper()+n[1:].lower()
    b=merki(x); b='' if b.lower() in n.lower() else b; q=re.fullmatch(r'\s*(\d+(?:[.,]\d+)?)\s*(g|gr|ml|kg|l|cl)\.?\s*',str(x.get('quantity') or ''),re.I); pk=0
    if q: pk=round(float(q[1].replace(',','.'))*{'g':1,'gr':1,'ml':1,'cl':10,'kg':1000,'l':1000}[q[2].lower()])
    try: sk=round(float(x.get('serving_quantity') or 0))
    except ValueError: sk=0
    sk=sk if 5<=sk<=600 and sk!=100 else 0; pk=pk if 5<=pk<=1000 else 0
    if sk and sk==round(v[0]) and sk!=pk: sk=0; r['skammtur = orkutalan']+=1                       # orkan slegin í skammtareitinn
    drykkur=v[0]<60 and v[1]<2
    if sk and (sk*v[0]/100>900 or (sk>=250 and not drykkur)): pk=pk or sk; sk=0; r['skammtur var pakkinn']+=1   # heill pakki (olía 500 g, skyr 500 g, tilbúinn réttur): boðið sem pakkning, ekki skammtur
    U.append([z,n[:58],b[:24],round(v[0]),f1(v[1]),f1(v[2]),f1(v[3]),f1(fi),sk,pk,(1 if FISK.search(n) and not EKKI.search(n) else 0)+(0 if 'en:iceland' in str(x.get('countries')) else 2)]); r['í lagi']+=1
G=C.defaultdict(list); [G[u[0]].append(u) for u in U]; V=[]
for k,L in G.items():
    if len(k)==7:   # sama varan úr mörgum pökkum: algengustu gildin ráða, og ekkert er valið ef þau stangast á
        t=C.Counter(tuple(u[3:7]) for u in L).most_common(); r['pakkar af sömu vöru']+=len(L)-1
        if len(t)>1 and t[0][1]==t[1][1] and abs(t[0][0][0]-t[1][0][0])>0.15*t[0][0][0]: r['pakkar stangast á']+=1; continue
        L=[u for u in L if tuple(u[3:7])==t[0][0]]; h=C.Counter(u[1].lower() for u in L); u=max(L,key=lambda u:(h[u[1].lower()],bool(u[2]),bool(re.search('[áéíóúýþæöðÁÉÍÓÚÝÞÆÖÐ]',u[1])),-len(u[1]))); u=u[:]; u[8]=u[9]=0; V.append(u)
    else: V.append(L[-1])
U=sorted(V,key=lambda u:(u[10]>=2,u[1].lower())); print(dict(r),'alls í skrá',len(U))
if len(U)<3000: sys.exit('Of fáar vörur, skrifa ekki yfir vorur.js')
j=lambda u: json.dumps([int(a) if isinstance(a,float) and a==int(a) else a for a in u],ensure_ascii=False,separators=(',',':'))
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','app','js','vorur.js'),'w').write(f"/* {len(U)} vörur úr Open Food Facts (world.openfoodfacts.org), sótt {DAGS:%d.%m.%Y}. Leyfi: Open Database License (ODbL) 1.0, skráin sjálf er undir sama leyfi.\n   [strikamerki (7 stafir = búðarmerki, sjá saekja-vorur.py), heiti, merki, kcal, prótein, kolvetni, fita, trefjar (í 100 g), skammtur g, pakkning g, 1 = fiskur + 2 = ekki merkt Íslandi] */\nexport const VORUR = [\n"+',\n'.join(map(j,U))+'\n];\n')
