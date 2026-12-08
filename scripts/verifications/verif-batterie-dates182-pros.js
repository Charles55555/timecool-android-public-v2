// Mission 182 (chef, 08/12 ; vidéo des investisseurs) : « Mes Professionnels ». Fait partie de la batterie de dates (bloquante).
// A. Les trois créneaux de « Prendre RDV » (tcCreneauxPro182, tirée de la page), pour chaque « maintenant » d'une année entière,
//    toutes les 30 minutes, et les jours difficiles (dimanche, vendredi soir, 31 décembre, 29 février, changements d'heure,
//    23h50, 0h10, 22 et 31 décembre) : trois créneaux, trois jours différents, du lundi au vendredi sauf les jours fériés, de 10h
//    à 13h ou de 14h à 19h, après l'heure
//    qu'il est, dans les 7 jours qui suivent, jamais sur un rendez-vous de l'agenda.
// B. Dans Chrome (mardi 8 décembre 2026, 10h) : le professionnel rangé dans le compte (réglage tc_mes_pros182) en tête de la
//    page, le menu qui la montre, « Quel rendez-vous veux-tu prendre ? », le type rappelé, trois créneaux de la semaine, le
//    rendez-vous dans l'agenda (type, cabinet, adresse), la barre « Annuler » ; un exemple sans types : plus d'avril.
// Usage : node verif-batterie-dates182-pros.js <index.html>   (TC_CHROME)
process.env.TZ = 'Europe/Paris';
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net'), vm = require('vm');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const j = (x) => JSON.stringify(x === undefined ? null : x);

// ── A. Le calcul, seul ──
console.log('-- A. Les créneaux, pour chaque « maintenant » --');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);
const source = (nom) => {
  const i = page.indexOf('function ' + nom + '(');
  if (i < 0) return null;
  let k = page.indexOf('{', i), n = 0;
  for (; k < page.length; k++) { if (page[k] === '{') n++; else if (page[k] === '}') { n--; if (!n) break; } }
  return page.slice(i, k + 1);
};
const cst = (nom) => { const m = page.match(new RegExp('const ' + nom + ' = [^;]*;')); return m ? m[0] : null; };
const morceaux = [source('tcISO'), source('tcFormaterDateHumaine'), source('tcPaques'), source('tcIsoDate'), source('tcDatePlus'), source('tcFeriesFrancais'), cst('TC_DEBUTS_PRO182'), cst('TC_PREFERES_PRO182'), source('tcCreneauxPro182')];
let creneaux = null;
if (morceaux.every(Boolean)) {
  const ctx = vm.createContext({ Date, String, Math, Array });
  vm.runInContext(morceaux.join('\n') + '\nthis.f = tcCreneauxPro182;', ctx);
  creneaux = ctx.f;
}
verifie('tcCreneauxPro182 existe dans la page', !!creneaux, morceaux.map((x) => !!x).join(','));
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
// La règle du chef, écrite à part (ne lit rien de la page) : un créneau est bon ou il ne l'est pas.
const FERIES = ['2026-01-01', '2026-04-06', '2026-05-01', '2026-05-08', '2026-05-14', '2026-05-25', '2026-07-14', '2026-08-15', '2026-11-01', '2026-11-11', '2026-12-25',
  '2027-01-01', '2027-03-29', '2027-05-01', '2027-05-06', '2027-05-08', '2027-05-17', '2027-07-14', '2027-08-15', '2027-11-01', '2027-11-11', '2027-12-25',
  '2028-01-01', '2028-04-17', '2028-05-01', '2028-05-08', '2028-05-25', '2028-06-05', '2028-07-14', '2028-08-15', '2028-11-01', '2028-11-11', '2028-12-25'];
