// Mission 168 (Charles, 06/12) : « En faire un rendez-vous » sur une tâche. Le bouton, sur toute tâche pas encore cochée,
// ouvre « Nouveau » avec le titre de la tâche et sa date (aujourd'hui si elle n'en a pas ou si elle est passée) ; une ligne
// redit d'où l'on vient. Enregistré : le rendez-vous est dans l'agenda, la tâche est cochée, le message dit comment la
// remettre. Annulé : rien ne change. Une ouverture ordinaire de « Nouveau » reste comme avant.
// Mardi 8 décembre 2026, 10h ; sans réseau.
// Usage : node verif-rdv168.js <index.html>   (TC_CHROME)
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
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.rdv168@exemple-timecool.fr', reference: 'REFESSAI168' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p168')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p168', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " const T = function (id, titre, date, x) { return Object.assign({ id: id, title: titre, dueDate: date, done: false, notes: '', agenda: false, createdAt: new Date().toISOString() }, x || {}); };"
  + " tasksList.length = 0;"
  + " tasksList.push(T('tA', 'Rappeler le plombier', '2026-12-10', { notes: 'Fuite sous l’évier, code 4512' }), T('tB', 'Payer la facture', '2026-12-05'), T('tC', 'Acheter un cadeau', null), T('tD', 'Rendre le livre', '2026-12-04', { done: true }));"
  + " saveTasks(); navigate('tasks');";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
// Lit l'état visible : le formulaire, sa ligne, les cartes des tâches.
const ETAT = " const vis = function (x) { return !!(x && x.getClientRects().length); };"
  + " const m = document.getElementById('createModal'), l = document.getElementById('tcDepuisTache168');"
  + " const carte = function (id) { const c = document.querySelector('#tasksContent input[onchange*=\"' + id + '\"]'); return c ? (c.closest('[style*=border]') || c.parentNode) : null; };"
  + " const lire = function () { return { ouvert: m.classList.contains('open'), titreModal: (document.getElementById('tcTitreNouveau168') || document.querySelector('#createModal .modal-title')).textContent,"
  + "  ligne: vis(l) ? l.textContent : null, titre: document.getElementById('newEvtTitle').value, date: document.getElementById('newEvtDate').value,"
  + "  debut: document.getElementById('newEvtStart').value, fin: document.getElementById('newEvtEnd').value, note: document.getElementById('newEvtDesc').value }; };";
