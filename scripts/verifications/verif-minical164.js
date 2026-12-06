// Mission 164 (Charles, 06/12) : le petit calendrier sous « Décembre 2026 ». Un bouton « Fermer » à gauche le replie sans rien
// choisir ; un clic sur un jour affiche, dans l'onglet Semaine, la semaine de ce jour (le jour mis en évidence), dans l'onglet
// Jour ce jour, dans l'onglet Mois son mois ; puis le petit calendrier se referme tout seul. Rien d'autre ne change (flèches,
// mois, numéros de semaine, points). Le vrai parcours dans Chrome, sans réseau, compte d'essai, le lundi 7/12/2026, à 500 et 1280 px.
// Usage : node verif-minical164.js <index.html>
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
function verifie(l, c, d) { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).replace(/\s*\n\s*/g, ' ').slice(0, 700) : '')); }
function titre(t) { console.log(''); console.log('-- ' + t + ' --'); }

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) {
  console.log('NON JOUÉ : pas de Chrome sur ce poste (sur le serveur : bash scripts/verifications/installer-chrome-serveur.sh, puis TC_CHROME=~/outils-tc/chrome)');
  process.exit(1);
}

/** Dans la page. */
async function dansLaPage() {
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const fin = (res) => { const pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); };
  const R = {};
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach((e) => { e.style.display = 'none'; });
    if (typeof hideAuthFlow === 'function') hideAuthFlow();
    events.push({ id: 'pt164', title: 'Point', date: '2026-12-17', startH: 9, startM: 0, endH: 10, endM: 0, cat: 'travail', mode: mode });
    navigate('calendar'); switchView('week'); await attendre(400);
    const panneau = () => document.getElementById('tcMoisPanneau');
    const ouvert = () => panneau().style.display === 'block';
    const ouvrir = async () => { if (!ouvert()) document.getElementById('monthTitle').click(); await attendre(300); };
    const iso = () => tcISO(viewDate);
    await ouvrir();
    const fermer = document.getElementById('tcMoisFermer164') || Array.from(panneau().querySelectorAll('button')).find((b) => b.textContent.trim() === 'Fermer');
    const prec = panneau().querySelector('button[aria-label="Mois précédent"]');
    R.entete = { fermer: !!fermer, texte: fermer ? fermer.textContent.trim() : '', aGauche: !!(fermer && prec && fermer.getBoundingClientRect().right <= prec.getBoundingClientRect().left + 1),
      fleches: panneau().querySelectorAll('button[aria-label="Mois précédent"], button[aria-label="Mois suivant"]').length,
      titre: (panneau().textContent.match(/Décembre 2026/) || [''])[0], semaines: panneau().textContent.indexOf('50') > -1 && panneau().textContent.indexOf('51') > -1,
      rangee: !!panneau().querySelector('#tcMoisRangee button[data-actif]'), points: panneau().querySelector('[data-jour="2026-12-17"]') ? panneau().querySelector('[data-jour="2026-12-17"]').querySelectorAll('span').length : -1 };
    const avant = iso();
    if (fermer) { fermer.click(); await attendre(300); }
    R.fermer = { ferme: !ouvert(), memeJour: iso() === avant, classe: document.getElementById('page-calendar').classList.contains('mois-ouvert') };
    // Semaine : le 17 → la semaine du 14 au 20, le 17 mis en évidence, le panneau fermé.
    await ouvrir();
    panneau().querySelector('[data-jour="2026-12-17"]').click(); await attendre(400);
    const entetes = Array.from(document.querySelectorAll('#weekView .week-day-header'));
    R.semaine = { ferme: !ouvert(), jour: iso(), vue: currentView, jours: entetes.map((h) => (h.querySelector('.week-day-num') || {}).textContent),
      choisis: entetes.filter((h) => h.classList.contains('choisi164')).map((h) => (h.querySelector('.week-day-num') || {}).textContent),
      fond: (function () { const h = entetes.find((x) => x.classList.contains('choisi164')); return h ? getComputedStyle(h.querySelector('.week-day-num')).backgroundColor : ''; })() };
    // Examen : le rond se voit aussi sur une semaine à fond bleu clair (le 9 et le 23) comme sur une autre (le 16).
    R.contraste = [];
    for (const jj of ['2026-12-09', '2026-12-16', '2026-12-23']) {
      await ouvrir(); panneau().querySelector('[data-jour="' + jj + '"]').click(); await attendre(300);
      const h = Array.from(document.querySelectorAll('#weekView .week-day-header')).find((x) => x.classList.contains('choisi164'));
      const n = h ? h.querySelector('.week-day-num') : null;
      R.contraste.push(n ? { jour: jj, fondEntete: getComputedStyle(h).backgroundColor, fondRond: getComputedStyle(n).backgroundColor, contour: getComputedStyle(n).boxShadow } : { jour: jj, absent: true });
    }
    // Aujourd'hui (le 7) : son rond bleu plein, jamais le style « choisi ».
    await ouvrir(); panneau().querySelector('[data-jour="2026-12-07"]').click(); await attendre(400);
    const e7 = Array.from(document.querySelectorAll('#weekView .week-day-header')).find((h) => (h.querySelector('.week-day-num') || {}).textContent === '7');
    R.aujourdhui = { today: !!(e7 && e7.classList.contains('today')), choisi: !!(e7 && e7.classList.contains('choisi164')), ferme: !ouvert() };
    // Charles : le rond s'efface dès qu'on navigue autrement que par le petit calendrier.
    const choisis = () => Array.from(document.querySelectorAll('#weekView .week-day-header.choisi164')).length;
    const choisir17 = async () => { await ouvrir(); panneau().querySelector('[data-jour="2026-12-17"]').click(); await attendre(300); return choisis(); };
    R.efface = {};
    R.efface.avantAuj = await choisir17(); goToToday(); await attendre(200); viewDate = new Date(2026, 11, 17); render(); await attendre(200); R.efface.auj = choisis();
    R.efface.avantFleches = await choisir17(); nextPeriod(); await attendre(200); prevPeriod(); await attendre(200); R.efface.fleches = choisis();
    R.efface.avantVue = await choisir17(); switchView('month'); await attendre(200); switchView('week', true); await attendre(200); viewDate = new Date(2026, 11, 17); render(); await attendre(200); R.efface.vue = choisis();
    // Jour : le 23 → la vue Jour du 23, panneau fermé.
    switchView('day'); await attendre(300); await ouvrir();
    panneau().querySelector('[data-jour="2026-12-23"]').click(); await attendre(400);
    R.jour = { ferme: !ouvert(), jour: iso(), vue: currentView };
    // Mois : un jour de janvier (par la flèche du panneau) → janvier 2027, panneau fermé.
    switchView('month'); await attendre(300); await ouvrir();
    panneau().querySelector('button[aria-label="Mois suivant"]').click(); await attendre(300);
    R.flecheGardeOuvert = ouvert();
    panneau().querySelector('[data-jour="2027-01-12"]').click(); await attendre(400);
    R.mois = { ferme: !ouvert(), jour: iso(), vue: currentView, titre: document.getElementById('monthTitle').textContent };
    // Le titre et le triangle ferment toujours, comme avant.
    switchView('week'); await attendre(300); await ouvrir();
    document.getElementById('monthTitle').click(); await attendre(300);
    R.titreFerme = !ouvert();
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function jouer(largeur) {
  const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.minical@exemple-timecool.fr', reference: 'REFESSAIMINICAL164' });
  const tete = '<script>(function () { window.__erreurs = [];'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' var Vrai = Date; var T = new Vrai(2026, 11, 7, 10, 0, 0).getTime(), t0 = Vrai.now();'
    + ' window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new Vrai(T + (Vrai.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(Vrai, [null].concat([].slice.call(arguments)))) : new Vrai(T + (Vrai.now() - t0)); };'
    + ' window.Date.prototype = Vrai.prototype; window.Date.now = function () { return T + (Vrai.now() - t0); }; window.Date.UTC = Vrai.UTC; window.Date.parse = Vrai.parse;'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); } catch (e) {}'
    + ' })();</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-minical-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=' + largeur + ',900', '--virtual-time-budget=60000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

