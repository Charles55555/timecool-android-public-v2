// Mission 166 (Charles, 06/12) : « Imprimer ma semaine » (A4 paysage) et « Imprimer ma journée » (A4 portrait), dans le menu ⋮
// de l'agenda. Une feuille blanche (fond explicite, lignes des heures en bordures : jamais de dégradé ni de zone transparente),
// le lieu coupé proprement (« … »), aucun rendez-vous coupé par le bord ; dans l'application Android, le pont imprimerSens(titre,
// sens) (un APK d'avant : imprimer(titre)) ; un APK sans pont n'a pas de bouton. Rien ne change à l'écran. Sans réseau.
// Usage : node verif-imprimer166.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const j = (x) => JSON.stringify(x === undefined ? null : x);

console.log('-- A. Dans le code --');
const css = page.split('\n').filter(function (l) { return /tcImpression166|tc-imprime166|\.tci-/.test(l) && /[{}]/.test(l) && !/^\s*(\/\/|\+|return|let|const|f\.|st\.)/.test(l); }).join('\n');   // les règles de la feuille d'impression
verifie('aucun dégradé ni « transparent » dans la feuille d’impression (le fond rose vu par Charles)', css.length > 500 && !/gradient|transparent/i.test(css), css.length);
verifie('fond blanc explicite : la feuille, le corps, les colonnes, la grille', /tc-imprime166 #tcImpression166 \{[^}]*background:#fff/.test(css) && /\.tci-col \{[^}]*background:#fff/.test(css) && /\.tci-grille \{[^}]*background:#fff/.test(css));
verifie('les lignes des heures en bordures (.tci-trait border-top)', /\.tci-trait \{[^}]*border-top:/.test(css));
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.imprimer166@exemple-timecool.fr', reference: 'REFESSAI166' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 9, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p166')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p166', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; } catch (e) {}"
  + " window.__print = 0; window.print = function () { window.__print++; };"
  // La semaine du lundi 7 décembre 2026 : un rendez-vous d'une heure au long lieu, un tard le dimanche, une journée entière ; un contact.
  + " contactsList.push({ id: 'c166', name: 'Paul Martin', phone: '0639981066' });"
  + " const rdv = function (id, date, h, m, eh, em, titre, extra) { return Object.assign({ id: id, date: date, startH: h, startM: m, endH: eh, endM: em, title: titre, cat: 'travail', mode: mode }, extra || {}); };"
  + " events.push(rdv('e1', '2026-12-07', 10, 0, 11, 0, 'Réunion d’équipe', { lieu: '40 boulevard Haussmann, 75009 Paris, entrée par la cour' }));"
  + " events.push(rdv('e2', '2026-12-09', 12, 30, 13, 30, 'Déjeuner avec Paul', { lieu: '12 rue de la Paix, 75002 Paris', contact: 'c166' }));"
  + " events.push(rdv('e3', '2026-12-13', 23, 0, 23, 59, 'Appel tardif'));"
  + " events.push(rdv('e4', '2026-12-10', 0, 0, 23, 59, 'Séminaire', { allDay: true }));"
  + " viewDate = new Date(2026, 11, 9); navigate('calendar');";
