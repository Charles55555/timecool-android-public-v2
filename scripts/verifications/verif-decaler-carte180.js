// Mission 180 (chef, 08/12) : une proposition attend ; « décale à 11h », « décaler à 11h », « mets à 11h », « avance d'une heure »,
// « plutôt 11h » (sans nom ni pronom) recalent la carte : même titre, même type, même suite (« prévenir » seulement après le « oui ») ;
// « Tu la valides ? ». « décale le dentiste à 11h » (un rendez-vous nommé) va toujours à l'agenda. Validée, la carte recalée ne retire
// aucun rendez-vous de l'agenda au titre proche ; une carte qui modifiait un rendez-vous le remplace toujours.
// Mardi 8 décembre 2026, 10h ; sans réseau ; le modèle est compté (jamais appelé ici).
// Usage : node verif-decaler-carte180.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const j = (x) => JSON.stringify(x === undefined ? null : x);

console.log('-- A. Dans le code --');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.decaler180@exemple-timecool.fr', reference: 'REFESSAI180' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p180')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p180', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " charlyIA.config.enabled = true; tcCharlyPret = function () { return true; }; window.__modele = 0;"
  + " tcRelais = async function () { window.__modele++; throw new Error('modele'); }; callOpenAI = async function () { window.__modele++; throw new Error('modele'); };"
  + " navigate('assistant');";
const SUITE = 'Je préviens Paul de ce rendez-vous ?';
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
// Un agenda : « Dentiste » vendredi 11 à 9h, « Kiné » vendredi 11 à 14h ; puis la carte en attente (et sa demande d'avant).
const AGENDA = " events.length = 0; events.push({ id: 'ev_dent', title: 'Dentiste', date: '2026-12-11', startH: 9, startM: 0, endH: 10, endM: 0, mode: 'user', cat: 'sante', calendarId: 'cal_default' },"
  + " { id: 'ev_kine', title: 'Kiné', date: '2026-12-11', startH: 14, startM: 0, endH: 15, endM: 0, mode: 'user', cat: 'sante', calendarId: 'cal_default' });"
  + " try { saveEventsToStorage(); } catch (e) {} charlyIA.history = [];";
const CARTE = (demande, titre, heure, cat, suite) => AGENDA + " charlyIA.history.push({ role: 'user', content: " + j(demande) + " });"
  + " charlyIA.history.push({ role: 'assistant', content: " + j(titre + ', jeudi 10 décembre à ' + heure + 'h : je te propose ceci.\n[AGENDA]\n2026-12-10 | ' + String(heure).padStart(2, '0') + ':00-' + String(heure + 1).padStart(2, '0') + ':00 | ' + titre + ' | ' + cat + '\n[/AGENDA]') + ", tempId: 't180'" + (suite ? ', _followUp: ' + j(suite) : '') + " }); renderCharlyChat(); return 1;";