const fautes = (now, l, agenda) => {
  const f = [];
  if (!Array.isArray(l) || l.length !== 3) return ['pas trois créneaux : ' + j(l)];
  const jours = new Set();
  l.forEach((c) => {
    const p = c.date.split('-').map(Number);
    const d = new Date(p[0], p[1] - 1, p[2], Math.floor(c.debut / 60), c.debut % 60);
    if (d.getHours() * 60 + d.getMinutes() !== c.debut) f.push('heure inexistante ' + j(c));
    if (d.getTime() <= now.getTime()) f.push('passé ' + j(c));
    if (d.getTime() > now.getTime() + 7 * 86400000) f.push('après 7 jours ' + j(c));
    if (d.getDay() === 0 || d.getDay() === 6) f.push('week-end ' + j(c));
    if (FERIES.indexOf(c.date) > -1) f.push('jour férié ' + j(c));
    if (!((c.debut >= 600 && c.debut + 60 <= 780) || (c.debut >= 840 && c.debut + 60 <= 1140))) f.push('hors 10h-13h / 14h-19h ' + j(c));
    if ((agenda || []).some((e) => e.date === c.date && e.startH * 60 + e.startM < c.debut + 60 && e.endH * 60 + e.endM > c.debut)) f.push('sur un rendez-vous ' + j(c));
    const lib = JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()] + ' — ' + Math.floor(c.debut / 60) + 'h' + String(c.debut % 60).padStart(2, '0');
    if (c.label !== lib) f.push('étiquette ' + j(c.label) + ' au lieu de ' + j(lib));
    jours.add(c.date);
  });
  if (jours.size !== 3) f.push('pas trois jours différents');
  return f;
};
if (creneaux) {
  let essais = 0; const ecarts = [];
  const essai = (now, agenda) => { essais++; const f = fautes(now, creneaux(now, agenda || []), agenda); if (f.length && ecarts.length < 8) ecarts.push(now.toString().slice(0, 24) + ' : ' + f.join(' ; ')); return f.length === 0; };
  // Une année entière, toutes les 30 minutes.
  for (let t = new Date(2027, 0, 1, 0, 0).getTime(); t < new Date(2028, 0, 1).getTime(); t += 30 * 60000) essai(new Date(t));
  // Les jours difficiles, à la minute près.
  const difficiles = [[2026, 11, 8, 10, 0], [2026, 11, 6, 12, 0], [2026, 11, 11, 18, 59], [2026, 11, 11, 23, 50], [2026, 11, 31, 0, 10], [2026, 11, 31, 23, 50],
    [2028, 1, 29, 12, 0], [2027, 1, 28, 23, 59], [2027, 2, 28, 1, 59], [2027, 2, 28, 3, 0], [2027, 9, 31, 2, 30], [2027, 9, 29, 18, 1], [2026, 10, 30, 23, 50],
    [2027, 4, 1, 0, 10], [2026, 11, 7, 9, 59], [2026, 11, 7, 18, 1], [2026, 11, 13, 10, 0], [2026, 11, 22, 10, 0], [2026, 11, 23, 18, 0], [2026, 11, 24, 12, 0],
    [2026, 11, 31, 16, 1], [2027, 2, 26, 18, 30], [2027, 4, 5, 18, 30], [2027, 4, 14, 18, 30], [2028, 5, 2, 18, 30]];
  difficiles.forEach((x) => { for (let s = 0; s < 3; s++) essai(new Date(x[0], x[1], x[2], x[3], x[4], s * 29)); });
  // Un agenda chargé : les moments préférés sont pris, les créneaux passent à côté.
  const charge = [];
  for (let k = 0; k < 10; k++) { const d = new Date(2026, 11, 8 + k); charge.push({ date: iso(d), startH: 10, startM: 0, endH: 11, endM: 0, mode: 'user' }, { date: iso(d), startH: 14, startM: 0, endH: 16, endM: 30, mode: 'user' }, { date: iso(d), startH: 17, startM: 0, endH: 17, endM: 30, mode: 'user' }); }
  const avecCharge = creneaux(new Date(2026, 11, 8, 9, 0), charge);
  verifie(essais + ' « maintenant » (une année toutes les 30 minutes + les jours difficiles) : chaque fois trois bons créneaux', ecarts.length === 0, ecarts.join(' | '));
  verifie('un agenda chargé : aucun créneau sur un rendez-vous', fautes(new Date(2026, 11, 8, 9, 0), avecCharge, charge).length === 0, j(avecCharge));
  verifie('mardi 8 décembre 2026, 10h : mardi 10h30, mercredi 14h30, jeudi 17h00 (trois moments différents)', j(creneaux(new Date(2026, 11, 8, 10, 0), []).map((c) => c.label)) === j(['Mardi 8 décembre — 10h30', 'Mercredi 9 décembre — 14h30', 'Jeudi 10 décembre — 17h00']), j(creneaux(new Date(2026, 11, 8, 10, 0), [])));
  const dates = (x) => j(creneaux(x, []).map((c) => c.date));
  verifie('mardi 22 décembre, 10h : mardi, mercredi, jeudi 24 (rien le 25, Noël)', dates(new Date(2026, 11, 22, 10, 0)) === j(['2026-12-22', '2026-12-23', '2026-12-24']), dates(new Date(2026, 11, 22, 10, 0)));
  verifie('mercredi 23 décembre, 18h : jeudi 24, puis Noël sauté : lundi 28 et mardi 29', dates(new Date(2026, 11, 23, 18, 0)) === j(['2026-12-24', '2026-12-28', '2026-12-29']), dates(new Date(2026, 11, 23, 18, 0)));
  verifie('jeudi 31 décembre, 16h01 : 31 à 16h30, puis le 1er janvier sauté : lundi 4 et mardi 5 janvier', j(creneaux(new Date(2026, 11, 31, 16, 1), []).map((c) => c.label)) === j(['Jeudi 31 décembre — 16h30', 'Lundi 4 janvier — 14h30', 'Mardi 5 janvier — 17h00']), j(creneaux(new Date(2026, 11, 31, 16, 1), [])));
  verifie('vendredi 26 mars 2027, 18h30 : le lundi de Pâques (29 mars) sauté', dates(new Date(2027, 2, 26, 18, 30)) === j(['2027-03-30', '2027-03-31', '2027-04-01']), dates(new Date(2027, 2, 26, 18, 30)));
  verifie('vendredi 11 décembre, 18h59 : lundi, mardi, mercredi (rien le samedi ni le dimanche)', j(creneaux(new Date(2026, 11, 11, 18, 59), []).map((c) => c.date)) === j(['2026-12-14', '2026-12-15', '2026-12-16']), j(creneaux(new Date(2026, 11, 11, 18, 59), [])));
}

