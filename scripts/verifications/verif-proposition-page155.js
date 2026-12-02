// Mission 155 (contrôle de nuit du 02/12/2026, 18h39, vrai modèle : 6 écarts sur 28). Les phrases longues partent au modèle, qui
// recevait la date juste et répondait pourtant sans carte : « vendredi 4 décembre 2026 est déjà passée », « je ne peux pas au-delà de
// 14 jours », « pour quel jour ? ». Ici, un faux modèle redit EXACTEMENT ces réponses-là. Joué le mercredi 2 décembre 2026 à 18h39 :
// - demande de création complète (jour, heure, objet) : la page propose elle-même la carte du jour lu, avec le jour en entier ;
// - « dans 1 an » : la carte du 2 décembre 2027 (aucune limite de 14 jours dans la page) ;
// - un vrai conflit ce jour-là : la page le dit, jour en entier ; une heure déjà passée aujourd'hui : elle le dit et propose demain ;
// - demande incomplète (sans heure) et modèle qui dit « déjà passée » : la page demande l'heure, jour en entier ; la réponse « 15h »
//   donne la carte ; un modèle qui demande l'heure sans contredire le jour garde sa phrase ;
// - une consultation n'est jamais transformée en proposition.
// Usage : node verif-proposition-page155.js <index.html>   (TC_CHROME)
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 600) : '')); };
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }

