// Mission 167 (Charles, 06/12) : une tâche en retard reste visible aujourd'hui. Une tâche de l'agenda, pas encore cochée, dont la
// date est passée, s'affiche aussi sur aujourd'hui (jour, semaine, mois), en tête, avec « En retard » et sa date d'origine, tant
// qu'elle n'est pas cochée ; elle reste aussi sur son jour. Et la carte de retard dit « à 1h00 », comme son message (« vers 1h10 »).
// Mardi 8 décembre 2026, 10h ; sans réseau.
// Usage : node verif-retard167.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const j = (x) => JSON.stringify(x === undefined ? null : x);

console.log('-- A. Dans le code --');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);
verifie('la carte de retard : l’heure sans zéro devant, comme le message (« à 1h00 », « vers 1h10 »)', page.indexOf("tcQuestionnaireHeure(e.startH * 60 + e.startM).replace(/^0(\\d)/, '$1')") > -1);
verifie('le récapitulatif de plusieurs rendez-vous aussi (« arrivée vers 1h10 »)', page.indexOf("tcQuestionnaireHeure(e.startH * 60 + e.startM + Number(r.minutes)).replace(/^0(\\d)/, '$1')") > -1);

const candidats =[process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.retard167@exemple-timecool.fr', reference: 'REFESSAI167' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p167')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p167', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " const T = function (id, titre, date, x) { return Object.assign({ id: id, title: titre, dueDate: date, done: false, notes: '', agenda: true, createdAt: new Date().toISOString() }, x || {}); };"
  + " tasksList.length = 0;"
  + " tasksList.push(T('tA', 'Payer la facture', '2026-12-05'), T('tB', 'Rendre le livre', '2026-12-04', { done: true }), T('tC', 'Trier les papiers', '2026-12-06', { agenda: false }),"
  + "  T('tD', 'Appeler la banque', '2026-12-08'), T('tE', 'Réserver le train', '2026-12-10'), T('tF', 'Envoyer le devis', '2026-12-01'), T('tG', 'Vieille tâche', '2025-11-20'));"
  + " const m167 = events.filter(function (e) { return e.mode === mode && isCategoryVisible(e.cat) && isCalendarVisible(e.calendarId); })[0] || { mode: mode }; events.length = 0; events.push(Object.assign({}, m167, { id: 'r167', title: 'Rendez-vous client', date: '2026-12-08', startH: 14, startM: 0, endH: 15, endM: 0, allDay: false, endDate: undefined, recurrence: undefined }));"
  + " saveTasks();";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-167-'));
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
    // 1. Les repères : aujourd'hui, les tâches en retard d'abord ; leur jour d'origine les garde ; un autre jour, rien.
    R.reperes = await js(MONDE + ATT(300) + " const n = function (l) { return l.map(function (r) { return r.nom; }); };"
      + " return { auj: n(tcReperesDuJour('2026-12-08')), origine: n(tcReperesDuJour('2026-12-05')), demain: n(tcReperesDuJour('2026-12-09')), auj0: tcReperesDuJour('2026-12-08')[0] };");
    // 2. À l'écran : jour, semaine, mois (aujourd'hui).
    R.ecrans = await js("viewDate = new Date(2026, 11, 8); navigate('calendar');" + ATT(400)
      + " const vue = function (v) { switchView(v); return document.getElementById('page-calendar').innerText.replace(/\\s+/g, ' '); };"
      + " return { jour: vue('day'), semaine: vue('week'), mois: vue('month') };");
    // 3. Vue Jour avec quatre bandeaux : le rendez-vous de 14h est sur la ligne « 14:00 ».
    R.aligne = await js("switchView('day');" + ATT(300)
      + " const ev = Array.prototype.filter.call(document.querySelectorAll('#dayBody .day-event'), function (x) { return x.textContent.indexOf('Rendez-vous client') > -1; })[0];"
      + " const lab = Array.prototype.filter.call(document.querySelectorAll('#dayBody .day-hour-label'), function (x) { return x.textContent.trim() === '14:00'; })[0];"
      + " return ev && lab ? { ev: ev.getBoundingClientRect().top, lab: lab.closest('.day-hour').getBoundingClientRect().top } : null;");
    // 4. Toucher le bandeau rouge : la tâche s'ouvre dans Tâches, mise en évidence ; la cocher là l'enlève d'aujourd'hui.
    R.ouvre = await js(" const b = Array.prototype.filter.call(document.querySelectorAll('#dayBody > div'), function (x) { return x.textContent.indexOf('Payer la facture — En retard') > -1; })[0];"
      + " if (!b) return { pas: 'bandeau' }; const texte = b.textContent; b.click();" + ATT(500)
      + " const vis = function (s) { const x = document.querySelector(s); return !!(x && x.getClientRects().length); };"
      + " const carte = document.querySelector('.tc-tache-ouverte167');"
      + " const carteDe = function (id) { const c = document.querySelector('#tasksContent input[onchange*=\"' + id + '\"]'); return c ? (c.closest('[style*=border]') || c.parentNode).textContent.replace(/ +/g, ' ') : null; };"
      + " return { vieille: carteDe('tG'), facture: carteDe('tA'), texte: texte, page: vis('#page-tasks'), calendrier: vis('#page-calendar'), carte: carte ? carte.textContent.replace(/\s+/g, ' ') : null };");
    R.cochee = await js(" const c = document.querySelector('.tc-tache-ouverte167 input[type=checkbox]'); if (c) c.click();" + ATT(300)
      + " navigate('calendar'); switchView('day');" + ATT(300)
      + " return { auj: tcReperesDuJour('2026-12-08').map(function (r) { return r.nom; }), origine: tcReperesDuJour('2026-12-05').map(function (r) { return r.nom; }), jour: document.getElementById('dayBody').innerText };");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (mardi 8 décembre 2026, sans réseau) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const r = R.reperes || {};
  const A = 'Payer la facture — En retard, prévue le samedi 5 décembre', F = 'Envoyer le devis — En retard, prévue le mardi 1 décembre';
  const G = 'Vieille tâche — En retard, prévue le jeudi 20 novembre 2025';
  verifie('aujourd’hui : les tâches en retard d’abord (la plus ancienne en premier), avec « En retard » et leur date d’origine ; puis celle du jour', j(r.auj) === j([G, F, A, 'Appeler la banque']), j(r.auj));
  verifie('l’année est écrite quand ce n’est pas l’année en cours (« jeudi 20 novembre 2025 »), pas pour 2026 (« samedi 5 décembre »)', Array.isArray(r.auj) && r.auj.indexOf(G) > -1 && r.auj.indexOf(A) > -1, j(r.auj));
  verifie('une tâche cochée, ou qui n’est pas dans l’agenda, ne revient pas', Array.isArray(r.auj) && !r.auj.some(function (x) { return /Rendre le livre|Trier les papiers/.test(x); }), j(r.auj));
  verifie('elle reste aussi sur son jour d’origine ; un autre jour, pas de retard', j(r.origine) === j(['Payer la facture']) && Array.isArray(r.demain) && !r.demain.some(function (x) { return /En retard/.test(x); }), j([r.origine, r.demain]));
  verifie('la tâche en retard se voit (⚠️, rouge)', r.auj0 && r.auj0.emoji === '⚠️' && r.auj0.enRetard === true && r.auj0.dateOrigine === '2025-11-20' && r.auj0.tache === 'tG', j(r.auj0));
  const e = R.ecrans || {};
  verifie('à l’écran, vue Jour d’aujourd’hui : « Payer la facture — En retard, prévue le samedi 5 décembre », avec « Ouvrir › »', (e.jour || '').indexOf(A) > -1 && (e.jour || '').indexOf(F) > -1 && (e.jour || '').indexOf('Ouvrir ›') > -1, (e.jour || '').slice(0, 400));
  verifie('vue Semaine : les pastilles des tâches en retard commencent par ⚠️ (en tête, avant le « +n »)', (e.semaine || '').indexOf('⚠️ Vieille tâche — En retard') > -1 && (e.semaine || '').indexOf('⚠️ Envoyer le devis — En retard') > -1, (e.semaine || '').slice(0, 500));
  verifie('vue Mois : sur aujourd’hui aussi', (e.mois || '').indexOf('Payer la facture — En retard') > -1, (e.mois || '').slice(0, 300));
  const al = R.aligne;
  verifie('vue Jour avec 4 bandeaux : le rendez-vous de 14h est dessiné sur la ligne « 14:00 » (écart ≤ 3 px)', al && Math.abs(al.ev - al.lab) <= 3, j(al));
  const o = R.ouvre || {};
  verifie('toucher le bandeau rouge ouvre la tâche dans Tâches, mise en évidence', o.page === true && o.calendrier === false && /Payer la facture/.test(o.carte || ''), j(o));
  verifie('dans Tâches aussi, l’année quand ce n’est pas l’année en cours (« 20 nov. 2025 »), pas pour 2026', /20 nov\. 2025/.test(o.vieille || '') && /5 déc\./.test(o.facture || '') && !/2026/.test(o.facture || ''), j([o.vieille, o.facture]));
  const c = R.cochee || {};
  verifie('cochée là : elle quitte aujourd’hui et son jour ; les autres tâches en retard restent', Array.isArray(c.auj) && !c.auj.some(function (x) { return /Payer la facture/.test(x); }) && c.auj.indexOf(F) > -1 && j(c.origine) === j([]) && (c.jour || '').indexOf('Payer la facture') < 0, j(c));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
