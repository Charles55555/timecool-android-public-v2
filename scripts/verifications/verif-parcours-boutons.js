// Correctif « Créer mon agenda » (Charles, 06/12/2026 23h52, compte lucas.bertin.video, agenda vide) : la liste cochée partait
// sur « Voici ce qui est libre dans les deux semaines… » et une fausse « Proposition d'agenda » de 8h à 19h (le mot « chercher »
// de « chercher les enfants à l'école » suivi de « rendez-vous médicaux » = « cherche-moi un rendez-vous »).
// A. La page : les boutons de Charly envoient par tcEnvoyerDepuisBouton (la provenance), jamais en posant le texte puis
//    charlySendMessage() ; le détecteur de créneaux ne prend « chercher » que s'il porte sur le créneau.
// B. Le vrai parcours, dans Chrome, sans réseau (le modèle simulé répond une question ET une carte) :
//    - les cases de Charles, toutes les cases, une seule, aucune : le modèle reçoit la phrase, une seule fois ; jamais de créneaux
//      libres, jamais de « Proposition d'agenda » ni de bouton « Valider mon agenda », aucun rendez-vous ajouté ; la question reste ;
//    - « Réserver » : pareil ;
//    - la provenance ne déborde pas : ensuite, « quand suis-je libre jeudi ? » tapé donne toujours les créneaux, sans modèle ;
//    - la même phrase TAPÉE (sans bouton) ne part pas non plus sur les créneaux libres ;
//    - « cherche-moi un rendez-vous jeudi » tapé : toujours les créneaux.
// Usage : node verif-parcours-boutons.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
function fonction(nom) {
  const d = page.indexOf('function ' + nom + '(');
  if (d < 0) return null;
  let n = 0;
  for (let j = page.indexOf('{', d); j < page.length; j++) { if (page[j] === '{') n++; else if (page[j] === '}') { n--; if (!n) return page.slice(d, j + 1); } }
  return null;
}

