import { readLocal, applyAppearance } from './settings.js';
/* Merki um að appið hafi verið opnað í þessum vafra: forsíðan (kynningarsíðan) sendir þá beint hingað */
try { localStorage.setItem('aefingabokin.app', '1'); } catch(e){}
// Útlitið sett strax úr símanum, áður en Firebase hleðst, svo skjárinn blikki ekki
applyAppearance(readLocal());

import { createFirebaseStore } from './store.js';
import { startApp } from './ui.js';

createFirebaseStore()
  .then(startApp)
  .catch(err => {
    console.error(err);
    document.body.dataset.gate = 'error';
    document.getElementById('view').innerHTML =
      '<div class="gate glass"><h1>Náði ekki að ræsa appið</h1><p>Athugaðu netsambandið og reyndu aftur.</p>' +
      '<button class="cta" id="again">Reyna aftur</button></div>';
    document.getElementById('again').addEventListener('click', () => location.reload());   /* öryggisstefna síðunnar (CSP) leyfir ekki onclick í HTML */
  });

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('../sw.js')   /* liggur í rótinni og nær yfir bæði appið og forsíðuna */
.catch(() => {}));
}