const DIRE = (p) => " var avant = window.__modele; document.getElementById('charlyInput').value = " + j(p) + "; try { await charlySendMessage(); } catch (e) {}" + ATT(900)
  + " var h = charlyIA.history; var iu = h.map(function (m) { return m.role; }).lastIndexOf('user'); var carte = tcPropositionEnAttente();"
  + " return { apres: h.slice(iu + 1).map(function (m) { return String(m.content || ''); }), carte: carte ? ((String(carte.content).match(/\\[AGENDA\\]([\\s\\S]*?)\\[\\/AGENDA\\]/) || [])[1] || '').trim() : null,"
  + " modele: window.__modele - avant, evts: events.filter(function (e) { return e.mode === 'user'; }).map(function (e) { return [e.title, e.date, e.startH + ':' + String(e.startM).padStart(2, '0'), e.cat]; }).sort() };";

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-180-'));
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
    await js(MONDE + ATT(300));
    // 1. La carte « Réunion avec Paul » (Travail), sa suite « prévenir » ; « décale à 11h », puis « oui ».

    await js(CARTE('Réunion avec Paul jeudi 10h', 'Réunion avec Paul', 10, 'travail', SUITE));
    R.a1 = await js(DIRE('décale à 11h'));
    R.a2 = await js(DIRE('oui') + '');
    R.a2s = await js(ATT(700) + " var h = charlyIA.history; return h.slice(h.map(function (m) { return m.role; }).lastIndexOf('user') + 1).map(function (m) { return String(m.content || ''); });");
    // 2. Les autres formes courtes, chacune sur une carte neuve.
    const FORMES = [['décaler à 11h', '11:00-12:00'], ['mets à 11h', '11:00-12:00'], ['avance d’une heure', '09:00-10:00'], ['repousse à 16h30', '16:30-17:30'],
      ['plutôt 11h', '11:00-12:00'], ['et décale à 11h', '11:00-12:00'], ['décale à 11h stp', '11:00-12:00'], ['décale à 11h merci', '11:00-12:00'], ['décale à 11h s’il te plaît', '11:00-12:00'], ['Décale à 11h, s’il vous plaît.', '11:00-12:00'], ['décale à demain 9h', '09:00-10:00', '2026-12-09']];
    R.formes = [];
    for (const f of FORMES) { await js(CARTE('Réunion avec Paul jeudi 10h', 'Réunion avec Paul', 10, 'travail')); R.formes.push([f, await js(DIRE(f[0]))]); }
    await js(CARTE('Réunion avec Paul jeudi 10h', 'Réunion avec Paul', 10, 'travail'));
    R.meme = await js(DIRE('décale à 10h'));
    // 3. Un rendez-vous nommé : à l'agenda, même quand une carte attend.
    await js(CARTE('Réunion avec Paul jeudi 10h', 'Réunion avec Paul', 10, 'travail'));
    R.nomme = await js(DIRE('décale le dentiste à 11h'));
    // 4. Une carte « Dentiste » (le même titre que celui de vendredi) : recalée puis validée, celui de vendredi reste.
    await js(CARTE('Dentiste jeudi 15h', 'Dentiste', 15, 'sante'));
    R.d1 = await js(DIRE('décale à 17h'));
    R.d2 = await js(DIRE('oui'));
    await js(CARTE('Dentiste jeudi 15h', 'Dentiste', 15, 'sante'));
    R.d3 = await js(DIRE('décale-la à 17h'));
    R.d4 = await js(DIRE('oui'));
    // 5. Une carte qui déplaçait le kiné (« décale le kiné à jeudi ») : recalée, puis validée, elle remplace toujours le kiné de vendredi.
    await js(CARTE('décale le kiné à jeudi', 'Kiné', 14, 'sante'));
    R.k1 = await js(DIRE('décale à 16h'));
    R.k2 = await js(DIRE('oui'));
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (mardi 8 décembre 2026, 10h, sans réseau) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const DENT = ['Dentiste', '2026-12-11', '9:00', 'sante'], KINE = ['Kiné', '2026-12-11', '14:00', 'sante'];
  const a1 = R.a1 || {};
  verifie('« décale à 11h » : « D’accord : la proposition est maintenant jeudi 10 décembre à 11h. Tu la valides ? », sans le modèle',
    j(a1.apres) === j(['D’accord : la proposition est maintenant jeudi 10 décembre à 11h. Tu la valides ?']) && a1.modele === 0, j(a1));
  verifie('… la carte attend toujours, à 11h, même titre, même type (Travail)', a1.carte === '2026-12-10 | 11:00-12:00 | Réunion avec Paul | travail', j(a1.carte));
  verifie('… rien n’est ajouté ni retiré de l’agenda avant le « oui »', j(a1.evts) === j([DENT, KINE]), j(a1.evts));
  verifie('… et pas encore de « prévenir »', !(a1.apres || []).some((x) => /pr[ée]vien/i.test(x)), j(a1.apres));
  const a2 = R.a2 || {};
  verifie('« oui » : « Réunion avec Paul » jeudi 10 à 11h, Travail, dans l’agenda ; le reste ne bouge pas',
    j(a2.evts) === j([DENT, KINE, ['Réunion avec Paul', '2026-12-10', '11:00', 'travail']].sort()), j(a2));
  verifie('… puis, après le « oui » seulement, la suite « Je préviens Paul de ce rendez-vous ? »', (R.a2s || []).indexOf(SUITE) > (R.a2s || []).findIndex((x) => /C'est noté/.test(x)) && (R.a2s || []).findIndex((x) => /C'est noté/.test(x)) > -1, j(R.a2s));
  for (const [f, r] of (R.formes || [])) {
    const x = r || {};
    verifie('« ' + f[0] + ' » : la carte recalée (' + (f[2] || '2026-12-10') + ' ' + f[1] + ', Travail) et « Tu la valides ? », sans le modèle',
      x.carte === (f[2] || '2026-12-10') + ' | ' + f[1] + ' | Réunion avec Paul | travail' && (x.apres || []).length === 1 && /^D’accord : la proposition est maintenant .* Tu la valides \?$/.test(x.apres[0]) && x.modele === 0, j(x));
  }
  const m = R.meme || {};
  verifie('« décale à 10h » (déjà 10h) : « la proposition est bien jeudi 10 décembre à 10h. Tu la valides ? », la carte reste',
    j(m.apres) === j(['D’accord : la proposition est bien jeudi 10 décembre à 10h. Tu la valides ?']) && m.carte === '2026-12-10 | 10:00-11:00 | Réunion avec Paul | travail', j(m));
  const n = R.nomme || {};
  verifie('« décale le dentiste à 11h » : le Dentiste de vendredi passe à 11h (l’agenda), la carte n’est pas recalée',
    j(n.evts) === j([['Dentiste', '2026-12-11', '11:00', 'sante'], KINE]) && !(n.apres || []).some((x) => /la proposition est maintenant/.test(x)) && n.modele === 0, j(n));
  verifie('carte « Dentiste » : « décale à 17h » la recale', (R.d1 || {}).carte === '2026-12-10 | 17:00-18:00 | Dentiste | sante', j(R.d1));
  verifie('… « oui » : jeudi 17h ajouté, le Dentiste de vendredi 9h reste', j((R.d2 || {}).evts) === j([DENT, ['Dentiste', '2026-12-10', '17:00', 'sante'], KINE].sort()), j(R.d2));
  verifie('« décale-la à 17h » puis « oui » : pareil, le Dentiste de vendredi reste', j((R.d4 || {}).evts) === j([DENT, ['Dentiste', '2026-12-10', '17:00', 'sante'], KINE].sort()), j([R.d3, R.d4]));
  verifie('une carte qui déplaçait le kiné, recalée à 16h puis validée : le kiné de vendredi est remplacé (jeudi 16h)',
    (R.k1 || {}).carte === '2026-12-10 | 16:00-17:00 | Kiné | sante' && j((R.k2 || {}).evts) === j([DENT, ['Kiné', '2026-12-10', '16:00', 'sante']]), j([R.k1, R.k2]));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
