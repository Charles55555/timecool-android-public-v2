// Mission 179 (chef, 08/12) : « pourquoi samedi ? », « pourquoi 10h ? » sur une proposition qui attend : Charly répond au
// pourquoi en une ou deux phrases vraies (ce que la demande disait, ce qui est pris, Mes disponibilités), sans le modèle ; la
// proposition reste et se valide ensuite. Une autre phrase (« pourquoi pas jeudi à 14h ») suit son chemin d'avant.
// Mardi 8 décembre 2026, 10h ; sans réseau ; le modèle est compté (jamais appelé ici).
// Usage : node verif-pourquoi179.js <index.html>   (TC_CHROME)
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
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.pourquoi179@exemple-timecool.fr', reference: 'REFESSAI179' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p179')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p179', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " charlyIA.config.enabled = true; tcCharlyPret = function () { return true; }; window.__modele = 0;"
  + " tcRelais = async function () { window.__modele++; throw new Error('modele'); }; callOpenAI = async function () { window.__modele++; throw new Error('modele'); };"
  + " events.length = 0; events.push({ id: 'new_1', title: 'Réunion', date: '2026-12-10', startH: 9, startM: 30, endH: 10, endM: 30, mode: 'user', cat: 'perso', calendarId: 'cal_default' });"
  + " try { saveEventsToStorage(); } catch (e) {} navigate('assistant');";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