console.log('-- A. La page --');
const valider = fonction('validateAgendaChecklist') || '', rapide = fonction('charlyQuickAction') || '';
verifie('tcEnvoyerDepuisBouton et tcParcoursVersModele existent', !!fonction('tcEnvoyerDepuisBouton') && !!fonction('tcParcoursVersModele'));
verifie('« Créer mon agenda » envoie ses deux phrases par tcEnvoyerDepuisBouton', (valider.match(/tcEnvoyerDepuisBouton\(/g) || []).length === 2 && !/charlySendMessage\(/.test(valider), valider.slice(0, 200));
verifie('« Réserver » (et le trajet de la démo simulée) aussi', /tcEnvoyerDepuisBouton\(prompt\)/.test(rapide) && !/value = prompt;\s*charlySendMessage/.test(rapide));
verifie('charlySendMessage lit la provenance avant tout détecteur', (() => { const s = fonction('charlySendMessage') || ''; const a = s.indexOf('tcParcoursVersModele('), b = s.indexOf('tcJourEnAttenteRepondu154'); return a > 0 && b > a; })());
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const horloge = (quand) => "(function () { const R = Date, d = new R('" + quand + "').getTime() - R.now();"
  + " function D() { const a = Array.prototype.slice.call(arguments); if (!(this instanceof D)) return new R(R.now() + d).toString();"
  + " return a.length ? new (Function.prototype.bind.apply(R, [null].concat(a)))() : new R(R.now() + d); }"
  + " D.prototype = R.prototype; D.now = function () { return R.now() + d; }; D.parse = R.parse; D.UTC = R.UTC; window.Date = D; })();";
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.parcours@exemple-timecool.fr', reference: 'REFESSAIPARCOURS' });
const PREPARER = "try { if (!sessionStorage.getItem('__pp')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__pp', '1'); } } catch (e) {}";
// Le modèle simulé : une question ET une carte (la carte ne doit jamais s'afficher à la première réponse d'un parcours).
const DET_OUI = ['cherche-moi pour jeudi un créneau avec Marc', 'cherche moi demain un créneau', 'cherche-moi vite un rdv', 'cherche-moi deux créneaux pour voir Marie',
  'propose-moi, si possible, un créneau avec Paul', 'trouve-moi, pour jeudi, un créneau avec Marc', 'cherche-moi un créneau avec Paul jeudi', 'peux-tu me chercher un rendez-vous jeudi ?',
  'cherche un moment libre cette semaine', 'passer chercher Paul puis trouver un créneau avec Marie', 'cherche-moi un rendez-vous jeudi', 'tu peux me chercher un rdv lundi ?'];
const DET_NON = ["aller chercher les enfants à l'école, rendez-vous médicaux", "aller chercher les enfants à l'école rendez-vous médicaux",
  "Voici ce que j'ai dans ma vie quotidienne sport régulier chercher les enfants à l’école rendez-vous médicaux travail avec horaires fixes courses",
  "voici ce que j'ai dans ma vie quotidienne sport regulier chercher les enfants a l’ecole rendez-vous medicaux", 'je vais chercher Paul puis rendez-vous chez le médecin',
  'passer chercher le colis avant le rendez-vous'];
const REPONSE ='Commençons par le sport : quels jours et à quelle heure ?\n[AGENDA]\n2026-12-07 | 08:00-19:00 | Rendez-vous | travail\n[/AGENDA]';

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-parcours-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  let ws = null;
  const R = {};
  try {
    let cible = null;
    for (let i = 0; i < 60 && !cible; i++) { try { cible = (await (await fetch('http://127.0.0.1:' + pd + '/json/list')).json()).find((x) => x.type === 'page'); } catch (e) {} if (!cible) await pause(250); }
    ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
    let id = 0; const att = new Map();
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && att.has(d.id)) { att.get(d.id)(d); att.delete(d.id); } };
    const cdp = (method, params = {}) => new Promise((ok2) => { const i = ++id; att.set(i, ok2); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async (e) => { const d = await cdp('Runtime.evaluate', { expression: '(async function () { ' + e + ' })()', awaitPromise: true, returnByValue: true });
      if (d.result && d.result.exceptionDetails) return { erreur: JSON.stringify(d.result.exceptionDetails).slice(0, 400) }; return d.result && d.result.result ? d.result.result.value : null; };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: PREPARER });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: horloge('2026-12-06T23:52:00') });
    // Un essai : la page rechargée, agenda vide, le modèle simulé ; `geste` est le code du bouton, `ensuite` des phrases tapées.
    const essai = async (geste, ensuite) => {
      await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/?t=' + Date.now() }); await pause(2500);
      return js("document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
        + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
        + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; } catch (e) {}"
        + " if (typeof tcSupprimerExemples === 'function') await tcSupprimerExemples(); _dispoData = null;"
        + " const recus = []; const REP = " + JSON.stringify(REPONSE) + ";"
        + " tcRelais = async function (f, corps) { recus.push(JSON.stringify(corps)); return { ok: true, status: 200, json: async function () { return { choices: [{ message: { content: REP } }], content: [{ type: 'text', text: REP }], usage: {} }; } }; };"
        + " tcCharlyPret = function () { return true; }; charlyIA.config.enabled = true; charlyIA.config.demoMode = false;"
        + " navigate('assistant'); charlyIA.history.length = 0; const avant = events.length;"
        + geste
        + " await new Promise(function (r) { setTimeout(r, 1500); });"
        + " const apresBouton = { recus: recus.length, h: charlyIA.history.map(function (m) { return { r: m.role, c: String(m.content || ''), n: m.nature || '' }; }),"
        + "   texte: (document.getElementById('charlyChatBody') || {}).innerText || '', events: events.length - avant };"
        + " const tapees = []; for (const p of " + JSON.stringify(ensuite || []) + ") { const n0 = recus.length, h0 = charlyIA.history.length; document.getElementById('charlyInput').value = p; await charlySendMessage(); await new Promise(function (r) { setTimeout(r, 600); });"
        + "   tapees.push({ p: p, modele: recus.length - n0, rep: charlyIA.history.slice(h0).filter(function (m) { return m.role === 'assistant'; }).map(function (m) { return String(m.content || ''); }).join(' | ') }); }"
        + " return { bouton: apresBouton, recus: recus, tapees: tapees };");
    };
    const cocher = (ids) => " _agendaChecked = new Set(" + JSON.stringify(ids) + "); validateAgendaChecklist();";
    R.charles = await essai(cocher(['sport', 'kids_school', 'medical', 'work', 'shopping']), ['quand suis-je libre jeudi ?']);
    R.toutes = await essai(cocher(['sport', 'walk', 'kids_school', 'family', 'medical', 'meds', 'work', 'meetings', 'shopping', 'admin', 'cooking']));
    R.une = await essai(cocher(['medical']));
    R.aucune = await essai(cocher([]));
    R.reserver = await essai(" charlyQuickAction('reserver');");
    // Le détecteur seul : les demandes de l'examen restent des demandes ; « chercher les enfants à l'école … rendez-vous » n'en est pas.
    R.detecteur = await js("const OUI = " + JSON.stringify(DET_OUI) + ", NON = " + JSON.stringify(DET_NON) + ";"
      + " return { oui: OUI.filter(function (p) { return !detecterDemandeCreneau(p); }), non: NON.filter(function (p) { return !!detecterDemandeCreneau(p); }) };");
    R.tapee = await essai('', ["Voici ce que j'ai dans ma vie quotidienne : sport régulier, chercher les enfants à l’école, rendez-vous médicaux, travail avec horaires fixes, courses. Aide-moi à organiser mon agenda en me posant les questions nécessaires, une par une, pour chaque élément.", 'cherche-moi un rendez-vous jeudi']);
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Le vrai parcours, dans Chrome (agenda vide, modèle simulé) --');
  if (R.erreur) verifie('la page joue les parcours', false, R.erreur);
  const LIBRES = /libre dans les|Voici ce qui est libre|Proposition d.agenda|Valider mon agenda/i;
  const parcours = (nom, x, phrase) => {
    const b = (x && x.bouton) || {};
    if (x && x.erreur) { verifie(nom + ' : la page répond', false, x.erreur); return; }
    const dernier = (b.h || []).filter((m) => m.r === 'assistant').slice(-1)[0] || { c: '', n: '' };
    verifie(nom + ' : le modèle reçoit la phrase, une seule fois', b.recus === 1 && phrase.test(x.recus[0] || ''), b.recus + ' ' + String(x.recus && x.recus[0]).slice(-300));
    verifie(nom + ' : jamais de créneaux libres ni de « Proposition d\'agenda »', !LIBRES.test(b.texte || ''), (b.texte || '').slice(-400));
    verifie(nom + ' : la question de Charly, sans carte ni rendez-vous ajouté', /quels jours/.test(dernier.c) && !/\[AGENDA\]/.test(dernier.c) && dernier.n === 'question' && b.events === 0, JSON.stringify(dernier) + ' events ' + b.events);
  };
  parcours('les cases de Charles', R.charles, /sport régulier, chercher les enfants à l’école, rendez-vous médicaux, travail avec horaires fixes, courses\. Aide-moi/);
  parcours('toutes les cases', R.toutes, /préparation des repas\. Aide-moi/);
  parcours('une seule case', R.une, /quotidienne : rendez-vous médicaux\. Aide-moi/);
  parcours('aucune case', R.aucune, /rien de particulier à planifier/);
  parcours('« Réserver »', R.reserver, /faire une réservation/);
  const t1 = (R.charles && R.charles.tapees && R.charles.tapees[0]) || {};
  verifie('ensuite, « quand suis-je libre jeudi ? » tapé : les créneaux, sans le modèle (la provenance ne déborde pas)', t1.modele === 0 && /libre/i.test(t1.rep || ''), JSON.stringify(t1));
  const d = R.detecteur || {};
  verifie('le détecteur : ' + DET_OUI.length + ' demandes restent des demandes (incises, « demain », « vite », « deux »)', d.oui && d.oui.length === 0, JSON.stringify(d.oui || d));
  verifie('le détecteur : ' + DET_NON.length + ' phrases « aller / chercher quelqu\'un … rendez-vous » n\'en sont pas', d.non && d.non.length === 0, JSON.stringify(d.non || d));
  const t2 = (R.tapee && R.tapee.tapees) || [];
  verifie('la même phrase tapée au clavier : jamais les créneaux libres', t2[0] && !LIBRES.test(t2[0].rep), JSON.stringify(t2[0]));
  verifie('« cherche-moi un rendez-vous jeudi » tapé : toujours les créneaux de jeudi', t2[1] && t2[1].modele === 0 && /jeudi/i.test(t2[1].rep), JSON.stringify(t2[1]));
  console.log(ko ? ko + ' anomalie(s) sur ' + (ok + ko) : 'OK : ' + ok + ' vérifications');
  process.exit(ko ? 1 : 0);
})();
