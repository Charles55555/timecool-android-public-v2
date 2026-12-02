// Mission 154 (Charles, 02/12/2026 16h04, « le BABA du projet ») : « Crée-moi un nouveau rendez-vous vendredi 4 decembre de 14h a 16h
// pour jouer au foot » ; Charly a répondu « Ce créneau est déjà occupé par un rendez-vous médical de 14h à 18h » : celui du JEUDI 3.
// Joué le mercredi 2 décembre 2026 à 16h04 (heure du PC), agenda de Charles : jeudi 3 « Rendez-vous médical » 14h-18h, vendredi 4
// « Marche ou vélo » 18h-19h. Le modèle est remplacé par un faux qui se trompe exprès (sa vraie réponse, ou une carte datée de
// demain) : la page doit rattraper la date, toujours.
// - la phrase de Charles : plus de faux « déjà occupé » ; la proposition est le vendredi 4 décembre, 14h-16h ; le modèle reçoit la
//   date lue par la page (« vendredi 4 décembre 2026 (2026-12-04) ») ;
// - une famille de variantes (accents, année, « après-demain », « vendredi prochain », « le 4 », « 4/12 », « vendredi le 4 »…) :
//   la carte est toujours le 4 décembre, même quand le modèle propose demain ;
// - un vrai conflit ce vendredi-là : la phrase de la page redit le jour en clair (« vendredi 4 décembre ») ;
// - jour et numéro qui ne vont pas ensemble (« vendredi 5 décembre », « jeudi 4 decembre ») : Charly le dit et demande, sans carte
//   ni modèle ; la réponse « vendredi 4 décembre » reprend la demande, avec son heure.
// - examen : deux jours dans la phrase (« vendredi 4 ou samedi 5 ») : la carte du modèle garde sa date.
// Usage : node verif-dates-charly154.js <index.html>   (TC_CHROME)
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }

const CHARLES = 'Crée-moi un nouveau rendez-vous vendredi 4 decembre de 14h a 16h pour jouer au foot';
const SA_REPONSE = 'Ce créneau est déjà occupé par un rendez-vous médical de 14h à 18h. Je te propose les créneaux suivants :\n- 12h-14h\n- 16h-18h\nQue préfères-tu ?';
const DEMAIN = 'Parfait, je te propose ceci.\n[AGENDA]\n2026-12-03 | 14:00-16:00 | Jouer au foot | sport\n[/AGENDA]';
const VARIANTES = ['vendredi 4 décembre', 'vendredi 4 decembre 2026', 'Vendredi 4 Décembre', 'après-demain', 'apres demain', 'vendredi prochain',
  'le 4', 'le 4 décembre', 'le 4 decembre 2026', '4/12', 'le 4/12/2026', 'vendredi 4/12', 'vendredi le 4', 'vendredi 4'];
// Chaque essai : la phrase tapée (et ce qui la précède), la réponse du faux modèle, des événements en plus.
const ESSAIS = [
  { cle: 'charles', phrases: [CHARLES], modele: SA_REPONSE },
  { cle: 'charlesDemain', phrases: [CHARLES], modele: DEMAIN },
  { cle: 'vraiConflit', phrases: [CHARLES], modele: SA_REPONSE, plus: [{ id: 'v4', title: 'Réunion parents', date: '2026-12-04', startH: 14, startM: 0, endH: 18, endM: 0, mode: 'user', cat: 'perso' }] },
  { cle: 'cinq', phrases: ['Crée-moi un nouveau rendez-vous vendredi 5 décembre de 14h a 16h pour jouer au foot'], modele: DEMAIN },
  { cle: 'cinqReponse', phrases: ['Crée-moi un nouveau rendez-vous vendredi 5 décembre de 14h a 16h pour jouer au foot', 'vendredi 4 décembre'], modele: DEMAIN },
  { cle: 'jeudi4', phrases: ['Crée-moi un nouveau rendez-vous jeudi 4 decembre de 14h a 16h pour jouer au foot'], modele: DEMAIN },
  // Examen de la 154 : deux jours dans la phrase : la carte d'une ligne du modèle garde SA date (la page ne choisit pas entre les deux).
  { cle: 'ouSamedi', phrases: ['Dentiste vendredi 4 ou samedi 5 a 10h, choisis pour moi'], modele: 'Je te propose samedi.\n[AGENDA]\n2026-12-05 | 10:00-11:00 | Dentiste | sante\n[/AGENDA]' },
  { cle: 'ouVendredi', phrases: ['Cree un rdv dentiste demain ou vendredi 4 a 10h'], modele: 'Je te propose vendredi.\n[AGENDA]\n2026-12-04 | 10:00-11:00 | Dentiste | sante\n[/AGENDA]' }
].concat(VARIANTES.map((v, i) => ({ cle: 'v' + i, variante: v, phrases: ['Crée-moi un nouveau rendez-vous ' + v + ' de 14h a 16h pour jouer au foot'], modele: DEMAIN })));

