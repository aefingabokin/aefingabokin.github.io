#!/usr/bin/env python3
"""python3 -I dev/naering/saekja-mat.py <FoodData_Central_sr_legacy_food_csv_2018-04.zip> [-v]  -> app/js/matur.js
Almennur matur án strikamerkis. matarlisti.txt ræður hvað er með og hvað það heitir; tölurnar koma úr USDA FoodData Central, SR Legacy (almenningseign,
https://fdc.nal.usda.gov/download-datasets, 6 MB). Línur sem byrja á = fá gildi úr vorur.js (Open Food Facts, ODbL): varan með miðgildið í orku af þeim sem passa, minnst þrjár.
Bandarískar töflur telja trefjar með kolvetnum en evrópskir miðar ekki. Hér eru trefjar dregnar frá svo tölurnar séu sambærilegar við umbúðirnar.
USDA reiknar orku í klíði og kakói með sérstökum stuðlum og fær mun lægri tölu en stendur á evrópskum umbúðum; þar er orkan reiknuð eins og á miðanum (4, 4, 9 og 2 kcal á g)."""
import csv,io,json,os,re,sys,zipfile
D=os.path.dirname(os.path.abspath(__file__)); A=os.path.join(D,'..','..','app','js'); V='-v' in sys.argv; z=zipfile.ZipFile(sys.argv[1]); nm={n.split('/')[-1]:n for n in z.namelist()}
R=lambda n: csv.DictReader(io.TextIOWrapper(z.open(nm[n]),encoding='utf8'))
F={r['fdc_id']:(r['description'],{},[]) for r in R('food.csv')}; K={'1008':'kcal','1003':'p','1005':'c','1004':'f','1079':'fi','1018':'alk'}
for r in R('food_nutrient.csv'):
    if r['nutrient_id'] in K and r['fdc_id'] in F: F[r['fdc_id']][1][K[r['nutrient_id']]]=float(r['amount'])
for r in R('food_portion.csv'):
    if r['fdc_id'] in F: F[r['fdc_id']][2].append(f"{float(r['amount'] or 1):g} {r['modifier']} {r['portion_description']}".strip()+f" {float(r['gram_weight']):g}")
P=[json.loads(l.rstrip().rstrip(',')) for l in open(A+'/vorur.js',encoding='utf8') if l.startswith('["')]
norm=lambda s: re.sub(r'\s+',' ',s).strip().lower(); N={i:norm(f[0]) for i,f in F.items()}; f1=lambda v: round(v+1e-9,1)
g=-1; G=[]; U=[]; vill=[]; seen={}
for nr,l in enumerate(open(D+'/matarlisti.txt',encoding='utf8'),1):
    l=l.strip()
    if not l or l[0]==';': continue
    if l[0]=='#': G.append(l[1:].strip()); g+=1; continue
    a=[x.strip() for x in re.split(r' \|(?: |$)',l)]; h,u,e=a[:3]; s=a[3] if len(a)>3 else ''
    ein=[]
    for x in filter(None,e.split(', ')):
        m=re.fullmatch(r'(.+) (\d+(?:\.\d+)?)',x)
        if m: ein.append([m[1],float(m[2]) if '.' in m[2] else int(m[2])])
        else: vill.append(f'{nr} {h}: skammtur „{x}“')
    if h in seen: vill.append(f'{nr} {h}: tvítekið heiti')
    seen[h]=1
    if u[0]=='=':
        L=sorted((p for p in P if re.search(u[1:],p[1],re.I)),key=lambda p:p[3])
        if len(L)<3: vill.append(f'{nr} {h}: aðeins {len(L)} vörur passa'); continue
        p=L[(len(L)-1)//2]; v=p[3:8]; k=1; alk=0; ur=f'{len(L)} vörur, {L[0][3]}–{L[-1][3]} kcal: '+'; '.join(sorted({q[1] for q in L}))[:120]; i='o'+p[0]
        if L[-1][3]>1.6*L[0][3]: print('ATH dreift:',h,ur)
    else:
        n=norm(u); c=[i for i in N if N[i]==n] or sorted((i for i in N if N[i].startswith(n)),key=lambda i:len(N[i]))
        if not c: vill.append(f'{nr} {h}: fannst ekki „{u}“'); continue
        i=c[0]; m=F[i][1]
        if any(x not in m for x in ('kcal','p','c','f')): vill.append(f'{nr} {h}: vantar gildi í {F[i][0]}'); continue
        if 'fi' not in m: print('ATH trefjar vantar hjá USDA (teljast með kolvetnum):',h)
        fi=m.get('fi',0); v=[round(m['kcal']),f1(m['p']),f1(max(0,m['c']-fi)),f1(m['f']),f1(fi)]; k=0; alk=m.get('alk',0); ur=F[i][0]+'  ['+'; '.join(F[i][2][:6])+']'; i='u'+i
        o=4*v[1]+4*v[2]+9*v[3]+2*v[4]+7*alk
        if not alk and o-v[0]>max(12,0.16*v[0]): print(f'Orka eins og á miða: {h} {v[0]} -> {o:.0f}'); v[0]=round(o)
        elif abs(o-v[0])>max(12,0.16*v[0]): print(f'ATH orka: {h} {v} reiknast {o:.0f}')
    if i in seen: vill.append(f'{nr} {h}: sama gagnalína og {seen[i]}')
    seen[i]=h
    if V: print(h,v,ein,'<',ur)
    U.append([i,h,g,*v,ein,s])
print(len(U),'matvörur í',len(G),'flokkum')
if vill: print('\n'.join(['VILLUR:']+vill)); sys.exit(1)
J=lambda x: json.dumps(x,ensure_ascii=False,separators=(',',':'))
open(A+'/matur.js','w',encoding='utf8').write(f"/* {len(U)} almennar matvörur. Búið til með saekja-mat.py úr matarlisti.txt. u… = USDA FoodData Central, SR Legacy (almenningseign), númerið er FDC-auðkennið. o… = úr vorur.js (Open Food Facts, ODbL).\n   [auðkenni, heiti, flokkur, kcal, prótein, kolvetni án trefja, fita, trefjar (í 100 g), skammtar, leitarorð]. Skammtar eru áætlaðir. */\nexport const FLOKKAR = {J(G)};\nexport const MATUR = [\n"+',\n'.join(J(x) for x in U)+'\n];\n')
