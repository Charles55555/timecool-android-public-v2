// Mission 170 bis (chef, 08/12) : les dates des tâches. « … demain 10h » : la tâche prend la date de demain, l’heure reste
// dans le titre (« … à 10h ») ; une heure sans date devant reste aussi dans le titre ; « payer la facture du 15 » : le titre reste entier, sans date.
// Mardi 8 décembre 2026, 10h ; sans réseau ; le modèle est compté (jamais appelé ici).
// Usage : node verif-taches170bis.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 900) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const j = (x) => JSON.stringify(x === undefined ? null : x);
const NL = String.fromCharCode(10);

console.log('-- A. Dans le code --');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.taches170bis@exemple-timecool.fr', reference: 'REFESSAI170B' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p170b')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p170b', '1'); } } catch (e) {}";
// Le monde : Charly prêt, le modèle compté ; une tâche en retard, une du jour, un café à 15h aujourd'hui.
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " charlyIA.config.enabled = true; tcCharlyPret = function () { return true; }; window.__modele = 0;"
  + " tcRelais = async function () { window.__modele++; throw new Error('modele'); }; callOpenAI = async function () { window.__modele++; throw new Error('modele'); };"
  + " tasksList.length = 0; tasksList.push({ id: 'tF', title: 'Payer la facture', dueDate: '2026-12-05', done: false, notes: '', agenda: false, createdAt: '' },"
  + "  { id: 'tB', title: 'Appeler la banque', dueDate: '2026-12-08', done: false, notes: '', agenda: false, createdAt: '' }); saveTasks();"
  + " const m0 = events.filter(function (e) { return e.mode === mode && isCategoryVisible(e.cat) && isCalendarVisible(e.calendarId); })[0] || { mode: mode };"
  + " events.length = 0; events.push(Object.assign({}, m0, { id: 'cafe', title: 'Café avec Hugo', date: '2026-12-08', startH: 15, startM: 0, endH: 16, endM: 0, allDay: false, endDate: undefined, recurrence: undefined }));"
  + " navigate('assistant');"
  // Envoie une phrase, rend la réponse de Charly, le nombre d'appels au modèle, le bandeau.
  + " window.__envoyer = async function (phrase) { charlyIA.history = []; try { _tcQuestionnaire = null; } catch (e) {} const avant = window.__modele;"
  + "  document.getElementById('charlyInput').value = phrase; try { await charlySendMessage(); } catch (e) {} await new Promise(function (r) { setTimeout(r, 600); });"
  + "  const d = charlyIA.history.filter(function (m) { return m.role === 'assistant'; }); const b = document.getElementById('tcAnnivBarre169');"
  + "  return { rep: d.length ? d[d.length - 1].content : null, modele: window.__modele - avant, barre: b && b.classList.contains('show') ? b.textContent : null }; };"
  + " window.__tache = function (titre) { const t = tasksList.find(function (x) { return x.title === titre; }); return t ? [t.title, t.dueDate, t.done] : null; };";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
const ENVOI = (p) => ' return await window.__envoyer(' + JSON.stringify(p) + ');';

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-170b-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore', env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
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
    await cdp('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Paris' });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: PREPARER });
    await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/' }); await pause(2500);
    R.pret = await js(MONDE + ATT(400) + " return typeof window.__envoyer;");
    R.pret = await js(MONDE + ATT(400) + " return typeof window.__envoyer;");
    R.det = await js(" const d = function (p) { const x = tcDetecterTache170(p); return x ? [x.type, x.titre || null, x.date || null] : null; };"
      + " return ['ajoute une tâche : premier rendez-vous avec le notaire demain 10h', 'ajoute une tâche : appeler Paul vendredi à 9h30', 'tâche : voir Léa demain 18:00',"
      + "  'ajoute une tâche : payer la facture du 15', 'ajoute une tâche : acheter du pain 10h', 'ajoute une tâche : réserver un restaurant 20h samedi'].map(d);");
    R.envoi = await js(ENVOI('ajoute une tâche : premier rendez-vous avec le notaire demain 10h'));
    R.t = await js(" return window.__tache('Premier rendez-vous avec le notaire à 10h');");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (mardi 8 décembre 2026, 10h, sans réseau) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  verifie('la page est prête', R.pret === 'function', j(R.pret));
  const d = R.det || [];
  verifie('« … le notaire demain 10h » : la date de demain, l’heure reste dans le titre (« … à 10h »)', j(d[0]) === j(['creer', 'Premier rendez-vous avec le notaire à 10h', '2026-12-09']), j(d[0]));
  verifie('« … appeler Paul vendredi à 9h30 » : vendredi 11, « Appeler Paul à 9h30 »', j(d[1]) === j(['creer', 'Appeler Paul à 9h30', '2026-12-11']), j(d[1]));
  verifie('« … voir Léa demain 18:00 » : demain, « Voir Léa à 18:00 »', j(d[2]) === j(['creer', 'Voir Léa à 18:00', '2026-12-09']), j(d[2]));
  verifie('« payer la facture du 15 » : le titre reste entier, sans date (« du 15 » décrit la facture)', j(d[3]) === j(['creer', 'Payer la facture du 15', null]), j(d[3]));
  verifie('une heure sans date devant reste dans le titre (« acheter du pain 10h »)', j(d[4]) === j(['creer', 'Acheter du pain 10h', null]), j(d[4]));
  verifie('« réserver un restaurant 20h samedi » ne change pas (samedi 12, « 20h » dans le titre)', j(d[5]) === j(['creer', 'Réserver un restaurant 20h', '2026-12-12']), j(d[5]));
  verifie('envoyé à Charly : la tâche, pour mercredi 9 décembre, sans le modèle', j(R.t) === j(['Premier rendez-vous avec le notaire à 10h', '2026-12-09', false]) && R.envoi && R.envoi.modele === 0
    && R.envoi.rep === 'C’est noté dans tes tâches : « Premier rendez-vous avec le notaire à 10h », pour mercredi 9 décembre. Pour l’enlever : « supprime la tâche Premier rendez-vous avec le notaire à 10h » ou touche Annuler.', j([R.envoi, R.t]));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