const FEUILLE = " const f = document.getElementById('tcImpression166');"
  + " const st = function (sel, p) { const x = f && f.querySelector(sel); return x ? getComputedStyle(x)[p] : null; };";

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-166-'));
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
    // 1. Le menu ⋮ de l'agenda : les deux lignes ; et seulement là où l'impression marche (navigateur, ou APK avec le pont).
    R.menu = await js(MONDE + " await new Promise(function (r) { setTimeout(r, 600); });"
      + " toggleCalendarViewMenu({ stopPropagation: function () {}, preventDefault: function () {}, currentTarget: document.body, target: document.body }); await new Promise(function (r) { setTimeout(r, 300); });"
      + " const t = Array.from(document.querySelectorAll('[onclick^=\"tcImprimer\"]')).map(function (x) { return x.textContent.trim(); });"
      + " const navigateur = tcImpressionPossible166(); window.TimeCoolNatif = { estNatif: function () { return true; } }; const ancienApk = tcImpressionPossible166();"
      + " window.TimeCoolNatif.imprimer = function () {}; const apk = tcImpressionPossible166(); delete window.TimeCoolNatif;"
      + " return { lignes: t, navigateur: navigateur, ancienApk: ancienApk, apk: apk, ecran: document.getElementById('tcImpression166') ? getComputedStyle(document.getElementById('tcImpression166')).display : 'none' };");
    // 2. « Imprimer ma semaine » dans le navigateur : la feuille, en impression ; blanche ; tout dedans ; A4 paysage.
    R.semaine = await js("try { document.querySelectorAll('.msg-menu').forEach(function (el) { el.classList.remove('open'); }); } catch (e) {} tcImprimerSemaine166(); await new Promise(function (r) { setTimeout(r, 200); });"
      + FEUILLE + " return { print: window.__print, page: (document.getElementById('tcPage166') || {}).textContent || '', cols: f ? f.querySelectorAll('.tci-col').length : 0,"
      + "  texte: f ? f.innerText.replace(/\\s+/g, ' ') : '', haut: f ? f.querySelector('.tci-mois').textContent + ' | ' + f.querySelector('.tci-semaine').textContent : '',"
      + "  rdvs: f ? Array.from(f.querySelectorAll('.tci-rdv')).map(function (x) { return parseFloat(x.style.top) + parseFloat(x.style.height); }) : [] };");
    await cdp('Emulation.setEmulatedMedia', { media: 'print' });
    R.imprime = await js(FEUILLE + " const autres = Array.from(document.body.children).filter(function (x) { return x !== f && x.tagName !== 'SCRIPT' && x.tagName !== 'STYLE' && getComputedStyle(x).display !== 'none'; }).length;"
      + " const lieu = f.querySelector('.tci-lieu');"
      + " return { feuille: getComputedStyle(f).display, autres: autres, fonds: ['#tcImpression166', '.tci-corps', '.tci-cols', '.tci-col', '.tci-jour', '.tci-haut', '.tci-grille'].map(function (s) { const x = s[0] === '#' ? f : f.querySelector(s); return x ? getComputedStyle(x).backgroundColor : null; }),"
      + "  images: ['.tci-grille', '.tci-col', '.tci-cols'].map(function (s) { return st(s, 'backgroundImage'); }), lieu: lieu ? [getComputedStyle(lieu).whiteSpace, getComputedStyle(lieu).textOverflow, getComputedStyle(lieu).overflow] : null };");
    const pdf = await cdp('Page.printToPDF', { preferCSSPageSize: true, printBackground: true });
    const octets = pdf.result && pdf.result.data ? Buffer.from(pdf.result.data, 'base64').toString('latin1') : '';
    R.pdf = { pages: (octets.match(/\/Type\s*\/Page[^s]/g) || []).length, taille: octets.length, paysage: /\/MediaBox\s*\[\s*0\s+0\s+8[34]\d(\.\d+)?\s+59[45]/.test(octets) };
    await cdp('Emulation.setEmulatedMedia', { media: '' });
    R.apres = await js("await new Promise(function (r) { setTimeout(r, 1800); }); return { classe: document.body.classList.contains('tc-imprime166'), ecran: getComputedStyle(document.getElementById('tcImpression166')).display };");
    // 3. « Imprimer ma journée » dans l'application (pont imprimerSens) : une colonne, A4 portrait, les personnes ; la semaine : paysage.
    R.journee = await js("window.__pont = []; window.TimeCoolNatif = { estNatif: function () { return true; }, imprimer: function (t) { window.__pont.push(['imprimer', t]); }, imprimerSens: function (t, s) { window.__pont.push(['imprimerSens', t, s]); } };"
      + " tcImprimerJournee166(); await new Promise(function (r) { setTimeout(r, 200); });" + FEUILLE
      + " const r = { pont: window.__pont.slice(), page: document.getElementById('tcPage166').textContent, cols: f.querySelectorAll('.tci-col').length, titre: f.querySelector('.tci-mois').textContent, avec: Array.from(f.querySelectorAll('.tci-avec')).map(function (x) { return x.textContent; }) };"
      + " window.__pont = []; tcImprimerSemaine166(); await new Promise(function (r) { setTimeout(r, 200); }); r.semaine = window.__pont.slice();"
      + " window.__pont = []; delete window.TimeCoolNatif.imprimerSens; tcImprimerJournee166(); await new Promise(function (r) { setTimeout(r, 200); }); r.ancien = window.__pont.slice(); r.print = window.__print;"
      + " delete window.TimeCoolNatif; return r;");
    await cdp('Emulation.setEmulatedMedia', { media: 'print' });
    const pdf2 = await cdp('Page.printToPDF', { preferCSSPageSize: true, printBackground: true });
    const o2 = pdf2.result && pdf2.result.data ? Buffer.from(pdf2.result.data, 'base64').toString('latin1') : '';
    R.pdfJour = { pages: (o2.match(/\/Type\s*\/Page[^s]/g) || []).length, portrait: /\/MediaBox\s*\[\s*0\s+0\s+59[45](\.\d+)?\s+8[34]\d/.test(o2) };
    await cdp('Emulation.setEmulatedMedia', { media: '' });
    // 4. Examen : la feuille reste jusqu'à la fin réelle de l'impression (le téléphone relit la page, parfois bien après 4 s).
    R.reste = await js("tcFinImpression166(); window.TimeCoolNatif = { estNatif: function () { return true; }, imprimer: function () {}, imprimerSens: function () {} };"
      + " tcImprimerJournee166(); await new Promise(function (r) { setTimeout(r, 6000); }); const apk = document.body.classList.contains('tc-imprime166'); delete window.TimeCoolNatif;"
      + " tcFinImpression166(); window.print = function () {}; tcImprimerSemaine166(); await new Promise(function (r) { setTimeout(r, 6000); }); const nav = document.body.classList.contains('tc-imprime166');"
      + " return { apk: apk, nav: nav };");
    await cdp('Emulation.setEmulatedMedia', { media: 'print' });
    R.resteImprime = await js("return getComputedStyle(document.getElementById('tcImpression166')).display;");
    await cdp('Emulation.setEmulatedMedia', { media: '' });
    R.fin = await js("window.dispatchEvent(new Event('afterprint')); return { classe: document.body.classList.contains('tc-imprime166') };");
    R.finPont = await js("window.TimeCoolNatif = { estNatif: function () { return true; }, imprimer: function () {}, imprimerSens: function () {} }; tcImprimerJournee166(); await new Promise(function (r) { setTimeout(r, 300); });"
      + " const avant = document.body.classList.contains('tc-imprime166'); window.tcFinImpression166(); delete window.TimeCoolNatif; return { avant: avant, apres: document.body.classList.contains('tc-imprime166') };");
    // 5. Examen, chef : un rendez-vous qui passe minuit se coupe à minuit sur chaque jour, avec son titre ; un très court garde son titre.
    R.minuit = await js("events.push({ id: 'm1', date: '2026-12-07', startH: 0, startM: 0, endH: 23, endM: 59, title: 'Garde de nuit', cat: 'travail', mode: mode });"
      + " events.push({ id: 'm2', date: '2026-12-08', startH: 23, startM: 0, endH: 1, endM: 0, title: 'Train de nuit', cat: 'travail', mode: mode });"
      + " events.push({ id: 'm3', date: '2026-12-09', startH: 12, startM: 0, endH: 12, endM: 5, title: 'Réunion éclair', cat: 'travail', mode: mode });"
      + " window.print = function () {}; tcImprimerSemaine166(); await new Promise(function (r) { setTimeout(r, 200); }); return true;");
    await cdp('Emulation.setEmulatedMedia', { media: 'print' });
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1123, height: 794, deviceScaleFactor: 1, mobile: false });
    R.minuitImprime = await js("await new Promise(function (r) { setTimeout(r, 300); }); const f = document.getElementById('tcImpression166');"
      + " const cols = Array.from(f.querySelectorAll('.tci-col'));"
      + " const blocs = Array.from(f.querySelectorAll('.tci-rdv')).map(function (b) { const t = b.querySelector('.tci-titre'), rb = b.getBoundingClientRect(), rt = t.getBoundingClientRect();"
      + "  return { titre: t.textContent, heure: b.querySelector('.tci-heure').textContent, dedans: rt.bottom <= rb.bottom + 0.5 && rt.top >= rb.top - 0.5 && rt.width > 8, col: cols.findIndex(function (c) { return c.contains(b); }), haut: parseFloat(b.style.top), bas: parseFloat(b.style.top) + parseFloat(b.style.height) }; });"
      + " const lignes = Array.from(f.querySelectorAll('.tci-ligne span')).map(function (x) { return x.textContent; });"
      + " return { blocs: blocs, premiere: lignes[0], derniere: lignes[lignes.length - 1] };");
    // 6. Examen : la même chose sur la feuille JOURNÉE (texte plus grand) : mercredi 9, « Réunion éclair » 12h–12h05 et la fin du train de nuit.
    await cdp('Emulation.setEmulatedMedia', { media: '' });
    await js("events.push({ id: 'm4', date: '2026-12-09', startH: 15, startM: 0, endH: 15, endM: 5, title: 'Réunion très très longue avec beaucoup de monde', cat: 'travail', mode: mode });"
      + " viewDate = new Date(2026, 11, 9); tcImprimerJournee166(); await new Promise(function (r) { setTimeout(r, 200); }); return true;");
    await cdp('Emulation.setEmulatedMedia', { media: 'print' });
    await cdp('Emulation.setDeviceMetricsOverride', { width: 794, height: 1123, deviceScaleFactor: 1, mobile: false });
    R.jourImprime = await js("await new Promise(function (r) { setTimeout(r, 300); }); const f = document.getElementById('tcImpression166');"
      + " return Array.from(f.querySelectorAll('.tci-rdv')).map(function (b) { const t = b.querySelector('.tci-titre'), rb = b.getBoundingClientRect(), rt = t.getBoundingClientRect(), pb = parseFloat(getComputedStyle(b).paddingBottom) || 0;"
      + "  return { titre: t.textContent, dedans: rt.bottom <= rb.bottom - pb + 0.5 && rt.width > 8 }; });");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (semaine du 7 décembre 2026, sans réseau) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const m = R.menu || {};
  verifie('règle 4 (examen, chef) : menu ⋮ de l’agenda : « 🖨️ Imprimer la semaine du 7 au 13 décembre » puis « 🖨️ Imprimer mercredi 9 décembre » (ce qui s’imprime)', j(m.lignes) === j(['🖨️ Imprimer la semaine du 7 au 13 décembre', '🖨️ Imprimer mercredi 9 décembre']), j(m.lignes));
  verifie('le bouton seulement là où l’impression marche : navigateur oui ; APK sans pont non (pas de bouton qui ne fait rien) ; APK avec le pont oui', m.navigateur === true && m.ancienApk === false && m.apk === true, j(m));
  verifie('rien ne change à l’écran : la feuille est cachée hors impression', m.ecran === 'none', j(m.ecran));
  const s = R.semaine || {};
  verifie('« Imprimer ma semaine » : l’impression du navigateur, en A4 paysage', s.print === 1 && /size: A4 landscape/.test(s.page || ''), j(s.page));
  verifie('la feuille : 7 colonnes, « Décembre 2026 | Semaine 50 », les rendez-vous de la semaine avec leur lieu, la journée entière en tête', s.cols === 7 && /^Décembre 2026 | Semaine 50 · Du 7 au 13 décembre 2026$/.test(s.haut || '')
    && /Réunion d’équipe/.test(s.texte || '') && /40 boulevard Haussmann/.test(s.texte || '') && /Déjeuner avec Paul/.test(s.texte || '') && /Séminaire/.test(s.texte || '') && /Appel tardif/.test(s.texte || ''), j(s).slice(0, 500));
  verifie('aucun rendez-vous coupé par le bord de la feuille (le soir tard compris)', Array.isArray(s.rdvs) && s.rdvs.length === 3 && s.rdvs.every(function (x) { return x <= 100.01; }), j(s.rdvs));
  const p = R.imprime || {};
  verifie('à l’impression : la feuille seule', p.feuille === 'block' && p.autres === 0, j(p));
  verifie('fond blanc partout (feuille, corps, colonnes, jours, grille), sans image de fond (le rose de Charles)', Array.isArray(p.fonds) && p.fonds.every(function (c) { return c === 'rgb(255, 255, 255)'; }) && Array.isArray(p.images) && p.images.every(function (x) { return x === 'none'; }), j(p));
  verifie('le lieu sur une ligne, coupé proprement par « … »', j(p.lieu) === j(['nowrap', 'ellipsis', 'hidden']), j(p.lieu));
  verifie('le PDF de la semaine : une seule page A4 paysage', R.pdf && R.pdf.pages === 1 && R.pdf.paysage, j(R.pdf));
  verifie('après l’impression : rien ne change à l’écran (mission 190 : la feuille reste posée jusqu’au premier geste, cachée hors impression)', R.apres && R.apres.classe === true && R.apres.ecran === 'none', j(R.apres));
  const d = R.journee || {};
  verifie('« Imprimer ma journée » dans l’application : imprimerSens(« TimeCool — 9 décembre 2026 », « portrait »), une colonne, « Mercredi 9 décembre 2026 », la personne', j(d.pont) === j([['imprimerSens', 'TimeCool — 9 décembre 2026', 'portrait']])
    && /size: A4 portrait/.test(d.page || '') && d.cols === 1 && d.titre === 'Mercredi 9 décembre 2026' && j(d.avec) === j(['👤 Paul Martin']), j(d));
  verifie('« Imprimer ma semaine » dans l’application : imprimerSens(…, « paysage »)', Array.isArray(d.semaine) && d.semaine.length === 1 && d.semaine[0][0] === 'imprimerSens' && d.semaine[0][2] === 'paysage' && /semaine 50/.test(d.semaine[0][1]), j(d.semaine));
  verifie('un APK qui n’a que imprimer() : imprimer(titre) ; jamais l’impression du navigateur dans l’application', j(d.ancien) === j([['imprimer', 'TimeCool — 9 décembre 2026']]) && d.print === 1, j(d));
  verifie('le PDF de la journée : une seule page A4 portrait', R.pdfJour && R.pdfJour.pages === 1 && R.pdfJour.portrait, j(R.pdfJour));
  verifie('examen : la feuille reste en place 6 s après (téléphone, puis navigateur sans afterprint), et s’imprime encore', R.reste && R.reste.apk === true && R.reste.nav === true && R.resteImprime === 'block', j([R.reste, R.resteImprime]));
  verifie('mission 190 : afterprint ne la retire plus (sur Android il arrive avant le fichier) ; le retour du pont Android (tcFinImpression166) la retire', R.fin && R.fin.classe === true && R.finPont && R.finPont.avant === true && R.finPont.apres === false, j([R.fin, R.finPont]));
  const mi = R.minuitImprime || {};
  const b = function (t, col) { return (mi.blocs || []).filter(function (x) { return x.titre === t && (col === undefined || x.col === col); }); };
  verifie('examen, chef : chaque rendez-vous imprimé garde son titre, entier dans son bloc (aucun titre perdu)', Array.isArray(mi.blocs) && mi.blocs.length > 0 && mi.blocs.every(function (x) { return x.dedans && x.titre; }), j((mi.blocs || []).filter(function (x) { return !x.dedans; })));
  verifie('« Train de nuit » 23h–1h : coupé à minuit, mardi en bas de la feuille (23h–24h) et mercredi en haut (0h–1h), avec son titre les deux fois ; la feuille va de 0h à 24h',
    b('Train de nuit', 1).length === 1 && b('Train de nuit', 1)[0].bas > 99.9 && b('Train de nuit', 1)[0].haut > 94 && b('Train de nuit', 2).length === 1 && b('Train de nuit', 2)[0].haut < 0.1 && mi.premiere === '0h' && mi.derniere === '24h', j([b('Train de nuit'), mi.premiere, mi.derniere]));
  verifie('« Réunion éclair » (5 minutes) : une ligne, l’heure et le titre', b('Réunion éclair', 2).length === 1 && b('Réunion éclair', 2)[0].dedans, j(b('Réunion éclair')));
  verifie('examen : sur la feuille journée (mercredi 9, A4 portrait), chaque titre tient dans son bloc, marge du bas comprise (12h–12h05, 15h–15h05, la fin du train de nuit)',
    Array.isArray(R.jourImprime) && R.jourImprime.length >= 4 && R.jourImprime.every(function (x) { return x.dedans; }), j(R.jourImprime));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
