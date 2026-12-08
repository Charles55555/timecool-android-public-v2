// Mission 177 (chef, 08/12) : un seul « Fermer » (règle d'or 3) dans la fenêtre d'un rendez-vous. La fiche, la modification
// (le bouton du haut s'appelle alors « Annuler »), « RDV disponible » et « Prendre RDV » : un seul bouton qui ferme, en haut.
// Mardi 8 décembre 2026, 10h ; sans réseau.
// Usage : node verif-fermer177.js <index.html>   (TC_CHROME)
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
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.fermer177@exemple-timecool.fr', reference: 'REFESSAI177' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p177')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p177', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " events.length = 0; events.push({ id: 'new_1', title: 'Dentiste', date: '2026-12-08', startH: 15, startM: 0, endH: 16, endM: 0, mode: 'user', cat: 'perso', calendarId: 'cal_default' });"
  + " viewDate = new Date(2026, 11, 8); navigate('calendar');";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
// Les boutons visibles de la fenêtre, par texte.
const ETAT = " const vis = function (x) { return !!(x && x.getClientRects().length); };"
  + " const boutons = function () { return Array.prototype.filter.call(document.querySelectorAll('#eventModal button'), vis).map(function (b) { return b.textContent.replace(/\\s+/g, ' ').trim(); }); };"
  + " const compte = function (t) { return boutons().filter(function (x) { return x === t; }).length; };";

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-177-'));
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
    // 1. La fiche d'un rendez-vous.
    R.fiche = await js(MONDE + ATT(300) + ETAT + " openEventModal(events[0]);" + ATT(200) + " return { boutons: boutons(), fermer: compte('Fermer') };");
    // 2. La modification : en haut « Annuler », plus de « Annuler » en bas ; le toucher ferme sans enregistrer.
    R.modif = await js(ETAT + " openEditEventModal();" + ATT(200) + " const b = boutons(); document.getElementById('editTitle').value = 'Changé';"
      + " document.querySelector('#eventModal .modal-close').click();" + ATT(200)
      + " return { boutons: b, annuler: b.filter(function (x) { return x === 'Annuler'; }).length, fermer: b.filter(function (x) { return x === 'Fermer'; }).length, ouvert: document.getElementById('eventModal').classList.contains('open'), titre: events[0].title };");
    // 3. Rouverte ensuite : le bouton du haut redit « Fermer ».
    R.reouverte = await js(ETAT + " openEventModal(events[0]);" + ATT(200) + " const b = boutons(); const n = compte('Fermer'); closeEventModal(); return { boutons: b, fermer: n };");
    // 4. « RDV disponible » (mission 133), même après une modification interrompue.
    R.dispo = await js(ETAT + " openEventModal(events[0]); openEditEventModal();" + ATT(100)
      + " tcFicheDispo133({ id: 'dispo133_2026-12-08_600', _dispo133: true, mode: 'dispo', date: '2026-12-08', startH: 10, startM: 0, endH: 10, endM: 30, title: 'RDV disponible', cat: 'dispo133', notes: '' });" + ATT(200)
      + " const b = boutons(); const n = compte('Fermer'); closeEventModal(); return { boutons: b, fermer: n };");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (mardi 8 décembre 2026, sans réseau) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const f = R.fiche || {}, m = R.modif || {}, r = R.reouverte || {}, d = R.dispo || {};
  verifie('la fiche d’un rendez-vous : un seul « Fermer » (en haut), « Modifier » et « Supprimer » restent', f.fermer === 1 && f.boutons && f.boutons.some((x) => /Modifier/.test(x)) && f.boutons.some((x) => /Supprimer/.test(x)), j(f));
  verifie('la modification : un seul « Annuler » (en haut, à la place de « Fermer »), « Enregistrer » reste', m.annuler === 1 && m.fermer === 0 && m.boutons && m.boutons.some((x) => /Enregistrer/.test(x)), j(m));
  verifie('… « Annuler » ferme sans enregistrer', m.ouvert === false && m.titre === 'Dentiste', j(m));
  verifie('rouverte ensuite : le bouton du haut redit « Fermer », un seul', r.fermer === 1 && !(r.boutons || []).some((x) => x === 'Annuler'), j(r));
  verifie('« RDV disponible » : un seul « Fermer », « Ajouter un rendez-vous » reste (même juste après une modification)', d.fermer === 1 && (d.boutons || []).length === 2, j(d));
  verifie('« Prendre RDV » chez un pro : plus de « Fermer » en bas, le haut redit « Fermer »', page.indexOf("document.getElementById('emActions').innerHTML = '';   // mission 177") > -1
    && /tcBoutonHautFiche177\('Fermer'\);   \/\/ mission 177\n    document\.getElementById\('emTitle'\)\.textContent = 'Prendre RDV — '/.test(page));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
