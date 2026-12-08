// Mission 178 (chef, 08/12) : « Réponds « oui » ou « non » » ne s'affiche pas quand les boutons qui répondent sont à l'écran
// (suppression, « J'envoie ? », la carte des créneaux, le questionnaire) ; sans boutons, la phrase reste. Et en modification
// d'un rendez-vous, la ligne « Prévenir — … » ne s'affiche pas (elle revient sur la fiche).
// Mardi 8 décembre 2026, 10h ; sans réseau.
// Usage : node verif-reponds178.js <index.html>   (TC_CHROME)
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
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.reponds178@exemple-timecool.fr', reference: 'REFESSAI178' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p178')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p178', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " charlyIA.config.enabled = true; tcCharlyPret = function () { return true; }; window.__modele = 0;"
  + " tcRelais = async function () { window.__modele++; throw new Error('modele'); }; callOpenAI = async function () { window.__modele++; throw new Error('modele'); };"
  + " events.length = 0; events.push({ id: 'new_1', title: 'Dentiste', date: '2026-12-09', startH: 15, startM: 0, endH: 16, endM: 0, mode: 'user', cat: 'perso', calendarId: 'cal_default' });"
  + " try { saveEventsToStorage(); } catch (e) {} charlyIA.history = []; navigate('assistant');";