const BOUTON = (id) => " const b = carte('" + id + "') && carte('" + id + "').querySelector('.tc-en-rdv168'); if (!b) return { pas: 'bouton " + id + "' }; b.click();" + ATT(300);

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-168-'));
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
    // 1. Les cartes : le bouton sur les tâches pas cochées, avec ou sans date ; pas sur la tâche cochée.
    R.cartes = await js(MONDE + ATT(400) + ETAT
      + " const a = function (id) { const c = carte(id); return c ? c.querySelectorAll('.tc-en-rdv168').length : -1; };"
      + " return { tA: a('tA'), tB: a('tB'), tC: a('tC'), tD: a('tD'), texte: carte('tA') ? carte('tA').textContent.replace(/\\s+/g, ' ') : null };");
    // 2. Tâche datée (jeudi 10/12) : le formulaire est pré-rempli ; Annuler ne change rien.
    R.annule = await js(ETAT + BOUTON('tA') + " const avant = lire(); closeCreateModal();" + ATT(200)
      + " const t = tasksList.find(function (x) { return x.id === 'tA'; }); return { avant: avant, apres: lire(), fait: t.done, nb: events.filter(function (e) { return e.title === 'Rappeler le plombier'; }).length };");
    // 3. On rouvre, on choisit 15h, on enregistre : le rendez-vous est là, la tâche est cochée, le message dit comment revenir.
    R.enregistre = await js(ETAT + BOUTON('tA') + " document.getElementById('newEvtStart').value = '15:00'; document.getElementById('newEvtEnd').value = '16:00';"
      + " let toast = ''; const st = showToast; showToast = function (m) { toast = m; return st.apply(this, arguments); }; saveNewEvent(); showToast = st;" + ATT(300)
      + " const e = events.filter(function (x) { return x.title === 'Rappeler le plombier'; }); const t = tasksList.find(function (x) { return x.id === 'tA'; });"
      + " openEventModal(e[0]);" + ATT(200) + " const fiche = document.getElementById('emBody').innerText; closeEventModal(); const barre = document.getElementById('tcTacheRdvBarre168'); return { barre: barre && vis(barre) ? barre.textContent : null, notes: e.map(function (x) { return x.notes; }), fiche: fiche, rdv: e.map(function (x) { return [x.date, x.startH, x.startM, x.endH]; }), fait: t.done, toast: toast, ouvert: m.classList.contains('open'), bouton: carte('tA') ? carte('tA').querySelectorAll('.tc-en-rdv168').length : -1,"
      + "  barree: carte('tA') ? /line-through/.test(carte('tA').innerHTML) : null };");
    // 3 bis. 6 s plus tard, le bandeau est encore là ; « Annuler » supprime le rendez-vous et décoche la tâche.
    await pause(6000);
    R.annuler = await js(ETAT + " const barre = document.getElementById('tcTacheRdvBarre168'); const encore = !!(barre && vis(barre));"
      + " let toast = ''; const st = showToast; showToast = function (m) { toast = m; return st.apply(this, arguments); };"
      + " const bt = barre ? barre.querySelector('button') : null; const libelle = bt ? bt.textContent : null; if (bt) bt.click(); showToast = st;" + ATT(300)
      + " const t = tasksList.find(function (x) { return x.id === 'tA'; });"
      + " return { encore: encore, libelle: libelle, toast: toast, rdv: events.filter(function (x) { return x.title === 'Rappeler le plombier'; }).length, fait: t.done, cachee: !vis(barre), bouton: carte('tA') ? carte('tA').querySelectorAll('.tc-en-rdv168').length : -1 };");
    // 3 ter. Titre changé dans le formulaire : la tâche est nommée par son nom d'origine.
    R.autreTitre = await js(ETAT + BOUTON('tA') + " document.getElementById('newEvtTitle').value = 'Plombier chez maman';"
      + " saveNewEvent();" + ATT(300) + " const barre = document.getElementById('tcTacheRdvBarre168'); const x = barre ? barre.textContent : null;"
      + " tcAnnulerTacheRdv168(); return x;");
    // 4. Tâche en retard (5/12) et tâche sans date : aujourd'hui, à l'heure ronde qui vient (11h).
    R.retard = await js(ETAT + BOUTON('tB') + " const x = lire(); closeCreateModal(); return x;");
    R.sansDate = await js(ETAT + BOUTON('tC') + " const x = lire(); closeCreateModal(); return x;");
    // 5. Puis « Nouveau » ordinaire : pas de ligne de tâche, titre « Nouveau », rien de coché à l'enregistrement.
    R.ordinaire = await js(ETAT + " openCreateModal();" + ATT(200) + " const x = lire(); document.getElementById('newEvtTitle').value = 'Café';"
      + " let toast = ''; const st = showToast; showToast = function (m) { toast = m; return st.apply(this, arguments); }; saveNewEvent(); showToast = st;"
      + " return { x: x, toast: toast, faits: tasksList.filter(function (t) { return t.done; }).map(function (t) { return t.id; }) };");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (mardi 8 décembre 2026, 10h, sans réseau) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const c = R.cartes || {};
  verifie('« En faire un rendez-vous » est sur chaque tâche pas cochée (avec ou sans date), une seule fois ; pas sur une tâche cochée', c.tA === 1 && c.tB === 1 && c.tC === 1 && c.tD === 0, j(c));
  const a = R.annule || {}, av = a.avant || {};
  const LIGNE = 'Tu fais de la tâche « Rappeler le plombier » un rendez-vous. Choisis le jour et l’heure, puis touche « Enregistrer ». La tâche sera cochée.';
  verifie('le bouton ouvre « Nouveau rendez-vous », avec la ligne qui redit la tâche et ce qui se passera', av.ouvert === true && av.titreModal === 'Nouveau rendez-vous' && (av.ligne || '').indexOf(LIGNE) > -1, j(av));
  verifie('pré-rempli : le titre de la tâche, sa date (jeudi 10/12), 9h-10h', av.titre === 'Rappeler le plombier' && av.date === '2026-12-10' && av.debut === '09:00' && av.fin === '10:00', j(av));
  verifie('les notes de la tâche sont dans « Description »', av.note === 'Fuite sous l’évier, code 4512', j(av));
  verifie('Annuler : la tâche n’est pas cochée, aucun rendez-vous', a.apres && a.apres.ouvert === false && a.fait === false && a.nb === 0, j(a));
  const e = R.enregistre || {};
  verifie('Enregistrer : le rendez-vous est dans l’agenda (jeudi 10/12, 15h-16h)', j(e.rdv) === j([['2026-12-10', 15, 0, 16]]), j(e));
  verifie('la tâche est cochée (barrée dans Tâches, sans le bouton)', e.fait === true && e.barree === true && e.bouton === 0, j(e));
  verifie('le message dit ce qui est fait, en deux phrases, avec « Annuler »', e.barre === '✅ C’est fait : « Rappeler le plombier » est un rendez-vous jeudi 10 décembre à 15h. La tâche est cochée.Annuler', j(e.barre));
  const an = R.annuler || {};
  verifie('6 secondes plus tard, le message est encore là', an.encore === true && an.libelle === 'Annuler', j(an));
  verifie('« Annuler » supprime le rendez-vous et décoche la tâche, puis le dit', an.rdv === 0 && an.fait === false && an.bouton === 1 && an.cachee === true && an.toast === 'Annulé : la tâche est revenue, le rendez-vous est supprimé.', j(an));
  verifie('titre changé : la tâche est nommée par son nom d’origine', R.autreTitre === '✅ C’est fait : « Plombier chez maman » est un rendez-vous jeudi 10 décembre à 9h. La tâche « Rappeler le plombier » est cochée.Annuler', j(R.autreTitre));
  verifie('le rendez-vous garde les notes, et sa fiche les montre (« Note »)', j(e.notes) === j(['Fuite sous l’évier, code 4512']) && /Note\s+Fuite sous l’évier, code 4512/i.test(e.fiche || ''), j([e.notes, (e.fiche || '').slice(0, 400)]));
  const r = R.retard || {}, s = R.sansDate || {};
  verifie('tâche en retard : le rendez-vous est proposé aujourd’hui (pas dans le passé), à 11h', r.titre === 'Payer la facture' && r.date === '2026-12-08' && r.debut === '11:00', j(r));
  verifie('tâche sans date : aujourd’hui, 11h', s.titre === 'Acheter un cadeau' && s.date === '2026-12-08' && s.debut === '11:00' && /Acheter un cadeau/.test(s.ligne || ''), j(s));
  const o = R.ordinaire || {}, ox = o.x || {};
  verifie('« Nouveau » ordinaire ensuite : titre « Nouveau », pas de ligne de tâche, titre vide', ox.titreModal === 'Nouveau' && ox.ligne === null && ox.titre === '' && ox.note === '', j(ox));
  verifie('… et l’enregistrer ne coche aucune autre tâche (« ✅ Événement créé »)', o.toast === '✅ Événement créé' && j(o.faits) === j(['tD']), j(o));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
