import os, re
import os
A = 'app/' if os.path.exists('app/index.html') else './'   # appið liggur í app/ (forsíðan er í rótinni)
h = open(A + 'index.html').read()
settings = open(A + 'js/settings.js').read().replace('export const ', 'const ').replace('export function ', 'function ')
pools = open(A + 'js/pools.js').read().replace('export const ', 'const ')
coach = open(A + 'js/coach.js').read().replace('export const ', 'const ').replace('export function ', 'function ')
i18n = open(A + 'js/i18n.js').read().replace('export const ', 'const ').replace('export function ', 'function ')
importers = open(A + 'js/importers.js').read().replace('export function ', 'function ').replace('export async function ', 'async function ')
keypad = open(A + 'js/keypad.js').read().replace('export const ', 'const ').replace('export function ', 'function ')
wheel = open(A + 'js/wheel.js').read().replace('export function ', 'function ')
vafri = open(A + 'js/vafri.js').read().replace('export function ', 'function ')
manudur = open(A + 'js/manudur.js').read().replace('export const ', 'const ').replace('export function ', 'function ')
ui = open(A + 'js/ui.js').read()
ui = ui.replace("const GUIDE_DIR = 'img/aefingar/';", "const GUIDE_DIR = '../../" + ('app/' if A == 'app/' else '') + "img/aefingar/';")
import base64
ui = ui.replace("const MMAP_SRC = 'img/vodvakort.png';", "const MMAP_SRC = 'data:image/png;base64," + base64.b64encode(open(A + 'img/vodvakort.png', 'rb').read()).decode() + "';")
ui = ui.replace("const MMAP_SRC_F = 'img/vodvakort-kona.png';", "const MMAP_SRC_F = 'data:image/png;base64," + base64.b64encode(open(A + 'img/vodvakort-kona.png', 'rb').read()).decode() + "';")
ui = re.sub(r"^import \{[^}]*\} from '\./[a-z0-9]+\.js';\n", '', ui, flags=re.M)
ui = ui.replace('export function startApp(Store){', 'function startApp(Store){')
anchor = "return { stop(){"
ui = ui.replace(anchor, "window.__demo = { gate: g => { closeSheet(); gate = g; render(); }, auth: m => { closeSheet(); authMode = m; authErr = ''; authInfo = ''; gate = 'login'; render(); }, invite: c => openFriendInvite(c), setWeek: v => { closeSheet(); setSetting('weekStyle', v); ui.tab = 'home'; render(); window.scrollTo(0, 0); }, askLast: () => { const s = state.sessions.filter(x => x.profileId === me.uid).sort(byDateDesc)[0]; if (s) askShare(s); }, runImport, celebrate, openProfile, clearDraft: () => { draft = null; saveDraft(); }, _state: () => state, unverified: () => { me.provider = 'password'; me.emailVerified = false; ui.verifyHidden = false; closeSheet(); ui.tab = 'home'; render(); window.scrollTo(0, 0); }, summary: () => openSummary(), year: () => openYear() };\n" + anchor)
store = open('dev/demo_store.js').read(); nav = open('dev/demo_nav.js').read()
h = re.sub(r'\s*<link rel="manifest"[^>]*>', '', h); h = re.sub(r'\s*<link rel="icon"[^>]*>', '', h); h = re.sub(r'\s*<link rel="apple-touch-icon"[^>]*>', '', h)
h = h.replace('<script type="module" src="js/main.js"></script>', '')
h = re.sub(r'<!-- Öryggisstefna.*?-->\s*<meta http-equiv="Content-Security-Policy"[^>]*>\n', '', h, flags=re.S)   # sýnishornið er ein skrá með kóðanum inni í sér
# Sérstakt CSS sýnishornsins er sótt úr eldra úttaki ef það er til (annars ekkert)
try:
    m = re.search(r'/\* Sýnishorn \*/.*?(?=</style>)', open('./dev/out/aefingabokin-synishorn.html').read(), re.S)
    demo_css = m.group(0) if m else ''
except FileNotFoundError:
    demo_css = ''
h = h.replace('</style>', demo_css + '</style>', 1)
boot = "window.__forceInstall = true;\nif (!localStorage.getItem(LS_KEY)) writeLocal(normalize({ sports: ['lift', 'run', 'hike', 'swim', 'golf', 'class', 'other'] }));\napplyAppearance(readLocal());\nstartApp(DemoStore);"
h = h.replace('</body>', f'<script type="module">\n{settings}\n{pools}\n{coach}\n{i18n}\n{importers}\n{keypad}\n{wheel}\n{vafri}\n{manudur}\n{ui}\n{store}\n{boot}\n{nav}\nif (location.hash === \'#upphaf\') setTimeout(() => window.__demo && window.__demo.auth(\'start\'), 600);\n</script>\n</body>')
h = h.replace('<title>Æfingabókin</title>', '<title>Æfingabókin – sýnishorn</title>')
os.makedirs('./dev/out', exist_ok=True)
open('./dev/out/aefingabokin-synishorn.html', 'w').write(h)
print('rebuilt', len(h))