// Envoie une phrase, garde la conversation ; rend ce que Charly a dit après, la carte en attente, le modèle.
const DIRE = (p) => " const avant = window.__modele; document.getElementById('charlyInput').value = " + JSON.stringify(p) + "; try { await charlySendMessage(); } catch (e) {}" + ATT(600)
  + " const h = charlyIA.history; const iu = h.map(function (m) { return m.role; }).lastIndexOf('user'); const carte = tcPropositionEnAttente();"
  + " return { apres: h.slice(iu + 1).map(function (m) { return String(m.content || ''); }), carte: carte ? (tcCarteInfos(carte) || {}) : null, modele: window.__modele - avant, pourquoi: h.some(function (m) { return m._pourquoi179; }) };";

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-179-'));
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
    // 1. Le jour et l'heure dits : « Dentiste samedi à 10h », puis « pourquoi samedi ? », « pourquoi 10h ? », puis « oui ».
    R.a0 = await js(MONDE + ATT(300) + " charlyIA.history = [];" + DIRE('Dentiste samedi à 10h'));
    R.a1 = await js(DIRE('pourquoi samedi ?'));
    R.a2 = await js(DIRE('et pourquoi 10h ?'));
    R.a3 = await js(DIRE('oui') + '');
    R.a3e = await js(" return events.filter(function (e) { return /Dentiste/.test(e.title); }).map(function (e) { return [e.date, e.startH]; });");
    // 2. Une heure choisie par Charly (aucune dite) : jeudi, et la réunion de 9h30 ; Mes disponibilités ce jour-là : 14h-18h.
    R.b0 = await js(" charlyIA.history = []; _dispoData = { pro: [{ jours: [4], debut: '14:00', fin: '18:00' }] }; charlyIA.history.push({ role: 'user', content: 'Coiffeur jeudi' }); charlyIA.history.push({ role: 'assistant', content: 'Coiffeur, jeudi 10 décembre à 15h : je te propose ceci.\\n[AGENDA]\\n2026-12-10 | 15:00-16:00 | Coiffeur | rdv\\n[/AGENDA]', tempId: 't179c' }); renderCharlyChat(); return { carte: tcCarteInfos(tcPropositionEnAttente()) };");
    R.b1 = await js(DIRE('pourquoi cette heure ?'));
    // 3. Une carte qui croise un rendez-vous : la réponse le dit.
    R.c0 = await js(" charlyIA.history = []; _dispoData = {}; charlyIA.history.push({ role: 'user', content: 'Kiné jeudi' }); charlyIA.history.push({ role: 'assistant', content: 'Kiné, jeudi 10 décembre à 10h : je te propose ceci.\\n[AGENDA]\\n2026-12-10 | 10:00-11:00 | Kiné | rdv\\n[/AGENDA]', tempId: 't179' }); renderCharlyChat();" + DIRE('pourquoi jeudi ?'));
    // 3 bis. Le scénario de l'examen, puis trois rendez-vous croisés (les deux premiers nommés, puis « et 1 autre »).
    R.e0 = await js(" charlyIA.history = []; _dispoData = {}; events.length = 0; events.push({ id: 'new_9', title: 'Réunion équipe', date: '2026-12-09', startH: 14, startM: 0, endH: 15, endM: 0, mode: 'user', cat: 'perso', calendarId: 'cal_default' }); saveEventsToStorage();" + " charlyIA.history.push({ role: 'user', content: 'Réunion demain à 14h' }); charlyIA.history.push({ role: 'assistant', content: 'Réunion, mercredi 9 décembre à 14h : je te propose ceci.\\n[AGENDA]\\n2026-12-09 | 14:00-15:00 | Réunion | rdv\\n[/AGENDA]', tempId: 't179e' }); renderCharlyChat();" + DIRE('pourquoi 14h ?'));
    R.e1 = await js(DIRE('pourquoi mercredi ?'));
    R.e2 = await js(" events.push({ id: 'new_10', title: 'Appel Paul', date: '2026-12-09', startH: 14, startM: 30, endH: 15, endM: 0, mode: 'user', cat: 'perso', calendarId: 'cal_default' }, { id: 'new_11', title: 'Salon', date: '2026-12-09', allDay: true, startH: 0, startM: 0, endH: 23, endM: 59, mode: 'user', cat: 'perso', calendarId: 'cal_default' });" + DIRE('pourquoi 14h ?'));
    // 4. « pourquoi pas jeudi à 14h » : pas une question sur la carte, elle suit son chemin d'avant.
    R.d0 = await js(" charlyIA.history = []; charlyIA.history.push({ role: 'user', content: 'Kiné jeudi' }); charlyIA.history.push({ role: 'assistant', content: 'Kiné, jeudi 10 décembre à 16h : je te propose ceci.\\n[AGENDA]\\n2026-12-10 | 16:00-17:00 | Kiné | rdv\\n[/AGENDA]', tempId: 't179b' }); renderCharlyChat();" + DIRE('pourquoi pas jeudi à 14h'));
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (mardi 8 décembre 2026, 10h, sans réseau) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const SUITE = 'Tu la valides, ou tu veux une autre heure ?';
  const a0 = R.a0 || {}, a1 = R.a1 || {}, a2 = R.a2 || {};
  verifie('« Dentiste samedi à 10h » : une proposition samedi 12 à 10h', a0.carte && a0.carte.date === '2026-12-12' && a0.carte.debut === 600, j(a0));
  verifie('« pourquoi samedi ? » : « Parce que tu as demandé samedi 12 décembre à 10h. Ce moment est libre dans ton agenda. », puis la suite ; sans le modèle', j(a1.apres) === j(['Parce que tu as demandé samedi 12 décembre à 10h. Ce moment est libre dans ton agenda.\n' + SUITE]) && a1.modele === 0, j(a1));
  verifie('… la proposition reste (la même, toujours en attente)', a1.carte && a1.carte.date === '2026-12-12' && a1.carte.debut === 600, j(a1.carte));
  verifie('« et pourquoi 10h ? » : « Parce que tu as demandé 10h. … »', (a2.apres || [])[0] && /^Parce que tu as demandé 10h\. Ce moment est libre dans ton agenda/.test(a2.apres[0]) && a2.carte && a2.modele === 0, j(a2));
  verifie('… puis « oui » : le rendez-vous est dans l’agenda, samedi 12 à 10h', j(R.a3e) === j([['2026-12-12', 10]]), j([R.a3, R.a3e]));
  const b0 = R.b0 || {}, b1 = R.b1 || {};
  const hb = b0.carte ? Math.floor(b0.carte.debut / 60) + 'h' + (b0.carte.debut % 60 ? String(b0.carte.debut % 60).padStart(2, '0') : '') : '?';
  verifie('une proposition « Coiffeur » jeudi 10 à 15h, sans heure demandée (Mes disponibilités : 14h-18h)', b0.carte && b0.carte.date === '2026-12-10' && b0.carte.debut >= 840 && b0.carte.fin <= 1080, j(b0));
  verifie('« pourquoi cette heure ? » : l’heure, le jour, libre, et les disponibilités ; rien d’inventé', (b1.apres || [])[0] === 'Je te l’ai proposé jeudi 10 décembre à ' + hb + '. Ce moment est libre dans ton agenda. Il est dans tes disponibilités, de 14h à 18h.\n' + SUITE && b1.modele === 0, j(b1));
  const c0 = R.c0 || {};
  verifie('une carte qui croise un rendez-vous : il est nommé, avec ses heures (pas de « libre » faux)', (c0.apres || [])[0] && c0.apres[0].indexOf('Ce moment croise « Réunion », de 9h30 à 10h30.') > -1 && !/est libre|un autre rendez-vous/.test(c0.apres[0]) && c0.carte, j(c0));
  const E = 'Parce que tu as demandé 14h. Ce moment croise « Réunion équipe », de 14h à 15h. Il est dans tes heures habituelles, de 9h à 18h.\n' + SUITE;
  verifie('« pourquoi 14h ? » (scénario de l’examen) : le rendez-vous croisé nommé avec ses heures, les disponibilités à part', j((R.e0 || {}).apres) === j([E]) && R.e0.modele === 0, j(R.e0));
  verifie('« pourquoi mercredi ? » : pareil, avec le jour demandé', ((R.e1 || {}).apres || [])[0] === 'Parce que tu as demandé mercredi 9 décembre à 14h. Ce moment croise « Réunion équipe », de 14h à 15h. Il est dans tes heures habituelles, de 9h à 18h.\n' + SUITE, j(R.e1));
  verifie('trois rendez-vous croisés : les deux premiers nommés, séparés par une virgule, puis « , et 1 autre » (chef, 08/12)', ((R.e2 || {}).apres || [])[0] && R.e2.apres[0].indexOf('Ce moment croise « Réunion équipe », de 14h à 15h, « Appel Paul », de 14h30 à 15h, et 1 autre.') > -1 && !/un autre rendez-vous/.test(R.e2.apres[0]), j(R.e2));
  const d0 = R.d0 || {};
  verifie('« pourquoi pas jeudi à 14h » : pas une question sur la carte, elle suit son chemin d’avant', d0.pourquoi === false, j(d0));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