// ── B. Le parcours, dans Chrome ──
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.pros182@exemple-timecool.fr', reference: 'REFESSAI182' });
// Une professionnelle d'essai (inventée), rangée comme le chef rangera la vraie.
const PRO = [{ civilite: 'Dr', nom: 'Camille Essai', metier: 'Chirurgien-dentiste', cabinet: 'Cabinet dentaire d’essai', adresse: '1 rue de l’Essai, 75000 Paris', types: ['Consultation dentaire', 'Détartrage'] }];
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p182')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p182', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " events.length = 0; events.push({ id: 'new_1', title: 'Réunion', date: '2026-12-09', startH: 14, startM: 0, endH: 15, endM: 30, mode: 'user', cat: 'perso', calendarId: 'cal_default' });"
  + " try { saveEventsToStorage(); } catch (e) {} navigate('calendar');";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
const MENU = " return !!Array.prototype.slice.call(document.querySelectorAll('.menu-item')).find(function (x) { return /navigate\\('pros'\\)/.test(x.getAttribute('onclick') || ''); });";
const MODALE = " const m = document.getElementById('eventModal'); const b = document.getElementById('emBody');"
  + " return { ouverte: m.classList.contains('open'), titre: document.getElementById('emTitle').textContent, texte: b.innerText,"
  + " types: Array.prototype.map.call(b.querySelectorAll('.tc-type182'), function (x) { return x.textContent; }),"
  + " recherche: /Recherche/.test(b.innerText) || !!b.querySelector('.ai-search'), vous: (b.innerText.match(/(^|[\\s(])(vous|votre|vos)\\b/gi) || []).join(','),"
  + " rappel: (b.querySelector('.tc-rappel182') || {}).textContent || '', entete: (b.querySelector('.tc-titre-creneaux182') || {}).textContent || '',"
  + " creneaux: Array.prototype.map.call(b.querySelectorAll('.tc-creneau182'), function (x) { return x.textContent; }),"
  + " fermer: Array.prototype.filter.call(m.querySelectorAll('button'), function (x) { return /Fermer/.test(x.textContent) && x.offsetParent !== null; }).length };";