const js = `<script>window.addEventListener('load', function () { setTimeout(async function () {
  var attendre = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var fin = function (res) { var pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); };
  var ESSAIS = ${JSON.stringify(ESSAIS)};
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });
    localStorage.setItem('tc_permissions_shown', '1');
    window.fetch = function () { return Promise.reject(new Error('hors ligne')); };
    userAccount = { firstname: 'Camille', lastname: 'Essai', reference: 'REFTEST' };
    tcCharlyPret = function () { return true; };
    hideAuthFlow(); navigate('assistant');
    await attendre(900);
    var BASE = [{ id: 'm3', title: 'Rendez-vous médical', date: '2026-12-03', startH: 14, startM: 0, endH: 18, endM: 0, mode: 'user', cat: 'sante' },
      { id: 'm4', title: 'Marche ou vélo', date: '2026-12-04', startH: 18, startM: 0, endH: 19, endM: 0, mode: 'user', cat: 'sport' }];
    var R = {};
    for (var k = 0; k < ESSAIS.length; k++) {
      var e = ESSAIS[k], res = { modele: 0, envoi: '' };
      try {
        events = BASE.concat(e.plus || []).map(function (x) { return Object.assign({}, x); });
        charlyIA.history = [{ role: 'assistant', content: 'Bonjour ! Par exemple : « Crée-moi un nouveau rendez-vous demain à 15h chez mon dentiste ».' }];
        charlyIA._historiqueCharge = true; charlyIA.isLoading = false;
        if (typeof tcCharlyEtatPoser === 'function') tcCharlyEtatPoser(null);
        if (typeof _tcHeureEnAttente !== 'undefined') _tcHeureEnAttente = null;
        callAI = async function (messages) { res.modele++; try { res.envoi = JSON.stringify(messages[0]); } catch (x) {} return e.modele; };
        var n0 = charlyIA.history.length;
        for (var p = 0; p < e.phrases.length; p++) { var i = document.getElementById('charlyInput'); i.value = e.phrases[p]; await charlySendMessage(); await attendre(1500); }
        res.reponses = charlyIA.history.slice(n0).filter(function (m) { return m && m.role !== 'user'; }).map(function (m) { return String(m.content || ''); });
      } catch (er) { res.erreur = String(er && er.message || er); }
      R[e.cle] = res;
    }
    R.plusieurs = ['vendredi 4 et samedi 5 tennis', 'lundi 7 et mardi 8 decembre', 'demain et vendredi 4', 'vendredi 4 decembre', 'vendredi le 4', 'vendredi 4/12'].map(function (x) { return tcPlusieursDatesOuRelatif(tcSansAccents(x)); });
    fin(R);
  } catch (e) { fin({ erreur: String(e && e.stack || e) }); }
}, 1200); });</script>`;
// Le mercredi 2 décembre 2026, 16h04 (heure du poste), pour toute la page.
const horloge = `<script>(function () { var V = Date; var dec = new V(2026, 11, 2, 16, 4, 0).getTime() - V.now();
  class D extends V { constructor(...a) { if (a.length === 0) super(V.now() + dec); else super(...a); } static now() { return V.now() + dec; } }
  window.Date = D; })();</script>`;
