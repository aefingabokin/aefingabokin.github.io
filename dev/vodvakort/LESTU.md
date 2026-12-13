# Vöðvakort (img/vodvakort.png)

Teiknað í Blender (5.3) úr Z-Anatomy-líkaninu (https://github.com/Z-Anatomy/Models-of-human-anatomy, CC BY-SA 4.0,
byggt á BodyParts3D). Myndin `img/vodvakort.png` er því líka undir CC BY-SA 4.0; tilvísun er í Stillingum.

- `groups.py` – hvaða vöðvar Z-Anatomy tilheyra hvaða vöðvahópi appsins (og hverju er sleppt: himnur, sinaslíður o.fl.).
- `render.py` – velur vöðvana, setur slétt höfuð í stað andlitsvöðva, teiknar skyggingu (Cycles) og vöðvahópa (Workbench, flatir litir) framan og aftan.
- `pack.swift` – pakkar í eina ógegnsæja PNG: R = skygging, G = vöðvahópur × 32 (0 = enginn, 1 brjóst, 2 bak, 3 axlir,
  4 hendur, 5 fætur, 6 rass og aftanlæri, 7 kviður), B = gegnsæi. Appið litar eftir hita (`paintMuscleMap` í ui.js).

Keyrsla (líkanið, ~300 MB, er ekki í geymslunni):

    Blender -b --disable-autoexec Z-Anatomy/Startup.blend --python dev/vodvakort/render.py -- <úttak> 128
    swift dev/vodvakort/pack.swift <úttak> img/vodvakort.png 280