(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-182-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  let ws = null;
  const R = {};
  try {
    let cible = null;
    for (let i = 0; i < 60 && !cible; i++) { try { cible = (await (await fetch('http://127.0.0.1:' + pd + '/json/list')).json()).find((x) => x.type === 'page'); } catch (e) {} if (!cible) await pause(250); }
    ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
    let id = 0; const att = new Map(); R.erreursPage = [];
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') R.erreursPage.push(JSON.stringify(d.params.exceptionDetails).slice(0, 300)); if (d.id && att.has(d.id)) { att.get(d.id)(d); att.delete(d.id); } };
    const cdp = (method, params = {}) => new Promise((ok2) => { const i = ++id; att.set(i, ok2); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async (e) => { const d = await cdp('Runtime.evaluate', { expression: '(async function () { ' + e + ' })()', awaitPromise: true, returnByValue: true });
      if (d.result && d.result.exceptionDetails) return { erreur: JSON.stringify(d.result.exceptionDetails).slice(0, 400) }; return d.result && d.result.result ? d.result.result.value : null; };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Paris' });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: PREPARER });
    await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/' }); await pause(2500);
    R.erreursPage = [];
    // 0. Sans professionnel dans le compte : le menu ne montre pas la page (interrupteur éteint, comme avant).
    R.menu0 = await js(MONDE + ATT(300) + " renderMenu();" + MENU);
    // 1. Le réglage arrive par la synchronisation : le menu se refait tout de suite.
    R.menu1 = await js(" const l = TC_SYNC_TYPES.reglage.lire(); l.push({ id: 'tc_mes_pros182', v: " + JSON.stringify(JSON.stringify(PRO)) + " }); TC_SYNC_TYPES.reglage.poser(l);" + MENU);
    // 2. La page : la fiche en tête.
    R.page = await js(" navigate('pros');" + ATT(300) + " const l = document.getElementById('prosList'); const f = l.querySelector('.tc-pro182');"
      + " return { premier: !!(l.firstElementChild && (l.firstElementChild.querySelector('.tc-pro182') || l.firstElementChild.classList.contains('tc-pro182'))), fiche: f ? f.innerText : '', sousTitre: document.getElementById('prosSubtitle').textContent, vous: ((l.innerText + ' ' + document.getElementById('prosSubtitle').textContent).match(/(^|[\\s(])(vous|votre|vos|Synchronisez)\\b/gi) || []).join(','), nb: l.querySelectorAll('.tc-pro182').length, exemples: /Thomas Martin/.test(l.innerText), boutons: f ? f.querySelectorAll('button').length : 0 };");
    // 3. « Prendre RDV » : la question du type, sans créneau.
    R.etape1 = await js(" document.querySelector('#prosList .tc-pro182 button').click();" + ATT(300) + MODALE);
    // 4. Un toucher sur « Détartrage » : le type rappelé, trois créneaux (mercredi 14h-15h30 est pris).
    R.etape2 = await js(" document.querySelectorAll('#emBody .tc-type182')[1].click();" + ATT(300) + MODALE);
    // 5. Le 2e créneau : le rendez-vous dans l'agenda, la barre.
    R.etape3 = await js(" document.querySelectorAll('#emBody .tc-creneau182')[1].click();" + ATT(1200)
      + " const e = events.filter(function (x) { return /^appt_/.test(x.id); }); const b = document.getElementById('tcAnnivBarre169');"
      + " return { rdv: e.map(function (x) { return { title: x.title, date: x.date, h: [x.startH, x.startM, x.endH, x.endM], lieu: x.lieu, cat: x.cat, mode: x.mode }; }),"
      + " garde: e.length ? (localStorage.getItem('tc_user_events') || '').indexOf(e[0].id) > -1 : false, page: currentPage, modale: document.getElementById('eventModal').classList.contains('open'),"
      + " barre: b && b.classList.contains('show') ? b.innerText : '' };");
    // 6. « Annuler » : le rendez-vous est retiré.
    R.etape4 = await js(" const b = document.querySelector('#tcAnnivBarre169 button'); if (b) b.click();" + ATT(1200)
      + " return { reste: events.filter(function (x) { return /^appt_/.test(x.id); }).length, garde: /appt_/.test(localStorage.getItem('tc_user_events') || '') };");
    // 7. Un exemple sans types : directement les créneaux, de la semaine qui vient.
    R.exemple = await js(" navigate('pros');" + ATT(200) + " takeAppointment('Dr. Thomas Martin');" + ATT(1300) + MODALE);
    R.exemple3 = await js(" document.querySelectorAll('#emBody .tc-creneau182')[0].click();" + ATT(1200)
      + " return events.filter(function (x) { return /^appt_/.test(x.id); }).map(function (x) { return { title: x.title, date: x.date, h: x.startH, lieu: x.lieu || null }; });");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}
  console.log('-- B. Dans Chrome (mardi 8 décembre 2026, 10h, sans réseau) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  verifie('sans professionnel dans le compte : « Mes professionnels » reste caché (comme avant)', R.menu0 === false, j(R.menu0));
  verifie('le réglage tc_mes_pros182 reçu par la synchronisation : « Mes professionnels » apparaît dans le menu tout de suite', R.menu1 === true, j(R.menu1));
  const pg = R.page || {};
  verifie('la fiche du compte est la première de la page, avant la bannière et les exemples (qui restent)', pg.premier === true && pg.nb === 1 && pg.exemples === true, j(pg));
  verifie('la page tutoie : « Tes professionnels de confiance », aucun « vous / votre / vos »', pg.sousTitre === 'Tes professionnels de confiance' && pg.vous === '', j([pg.sousTitre, pg.vous]));
  verifie('la fiche : civilité et nom, métier, cabinet, adresse, types de rendez-vous ; un seul bouton', ['Dr Camille Essai', 'Chirurgien-dentiste', 'Cabinet dentaire d’essai', '1 rue de l’Essai, 75000 Paris', 'Consultation dentaire', 'Détartrage', 'Prendre RDV'].every((x) => (pg.fiche || '').indexOf(x) > -1) && pg.boutons === 1, j(pg));
  const e1 = R.etape1 || {};
  verifie('« Prendre RDV » : « Quel rendez-vous veux-tu prendre ? », les deux types, aucun créneau ; un seul « Fermer »', e1.ouverte && e1.titre === 'Prendre RDV — Dr Camille Essai' && /^Quel rendez-vous veux-tu prendre ?/.test(e1.texte) && j(e1.types) === j(['Consultation dentaire', 'Détartrage']) && e1.creneaux.length === 0 && e1.fermer === 1, j(e1));
  const e2 = R.etape2 || {};
  verifie('« Détartrage » touché : l’écran le redit en premier, puis trois créneaux de la semaine (mercredi 14h-15h30 pris)', e2.rappel === 'Détartrage' && e2.texte.indexOf('Détartrage') === 0 && j(e2.creneaux) === j(['📅 Mardi 8 décembre — 10h30', '📅 Mercredi 9 décembre — 15h30', '📅 Jeudi 10 décembre — 17h00']) && e2.types.length === 0 && e2.fermer === 1, j(e2));
  verifie('… l’en-tête dit combien, où et quand, en tutoyant', e2.entete === 'Trois créneaux libres dans ton agenda, du lundi au vendredi, dans les 7 prochains jours :' && e2.vous === '' && e1.vous === '', j([e2.entete, e1.vous, e2.vous]));
  verifie('… plus de « Recherche de créneaux… » au-dessus des créneaux déjà là (avec types et sans types)', e2.recherche === false && (R.exemple || {}).recherche === false, j([e2.recherche, (R.exemple || {}).recherche]));
  const e3 = R.etape3 || {};
  verifie('un toucher : le rendez-vous est dans l’agenda (type et nom dans le titre, cabinet et adresse, Santé), gardé sur l’appareil', j(e3.rdv) === j([{ title: '🦷 Détartrage — Dr Camille Essai', date: '2026-12-09', h: [15, 30, 16, 30], lieu: 'Cabinet dentaire d’essai, 1 rue de l’Essai, 75000 Paris', cat: 'sante', mode: 'user' }]) && e3.garde === true, j(e3));
  verifie('… l’agenda s’ouvre, la fenêtre est fermée, la barre dit ce qui est fait, avec « Annuler »', e3.page === 'calendar' && e3.modale === false && /^✅ Ajouté à ton agenda : Détartrage avec Dr Camille Essai, mercredi 9 décembre à 15h30\.\s*Annuler$/.test(e3.barre), j(e3));
  verifie('« Annuler » : le rendez-vous est retiré de l’agenda et de l’appareil', R.etape4 && R.etape4.reste === 0 && R.etape4.garde === false, j(R.etape4));
  const ex = R.exemple || {};
  verifie('un exemple sans types : directement trois créneaux de la semaine qui vient (plus d’avril)', ex.ouverte && ex.types.length === 0 && ex.rappel === '' && j(ex.creneaux) === j(['📅 Mardi 8 décembre — 10h30', '📅 Mercredi 9 décembre — 15h30', '📅 Jeudi 10 décembre — 17h00']) && !/\b(avril|mai)\b/.test(ex.texte), j(ex));
  verifie('… son rendez-vous : « 🦷 Dr. Thomas Martin » mardi 8 décembre à 10h30, comme avant pour le titre', j(R.exemple3) === j([{ title: '🦷 Dr. Thomas Martin', date: '2026-12-08', h: 10, lieu: null }]), j(R.exemple3));
  verifie('aucune erreur dans la page', !(R.erreursPage || []).length, j(R.erreursPage));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
