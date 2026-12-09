// Mission 181 (chef, 08/12) : « Réunion avec Julien et Morel » quand un contact s'appelle Julien Morel.
// - Les mots d'un même contact, coupés par « et » ou une virgule, nomment ce contact (la carte dit « Réunion avec Julien Morel »).
// - La carte faite par la page ne coupe plus un nom entier (« Réunion avec Julien Morel » ne devient plus « … avec Julien et Morel »).
// - S'il existe aussi un autre Julien et un autre Morel : « Tu parles de qui ? », deux boutons « Julien Morel » / « Julien Roux et
//   Bastien Morel » ; la réponse (bouton, écrite ou dite) reprend la demande d'avant. Une nouvelle demande n'est pas une réponse.
// - Un nom entier compte pour un seul contact (« trouve un créneau avec Julien Morel » n'invite plus Julien Roux).
// - #444 : « rappel à mes clients de demain » : la réponse du modèle « Pour le rappeler, écris-moi » n'est plus prise pour une
//   annulation ; « rappel à M. Dubois pour son rdv » prend le chemin local du rappel au client.
// Mardi 8 décembre 2026, 10h ; sans réseau ; le modèle est compté (et ne répond que là où la suite le dit).
// Usage : node verif-noms-contact181.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 900) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const j = (x) => JSON.stringify(x === undefined ? null : x);

console.log('-- A. Dans le code --');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.noms181@exemple-timecool.fr', reference: 'REFESSAI181' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p181')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p181', '1'); } } catch (e) {}";
// Le modèle : compté ; il répond window.__reponse si la suite en a posé une, sinon il échoue (aucun réseau).
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " charlyIA.config.enabled = true; tcCharlyPret = function () { return true; }; window.__modele = 0; window.__reponse = null;"
  + " tcRelais = async function () { window.__modele++; throw new Error('modele'); };"
  + " callOpenAI = async function () { window.__modele++; if (window.__reponse) return window.__reponse; throw new Error('modele'); };"
  + " navigate('assistant');";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
const JM = { id: 'c_jm', name: 'Julien Morel', phone: '06 39 98 00 01' }, JR = { id: 'c_jr', name: 'Julien Roux', phone: '06 39 98 00 02' }, BM = { id: 'c_bm', name: 'Bastien Morel', phone: '06 39 98 00 03' };
const PM = { id: 'c_pm', name: 'Paul Martin', phone: '06 39 98 00 04' };
const avecCompte = (c, r) => Object.assign({}, c, { referenceCompte: r });
const CONTACTS = {
  seul: [JM, PM],
  trois: [JM, JR, BM, PM],
  comptes: [avecCompte(JM, 'REF-JM'), avecCompte(JR, 'REF-JR'), avecCompte(BM, 'REF-BM')],
  sansJM: [JR, BM]
};
const POSER = (k) => " contactsList.length = 0; " + j(CONTACTS[k]) + ".forEach(function (c) { contactsList.push(c); }); events.length = 0;"
  + " events.push({ id: 'e1', title: 'Coupe Mme Dubois', date: '2026-12-09', startH: 9, startM: 0, endH: 10, endM: 0, mode: 'user', cat: 'travail', calendarId: 'cal_default' });"
  + " try { saveEventsToStorage(); } catch (e) {} try { _tcNoms181 = null; } catch (e) {} try { _tcSuppressionEnAttente = null; _tcSuppressionChoix = null; } catch (e) {}"
  + " window.__reponse = null; charlyIA.history = []; renderCharlyChat(); return 1;";
const ETAT = " var h = charlyIA.history; var carte = typeof tcPropositionEnAttente === 'function' ? tcPropositionEnAttente() : null;"
  + " return { msgs: h.map(function (m) { return [m.role, String(m.content || '')]; }), modele: window.__modele - avant,"
  + " carte: carte ? ((String(carte.content).match(/\\[AGENDA\\]([\\s\\S]*?)\\[\\/AGENDA\\]/) || [])[1] || '').trim() : null,"
  + " envois: h.filter(function (m) { return m._envois; }).map(function (m) { return m._envois.map(function (x) { return x.nom; }); }),"
  + " boutons: Array.from(document.querySelectorAll('#charlyChatBody .tc-noms181')).map(function (b) { return b.textContent.trim(); }),"
  + " annule: !!((typeof _tcSuppressionEnAttente !== 'undefined' && _tcSuppressionEnAttente) || (typeof _tcSuppressionChoix !== 'undefined' && _tcSuppressionChoix)) };";