const L = (e) => 'Crée-moi un nouveau rendez-vous ' + e + ' de 14h à 16h pour jouer au foot avec les copains du quartier';
// Les vraies réponses du modèle, relevées par le contrôle de nuit le 02/12/2026 à 18h39.
const ESSAIS = [
  { cle: 'cinqJours', phrases: [L('dans 5 jours')], modele: 'Pour quel jour souhaites-tu jouer au foot ?', att: '2026-12-07', jour: 'lundi 7 decembre' },
  { cle: 'semaine', phrases: [L('dans 1 semaine')], modele: 'Je vais créer ce rendez-vous pour jouer au foot. Quel est le titre que tu souhaites donner à cet événement ?', att: '2026-12-09', jour: 'mercredi 9 decembre' },
  { cle: 'mois', phrases: [L('dans 1 mois')], modele: 'Pour quel jour précis veux-tu planifier ce rendez-vous dans un mois ?', att: '2027-01-02', jour: 'samedi 2 janvier' },
  { cle: 'an', phrases: [L('dans 1 an')], modele: 'Je ne peux pas créer de rendez-vous dans un an. Peux-tu me donner une date précise dans les 14 prochains jours ?', att: '2027-12-02', jour: 'jeudi 2 decembre' },
  { cle: 'premier', phrases: [L('le 1er')], modele: 'Je ne peux pas créer de rendez-vous pour le vendredi 1er janvier 2027, car cette date est déjà passée. Peux-tu choisir une autre date ?', att: '2027-01-01', jour: 'vendredi 1(?:er)? janvier' },
  { cle: 'charles', phrases: [L('vendredi 4 decembre')], modele: 'La date que tu mentionnes, vendredi 4 décembre 2026, est déjà passée. Peux-tu me donner un autre jour pour planifier ce rendez-vous ?', att: '2026-12-04', jour: 'vendredi 4 decembre' },
  { cle: 'conflit', phrases: [L('vendredi 4 decembre')], modele: 'La date que tu mentionnes, vendredi 4 décembre 2026, est déjà passée.', plus: [{ id: 'v4', title: 'Réunion parents', date: '2026-12-04', startH: 14, startM: 0, endH: 18, endM: 0, mode: 'user', cat: 'perso' }] },
  { cle: 'passee', phrases: [L('aujourd’hui')], modele: 'Pour quel jour ?' },
  { cle: 'sansHeure', phrases: ['Crée-moi un nouveau rendez-vous vendredi 4 decembre pour jouer au foot avec les copains du quartier', '15h'], modele: 'Cette date, vendredi 4 décembre 2026, est déjà passée.' },
  { cle: 'sansHeureJuste', phrases: ['Crée-moi un nouveau rendez-vous vendredi 4 decembre pour jouer au foot avec les copains du quartier'], modele: 'À quelle heure veux-tu jouer au foot vendredi 4 décembre ?' },
  { cle: 'consulte', phrases: ['Qu’est-ce que j’ai vendredi 4 decembre de 14h à 16h avec les copains du quartier pour le foot'], modele: 'Vendredi 4 décembre, tu as : Marche ou vélo de 18h à 19h.' }
];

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
    var BASE = [{ id: 'm4', title: 'Marche ou vélo', date: '2026-12-04', startH: 18, startM: 0, endH: 19, endM: 0, mode: 'user', cat: 'sport' }];
    var R = {};
    for (var k = 0; k < ESSAIS.length; k++) {
      var e = ESSAIS[k], res = { modele: 0 };
      try {
        events = BASE.concat(e.plus || []).map(function (x) { return Object.assign({}, x); });
        charlyIA.history = [{ role: 'assistant', content: 'Par exemple : « Crée-moi un nouveau rendez-vous demain à 15h chez mon dentiste ».' }];
        charlyIA._historiqueCharge = true; charlyIA.isLoading = false;
        if (typeof tcCharlyEtatPoser === 'function') tcCharlyEtatPoser(null);
        if (typeof _tcHeureEnAttente !== 'undefined') _tcHeureEnAttente = null;
        callAI = async function () { res.modele++; return e.modele; };
        var n0 = charlyIA.history.length;
        for (var p = 0; p < e.phrases.length; p++) { var i = document.getElementById('charlyInput'); i.value = e.phrases[p]; await charlySendMessage(); await attendre(1500); }
        res.rep = charlyIA.history.slice(n0).filter(function (m) { return m && m.role !== 'user'; }).map(function (m) { return String(m.content || ''); }).join('\\n');
      } catch (er) { res.erreur = String(er && er.message || er); }
      R[e.cle] = res;
    }
    fin(R);
  } catch (e) { fin({ erreur: String(e && e.stack || e) }); }
}, 1200); });</script>`;
const horloge = `<script>(function () { var V = Date; var dec = new V(2026, 11, 2, 18, 39, 0).getTime() - V.now();
  class D extends V { constructor(...a) { if (a.length === 0) super(V.now() + dec); else super(...a); } static now() { return V.now() + dec; } }
  window.Date = D; })();</script>`;
const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-155-'));
fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + horloge).replace('</body>', () => js + '</body>'));
const r = spawnSync(exe, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--user-data-dir=' + path.join(dossier, 'pr'), '--window-size=390,844', '--virtual-time-budget=' + (ESSAIS.length * 8000 + 20000), '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')], { encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 28 });
try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
let R = null;
try { R = m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { R = null; }
if (!R || R.erreur) { console.log('ÉCHEC : la page n’a pas rejoué les phrases — ' + JSON.stringify(R).slice(0, 300)); process.exit(1); }
const sa = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const cartes = (x) => (String((x && x.rep) || '').match(/\[AGENDA\][\s\S]*?\[\/AGENDA\]/g) || []).map((c) => c.replace(/\[\/?AGENDA\]/g, '').trim());
const prose = (x) => String((x && x.rep) || '').replace(/\[AGENDA\][\s\S]*?\[\/AGENDA\]/g, ' ');
const J = (x) => JSON.stringify(x);
ESSAIS.slice(0, 6).forEach((e) => {
  const x = R[e.cle] || {}, c = cartes(x);
  verifie('le modèle répond « ' + e.modele.slice(0, 70) + '… » à « …' + e.phrases[0].slice(32, 60) + '… » : la page propose ' + e.att + ', 14h-16h, avec le jour en entier',
    x.modele === 1 && c.length === 1 && c[0].indexOf(e.att + ' | 14:00-16:00 |') === 0 && new RegExp(e.jour).test(sa(prose(x))) && !/deja pass|14 prochains/.test(sa(prose(x))), J(x));
});
const C = R.conflit || {};
verifie('un vrai conflit vendredi 4 : la page le dit (« Vendredi 4 décembre 2026 à 14h, tu as déjà « Réunion parents » ») et ne dit jamais « déjà passée »', /vendredi 4 decembre 2026 a 14h, tu as deja/.test(sa(C.rep)) && /Réunion parents/.test(C.rep || '') && !/deja passee/.test(sa(C.rep)), J(C));
const P = R.passee || {}, cp = cartes(P);
verifie('aujourd’hui 14h, déjà passé à 18h39 : la page le dit et propose demain, jeudi 3 décembre, 14h-16h', /deja passe/.test(sa(P.rep)) && cp.length === 1 && cp[0].indexOf('2026-12-03 | 14:00-16:00') === 0 && /jeudi 3 decembre/.test(sa(prose(P))), J(P));
const S = R.sansHeure || {}, cs = cartes(S);
verifie('sans heure, modèle « déjà passée » : la page demande « Vendredi 4 décembre 2026 : à quelle heure ? » ; « 15h » donne la carte du 4, 15h', /Vendredi 4 décembre 2026 : à quelle heure \?/.test(S.rep || '') && cs.length === 1 && cs[0].indexOf('2026-12-04 | 15:00-16:00') === 0 && !/deja passee/.test(sa(S.rep)), J(S));
const SJ = R.sansHeureJuste || {};
verifie('sans heure, le modèle demande l’heure sans contredire le jour : sa phrase reste', /À quelle heure veux-tu jouer au foot vendredi 4 décembre \?/.test(SJ.rep || '') && !cartes(SJ).length, J(SJ));
const CO = R.consulte || {};
verifie('une consultation n’est jamais transformée en proposition', !cartes(CO).length && /Marche ou vélo/.test(CO.rep || ''), J(CO));
if (!ok && !ko) { console.log('NON JOUÉ : 0 vérification'); process.exit(1); }
console.log((ko ? ko + ' anomalie(s)' : 'OK') + ' : ' + ok + ' vérifications');
process.exit(ko ? 1 : 0);
