// Mission 237 (Charles, 02/01) : l'écran de Charly IA gagne de la place. Plus de ligne « Touche l'option… » ni de boutons sous
// l'en-tête ; un seul bouton « ⋯ », à droite de l'en-tête, ouvre un panneau centré en quatre rubriques (Aide, Prendre un
// rendez-vous, Réserver, Acheter). Rien en gris ; au toucher, le panneau se ferme, la ligne devient la bulle de l'utilisateur et
// Charly répond : le parcours d'avant pour ce que l'appli fait déjà ; pour Réserver, Acheter et les professionnels, une phrase
// vraie (c'est l'utilisateur qui réserve ou achète ; Charly note et rappelle), puis le parcours « Créer un nouveau rendez-vous ».
// Reprend les contrôles des suites retirées verif-plus184, verif-pastilles-une-ligne et verif-ordre-boutons158 (libellés,
// gestes, réponses de Charly aux phrases, fenêtre qui tient dans l'écran).
// Usage : node verif-rubriques237.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net'), vm = require('vm');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const j = (x) => JSON.stringify(x === undefined ? null : x);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const NB = '\u00a0';
const plat = (t) => String(t || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
function entre(src, debut, fin) { const i = src.indexOf(debut); if (i < 0) return ''; const k = src.indexOf(fin, i + debut.length); return k < 0 ? '' : src.slice(i, k + fin.length); }

console.log('-- A. La page, lue --');
const bloc = entre(page, '/* ═══ MISSION 237 (Charles, 02/01)', '// ═══ fin mission 237 ═══');
verifie('le bloc de la mission existe', bloc.length > 5000);
verifie('plus de ligne d aide ni de boutons sous l en-tête, plus de « ⋯ Plus »', !/id="charlyQuickIntro"|id="charlyQuickActions2?"|id="charlyPlus151"|tcRangerPastilles151|tcOuvrirPlus151|Touche l'option qui correspond/.test(page));
const tete = entre(page, '<div class="page" id="page-assistant">', '<!-- Mission 237 (Charles, 02/01) : plus de ligne');
verifie('un seul bouton ⋯, dans l en-tête de Charly IA, tout à droite (après « Nouvelle conversation »)', (page.match(/id="tcRubriquesBtn237"/g) || []).length === 1
  && /id="charlyResetBtn"[\s\S]*?<\/button>\n    <!-- Mission 237[^\n]*-->\n    <button id="tcRubriquesBtn237" onclick="tcOuvrirRubriques237\(\)" title="Ce que Charly sait faire" aria-label="Ce que Charly sait faire" aria-haspopup="dialog"[^>]*><span data-notranslate>⋯<\/span><\/button>\n  <\/div>/.test(tete));
verifie('la démonstration, le combiné, le micro et la zone de saisie restent à leur place', /id="tcDemoEntete173"/.test(tete) && page.indexOf('<div id="tcCombineZone227"') > page.indexOf('id="tcRubriquesBtn237"')
  && /<input[^>]*id="charlyInput"|<textarea[^>]*id="charlyInput"/.test(page) && /onclick="charlyMicToggle\(\)"/.test(page));
let R237 = null, AIDE = null, PAS = null;
try {
  const ctx = { TC_QUESTIONNAIRE_NOUVEAU_RDV: { etapes: [] } };
  vm.createContext(ctx);
  vm.runInContext((bloc.match(/const TC_RUBRIQUES_237 = \[[\s\S]*?\n\];/) || [''])[0].replace('const ', 'var ') + '\n' + (bloc.match(/const TC_AIDE_237 = \{[\s\S]*?\n\};/) || [''])[0].replace('const ', 'var ')
    + '\n' + (bloc.match(/const TC_PAS_ENCORE_237 = \{[\s\S]*?\n\};/) || [''])[0].replace('const ', 'var '), ctx);
  R237 = ctx.TC_RUBRIQUES_237; AIDE = ctx.TC_AIDE_237; PAS = ctx.TC_PAS_ENCORE_237;
} catch (e) { verifie('les données de la mission se lisent', false, e.message); }
R237 = R237 || []; AIDE = AIDE || {}; PAS = PAS || {};
const toutes = [].concat.apply([], R237.map((r) => r.lignes));
verifie('quatre rubriques, dans l ordre : Aide, Prendre un rendez-vous, Réserver, Acheter', j(R237.map((r) => r.titre)) === j(['Aide', 'Prendre un rendez-vous', 'Réserver', 'Acheter']));
// Tout ce qu'il y avait dans les boutons et dans « ⋯ Plus » (missions 22, 158, 184), avec les mêmes mots et le même geste.
const AVANT = [['➕ Créer un nouveau rendez-vous', 'rdv'], ['🕐 Quand suis-je libre ?', 'libre'], ['📸 Photo → rendez-vous', 'photo'], ['📅 Aide-moi à créer mon agenda.', 'agenda'],
  ['🏢 Aide-moi à créer une réunion.', null], ['⏰ Préviens que je vais être en retard.', 'retard'], ['⚡ J\'ai un imprévu, aide-moi à m\'organiser.', 'impprevu'],
  ['🤒 Je suis malade, décale ma journée de demain.', 'malade'], ['✅ Confirme mes rendez-vous de demain.', null], ['👥 Tu peux me trouver le créneau libre commun avec mes amis' + NB + '?', 'groupe'],
  ['🤝 Trouve un créneau libre commun avec mon équipe.', null], ['👤 Retrouve-moi un contact.', 'contact'], ['🚗 Combien de temps pour aller à mon prochain rendez-vous' + NB + '?', null], ['🧭 Tu peux me guider' + NB + '?', null]];
const manquent = AVANT.filter(([t, a]) => !toutes.some((l) => l.icone + ' ' + l.texte === t && (a ? l.action === a : l.phrase === true)));
verifie('rien ne disparaît : les 14 boutons d avant, mêmes mots (« Créer un nouveau rdv » devient « rendez-vous »), même geste', manquent.length === 0, j(manquent));
const DEMANDE = { 'Aide': ['Ce que Charly sait faire', 'Voir la démonstration', 'Comment parler à Charly'],
  'Prendre un rendez-vous': ['Créer un nouveau rendez-vous', 'Quand suis-je libre ?', 'Photo → rendez-vous', 'Tu peux me trouver le créneau libre commun avec mes amis' + NB + '?',
    'Prendre rendez-vous chez mon docteur', 'Prendre rendez-vous chez mon dentiste', 'Prendre rendez-vous chez mon coiffeur'],
  'Réserver': ['Réserver un restaurant', 'Réserver un hôtel ou un logement', 'Réserver une voiture', 'Réserver une activité', 'Réserver un train', 'Réserver un vol', 'Réserver des billets'],
  'Acheter': ['Acheter un billet de train', 'Acheter un billet d’avion', 'Faire un achat en ligne'] };
const absents = [];
Object.keys(DEMANDE).forEach((r) => { const rub = R237.find((x) => x.titre === r); DEMANDE[r].forEach((t) => { if (!rub || !rub.lignes.some((l) => l.texte === t)) absents.push(r + ' : ' + t); }); });
verifie('les lignes demandées, chacune dans sa rubrique', absents.length === 0, j(absents));
verifie('rien en gris : chaque ligne a quelque chose à faire (parcours, phrase, aide, démonstration ou question de Charly)', toutes.length === 30 && toutes.every((l) => l.action || l.phrase || (l.aide && AIDE[l.aide]) || l.demo || (l.pas && PAS[l.pas])) && !/disabled|opacity:\s*0?\.\d/.test(bloc), toutes.length);
verifie('une ligne, un seul endroit : aucun texte en double dans le panneau', new Set(toutes.map((l) => l.texte)).size === toutes.length);
const pasCles = toutes.filter((l) => l.pas).map((l) => l.pas);
verifie('Réserver, Acheter, professionnels : une phrase vraie (« C’est toi qui … ». « Moi, je note … »), puis une question avec un exemple',
  pasCles.length === 13 && pasCles.every((k) => PAS[k] && /^C’est toi qui [^.]+\. Moi, je (le |la )?note [^.]+\.$/.test(plat(PAS[k].dit)) && /\?|\(ex : [^)]+\)\.$/.test(plat(PAS[k].question)) && typeof PAS[k].titre === 'function'), j(pasCles.filter((k) => !PAS[k] || !/^C’est toi qui/.test(plat(PAS[k].dit)))));
const textes = Object.keys(AIDE).map((k) => AIDE[k]).concat(Object.keys(PAS).map((k) => PAS[k].dit + ' ' + PAS[k].question)).join(' ');
verifie('jamais « bientôt », « pour l’instant », « prochainement », jamais de promesse, pas de tiret long', !/bient[oô]t|pour l.instant|prochainement|sera possible|très vite|—/i.test(textes + ' ' + toutes.map((l) => l.texte).join(' ')));
verifie('espaces insécables devant « ? » et « : », et dans « … » (les textes de Charly)', !/ [?:!]| »|« /.test(textes));
verifie('les phrases de Charly sont courtes (25 mots au plus)', textes.split(/[.?!]\s/).every((p) => p.split(/\s+/).length <= 25));
verifie('aucune assertion arrière dans la page (vieux Safari)', page.indexOf('(?<') < 0);
verifie('« Voir la démonstration » : la même fenêtre que le bouton de l en-tête, seulement quand il la propose', /const voirDemo = typeof tcDemoEtat173 === 'function' && tcDemoEtat173\(\) === 'voir';/.test(bloc) && /if \(l\.demo\) \{ if \(typeof tcDemoEnteteClic173 === 'function'\) tcDemoEnteteClic173\(\); return; \}/.test(bloc));
verifie('la bulle d un bouton (mission 118) vient de la ligne touchée', /function tcBulleBoutonHaut118\(action\) \{[\s\S]{0,500}if \(!_tcLigne237\) return;\n  const libelle = String\(_tcLigne237\)/.test(page));
// Les phrases qui nommaient un bouton du haut disent où le trouver (règle 6).
verifie('plus aucune phrase ne renvoie à « ⋯ Plus » ni à « Créer un nouveau rdv » en haut', !/dans «\u00a0⋯\u00a0Plus|dans « ⋯ Plus|Relance « Créer un nouveau rdv »|Touche un bouton\. Charly te répond/.test(page.replace(bloc, ''))
  && /Touche les trois points ⋯ en haut à droite, puis «\u00a0📅 Aide-moi à créer mon agenda\.\u00a0»\./.test(page)
  && /touche les trois points ⋯ en haut à droite, puis « ➕ Créer un nouveau rendez-vous »|touche les trois points ⋯ en haut à droite, puis «\u00a0➕ Créer un nouveau rendez-vous\u00a0»/.test(page));
const fiche = JSON.parse((page.match(/id="tcFicheHotline">([\s\S]*?)<\/script>/) || [0, '[]'])[1]);
const q42 = fiche.find((q) => q[0] === 'Q4.2') || [];
verifie('Maya (Q4.2) parle des trois points et des quatre rubriques', /trois points/.test(q42[1]) && /^Touche les trois points ⋯, en haut à droite de Charly IA\. Une liste s’ouvre, en quatre parties\s?: Aide, Prendre un rendez-vous, Réserver, Acheter\./.test(plat(q42[3])), j(q42));

console.log('-- B. Dans Chrome --');
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
const portLibre = () => new Promise((o) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => o(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.r237@exemple-timecool.fr', reference: 'REFESSAI237' });
// Mardi 8 décembre 2026, 10h (heure de Paris).
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p237')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p237', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " charlyIA.config.enabled = true; tcCharlyPret = function () { return true; }; window.__modele = 0; window.__erreurs = [];"
  + " window.addEventListener('error', function (e) { window.__erreurs.push(String(e.message)); });"
  + " tcRelais = async function () { window.__modele++; throw new Error('modele'); };"
  + " callOpenAI = async function () { window.__modele++; return 'Réponse du modèle.'; };"
  + " contactsList.length = 0; contactsList.push({ id: 'c_pm', name: 'Paul Martin', phone: '06 39 98 00 04' }); events.length = 0;"
  + " events.push({ id: 'e1', title: 'Coupe Mme Dubois', date: '2026-12-09', startH: 9, startM: 0, endH: 10, endM: 0, mode: 'user', cat: 'travail', calendarId: 'cal_default' });"
  + " try { saveEventsToStorage(); } catch (e) {} navigate('assistant');";
const MESURER = String(async function () {
  const att = (ms) => new Promise((r) => setTimeout(r, ms));
  const r = (e) => { const b = e.getBoundingClientRect(); return { g: Math.round(b.left), d: Math.round(b.right), h: Math.round(b.top), b: Math.round(b.bottom) }; };
  const R = {};
  const tete = document.querySelector('#page-assistant .conv-header');
  const btn = document.getElementById('tcRubriquesBtn237');
  R.tete = r(tete); R.btn = r(btn); R.reset = r(document.getElementById('charlyResetBtn'));
  R.boutonsTete = Array.prototype.map.call(tete.querySelectorAll('button'), (b) => b.offsetParent ? r(b) : null).filter(Boolean);
  R.largeur = innerWidth; R.deborde = document.documentElement.scrollWidth > innerWidth + 1;
  R.combine = r(document.getElementById('tcCombineZone227')); R.corps = r(document.getElementById('charlyChatBody'));
  btn.click(); await att(350);
  const ov = document.getElementById('tcRubriques237');
  if (!ov) return Object.assign(R, { pasDePanneau: true });
  const boite = ov.querySelector('.tc-mod');
  R.boite = r(boite); R.ecran = innerHeight; R.scroll = boite.scrollHeight; R.client = boite.clientHeight; R.oy = getComputedStyle(boite).overflowY;
  R.role = ov.getAttribute('role'); R.titre = (ov.querySelector('.tc-mod-tt') || {}).textContent;
  R.rubriques = Array.prototype.map.call(ov.querySelectorAll('.tc-rubrique237'), (x) => x.textContent);
  R.lignes = Array.prototype.map.call(ov.querySelectorAll('.tc-ligne237'), (l) => { const sp = l.querySelectorAll('span'); const a = sp[0].getBoundingClientRect(), t = sp[1].getBoundingClientRect(), b = l.getBoundingClientRect();
    return { t: l.textContent.replace(/\s+/g, ' ').trim(), droite: t.left >= a.right - 0.5, dedans: t.right <= b.right + 0.5 && l.scrollWidth <= l.clientWidth + 1 && b.left >= R.boite.g - 1 && b.right <= R.boite.d + 1,
      actif: !l.disabled && getComputedStyle(l).opacity === '1' && getComputedStyle(l).pointerEvents !== 'none', n: Math.round(t.height / (parseFloat(getComputedStyle(sp[1]).lineHeight) || 19)) }; });
  R.centre = Math.abs((R.boite.g + R.boite.d) / 2 - innerWidth / 2) < 3;
  const n0 = charlyIA.history.length;
  ov.querySelector('.tc-mod-tt').nextElementSibling.click(); await att(300);
  R.croixFerme = !document.getElementById('tcRubriques237') && charlyIA.history.length === n0;
  btn.click(); await att(300);
  document.getElementById('tcRubriques237').click(); await att(300);
  R.fondFerme = !document.getElementById('tcRubriques237') && charlyIA.history.length === n0;
  return R;
});
const TOUCHER = String(async function (texte, suite) {
  const att = (ms) => new Promise((r) => setTimeout(r, ms));
  const p = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  if (typeof currentPage !== 'undefined' && currentPage !== 'assistant') { navigate('assistant'); await att(300); }
  try { if (typeof _tcQuestionnaire !== 'undefined' && _tcQuestionnaire) tcQuestionnaireArreter(); } catch (e) {}
  document.querySelectorAll('.tc-mod-ov').forEach((x) => x.remove());
  charlyIA.history = []; renderCharlyChat(); window.__modele = 0;
  document.getElementById('tcRubriquesBtn237').click(); await att(300);
  const l = Array.prototype.find.call(document.querySelectorAll('#tcRubriques237 .tc-ligne237'), (x) => p(x.textContent).indexOf(p(texte)) >= 0);
  if (!l) return { pasDeLigne: true };
  l.click(); await att(1500);
  const R = { ferme: !document.getElementById('tcRubriques237'), page: currentPage, modele: window.__modele, fenetres: document.querySelectorAll('.tc-mod-ov, #tcFenetreDemo185').length,
    fenetreTexte: Array.prototype.map.call(document.querySelectorAll('.tc-mod-ov, #tcFenetreDemo185'), (x) => p(x.textContent)).join(' | ').slice(0, 300) };
  R.msgs = charlyIA.history.map((m) => [m.role + (m._choix ? '*' : ''), p(m.content).slice(0, 700)]);
  R.q = (typeof _tcQuestionnaire !== 'undefined' && _tcQuestionnaire) ? { nom: _tcQuestionnaire.def.nom, etape: _tcQuestionnaire.etape } : null;
  for (const rep of (suite || [])) { document.getElementById('charlyInput').value = rep; await charlySendMessage(); await att(900); }
  if (suite) {
    R.apres = charlyIA.history.map((m) => [m.role, p(m.content).slice(0, 200)]);
    R.titre = (typeof _tcQuestionnaire !== 'undefined' && _tcQuestionnaire) ? _tcQuestionnaire.reponses.titre : null;
    R.evs = events.filter((e) => e.id !== 'e1').map((e) => [e.title, e.date, e.startH, e.endH]);
  }
  document.querySelectorAll('.tc-mod-ov, #tcFenetreDemo185').forEach((x) => x.remove());
  return R;
});

(async () => {
  if (!exe) { verifie('Chrome (NON JOUÉ : pas de Chrome sur ce poste)', false); return fin(); }
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((o) => serveur.listen(pw, '127.0.0.1', o));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-237-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  let ws = null;
  try {
    let cible = null;
    for (let i = 0; i < 60 && !cible; i++) { try { cible = (await (await fetch('http://127.0.0.1:' + pd + '/json/list')).json()).find((x) => x.type === 'page'); } catch (e) {} if (!cible) await pause(250); }
    ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
    let id = 0; const att = new Map();
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && att.has(d.id)) { att.get(d.id)(d); att.delete(d.id); } };
    const cdp = (method, params = {}) => new Promise((o) => { const i = ++id; att.set(i, o); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async (e) => { const d = await cdp('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
      if (d.result && d.result.exceptionDetails) return { erreur: JSON.stringify(d.result.exceptionDetails).slice(0, 400) }; return d.result && d.result.result ? d.result.result.value : null; };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Paris' });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: PREPARER });
    for (const [w, h, mobile] of [[360, 740, true], [390, 844, true], [1280, 800, false]]) {
      await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
      await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/?w=' + w }); await pause(2500);
      await js('(async function () { ' + MONDE + ' await new Promise(function (r) { setTimeout(r, 400); }); return 1; })()');
      const M = await js('(' + MESURER + ')()');
      if (!M || M.erreur || M.pasDePanneau) { verifie(w + ' px : le panneau s ouvre', false, j(M)); continue; }
      verifie(w + ' px : en-tête : le bouton ⋯ est visible, tout à droite, rien ne sort de l écran', M.btn.d <= M.largeur && M.btn.g >= M.reset.d - 1 && M.boutonsTete.every((b) => b.d <= M.largeur && b.g >= 0) && !M.deborde, j([M.btn, M.reset, M.largeur]));
      verifie(w + ' px : la conversation commence juste sous l en-tête (seul le combiné entre les deux)', M.combine.h >= M.tete.b - 1 && M.corps.h - M.tete.b <= 60, j([M.tete, M.combine, M.corps]));
      verifie(w + ' px : un panneau centré (dialogue) « Ce que Charly sait faire »', M.role === 'dialog' && M.titre === 'Ce que Charly sait faire' && M.centre, j([M.role, M.titre, M.boite]));
      verifie(w + ' px : les quatre rubriques, dans l ordre', j(M.rubriques) === j(['Aide', 'Prendre un rendez-vous', 'Réserver', 'Acheter']), j(M.rubriques));
      verifie(w + ' px : ' + M.lignes.length + ' lignes (la démonstration comprise), aucune en gris, toutes dans le panneau, le texte à droite de l icône, deux lignes au plus', M.lignes.length === 30 && M.lignes.every((l) => l.actif && l.dedans && l.droite && l.n <= 2), j(M.lignes.filter((l) => !(l.actif && l.dedans && l.droite && l.n <= 2))));
      verifie(w + ' px : le panneau tient dans l écran et défile', M.boite.h >= 0 && M.boite.b <= M.ecran + 1 && M.scroll > M.client && /auto|scroll/.test(M.oy), j([M.boite, M.ecran, M.scroll, M.client, M.oy]));
      verifie(w + ' px : la croix et le fond ferment le panneau sans rien lancer', M.croixFerme && M.fondFerme);
    }
    // Chaque ligne, touchée au téléphone.
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/?w=390b' }); await pause(2500);
    await js('(async function () { ' + MONDE + ' await new Promise(function (r) { setTimeout(r, 400); }); return 1; })()');
    const PHRASES = await js('return TC_PHRASES_BOUTONS;'.replace(/^/, '(function () { ') + ' })()');
    for (const l of toutes) {
      const T = await js('(' + TOUCHER + ')(' + JSON.stringify(l.texte) + ')');
      const nom = '« ' + plat(l.texte) + ' »';
      if (!T || T.erreur || T.pasDeLigne) { verifie(nom + ' : la ligne se touche', false, j(T)); continue; }
      const m = T.msgs;
      verifie(nom + ' : le panneau se ferme', T.ferme === true);
      if (l.demo) { verifie(nom + ' : la fenêtre de la démonstration s ouvre (comme le bouton de l en-tête), rien n est écrit', T.fenetres === 1 && /démonstration/i.test(T.fenetreTexte) && m.length === 0, j(T)); continue; }
      if (l.action === 'photo') { verifie(nom + ' : le parcours d avant (les photos s ouvrent), pas de bulle orpheline', m.filter((x) => /^user/.test(x[0])).length === 0, j(m)); continue; }
      if (l.action === 'agenda') { verifie(nom + ' : le parcours d avant (sa page de cases à cocher)', T.page !== 'assistant' || m.length === 0, j([T.page, m])); continue; }
      verifie(nom + ' : la ligne devient la bulle de l utilisateur, en premier (règle 1)', m[0] && /^user/.test(m[0][0]) && m[0][1] === plat(l.texte), j(m));
      if (l.action) verifie(nom + ' : puis la réponse d avant, mot pour mot', m[1] && m[1][1] === plat(PHRASES[l.action]) && m.length === 2, j(m));
      else if (l.aide) verifie(nom + ' : puis la réponse de Charly (aide)', m[1] && m[1][1] === plat(AIDE[l.aide]) && m.length === 2, j(m));
      else if (l.pas) verifie(nom + ' : puis la phrase vraie, puis la première question du parcours « Créer un nouveau rendez-vous »',
        m.length === 3 && m[1][1] === plat(PAS[l.pas].dit) && m[2][0] === 'system_info' && m[2][1] === plat(PAS[l.pas].question) && T.q && T.q.nom === 'nouveau_rdv' && T.q.etape === 'titre', j([m, T.q]));
      else if (l.phrase) {
        const rep = m.slice(1).map((x) => x[1]).join(' ');
        const attendu = /réunion/.test(l.texte) || /guider/.test(l.texte) ? T.modele >= 1
          : /Confirme mes rendez-vous de demain/.test(l.texte) ? /Coupe Mme Dubois/.test(rep) && T.modele === 0
          : /mon équipe/.test(l.texte) ? /libre/i.test(rep) && T.modele === 0
          : /prochain rendez-vous/.test(l.texte) ? /Coupe Mme Dubois/.test(rep) : false;
        verifie(nom + ' : sa phrase part à Charly comme avant (verif-plus184)', attendu, j([T.modele, m]));
      }
    }
    // L'exemple de chaque question marche tel qu'il est écrit : le nom tapé donne le titre du rendez-vous (règle 6).
    const EX = { docteur: ['Martin', 'Docteur Martin'], dentiste: ['Bernard', 'Dentiste Bernard'], coiffeur: ['Salon Léa', 'Coiffeur Salon Léa'], restaurant: ['La Tonnelle', 'Restaurant La Tonnelle'],
      hotel: ['Nice', 'Hôtel Nice'], voiture: ['Gare de Nice', 'Voiture de location, Gare de Nice'], activite: ['Bowling', 'Bowling'], train: ['Lyon', 'Train pour Lyon'], vol: ['Rome', 'Vol pour Rome'],
      billets: ['Concert de jazz', 'Concert de jazz'], billet_train: ['Lyon', 'Acheter le billet de train pour Lyon'], billet_avion: ['Rome', 'Acheter le billet d’avion pour Rome'], achat: ['des chaussures', 'Acheter des chaussures'] };
    for (const k of pasCles) {
      const l = toutes.find((x) => x.pas === k);
      const ex = EX[k] || ['?', '?'];
      verifie('« ' + l.texte + ' » : l exemple de la question est dedans', plat(PAS[k].question).indexOf('(ex : ' + ex[0] + ')') >= 0, PAS[k].question);
      const T = await js('(' + TOUCHER + ')(' + JSON.stringify(l.texte) + ',' + JSON.stringify([ex[0]]) + ')');
      const suivante = T && T.apres ? T.apres[T.apres.length - 1] : null;
      verifie('« ' + l.texte + ' » : « ' + ex[0] + ' » tapé donne « ' + ex[1] + ' », puis la question suivante (' + (PAS[k].seul ? 'Quand' : 'Avec qui') + ' ?)', T && T.titre === ex[1] && suivante && suivante[0] === 'system_info' && suivante[1] === (PAS[k].seul ? 'Quand ?' : 'Avec qui ?'), j(T && [T.titre, suivante]));
    }
    // Jusqu'au bout : « Réserver un restaurant » propose de le noter, et le note.
    const F = await js('(' + TOUCHER + ')(' + JSON.stringify('Réserver un restaurant') + ',' + JSON.stringify(['La Tonnelle', 'personne', 'demain', '2', '1', '1']) + ')');
    verifie('« Réserver un restaurant » jusqu au bout : le récapitulatif propose de le noter, puis « Restaurant La Tonnelle » est dans l agenda demain', F && j(F.evs) === j([['Restaurant La Tonnelle', '2026-12-09', 10, 11]])
      && F.apres.some((x) => /^Voici ce que je vais faire : • « Restaurant La Tonnelle »/.test(x[1])) && /^C’est noté\. • « Restaurant La Tonnelle »/.test(F.apres[F.apres.length - 1][1]), j(F && [F.evs, F.apres.slice(-3)]));
    const E = await js('(function () { return window.__erreurs; })()');
    verifie('aucune erreur dans la page', Array.isArray(E) && E.length === 0, j(E));
  } catch (e) { verifie('Chrome : le passage se joue jusqu au bout', false, e && e.stack); }
  finally { try { ws && ws.close(); } catch (e) {} chrome.kill(); serveur.close(); try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {} }
  fin();
})();
function fin() {
  console.log((ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) : 'OK : ' + ok + ' vérifications') + '.');
  process.exit(ko ? 1 : 0);
}