const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-154-'));
fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + horloge).replace('</body>', () => js + '</body>'));
const args = ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--user-data-dir=' + path.join(dossier, 'pr'), '--window-size=390,844', '--virtual-time-budget=' + (ESSAIS.length * 6000 + 20000), '--dump-dom'];
const r = spawnSync(exe, args.concat(['file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')]), { encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 28 });
try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
let R = null;
try { R = m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { R = null; }
if (!R || R.erreur) { verifie('la page a rejoué les phrases', false, JSON.stringify(R).slice(0, 400)); console.log(ko + ' anomalie(s)'); process.exit(1); }

const J = (x) => JSON.stringify(x);
const tout = (x) => ((x && x.reponses) || []).join('\n');
const bloc = (x) => { const b = tout(x).match(/\[AGENDA\]\s*([\s\S]*?)\s*\[\/AGENDA\]/g) || []; return b.map((s) => s.replace(/\[\/?AGENDA\]/g, '').trim()); };
const vendredi = (x) => { const b = bloc(x); return b.length === 1 && /^2026-12-04 \| 14:00-16:00 \|/.test(b[0]); };
const C = R.charles || {};
verifie('la phrase de Charles : plus de faux « déjà occupé » (le jeudi 3 n’est pas le vendredi 4)', C.reponses && C.reponses.length && !/d[ée]j[àa] occup/i.test(tout(C)) && !/m[ée]dical/i.test(tout(C)), J(C.reponses));
verifie('la phrase de Charles : la carte est le vendredi 4 décembre, 14h-16h, et la phrase le dit', vendredi(C) && /vendredi 4 d[ée]cembre/i.test(tout(C)), J(C.reponses));
verifie('le modèle reçoit la date lue par la page : « vendredi 4 décembre 2026 (2026-12-04) »', C.modele === 1 && /vendredi 4 décembre 2026 \(2026-12-04\)/.test(C.envoi || ''), J([C.modele, (C.envoi || '').slice(-400)]));
const D = R.charlesDemain || {};
verifie('le modèle propose demain (jeudi 3) : la carte revient au vendredi 4 décembre', vendredi(D), J(D.reponses));
const V = R.vraiConflit || {};
verifie('un vrai conflit ce vendredi-là : la page le dit, avec le jour en clair (« vendredi 4 décembre ») et ce qui l’occupe', /vendredi 4 d[ée]cembre/i.test(tout(V)) && /R[ée]union parents/.test(tout(V)) && !/m[ée]dical/i.test(tout(V)), J(V.reponses));
const F = R.cinq || {};
verifie('« vendredi 5 décembre » (un samedi) : Charly le dit et demande, sans carte ni modèle', F.modele === 0 && bloc(F).length === 0 && /5 d[ée]cembre est un samedi, pas un vendredi/.test(tout(F)) && /vendredi 4 d[ée]cembre ou samedi 5 d[ée]cembre \?/.test(tout(F)), J([F.modele, F.reponses]));
const FR = R.cinqReponse || {};
verifie('la réponse « vendredi 4 décembre » reprend la demande, avec son heure : la carte du vendredi 4, 14h-16h', vendredi(FR), J(FR.reponses));
const J4 = R.jeudi4 || {};
verifie('« jeudi 4 decembre » (un vendredi) : Charly demande « jeudi 3 décembre ou vendredi 4 décembre ? »', J4.modele === 0 && bloc(J4).length === 0 && /jeudi 3 d[ée]cembre ou vendredi 4 d[ée]cembre \?/.test(tout(J4)), J([J4.modele, J4.reponses]));
const carteDe = (x) => { const b = bloc(x); return b.length === 1 ? b[0].slice(0, 10) : J(b); };
verifie('« Dentiste vendredi 4 ou samedi 5 a 10h, choisis pour moi » : la carte du modèle (samedi 5) garde sa date', carteDe(R.ouSamedi) === '2026-12-05', J(R.ouSamedi && R.ouSamedi.reponses));
verifie('« Cree un rdv dentiste demain ou vendredi 4 a 10h » : la carte du modèle (vendredi 4) garde sa date', carteDe(R.ouVendredi) === '2026-12-04', J(R.ouVendredi && R.ouVendredi.reponses));
verifie('deux jours restent deux dates (« vendredi 4 et samedi 5 tennis », « lundi 7 et mardi 8 decembre », « demain et vendredi 4 ») ; « vendredi 4 decembre », « vendredi le 4 », « vendredi 4/12 » : une seule', J(R.plusieurs) === J([true, true, true, false, false, false]), J(R.plusieurs));
VARIANTES.forEach((v, i) => {
  const x = R['v' + i] || {};
  verifie('« … ' + v + ' de 14h a 16h … » : la carte est le vendredi 4 décembre, 14h-16h' + (x.modele ? ' ; le modèle reçoit cette date' : ''), vendredi(x) && (!x.modele || /\(2026-12-04\)/.test(x.envoi || '')), J([x.modele, x.reponses]));
});
if (!ok && !ko) { console.log('NON JOUÉ : 0 vérification'); process.exit(1); }
console.log((ko ? ko + ' anomalie(s)' : 'OK') + ' : ' + ok + ' vérifications');
process.exit(ko ? 1 : 0);
