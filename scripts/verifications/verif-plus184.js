// Mission 184 (chef, 09/12, ok de Charles) : les textes de la fenêtre « Plus » de Charly IA.
// - Onze lignes, dans l'ordre de Charles, ponctuation comprise. Six anciens boutons changent de libellé et gardent leur geste ;
//   cinq nouveaux envoient leur phrase à Charly comme si l'utilisateur l'avait écrite (aucun parcours nouveau).
// - La bulle de l'utilisateur redit la ligne touchée (règle d'or 1) ; la réponse vient après, en dernier (règle 2).
// - Sur téléphone (390 x 844) : l'icône à gauche, la phrase à droite, une phrase longue passe à la ligne sous elle-même ;
//   la fenêtre défile si elle dépasse l'écran.
// - Plus aucun texte à l'écran ne nomme un ancien libellé (démonstration, bulle « Retrouver un contact », rendez-vous à
//   plusieurs, aide).
// Mardi 8 décembre 2026, 10h ; sans réseau ; le modèle est compté et répond « Réponse du modèle. ».
// Usage : node verif-plus184.js <index.html>   (TC_CHROME ; TC_CAPTURES=<dossier> enregistre 184-plus.png)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 900) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const j = (x) => JSON.stringify(x === undefined ? null : x);
const NB = '\u00a0';

// Les onze lignes de Charles (09/12), dans l'ordre ; null = une phrase nouvelle (pas de charlyQuickAction).
const ONZE = [
  ['agenda', '📅 Aide-moi à créer mon agenda.'],
  [null, '🏢 Aide-moi à créer une réunion.'],
  ['retard', '⏰ Préviens que je vais être en retard.'],
  ['impprevu', '⚡ J\'ai un imprévu, aide-moi à m\'organiser.'],
  ['malade', '🤒 Je suis malade, décale ma journée de demain.'],
  [null, '✅ Confirme mes rendez-vous de demain.'],
  ['groupe', '👥 Tu peux me trouver le créneau libre commun avec mes amis' + NB + '?'],
  [null, '🤝 Trouve un créneau libre commun avec mon équipe.'],
  ['contact', '👤 Retrouve-moi un contact.'],
  [null, '🚗 Combien de temps pour aller à mon prochain rendez-vous' + NB + '?'],
  [null, '🧭 Tu peux me guider' + NB + '?'],
];
const plat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const sansIcone = (s) => plat(s).replace(/^[^\p{L}\p{N}«(]+/u, '').trim();

console.log('-- A. Dans le code --');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);
const zone = (page.match(/<div id="charlyQuickActions"[\s\S]*?<div id="charlyQuickActions2"[\s\S]*?\n  <\/div>/) || [''])[0];
const boutons = Array.from(zone.matchAll(/<button onclick="([^"]*)" style="([^"]*)">([^<]*)<\/button>/g)).map((m) => ({ onclick: m[1], style: m[2], texte: m[3] }));
const idx = boutons.findIndex((b) => b.onclick === "charlyQuickAction('agenda')");
const onze = idx < 0 ? [] : boutons.slice(idx, idx + 11);
verifie('les onze libellés, mot pour mot, dans l’ordre de Charles', j(onze.map((b) => b.texte)) === j(ONZE.map((x) => x[1])), j(onze.map((b) => b.texte)));
verifie('les six anciens gardent leur geste ; les cinq nouveaux envoient leur phrase (tcPhrasePlus184)',
  onze.length === 11 && ONZE.every((x, i) => onze[i].onclick === (x[0] ? "charlyQuickAction('" + x[0] + "')" : 'tcPhrasePlus184(this)')), j(onze.map((b) => b.onclick)));
