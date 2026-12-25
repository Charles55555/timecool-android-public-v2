// Mission 214 (chef, 25/12) : Charly comprend un retard dit en heures. « Préviens Claire que j'aurai 2 heures de retard »,
// « 2h », « 2 h », « 1h30 », « 1 h 30 », « deux heures », « trois heures », « une heure et demie », « 2 heures et quart »,
// « 90 minutes » : en chiffres et en lettres, dans la phrase ou en réponse à « Tu as combien de retard ? » (et après « Plus »).
// Le message pour la personne dit le retard en mots (« 2 heures », jamais « 120 minutes »). Sous une heure, rien ne change
// (« 10 minutes »), et une heure de rendez-vous (« de 9h30 ») n'est jamais prise pour un retard.
// Le vrai parcours dans Chrome, serveur simulé, sans réseau. Noms inventés seulement. Usage : node verif-retard214.js <index.html>
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
function verifie(l, c, d) { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).replace(/\s*\n\s*/g, ' ⏎ ').slice(0, 900) : '')); }
function titre(t) { console.log(''); console.log('-- ' + t + ' --'); }

titre('Dans le code');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);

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
  const R = { cas: [] };
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach((e) => { e.style.display = 'none'; });
    if (typeof hideAuthFlow === 'function') hideAuthFlow();
    navigate('assistant'); await attendre(300);
    tcCharlyPret = function () { return true; };
    let modele = 0;
    tcRelais = async function () { modele++; throw new Error('modele'); };
    TC_BACKEND.estConnecte = function () { return true; };
    tcSyncTour = function () {};
    TC_BACKEND.envoyerMessage = async function () { return { ok: true }; };
    const claire = { id: 'r214_c', name: 'Claire Morel', referenceCompte: 'REF214-C', isTimeCool: true, categories: ['travail'] };
    const reunion = { id: 'r214_rdv', mode: 'user', date: '2026-12-11', startH: 9, startM: 30, endH: 10, endM: 30, title: 'Réunion avec Claire', cat: 'travail', contact: 'r214_c' };
    const texte = (m) => String((m && m.content) || '').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/[\u00a0\u202f]/g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim();
    const poser = () => {
      try { if (typeof _tcDemo !== 'undefined' && _tcDemo) tcQuitterDemo({ sansRetour: true }); } catch (e) {}
      contactsList = [Object.assign({}, claire)]; saveContacts();
      events = [JSON.parse(JSON.stringify(reunion))];
      charlyIA.history.length = 0; try { _tcQuestionnaire = null; } catch (e) {} renderCharlyChat();
    };
    const dire = async (t) => { document.getElementById('charlyInput').value = t; await charlySendMessage(); await attendre(1800); };
    const boutons = () => Array.from(document.querySelectorAll('#charlyChatBody button')).filter((b) => !b.disabled).map((b) => b.textContent.trim());
    // Une phrase, puis, au besoin, la réponse à la question (ou le bouton à toucher, puis la réponse).
    const jouer = async (nom, phrase, reponse, bouton, reponse2) => {
      poser();
      await dire(phrase);
      const o = { nom: nom };
      o.question = charlyIA.history.map(texte).join('\n');
      if (bouton) {
        const b = Array.from(document.querySelectorAll('#charlyChatBody button')).filter((x) => x.textContent.indexOf(bouton) > -1 && !x.disabled).pop();
        o.bouton = !!b;
        if (b) { b.click(); await attendre(1500); }
        o.question2 = charlyIA.history.map(texte).join('\n');
      }
      if (reponse) await dire(reponse);
      if (reponse2) await dire(reponse2);
      o.bulles = charlyIA.history.map(texte);
      o.boutons = boutons();
      return o;
    };
    const PHRASES = [
      ['2 heures', 'deux heures'], ['2h', 'deux heures'], ['2 h', 'deux heures'], ['1h30', 'une heure et demie'], ['1 h 30', 'une heure et demie'],
      ['deux heures', 'deux heures'], ['trois heures', 'trois heures'], ['une heure et demie', 'une heure et demie'],
      ['2 heures et quart', 'deux heures et quart'], ['90 minutes', 'une heure et demie']
    ];
    for (const p of PHRASES) R.cas.push(Object.assign(await jouer('phrase', 'Préviens Claire que j’aurai ' + p[0] + ' de retard'), { dit: p[0] }));
    for (const p of PHRASES) R.cas.push(Object.assign(await jouer('reponse', 'Préviens Claire que j’aurai du retard', p[0]), { dit: p[0] }));
    R.plus = await jouer('plus', 'Préviens Claire que j’aurai du retard', null, 'Plus', '2h');
    R.dix = await jouer('dix', 'Préviens Claire que j’aurai 10 minutes de retard');
    R.vingt = await jouer('vingt', 'Préviens Claire que j’aurai du retard', null, '20 min');
    R.quart = await jouer('quart', 'Préviens Claire que j’aurai un quart d’heure de retard');
    R.une = await jouer('une', 'Préviens Claire que j’aurai une heure de retard');
    R.heureRdv = await jouer('heureRdv', 'Préviens Claire que j’aurai du retard pour notre réunion de 9h30');
    R.heureRdv2 = await jouer('heureRdv2', 'Préviens Claire que j’aurai 2h de retard pour notre réunion de 9h30');
    R.modele = modele;
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function lancer(largeur) {
  const compte = JSON.stringify({ firstname: 'Lucie', lastname: 'Essai', email: 'lucie.retard214@exemple-timecool.fr', reference: 'REFESSAIRETARD214' });
  const tete = '<script>(function () { window.__erreurs = [];'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' var Vrai = Date; var T = new Vrai(2026, 11, 11, 8, 0, 0).getTime(), t0 = Vrai.now();'
    + ' window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new Vrai(T + (Vrai.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(Vrai, [null].concat([].slice.call(arguments)))) : new Vrai(T + (Vrai.now() - t0)); };'
    + ' window.Date.prototype = Vrai.prototype; window.Date.now = function () { return T + (Vrai.now() - t0); }; window.Date.UTC = Vrai.UTC; window.Date.parse = Vrai.parse;'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); } catch (e) {}'
    + ' })();</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-retard214-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=' + largeur + ',900', '--virtual-time-budget=900000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

