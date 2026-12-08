// Mission 170 (Charles, 06/12 ; chef, 08/12) : Charly gère les tâches. Créer (« ajoute une tâche : … », « nouvelle tâche … »,
// « mets dans mes tâches … », « tâche : … », « à faire : … », avec la date dite), cocher (« coche la tâche … », « la tâche … est
// faite », « X, c'est fait » seulement si une tâche répond), lister (« mes tâches »), et « qu'ai-je à faire aujourd'hui ? » (les
// tâches du jour en dernier). Les rappels ne changent pas. Tout se fait sans le modèle, avec « Annuler » 8 s.
// Mardi 8 décembre 2026, 10h ; sans réseau ; le modèle est compté (jamais appelé ici).
// Usage : node verif-taches170.js <index.html>   (TC_CHROME)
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
const csm = (page.match(/async function charlySendMessage\(\)[\s\S]*?\n}\n/) || [''])[0];
verifie('les tâches passent avant l’aide et le classement (la table « Pas encore » ne les voit pas)', csm.indexOf('tcDetecterTache170(text)') > -1
  && csm.indexOf('tcDetecterTache170(text)') < csm.indexOf('tcRepondreAide(text)') && csm.indexOf('tcDetecterTache170(text)') < csm.indexOf('const _classe = tcClasserMessage(text, charlyIA.history);'));

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.taches170@exemple-timecool.fr', reference: 'REFESSAI170' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p170')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p170', '1'); } } catch (e) {}";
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
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-170-'));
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
    // 1. Qu'ai-je à faire aujourd'hui ? (avant toute création) ; et sans « à faire », rien ne change.
    R.afaire = await js(ENVOI("Qu'ai-je à faire aujourd'hui ?"));
    R.programme = await js(ENVOI("Qu'est-ce que j'ai aujourd'hui ?"));
    // 2. Créer.
    R.c1 = await js(ENVOI('Ajoute une tâche : payer le loyer vendredi'));
    R.c1t = await js(" return window.__tache('Payer le loyer');");
    R.c2 = await js(ENVOI('nouvelle tâche faire les courses'));
    R.c2t = await js(" return window.__tache('Faire les courses');");
    R.c3 = await js(ENVOI("Mets dans mes tâches : appeler l'école demain"));
    R.c3t = await js(" return window.__tache('Appeler l\\'école');");
    R.c4 = await js(ENVOI('tâche : acheter du pain le 12'));
    R.c4t = await js(" return window.__tache('Acheter du pain');");
    R.c5 = await js(ENVOI('à faire : réserver le train le 3 janvier'));
    R.c5t = await js(" return window.__tache('Réserver le train');");
    R.c6 = await js(ENVOI('ajoute réparer le vélo à mes tâches'));
    R.c6t = await js(" return window.__tache('Réparer le vélo');");
    // 3. « Annuler » retire la dernière tâche créée, et Charly le dit dans la conversation.
    R.annule = await js(" const b = document.querySelector('#tcAnnivBarre169 button'); if (b) b.click();" + ATT(200)
      + " const d = charlyIA.history.filter(function (m) { return m.role === 'assistant'; }); return { reste: window.__tache('Réparer le vélo'), n: tasksList.length, dit: d.length ? d[d.length - 1].content : null };");
    // 3 bis. « ajoute une tâche » seul, puis la réponse : elle devient la tâche (jamais le modèle ni « Pas encore »).
    R.c7 = await js(ENVOI('ajoute une tâche'));
    R.c7b = await js(" const avant = window.__modele; document.getElementById('charlyInput').value = 'payer la cantine'; try { await charlySendMessage(); } catch (e) {}" + ATT(600)
      + " return { t: window.__tache('Payer la cantine'), modele: window.__modele - avant };");
    // 3 ter. La date en tête ; « mardi » comme les rappels ; une date impossible.
    R.c8 = await js(ENVOI('ajoute une tâche pour demain : appeler Paul'));
    R.c8t = await js(" return window.__tache('Appeler Paul');");
    R.c9 = await js(ENVOI('ajoute une tâche : arroser les plantes mardi'));
    R.c9t = await js(" const t = window.__tache('Arroser les plantes'); const r = tcDetecterRappelDate(\"rappelle-moi mardi d'arroser les plantes\", new Date()); return { t: t, rappel: r && r.allDay ? r.allDay.date : null };");
    R.c10 = await js(ENVOI('ajoute une tâche : payer le loyer le 31 novembre'));
    R.c10b = await js(" const avant = window.__modele; document.getElementById('charlyInput').value = 'le 30 novembre'; try { await charlySendMessage(); } catch (e) {}" + ATT(600)
      + " const d = charlyIA.history.filter(function (m) { return m.role === 'assistant'; }); return { rep: d.length ? d[d.length - 1].content : null, t: tasksList.filter(function (t) { return /loyer/i.test(t.title) && t.dueDate !== '2026-12-11'; }).map(function (t) { return [t.title, t.dueDate]; }), modele: window.__modele - avant };");
    await js(" tasksList = tasksList.filter(function (t) { return !(/loyer/i.test(t.title) && t.dueDate !== '2026-12-11'); }); saveTasks(); return 1;");
    // 3 quater. « supprime la tâche … » (la même recherche que cocher), avec « Annuler ».
    R.s1 = await js(ENVOI('supprime la tâche plantes'));
    R.s1t = await js(" const avant = window.__tache('Arroser les plantes'); const b = document.querySelector('#tcAnnivBarre169 button'); if (b) b.click();" + ATT(200) + " return { avant: avant, apres: window.__tache('Arroser les plantes') };");
    R.s2 = await js(" const r = await window.__envoyer('supprime la tâche plantes'); return { r: r, t: window.__tache('Arroser les plantes') };");
    // 4. Les rappels ne changent pas.
    R.rappel = await js(" const n = tasksList.length; const r = await window.__envoyer(\"Rappelle-moi d'appeler Paul demain\");"
      + " return { r: r, taches: tasksList.length - n, rdv: events.filter(function (e) { return /^Rappel : appeler Paul/.test(e.title); }).map(function (e) { return [e.date, !!e.allDay]; }) };");
    // 5. Lister.
    R.liste = await js(ENVOI('mes tâches'));
    R.liste2 = await js(ENVOI('Quelles sont mes tâches ?'));
    // 6. Cocher.
    R.k1 = await js(ENVOI('coche la tâche loyer'));
    R.k1t = await js(" return window.__tache('Payer le loyer');");
    R.k1a = await js(" const b = document.querySelector('#tcAnnivBarre169 button'); if (b) b.click();" + ATT(200) + " return window.__tache('Payer le loyer');");
    R.k2 = await js(ENVOI("payer le loyer, c'est fait"));
    R.k2t = await js(" return window.__tache('Payer le loyer');");
    R.k3 = await js(ENVOI('coche la tâche appeler'));
    // « Laquelle ? » : la réponse suivante (un nom) coche la bonne, sans le modèle ; puis par numéro.
    R.k3b = await js(" const avant = window.__modele; document.getElementById('charlyInput').value = \"l'école\"; try { await charlySendMessage(); } catch (e) {}" + ATT(600)
      + " return { t: window.__tache(\"Appeler l'école\"), banque: window.__tache('Appeler la banque'), modele: window.__modele - avant };");
    R.k3c = await js(" await window.__envoyer('coche la tâche appeler'); const avant = window.__modele; document.getElementById('charlyInput').value = '2'; try { await charlySendMessage(); } catch (e) {}" + ATT(600)
      + " return { paul: window.__tache('Appeler Paul'), banque: window.__tache('Appeler la banque'), modele: window.__modele - avant };");
    // Les tâches d'un jour.
    R.j1 = await js(ENVOI('mes tâches pour demain'));
    R.j2 = await js(ENVOI('mes tâches de vendredi'));
    R.k4 = await js(ENVOI('coche la tâche dentiste'));
    R.k5 = await js(" return { reunion: tcDetecterTache170(\"la réunion, c'est fait\"), voila: tcDetecterTache170(\"voilà, c'est fait\") };");
    R.k6 = await js(ENVOI('la tâche faire les courses est faite'));
    R.k6t = await js(" return window.__tache('Faire les courses');");
    // 6 bis. Après une question de Charly, une autre demande : « D'accord, je laisse la tâche de côté. », puis son chemin habituel.
    const SUITE = (p1, p2) => " const n0 = tasksList.length; await window.__envoyer(" + JSON.stringify(p1) + "); const n1 = tasksList.length; const avant = window.__modele;"
      + " document.getElementById('charlyInput').value = " + JSON.stringify(p2) + "; try { await charlySendMessage(); } catch (e) {}" + ATT(700)
      + " const h = charlyIA.history; const iu = h.map(function (m) { return m.role; }).lastIndexOf('user');"
      + " return { apres: h.slice(iu + 1).map(function (m) { return m.content; }), avantBulle: h.slice(0, iu).filter(function (m) { return m.role === 'assistant'; }).map(function (m) { return m.content; }),"
      + "  nouvelles: tasksList.length - n1, titres: tasksList.slice(n1).map(function (t) { return t.title; }), modele: window.__modele - avant };";
    R.x1 = await js(SUITE('ajoute une tâche', "qu'est-ce que j'ai demain ?"));
    R.x2 = await js(SUITE('ajoute une tâche', 'oui'));
    R.x3 = await js(SUITE('ajoute une tâche', 'rdv avec Paul demain à 10h'));
    await js(" tasksList.forEach(function (t) { if (/^Appeler/.test(t.title)) t.done = false; }); saveTasks(); return 1;");
    R.x4 = await js(SUITE('coche la tâche appeler', "qu'est-ce que j'ai aujourd'hui ?"));
    R.x5 = await js(SUITE('ajoute une tâche', 'non'));
    await js(" tasksList.forEach(function (t) { if (/^Appeler/.test(t.title)) t.done = false; }); saveTasks(); return 1;");
    // Une réponse qui commence par un infinitif est une tâche, même avec « réunion », « rendez-vous » ou une heure ; « merci … » sort.
    R.y1 = await js(SUITE('ajoute une tâche', 'acheter des fleurs pour la réunion de jeudi') + '');
    R.y1t = await js(" return window.__tache('Acheter des fleurs pour la réunion');");
    R.y2 = await js(SUITE('ajoute une tâche', 'préparer le rendez-vous client vendredi'));
    R.y2t = await js(" return window.__tache('Préparer le rendez-vous client');");
    R.y3 = await js(SUITE('ajoute une tâche', 'réserver un restaurant 20h samedi'));
    R.y4 = await js(SUITE('ajoute une tâche', 'merci beaucoup pour ton aide'));
    await js(" tasksList.forEach(function (t) { if (/^Appeler/.test(t.title)) t.done = false; }); saveTasks(); return 1;");
    R.y5 = await js(SUITE('coche la tâche appeler', 'le dernier') + '');
    R.y5t = await js(" return window.__tache('Appeler Paul');");
    await js(" tasksList.forEach(function (t) { if (/^Appeler/.test(t.title)) t.done = false; }); saveTasks(); return 1;");
    R.x6 = await js(SUITE('coche la tâche appeler', 'xyz'));
    R.x6b = await js(" const avant = window.__modele; document.getElementById('charlyInput').value = 'la banque'; try { await charlySendMessage(); } catch (e) {}" + ATT(500)
      + " const d = charlyIA.history.filter(function (m) { return m.role === 'assistant'; }); return { rep: d[d.length - 1].content, banque: window.__tache('Appeler la banque') };");
    // 7. Qu'ai-je à faire aujourd'hui ? après : la facture (en retard) et la banque (du jour).
    R.afaire2 = await js(" tasksList.forEach(function (t) { if (t.id === 'tB') t.done = false; }); saveTasks();" + ENVOI("Qu'est-ce que j'ai à faire aujourd'hui ?"));
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (mardi 8 décembre 2026, 10h, sans réseau) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  verifie('la page est prête', R.pret === 'function', j(R.pret));
  const rep = (x) => (x && x.rep) || '';
  const BLOC = 'Tes tâches pour aujourd’hui (2) :' + NL + '• Payer la facture — en retard, prévue samedi 5 décembre' + NL + '• Appeler la banque — aujourd’hui, mardi 8 décembre' + NL + 'Pour en cocher une : « coche la tâche … ».';
  verifie('« Qu’ai-je à faire aujourd’hui ? » : l’agenda, puis les tâches du jour et en retard (date en entier), en dernier, avec la suite', /^Voici ce que tu as aujourd.hui, mardi 8 décembre \(1\) :\n• .*Café avec Hugo/.test(rep(R.afaire)) && rep(R.afaire).endsWith(NL + NL + BLOC) && R.afaire.modele === 0, j(R.afaire));
  verifie('« Qu’est-ce que j’ai aujourd’hui ? » (sans « à faire ») ne change pas : pas de tâches', /Café avec Hugo/.test(rep(R.programme)) && rep(R.programme).indexOf('tâche') < 0, j(R.programme));
  verifie('« Ajoute une tâche : payer le loyer vendredi » : la tâche, pour vendredi 11 décembre, sans le modèle, avec le chemin du retour', j(R.c1t) === j(['Payer le loyer', '2026-12-11', false]) && R.c1.modele === 0
    && rep(R.c1) === 'C’est noté dans tes tâches : « Payer le loyer », pour vendredi 11 décembre. Pour l’enlever : « supprime la tâche Payer le loyer » ou touche Annuler.', j([R.c1, R.c1t]));
  verifie('… et un bandeau de 8 s avec « Annuler »', R.c1.barre === '✅ Tâche ajoutée : Payer le loyer.Annuler', j(R.c1.barre));
  verifie('« nouvelle tâche faire les courses » : créée, sans date (pas de « Pas encore »)', j(R.c2t) === j(['Faire les courses', null, false]) && rep(R.c2) === 'C’est noté dans tes tâches : « Faire les courses ». Pour l’enlever : « supprime la tâche Faire les courses » ou touche Annuler.', j([R.c2, R.c2t]));
  verifie('« Mets dans mes tâches : appeler l’école demain » : pour mercredi 9', j(R.c3t) === j(["Appeler l'école", '2026-12-09', false]), j([R.c3, R.c3t]));
  verifie('« tâche : acheter du pain le 12 » : samedi 12 décembre', j(R.c4t) === j(['Acheter du pain', '2026-12-12', false]), j([R.c4, R.c4t]));
  verifie('« à faire : réserver le train le 3 janvier » : 3 janvier 2027', j(R.c5t) === j(['Réserver le train', '2027-01-03', false]), j([R.c5, R.c5t]));
  verifie('« ajoute réparer le vélo à mes tâches » : créée', j(R.c6t) === j(['Réparer le vélo', null, false]), j([R.c6, R.c6t]));
  verifie('« Annuler » retire la tâche créée, et Charly le dit dans la conversation', R.annule && R.annule.reste === null && R.annule.dit === 'Annulé : la tâche « Réparer le vélo » est retirée.', j(R.annule));
  verifie('« ajoute une tâche » tout seul : Charly demande laquelle, avec un exemple', rep(R.c7) === 'Quelle tâche j’ajoute ? Écris-la. Par exemple : « ajoute une tâche : payer le loyer vendredi ».' && R.c7.modele === 0, j(R.c7));
  verifie('… la réponse « payer la cantine » devient la tâche, sans le modèle', R.c7b && j(R.c7b.t) === j(['Payer la cantine', null, false]) && R.c7b.modele === 0, j(R.c7b));
  verifie('« ajoute une tâche pour demain : appeler Paul » : « Appeler Paul », mercredi 9', j(R.c8t) === j(['Appeler Paul', '2026-12-09', false]), j([R.c8, R.c8t]));
  verifie('« mardi », dit un mardi : la même date que les rappels (aujourd’hui)', R.c9t && R.c9t.t && R.c9t.t[1] === '2026-12-08' && R.c9t.rappel === '2026-12-08' && rep(R.c9).indexOf('pour mardi 8 décembre') > -1, j([R.c9, R.c9t]));
  verifie('« le 31 novembre » : la date n’existe pas (la règle des dates, mission 154), rien n’est créé', rep(R.c10) === 'Le 31 novembre n’existe pas. Quel jour veux-tu dire ?', j(R.c10));
  verifie('… « le 30 novembre » : la tâche est créée à cette date', R.c10b && j(R.c10b.t) === j([['Payer le loyer', '2027-11-30']]) && /pour mardi 30 novembre 2027./.test(R.c10b.rep), j(R.c10b));
  verifie('« supprime la tâche plantes » : supprimée, avec le chemin du retour ; « Annuler » la remet', rep(R.s1) === 'C’est fait : la tâche « Arroser les plantes » est supprimée. Pour la remettre : touche Annuler.'
    && R.s1t && R.s1t.avant === null && j(R.s1t.apres) === j(['Arroser les plantes', '2026-12-08', false]), j([R.s1, R.s1t]));
  verifie('… supprimée pour de bon si on ne touche pas Annuler', R.s2 && R.s2.t === null && R.s2.r.barre === '🗑️ Tâche supprimée : Arroser les plantes.Annuler', j(R.s2));
  const rp = R.rappel || {};
  verifie('« Rappelle-moi d’appeler Paul demain » reste un rendez-vous « Rappel : … » (aucune tâche)', rp.taches === 0 && j(rp.rdv) === j([['2026-12-09', true]]), j(rp));
  const L = 'Tu as 9 tâches à faire :' + NL + '• Payer la facture — en retard, prévue samedi 5 décembre' + NL + '• Appeler la banque — aujourd’hui, mardi 8 décembre' + NL
    + "• Appeler l'école — mercredi 9 décembre" + NL + '• Appeler Paul — mercredi 9 décembre' + NL + '• Payer le loyer — vendredi 11 décembre' + NL + '• Acheter du pain — samedi 12 décembre' + NL
    + '• Réserver le train — dimanche 3 janvier 2027' + NL + '• Faire les courses' + NL + '• Payer la cantine' + NL + 'Pour en cocher une : « coche la tâche … ».';
  verifie('« mes tâches » : la liste triée (en retard d’abord, sans date en dernier), dates en entier, puis la suite', rep(R.liste) === L && R.liste.modele === 0, j(R.liste));
  verifie('« Quelles sont mes tâches ? » : la même liste', rep(R.liste2) === rep(R.liste), j(R.liste2));
  verifie('« coche la tâche loyer » : cochée, avec le chemin du retour', j(R.k1t) === j(['Payer le loyer', '2026-12-11', true]) && rep(R.k1) === 'C’est fait : la tâche « Payer le loyer » est cochée. Pour la remettre : décoche-la dans Tâches, ou touche Annuler.' && R.k1.barre === '✅ Tâche cochée : Payer le loyer.Annuler', j([R.k1, R.k1t]));
  verifie('« Annuler » la décoche', j(R.k1a) === j(['Payer le loyer', '2026-12-11', false]), j(R.k1a));
  verifie('« payer le loyer, c’est fait » : cochée (une tâche répond)', j(R.k2t) === j(['Payer le loyer', '2026-12-11', true]) && /^C’est fait : la tâche « Payer le loyer » est cochée\./.test(rep(R.k2)), j([R.k2, R.k2t]));
  verifie('« coche la tâche appeler » : trois tâches numérotées, Charly demande laquelle', rep(R.k3) === 'J’ai trouvé 3 tâches :' + NL + '1. Appeler la banque — aujourd’hui, mardi 8 décembre' + NL + "2. Appeler l'école — mercredi 9 décembre" + NL + '3. Appeler Paul — mercredi 9 décembre' + NL + 'Laquelle ? Écris son numéro ou son nom.', j(R.k3));
  verifie('… la réponse « l’école » coche la bonne, sans le modèle', R.k3b && j(R.k3b.t) === j(["Appeler l'école", '2026-12-09', true]) && R.k3b.banque[2] === false && R.k3b.modele === 0, j(R.k3b));
  verifie('… et « 2 » coche la deuxième de la liste (Appeler Paul), sans le modèle', R.k3c && R.k3c.paul && R.k3c.paul[2] === true && R.k3c.banque[2] === false && R.k3c.modele === 0, j(R.k3c));
  verifie('« coche la tâche dentiste » : introuvable, dit avec la suite', rep(R.k4) === 'Je ne trouve pas de tâche « dentiste » dans tes tâches. Pour les voir : « mes tâches ».', j(R.k4));
  verifie('« la réunion, c’est fait » (aucune tâche) : la phrase suit son chemin d’avant', R.k5 && R.k5.reunion === null && R.k5.voila === null, j(R.k5));
  verifie('« la tâche faire les courses est faite » : cochée', j(R.k6t) === j(['Faire les courses', null, true]), j([R.k6, R.k6t]));
  verifie('« mes tâches pour demain » : la liste de ce jour (plus jamais un rendez-vous « tâches »)', rep(R.j1) === 'Aucune tâche pour mercredi 9 décembre. Pour en ajouter une : « ajoute une tâche … ».' && R.j1.modele === 0, j(R.j1));
  verifie('« mes tâches de vendredi » : la liste de ce jour', rep(R.j2) === 'Pour vendredi 11 décembre, tu as 1 tâche :' + NL + '• Payer le loyer — vendredi 11 décembre' + NL + 'Pour en cocher une : « coche la tâche … ».' || rep(R.j2) === 'Aucune tâche pour vendredi 11 décembre. Pour en ajouter une : « ajoute une tâche … ».', j(R.j2));
  const DC = 'D’accord, je laisse la tâche de côté.';
  const x1 = R.x1 || {};
  verifie('« ajoute une tâche », puis « qu’est-ce que j’ai demain ? » : « je laisse la tâche de côté », puis l’agenda ; aucune tâche', x1.nouvelles === 0 && x1.apres && x1.apres[0] === DC && /demain/.test(x1.apres[x1.apres.length - 1] || '') && x1.apres.length === 2, j(x1));
  const x2 = R.x2 || {};
  verifie('« ajoute une tâche », puis « oui » : aucune tâche « Oui »', x2.nouvelles === 0 && x2.apres && x2.apres[0] === DC, j(x2));
  const x3 = R.x3 || {};
  verifie('« ajoute une tâche », puis « rdv avec Paul demain à 10h » : la demande de rendez-vous suit son chemin, aucune tâche', x3.nouvelles === 0 && x3.apres && x3.apres[0] === DC && x3.apres.length >= 2 && !/C’est noté dans tes tâches/.test(x3.apres.join(' ')), j(x3));
  const x4 = R.x4 || {};
  verifie('« coche la tâche appeler », puis « qu’est-ce que j’ai aujourd’hui ? » : l’agenda, sans « Laquelle ? »', x4.apres && x4.apres[0] === DC && /Café avec Hugo/.test(x4.apres[x4.apres.length - 1] || '') && !/Laquelle/.test(x4.apres.join(' ')), j(x4));
  const x5 = R.x5 || {};
  verifie('« ajoute une tâche », puis « non » : la tâche est laissée de côté, rien d’autre', x5.nouvelles === 0 && j(x5.apres) === j([DC]) && x5.modele === 0, j(x5));
  verifie('« ajoute une tâche », puis « acheter des fleurs pour la réunion de jeudi » : la tâche, jeudi 10, sans le modèle', R.y1 && R.y1.modele === 0 && j(R.y1t) === j(['Acheter des fleurs pour la réunion', '2026-12-10', false]), j([R.y1, R.y1t]));
  verifie('… « préparer le rendez-vous client vendredi » : la tâche, vendredi 11', R.y2 && R.y2.modele === 0 && j(R.y2t) === j(['Préparer le rendez-vous client', '2026-12-11', false]), j([R.y2, R.y2t]));
  verifie('… « réserver un restaurant 20h samedi » : une tâche, samedi 12 (pas « Pas encore »)', R.y3 && R.y3.nouvelles === 1 && R.y3.modele === 0 && !/Pas encore/.test(R.y3.apres.join(' ')) && /pour samedi 12 décembre/.test(R.y3.apres.join(' ')), j(R.y3));
  verifie('… « merci beaucoup pour ton aide » : aucune tâche, la phrase de côté', R.y4 && R.y4.nouvelles === 0 && R.y4.apres[0] === DC, j(R.y4));
  verifie('« Laquelle ? », puis « le dernier » : la dernière de la liste est cochée', R.y5t && R.y5t[2] === true, j([R.y5, R.y5t]));
  verifie('« coche la tâche appeler », puis « xyz » : pas de question reposée ; ensuite « la banque » ne coche rien en silence', R.x6 && R.x6.apres && R.x6.apres.length === 1 && R.x6.apres[0] === 'Je ne trouve pas « xyz » dans cette liste. ' + DC + ' Pour les voir : « mes tâches ».'
    && R.x6b && R.x6b.banque && R.x6b.banque[2] === false, j([R.x6, R.x6b]));
  verifie('« Qu’est-ce que j’ai à faire aujourd’hui ? » : le même bloc, en dernier', rep(R.afaire2).endsWith(NL + NL + BLOC), j(R.afaire2));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