const j = JSON.stringify;
for (const largeur of [500, 1280]) {
  titre(largeur + ' px');
  const T = jouer(largeur);
  if (T.erreur || T.exception || !T.entete) { verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 700)); continue; }
  verifie('« Fermer » à gauche du petit calendrier ; flèches, titre, numéros de semaine, rangée des mois et points inchangés', T.entete.fermer && T.entete.texte === 'Fermer' && T.entete.aGauche && T.entete.fleches === 2 && T.entete.titre === 'Décembre 2026' && T.entete.semaines && T.entete.rangee && T.entete.points === 1, j(T.entete));
  verifie('« Fermer » replie le panneau sans rien choisir', T.fermer.ferme && T.fermer.memeJour && !T.fermer.classe, j(T.fermer));
  verifie('Semaine : le 17 → la semaine du 14 au 20, le 17 mis en évidence (bleu clair), le panneau refermé', T.semaine.ferme && T.semaine.jour === '2026-12-17' && T.semaine.vue === 'week' && j(T.semaine.jours) === j(['14', '15', '16', '17', '18', '19', '20']) && j(T.semaine.choisis) === j(['17']) && !!T.semaine.fond && T.semaine.fond !== 'rgba(0, 0, 0, 0)', j(T.semaine));
  verifie('examen : le rond du jour choisi se distingue de l’en-tête, une semaine sur deux comme l’autre (9, 16 et 23 décembre)', T.contraste && T.contraste.length === 3 && T.contraste.every((c) => !c.absent && c.fondRond !== c.fondEntete && /2px/.test(c.contour)), j(T.contraste));
  verifie('aujourd’hui garde son rond bleu plein, jamais le style du jour choisi', T.aujourdhui.today && !T.aujourdhui.choisi && T.aujourdhui.ferme, j(T.aujourdhui));
  verifie('Charles : le rond s’efface après « Aujourd’hui », les flèches de la semaine ou un changement de vue', T.efface && T.efface.avantAuj === 1 && T.efface.auj === 0 && T.efface.avantFleches === 1 && T.efface.fleches === 0 && T.efface.avantVue === 1 && T.efface.vue === 0, j(T.efface));
  verifie('Jour : le 23 → la vue Jour du 23, le panneau refermé', T.jour.ferme && T.jour.jour === '2026-12-23' && T.jour.vue === 'day', j(T.jour));
  verifie('Mois : la flèche du panneau ne le ferme pas ; le 12 janvier → janvier 2027, le panneau refermé', T.flecheGardeOuvert === true && T.mois.ferme && T.mois.vue === 'month' && T.mois.jour === '2027-01-12' && T.mois.titre === 'Janvier 2027', j([T.flecheGardeOuvert, T.mois]));
  verifie('le titre referme toujours, comme avant', T.titreFerme === true, T.titreFerme);
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