const DIRE = (p) => " var avant = window.__modele; document.getElementById('charlyInput').value = " + j(p) + "; try { await charlySendMessage(); } catch (e) {}" + ATT(1000) + ETAT;
const TOUCHER = (i) => " var avant = window.__modele; var b = document.querySelectorAll('#charlyChatBody .tc-noms181')[" + i + "]; if (!b) return { pasDeBouton: true };"
  + " b.click();" + ATT(1300) + ETAT;

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-181-'));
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
    const jouer = async (k, p) => { await js(POSER(k)); return js(DIRE(p)); };
    // B. Un seul Julien Morel (et Paul Martin) : les mots réunis, sans question.
    R.b1 = await jouer('seul', 'Réunion avec Julien et Morel demain 10h');
    R.b2 = await jouer('seul', 'Réunion avec Julien Morel demain 10h');
    R.b3 = await jouer('seul', 'rdv avec Julien, Morel jeudi 15h');
    R.b4 = await jouer('seul', 'Réunion avec Julien et Morel');
    R.b5 = await jouer('seul', 'réunion avec julien et morel demain 10h');
    R.b6 = await jouer('seul', 'Café avec Julien et Paul jeudi 15h');
    // C. Julien Morel, Julien Roux, Bastien Morel : la question, puis chaque façon d'y répondre.
    R.c1 = await jouer('trois', 'Réunion avec Julien et Morel demain 10h');
    if (process.env.TC_CAPTURES) { const s = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(process.env.TC_CAPTURES, '181-question.png'), Buffer.from(s.result.data, 'base64')); }
    R.c1b = await js(TOUCHER(0));
    if (process.env.TC_CAPTURES) { const s = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(process.env.TC_CAPTURES, '181-apres-bouton.png'), Buffer.from(s.result.data, 'base64')); }
    R.c2 = await jouer('trois', 'Réunion avec Julien et Morel demain 10h');
    R.c2b = await js(TOUCHER(1));
    R.ecrits = [];
    for (const [rep, attendu] of [['Julien Morel', 0], ['le premier', 0], ['1', 0], ['c’est Julien Morel', 0], ['Julien Roux et Bastien Morel', 1], ['les deux', 1], ['2', 1], ['Roux', 1], ['Julien Roux et Bastien', 1]]) {
      await jouer('trois', 'Réunion avec Julien et Morel demain 10h');
      R.ecrits.push([rep, attendu, await js(DIRE(rep))]);
    }
    await jouer('trois', 'Réunion avec Julien et Morel demain 10h');
    R.c3 = await js(DIRE('Réunion avec Julien et Morel demain 11h'));
    await jouer('trois', 'Réunion avec Julien et Morel demain 10h');
    R.c4 = await js(DIRE('Dentiste vendredi 9h'));
    R.c5 = await jouer('trois', 'trouve un créneau avec Julien Morel');
    R.c6 = await jouer('trois', 'trouve un moment pour voir Julien et Morel la semaine prochaine');
    R.c6a = await js(TOUCHER(0));
    await jouer('trois', 'trouve un moment pour voir Julien et Morel la semaine prochaine');
    R.c6b = await js(TOUCHER(1));
    R.c7 = await jouer('trois', 'rdv avec Julien, Morel jeudi 15h');
    R.c8 = await jouer('trois', 'Réunion avec Julien Morel demain 10h');
    // D. Les trois ont TimeCool : les comptes cités.
    await js(POSER('comptes'));
    R.d1 = await js("return [tcComptesCitesDansTexte('Café avec Julien Roux et Bastien Morel jeudi').map(function (c) { return c.name; }).sort(),"
      + " tcComptesCitesDansTexte('trouve un créneau avec Julien Morel').map(function (c) { return c.name; }), tcComptesCitesDansTexte('Café avec Morel Julien').map(function (c) { return c.name; })];");
    R.d2 = await jouer('comptes', 'trouve un créneau avec Julien et Morel');
    // Sans Julien Morel : « Julien et Morel » reste deux personnes.
    R.d3 = await jouer('sansJM', 'trouve un créneau avec Julien et Morel');
    // E. #444.
    await js(POSER('seul'));
    R.e1 = await js("return [tcRemplacerAideFigee('Je prépare un rappel pour tes clients de demain. Pour le rappeler, écris-moi par exemple : rappelle mes clients de demain.', 'rappel à mes clients de demain'),"
      + " tcRemplacerAideFigee('Pour le supprimer, écris-moi par exemple : supprime le rdv de demain 10h.', 'supprime un rdv') !== 'Pour le supprimer, écris-moi par exemple : supprime le rdv de demain 10h.'];");
    await js(POSER('seul'));
    await js("window.__reponse = 'Tes clients de demain : Coupe Mme Dubois à 9h. Pour le rappeler, écris-moi par exemple : envoie un rappel à Mme Dubois.'; return 1;");
    R.e2 = await js(DIRE('rappel à mes clients de demain'));
    R.e3 = await jouer('seul', 'rappel à M. Dubois pour son rdv de demain');
    R.e4 = await jouer('seul', 'rappel à Paul Martin pour son rendez-vous de demain');
    R.e5 = await jouer('seul', 'rappel à Paul pour son anniversaire');
    R.e6 = await jouer('seul', 'rappelle à M. Dubois son rendez-vous');
    // F. Rapide : 3000 contacts, dont des homonymes.
    R.f = await js("contactsList.length = 0; var P = ['Julien','Paul','Marie','Léa','Hugo','Inès','Lucas','Emma','Noé','Chloé'], N = ['Morel','Roux','Martin','Petit','Durand','Leroy','Moreau','Simon','Laurent','Michel'];"
      + " for (var i = 0; i < 3000; i++) contactsList.push({ id: 'x' + i, name: P[i % 10] + ' ' + N[Math.floor(i / 10) % 10] + (i >= 100 ? ' ' + i : ''), phone: '06' });"
      + " var t0 = performance.now(); for (var k = 0; k < 10; k++) { tcEntree181('Réunion avec Julien et Morel demain 10h'); _tcNoms181 = null; } var ms = (performance.now() - t0) / 10; charlyIA.history = []; return ms;");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const dernier = (r) => { const m = (r && r.msgs) || []; return m.length ? m[m.length - 1][1] : ''; };
  const users = (r) => ((r && r.msgs) || []).filter((m) => m[0] === 'user').map((m) => m[1]);
  const CARTE_JM = (d, h) => d + ' | ' + h + ' | Réunion avec Julien Morel | rdv';

  console.log('-- B. Un seul Julien Morel : « Julien et Morel » est ce contact --');
  verifie('« Réunion avec Julien et Morel demain 10h » : la carte « Réunion avec Julien Morel », mercredi 9 à 10h, sans le modèle',
    (R.b1 || {}).carte === CARTE_JM('2026-12-09', '10:00-11:00') && /^Réunion avec Julien Morel, mercredi 9 décembre 2026 à 10h : je te propose ceci\./.test(dernier(R.b1)) && R.b1.modele === 0, j(R.b1));
  verifie('… la bulle garde ce qui a été tapé', j(users(R.b1)) === j(['Réunion avec Julien et Morel demain 10h']), j(users(R.b1)));
  verifie('« Réunion avec Julien Morel demain 10h » : « Réunion avec Julien Morel » (avant : « … avec Julien et Morel »)',
    (R.b2 || {}).carte === CARTE_JM('2026-12-09', '10:00-11:00') && R.b2.modele === 0, j(R.b2));
  verifie('« rdv avec Julien, Morel jeudi 15h » : la carte « Julien Morel », jeudi 10 à 15h', (R.b3 || {}).carte === '2026-12-10 | 15:00-16:00 | Julien Morel | rdv', j(R.b3));
  verifie('« Réunion avec Julien et Morel » (sans jour) : « Quel jour et à quelle heure, pour « Réunion avec Julien Morel » ? »',
    dernier(R.b4) === 'Quel jour et à quelle heure, pour « Réunion avec Julien Morel » ?', j(R.b4));
  verifie('en minuscules : pareil', (R.b5 || {}).carte === CARTE_JM('2026-12-09', '10:00-11:00'), j(R.b5));
  verifie('« Café avec Julien et Paul jeudi 15h » : deux personnes, comme avant (« Café avec Julien et Paul »), sans question',
    (R.b6 || {}).carte === '2026-12-10 | 15:00-16:00 | Café avec Julien et Paul | rdv' && !(R.b6.boutons || []).length, j(R.b6));

  console.log('-- C. Julien Morel, Julien Roux et Bastien Morel : Charly demande --');
  const c1 = R.c1 || {};
  verifie('« Réunion avec Julien et Morel demain 10h » : « Tu parles de qui ? », sans carte ni modèle', dernier(c1) === 'Tu parles de qui ?' && c1.carte === null && c1.modele === 0, j(c1));
  verifie('… deux boutons : « Julien Morel » / « Julien Roux et Bastien Morel »', j(c1.boutons) === j(['Julien Morel', 'Julien Roux et Bastien Morel']), j(c1.boutons));
  const c1b = R.c1b || {};
  verifie('bouton « Julien Morel » : une bulle « Julien Morel », puis la carte « Réunion avec Julien Morel » demain 10h',
    j(users(c1b)) === j(['Réunion avec Julien et Morel demain 10h', 'Julien Morel']) && c1b.carte === CARTE_JM('2026-12-09', '10:00-11:00') && c1b.modele === 0, j(c1b));
  verifie('… la carte est en dernier, et les boutons sont partis', /je te propose ceci/.test(dernier(c1b)) && !(c1b.boutons || []).length, j(c1b));
  const c2b = R.c2b || {};
  verifie('bouton « Julien Roux et Bastien Morel » : sa bulle, puis la demande avec ces deux personnes (jamais Julien Morel seul)',
    j(users(c2b)) === j(['Réunion avec Julien et Morel demain 10h', 'Julien Roux et Bastien Morel']) && !(c2b.boutons || []).length
    && !/Julien Morel/.test((c2b.msgs || []).slice(3).map((m) => m[1]).join('\n') + (c2b.carte || '')) && (c2b.msgs || []).length >= 4, j(c2b));
  for (const [rep, attendu, r] of (R.ecrits || [])) {
    const x = r || {};
    const bon = attendu === 0 ? x.carte === CARTE_JM('2026-12-09', '10:00-11:00') : (!/Julien Morel/.test((x.msgs || []).slice(3).map((m) => m[1]).join('\n') + (x.carte || '')) && (x.msgs || []).length >= 4);
    verifie('réponse écrite « ' + rep + ' » : ' + (attendu === 0 ? 'Julien Morel' : 'Julien Roux et Bastien Morel') + ', la bulle redit la réponse', bon && users(x)[1] === rep && !(x.boutons || []).length, j(x));
  }
  verifie('une nouvelle demande (« … demain 11h ») n’est pas une réponse : la question revient pour elle', dernier(R.c3) === 'Tu parles de qui ?' && j((R.c3 || {}).boutons) === j(['Julien Morel', 'Julien Roux et Bastien Morel']), j(R.c3));
  verifie('« Dentiste vendredi 9h » : la question tombe, la demande suit son chemin (carte Dentiste)', /\| Dentiste \|/.test((R.c4 || {}).carte || '') && !(R.c4.boutons || []).length, j(R.c4));
  verifie('« trouve un créneau avec Julien Morel » : l’invitation pour Julien Morel seul (avant : Julien Morel et Julien Roux)',
    j((R.c5 || {}).envois) === j([['Julien Morel']]) && !/Julien et Julien/.test(j(R.c5.msgs)), j(R.c5));
  verifie('« trouve un moment pour voir Julien et Morel la semaine prochaine » : la question', dernier(R.c6) === 'Tu parles de qui ?', j(R.c6));
  verifie('… « Julien Morel » : le chemin d’une seule personne (les créneaux libres de la semaine prochaine), jamais Julien Roux ni Bastien Morel',
    /^Voici ce qui est libre la semaine prochaine/.test(dernier(R.c6a)) && !/Roux|Bastien/.test(j((R.c6a || {}).msgs.slice(2))) && !((R.c6a || {}).envois || []).length, j(R.c6a));
  verifie('… « Julien Roux et Bastien Morel » : les invitations pour Julien Roux et Bastien Morel', j(((R.c6b || {}).envois || []).map((l) => l.slice().sort())) === j([['Bastien Morel', 'Julien Roux']]), j(R.c6b));
  verifie('« rdv avec Julien, Morel jeudi 15h » : la question aussi', dernier(R.c7) === 'Tu parles de qui ?', j(R.c7));
  verifie('« Réunion avec Julien Morel demain 10h » (le nom entier, d’un bloc) : la carte, sans question', (R.c8 || {}).carte === CARTE_JM('2026-12-09', '10:00-11:00') && !(R.c8.boutons || []).length, j(R.c8));

  console.log('-- D. Avec TimeCool --');
  const d1 = R.d1 || [];
  verifie('« Julien Roux et Bastien Morel » : ces deux comptes, pas Julien Morel', j(d1[0]) === j(['Bastien Morel', 'Julien Roux']), j(d1));
  verifie('« Julien Morel » : ce seul compte ; « Morel Julien » : Julien Morel', j(d1[1]) === j(['Julien Morel']) && j(d1[2]) === j(['Julien Morel']), j(d1));
  verifie('« trouve un créneau avec Julien et Morel » : la question, avant le questionnaire du groupe', dernier(R.d2) === 'Tu parles de qui ?', j(R.d2));
  verifie('sans contact Julien Morel : « Julien et Morel » reste deux personnes (pas de question)', dernier(R.d3) !== 'Tu parles de qui ?' && !((R.d3 || {}).boutons || []).length, j(R.d3));

  console.log('-- E. #444 : un rappel n’est jamais une annulation --');
  const e1 = R.e1 || [];
  verifie('« Pour le rappeler, écris-moi… » : la réponse reste telle quelle', /^Je prépare un rappel pour tes clients de demain\. Pour le rappeler, écris-moi/.test(e1[0] || ''), j(e1));
  verifie('« Pour le supprimer, écris-moi… » : toujours remplacée (mission 52)', e1[1] === true, j(e1));
  verifie('« rappel à mes clients de demain » (le modèle répond « Pour le rappeler… ») : sa réponse, sans « annuler » ni « Lequel ? »',
    /Pour le rappeler, écris-moi/.test(dernier(R.e2)) && !/annul|Lequel/i.test(dernier(R.e2)) && !(R.e2 || {}).annule && R.e2.modele === 1, j(R.e2));
  verifie('« rappel à M. Dubois pour son rdv de demain » : « Je n’ai pas les coordonnées de M. Dubois… », sans le modèle',
    /^Je n’ai pas les coordonnées de M\. Dubois/.test(dernier(R.e3)) && (R.e3 || {}).modele === 0, j(R.e3));
  verifie('« rappel à Paul Martin pour son rendez-vous de demain » : le rappel au client, pas une annulation', !(R.e4 || {}).annule && !/annul/i.test(dernier(R.e4)) && /Paul Martin/.test(j(R.e4.msgs)), j(R.e4));
  verifie('« rappel à Paul pour son anniversaire » : jamais « je te rappelle notre rendez-vous »', !/rappelle notre rendez-vous/.test(j((R.e5 || {}).msgs)), j(R.e5));
  verifie('« rappelle à M. Dubois son rendez-vous » : comme avant', /^Je n’ai pas les coordonnées de M\. Dubois/.test(dernier(R.e6)), j(R.e6));

  console.log('-- F. Fluidité --');
  verifie('3000 contacts : la lecture des noms prend moins de 40 ms (' + (typeof R.f === 'number' ? R.f.toFixed(1) : R.f) + ' ms)', typeof R.f === 'number' && R.f < 40, j(R.f));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