const j = JSON.stringify;
const tout = (l) => (l || []).join('\n').replace(/[\u00a0\u202f]/g, ' ');
const echap = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// La carte de Charly puis le message : « Ok, tu es en retard de 2 heures : je préviens Claire… », « … 2 heures de retard… Je serai là vers 11h30. »
function carte(o, mots, arrivee) {
  const t = tout(o.bulles);
  return new RegExp('Ok, tu es en retard de ' + echap(mots) + ' : je préviens Claire, pour « Réunion avec Claire »').test(t)
    && new RegExp('« Bonjour Claire,[^»]*' + echap(mots) + ' de retard[^»]*Je serai là vers ' + echap(arrivee) + '\\.') .test(t)
    && !/\d{3} minutes/.test(t) && /Je lui envoie \?/.test(t) && o.boutons.some((b) => /Oui, envoie/.test(b));
}
const ATTENDU = {
  '2 heures': ['2 heures', '11h30'], '2h': ['2 heures', '11h30'], '2 h': ['2 heures', '11h30'], '1h30': ['1 heure et demie', '11h'], '1 h 30': ['1 heure et demie', '11h'],
  'deux heures': ['2 heures', '11h30'], 'trois heures': ['3 heures', '12h30'], 'une heure et demie': ['1 heure et demie', '11h'],
  '2 heures et quart': ['2 heures et quart', '11h45'], '90 minutes': ['1 heure et demie', '11h']
};

titre('Dans Chrome : un retard dit en heures (vendredi 11/12/2026, 8h ; « Réunion avec Claire » à 9h30)');
const T = lancer(500);
if (T.erreur || T.exception || !T.cas || !T.cas.length) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 900));
else {
  T.cas.filter((o) => o.nom === 'phrase').forEach((o) => {
    const a = ATTENDU[o.dit];
    verifie('« Préviens Claire que j’aurai ' + o.dit + ' de retard » : « Ok, tu es en retard de ' + a[0] + ' », message « … ' + a[0] + ' de retard… Je serai là vers ' + a[1] + '. »', carte(o, a[0], a[1]), tout(o.bulles));
  });
  T.cas.filter((o) => o.nom === 'reponse').forEach((o) => {
    const a = ATTENDU[o.dit];
    verifie('« Tu as combien de retard ? », réponse « ' + o.dit + ' » : ' + a[0] + ', arrivée vers ' + a[1], /Tu as combien de retard \?/.test(o.question) && carte(o, a[0], a[1]), tout(o.bulles));
  });
  verifie('« Plus (je tape un nombre) », puis « 2h » : 2 heures, arrivée vers 11h30', T.plus.bouton && /Combien de minutes \? Tape un nombre\./.test(T.plus.question2) && carte(T.plus, '2 heures', '11h30'), tout(T.plus.bulles));
  verifie('sous une heure, rien ne change : « 10 minutes de retard » → « Ok, tu es en retard de 10 minutes », message « … 10 minutes de retard… vers 9h40. »', carte(T.dix, '10 minutes', '9h40'), tout(T.dix.bulles));
  verifie('le bouton « 20 min » ne change pas : 20 minutes, arrivée vers 9h50', T.vingt.bouton && carte(T.vingt, '20 minutes', '9h50'), tout(T.vingt.bulles));
  verifie('« un quart d’heure de retard » ne change pas : 15 minutes, arrivée vers 9h45', carte(T.quart, '15 minutes', '9h45'), tout(T.quart.bulles));
  verifie('« une heure de retard » : « 1 heure », arrivée vers 10h30', carte(T.une, '1 heure', '10h30'), tout(T.une.bulles));
  verifie('« … pour notre réunion de 9h30 » : l’heure du rendez-vous n’est pas un retard, Charly demande « Tu as combien de retard ? »',
    /Tu as combien de retard \?/.test(tout(T.heureRdv.bulles)) && !/tu es en retard de/.test(tout(T.heureRdv.bulles)), tout(T.heureRdv.bulles));
  verifie('« 2h de retard pour notre réunion de 9h30 » : 2 heures, arrivée vers 11h30', carte(T.heureRdv2, '2 heures', '11h30'), tout(T.heureRdv2.bulles));
  verifie('tout se fait sans le modèle d’IA', T.modele === 0, T.modele);
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