const forme = (s) => s.replace(/background:[^;]*;|color:[^;]*;|border:1px solid [^;]*;/g, '').replace(/\s+/g, ' ').trim();
verifie('les nouvelles pastilles ont la forme des autres', boutons.length === 14 && boutons.every((b) => forme(b.style) === forme(boutons[0].style)), boutons.length);
verifie('les trois pastilles du haut ne changent pas', j(boutons.slice(0, 3).map((b) => b.onclick + ' ' + b.texte)) === j(["charlyQuickAction('rdv') ➕ Créer un nouveau rdv", "charlyQuickAction('libre') 🕐 Quand suis-je libre ?", "charlyQuickAction('photo') 📸 Photo → rendez-vous"]));
verifie('un « ? » ne passe jamais seul à la ligne (espace insécable)', ONZE.filter((x) => /\?$/.test(x[1])).every((x) => x[1].indexOf(NB + '?') > 0));
verifie('plus aucune pastille ni bouton ne porte un ancien libellé', !/>(📅 Créer mon agenda|⏰ Prévenir d'un retard|⚡ Gérer un imprévu|🤒 Je suis malade, décale tout|👥 Rendez-vous à plusieurs|👤 Retrouver un contact)</.test(page));
verifie('la démonstration nomme le nouveau bouton de l’agenda', page.indexOf('Touche «' + NB + '📅 Aide-moi à créer mon agenda.' + NB + '», en haut ou dans «' + NB + '⋯ Plus' + NB + '».') > 0 && page.indexOf('Clique sur «' + NB + '📅 Créer mon agenda') < 0);
verifie('rendez-vous à plusieurs qui tombe : la phrase nomme le nouveau bouton', page.indexOf('Pour un autre créneau, touche « 👥 Tu peux me trouver le créneau libre commun avec mes amis' + NB + '? ».') > 0 && page.indexOf('Relance « Rendez-vous à plusieurs »') < 0);
verifie('l’aide nomme les nouveaux boutons (agenda, contact)', page.indexOf('« 📅 Aide-moi à créer mon agenda. » ouvre une page de cases à cocher.') > 0 && page.indexOf('touche « 👤 Retrouve-moi un contact. » ou écris') > 0
  && page.indexOf('« 📅 Créer mon agenda » ouvre') < 0 && page.indexOf('touche « 👤 Retrouver un contact »') < 0);

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.plus184@exemple-timecool.fr', reference: 'REFESSAI184' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p184')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p184', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " charlyIA.config.enabled = true; tcCharlyPret = function () { return true; }; window.__modele = 0;"
  + " tcRelais = async function () { window.__modele++; throw new Error('modele'); };"
  + " callOpenAI = async function () { window.__modele++; return 'Réponse du modèle.'; };"
  + " contactsList.length = 0; contactsList.push({ id: 'c_pm', name: 'Paul Martin', phone: '06 39 98 00 04' }); events.length = 0;"
  + " events.push({ id: 'e1', title: 'Coupe Mme Dubois', date: '2026-12-09', startH: 9, startM: 0, endH: 10, endM: 0, mode: 'user', cat: 'travail', calendarId: 'cal_default' });"
  + " try { saveEventsToStorage(); } catch (e) {} navigate('assistant');";

// Dans la page : la fenêtre « Plus » mesurée, puis chaque ligne touchée.
const DANS_LA_PAGE = String(async function () {
  const att = (ms) => new Promise((r) => setTimeout(r, ms));
  const plat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const R = {};
  await att(400);
  tcRangerPastilles151();
  const plus = document.getElementById('charlyPlus151');
  R.vues = Array.prototype.filter.call(document.querySelectorAll('#charlyQuickActions button'), (b) => b !== plus && getComputedStyle(b).display !== 'none').map((b) => plat(b.textContent));
  plus.click(); await att(350);
  const pn = document.getElementById('charlyPlusPanneau151');
  if (!pn) return { erreur: 'pas de fenêtre « Plus »' };
  const boite = pn.querySelector('.tc-mod');
  const rb = boite.getBoundingClientRect();
  R.boite = { haut: rb.top, bas: rb.bottom, ecran: innerHeight, scroll: boite.scrollHeight, client: boite.clientHeight, oy: getComputedStyle(boite).overflowY, titre: plat((pn.querySelector('.tc-mod-tt') || {}).textContent) };
  R.lignes = Array.prototype.map.call(pn.querySelectorAll('.tc-plus-ligne151'), (l) => {
    const sp = l.querySelectorAll('span'); const r = l.getBoundingClientRect();
    const ri = sp[0] ? sp[0].getBoundingClientRect() : r, rt = sp[1] ? sp[1].getBoundingClientRect() : r;
    const lh = parseFloat(getComputedStyle(sp[1] || l).lineHeight) || 19;
    return { t: plat(l.textContent), h: Math.round(r.height), n: Math.round(rt.height / lh), droite: rt.left >= ri.right - 0.5, dedans: rt.right <= r.right + 0.5 && l.scrollWidth <= l.clientWidth + 1 };
  });
  if (window.__captures) await att(50);
  return R;
});
const TOUCHER = (i) => String(async function (i) {
  const att = (ms) => new Promise((r) => setTimeout(r, ms));
  const plat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  if (typeof currentPage !== 'undefined' && currentPage !== 'assistant') { navigate('assistant'); await att(300); }
  try { if (typeof _tcQuestionnaire !== 'undefined' && _tcQuestionnaire) tcQuestionnaireArreter(); } catch (e) {}
  charlyIA.history = []; renderCharlyChat(); window.__modele = 0;
  document.getElementById('charlyPlus151').click(); await att(300);
  const ls = document.querySelectorAll('#charlyPlusPanneau151 .tc-plus-ligne151');
  const l = ls[ls.length - 11 + i];
  if (!l) return { pasDeLigne: true };
  const t = plat(l.textContent);
  l.click(); await att(1600);
  return { ligne: t, ferme: !document.getElementById('charlyPlusPanneau151'), page: typeof currentPage !== 'undefined' ? currentPage : '', modele: window.__modele,
    msgs: charlyIA.history.map((m) => [m.role, plat(m.content)]) };
}) ;

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-184-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  let ws = null;
  const R = { essais: [] };
  try {
    let cible = null;
    for (let i = 0; i < 60 && !cible; i++) { try { cible = (await (await fetch('http://127.0.0.1:' + pd + '/json/list')).json()).find((x) => x.type === 'page'); } catch (e) {} if (!cible) await pause(250); }
    ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
    let id = 0; const att = new Map();
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && att.has(d.id)) { att.get(d.id)(d); att.delete(d.id); } };
    const cdp = (method, params = {}) => new Promise((ok2) => { const i = ++id; att.set(i, ok2); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async (e) => { const d = await cdp('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
      if (d.result && d.result.exceptionDetails) return { erreur: JSON.stringify(d.result.exceptionDetails).slice(0, 400) }; return d.result && d.result.result ? d.result.result.value : null; };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Paris' });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: PREPARER });
    await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/' }); await pause(2500);
    await js('(async function () { ' + MONDE + ' await new Promise(function (r) { setTimeout(r, 300); }); return 1; })()');
    R.plus = await js('(' + DANS_LA_PAGE + ')()');
    if (process.env.TC_CAPTURES) { const s = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(process.env.TC_CAPTURES, '184-plus.png'), Buffer.from(s.result.data, 'base64')); }
    await js('(function () { var p = document.getElementById("charlyPlusPanneau151"); if (p) p.dispatchEvent(new MouseEvent("click", { bubbles: true })); return 1; })()');
    await pause(300);
    for (let i = 0; i < 11; i++) R.essais.push(await js('(' + TOUCHER() + ')(' + i + ')'));
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  if (R.erreur || !R.plus || R.plus.erreur) { verifie('la page joue le parcours', false, R.erreur || j(R.plus)); console.log('\nÉCHEC : ' + (ko) + ' vérification(s).'); process.exit(1); }
  const P = R.plus;
  console.log('-- B. La fenêtre « Plus » sur téléphone (390 x 844) --');
  verifie('la ligne du haut commence toujours par « ➕ Créer un nouveau rdv »', P.vues[0] === '➕ Créer un nouveau rdv', j(P.vues));
  verifie('la fenêtre s’appelle « Plus »', P.boite.titre === 'Plus', P.boite.titre);
  const fin = P.lignes.slice(-11);
  verifie('ses onze dernières lignes : celles de Charles, dans l’ordre', j(fin.map((l) => l.t)) === j(ONZE.map((x) => plat(x[1]))), j(P.lignes.map((l) => l.t)));
  verifie('chaque phrase reste à droite de son icône, entière, sans dépasser', P.lignes.every((l) => l.droite && l.dedans), j(P.lignes.filter((l) => !(l.droite && l.dedans))));
  verifie('les phrases longues tiennent sur deux lignes au plus', P.lignes.every((l) => l.n <= 2) && P.lignes.some((l) => l.n === 2), j(P.lignes.map((l) => l.n)));
  verifie('la fenêtre tient dans l’écran et défile si besoin', P.boite.haut >= 0 && P.boite.bas <= P.boite.ecran && (P.boite.scroll <= P.boite.client || P.boite.oy === 'auto' || P.boite.oy === 'scroll'), j(P.boite));

  console.log('-- C. Chaque ligne touchée --');
  const PHRASES = { retard: /^Pour prévenir d’un retard, écris-moi/, impprevu: /^Pour gérer un imprévu, écris-moi/, malade: /^Si tu es malade, écris-moi/, groupe: /^Pour un rendez-vous à plusieurs, écris-moi/, contact: /^Pour retrouver un contact, écris-moi/ };
  ONZE.forEach((x, i) => {
    const e = R.essais[i] || {};
    const m = e.msgs || [];
    const der = m.length ? m[m.length - 1] : ['', ''];
    if (x[0] === 'agenda') {
      verifie('« ' + plat(x[1]) + ' » : la fenêtre se ferme, la page de l’agenda s’ouvre (même geste qu’avant)', e.ferme && e.page === 'charly-quiz' && e.modele === 0, j(e));
      return;
    }
    const bulle = m[0] && m[0][0] === 'user' && m[0][1] === sansIcone(x[1]);
    if (x[0]) {
      verifie('« ' + plat(x[1]) + ' » : sa bulle, puis la même phrase de Charly qu’avant, en dernier', e.ferme && bulle && m.length === 2 && der[0] === 'assistant' && PHRASES[x[0]].test(der[1]) && e.modele === 0, j(e));
    } else {
      verifie('« ' + plat(x[1]) + ' » : sa phrase part à Charly (sa bulle), la réponse vient en dernier', e.ferme && bulle && m.length >= 2 && der[0] === 'assistant' && der[1].length > 0, j(e));
    }
  });
  const rep = (i) => { const m = (R.essais[i] || {}).msgs || []; return m.length ? m[m.length - 1][1] : ''; };
  verifie('ce que Charly répond aujourd’hui : réunion → le modèle', (R.essais[1] || {}).modele === 1 && rep(1) === 'Réponse du modèle.', j(R.essais[1]));
  verifie('confirmer demain → la liste de demain', /^Voici ce que tu as demain, mercredi 9 décembre/.test(rep(5)) && (R.essais[5] || {}).modele === 0, j(R.essais[5]));
  verifie('mon équipe → les créneaux libres, sans le modèle', /^Voici ce qui est libre/.test(rep(7)) && (R.essais[7] || {}).modele === 0, j(R.essais[7]));
  verifie('prochain rendez-vous → le prochain rendez-vous', /^Ton prochain rendez-vous : Coupe Mme Dubois/.test(rep(9)) && (R.essais[9] || {}).modele === 0, j(R.essais[9]));
  verifie('me guider → le modèle', (R.essais[10] || {}).modele === 1 && rep(10) === 'Réponse du modèle.', j(R.essais[10]));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