const PHR = 'Réponds « oui » ou « non »';
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
// La dernière bulle de Charly : son texte, et ses boutons visibles.
const DERNIERE = " const vis = function (x) { return !!(x && x.getClientRects().length); };"
  + " const d = tcDernierMessageCharly(); const ligne = d ? (d.closest('.chat-row, .charly-msg-row') || d.parentNode) : null;"
  + " const zone = ligne && ligne.parentNode ? ligne.parentNode : d;"
  + " return { texte: d ? d.innerText : null, boutons: zone ? Array.prototype.filter.call(zone.querySelectorAll('button'), vis).map(function (b) { return b.textContent.trim(); }) : [] };";

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-178-'));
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
    // 1. La suppression : la carte et ses boutons ; la phrase part avec leur arrivée ; « oui » au clavier marche toujours.
    R.supp = await js(MONDE + ATT(300) + " document.getElementById('charlyInput').value = 'supprime le dentiste'; try { await charlySendMessage(); } catch (e) {}" + ATT(500)
      + " const d = tcDernierMessageCharly(); const boutons = d ? Array.prototype.map.call(d.querySelectorAll('button'), function (b) { return b.textContent.trim(); }) : [];"
      + " return { texte: d ? d.innerText : null, boutons: boutons, attente: !!_tcSuppressionEnAttente, modele: window.__modele };");
    R.suppOui = await js(" document.getElementById('charlyInput').value = 'oui'; try { await charlySendMessage(); } catch (e) {}" + ATT(500) + " return { reste: events.some(function (e) { return e.title === 'Dentiste'; }) };");
    // 2. « J'envoie ? » (mission 176) : avec ses boutons, sans la phrase ; sans boutons (plus en attente), la phrase revient.
    R.envoi = await js(" charlyIA.history = []; const m = { role: 'assistant', nature: 'question', content: 'Je propose d’envoyer à Paul : « J’arrive ». J’envoie ? " + PHR + ".', _envoiEnAttente: {} };"
      + " charlyIA.history.push(m); const ancien = tcEnvoiEnAttente; tcEnvoiEnAttente = function () { return m; }; renderCharlyChat();" + ATT(150)
      + " const zone = document.getElementById('charlyChatBody') || document.body; const avec = zone.innerText; const nb = zone.querySelectorAll('.tc-envoi176 button').length;"
      + " tcEnvoiEnAttente = function () { return null; }; renderCharlyChat();" + ATT(150) + " const sans = zone.innerText; tcEnvoiEnAttente = ancien;"
      + " return { avec: avec, nb: nb, sans: sans };");
    // 3. La carte des créneaux (« Oui, envoie » / « Non »), tant qu'elle attend.
    R.carte = await js(" charlyIA.history = []; const m = { role: 'assistant', nature: 'question', content: 'Je propose ces créneaux à Paul.\\n" + PHR + ".', _boutonsEnvoi: { etat: 'choix', oui: 'Oui, envoie', non: 'Non' } };"
      + " charlyIA.history.push(m); _tcDeplacementEnAttente = { carte: m, liste: [] }; renderCharlyChat();" + ATT(150)
      + " const zone = document.getElementById('charlyChatBody') || document.body; const avec = zone.innerText;"
      + " _tcDeplacementEnAttente = null; renderCharlyChat();" + ATT(150) + " return { avec: avec, sans: zone.innerText };");
    // 4. Le questionnaire : tant que ses choix se touchent.
    R.quest = await js(" charlyIA.history = []; const q = { id: 'q178', etat: 'choix', question: 'Je préviens Paul ?\\n" + PHR + ".', choix: [{ cle: 'oui', texte: 'Oui' }, { cle: 'non', texte: 'Non' }], selection: [] };"
      + " charlyIA.history.push({ role: 'assistant', nature: 'question', content: q.question, _questionnaire: q }); const ancien = _tcQuestionnaire; _tcQuestionnaire = { id: 'q178' }; renderCharlyChat();" + ATT(150)
      + " const zone = document.getElementById('charlyChatBody') || document.body; const avec = zone.innerText; q.etat = 'fait'; q.reponse = 'oui'; _tcQuestionnaire = ancien; renderCharlyChat();" + ATT(150)
      + " return { avec: avec, apres: zone.innerText };");
    // 5. Une question sans boutons garde la phrase (on répond au clavier).
    R.sansBoutons = await js(" charlyIA.history = []; charlyIA.history.push({ role: 'assistant', nature: 'question', content: 'Tu veux que je décale « Dentiste » ?\\n" + PHR + ".' }); renderCharlyChat();" + ATT(150)
      + " return (document.getElementById('charlyChatBody') || document.body).innerText;");
    // 6. La fiche, puis la modification : « Prévenir » sur la fiche seulement.
    R.prevenir = await js(" events.length = 0; events.push({ id: 'new_2', title: 'Café', date: '2026-12-08', startH: 15, startM: 0, endH: 16, endM: 0, mode: 'user', cat: 'perso', calendarId: 'cal_default' });"
      + " viewDate = new Date(2026, 11, 8); navigate('calendar'); openEventModal(events[0]);" + ATT(200) + " const fiche = document.getElementById('emPrevenirRow').innerText;"
      + " openEditEventModal();" + ATT(200) + " const modif = document.getElementById('emPrevenirRow').innerText; closeEventModal(); openEventModal(events[0]);" + ATT(200)
      + " const rouverte = document.getElementById('emPrevenirRow').innerText; closeEventModal(); return { fiche: fiche, modif: modif, rouverte: rouverte };");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (mardi 8 décembre 2026, sans réseau) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const PH = 'Réponds « oui » ou « non »';
  const s = R.supp || {};
  verifie('suppression : les boutons sont là, la phrase non (« Cette action est définitive. » reste)', s.boutons && s.boutons.length === 2 && (s.texte || '').indexOf(PH) < 0 && /Cette action est définitive\./.test(s.texte || '') && s.attente === true && s.modele === 0, j(s));
  verifie('… « oui » au clavier marche toujours', R.suppOui && R.suppOui.reste === false, j(R.suppOui));
  const e = R.envoi || {};
  verifie('« J’envoie ? » avec ses boutons « Oui, envoie » / « Non » : pas de phrase', e.nb === 2 && (e.avec || '').indexOf('J’envoie ?') > -1 && (e.avec || '').indexOf(PH) < 0, j(e));
  verifie('… plus en attente (pas de boutons) : la phrase revient', (e.sans || '').indexOf(PH) > -1, j(e.sans));
  const c = R.carte || {};
  verifie('la carte des créneaux avec ses boutons : pas de phrase ; sans boutons : la phrase', (c.avec || '').indexOf('Oui, envoie') > -1 && (c.avec || '').indexOf(PH) < 0 && (c.sans || '').indexOf(PH) > -1, j(c));
  const q = R.quest || {};
  verifie('le questionnaire : pas de phrase tant que ses choix se touchent', (q.avec || '').indexOf('Je préviens Paul ?') > -1 && (q.avec || '').indexOf(PH) < 0, j(q));
  verifie('une question sans boutons garde la phrase', (R.sansBoutons || '').indexOf(PH) > -1, j(R.sansBoutons));
  const p = R.prevenir || {};
  verifie('« Prévenir » sur la fiche, pas en modification, et de retour sur la fiche rouverte', /Prévenir/.test(p.fiche || '') && (p.modif || '').trim() === '' && /Prévenir/.test(p.rouverte || ''), j(p));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
