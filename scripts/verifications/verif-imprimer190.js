// Mission 190 (chef, 10/12 ; constat sur Android) : l'aperçu d'« Imprimer mercredi 9 décembre » montrait la bonne feuille, mais un
// PDF contenait l'écran de l'application (menu latéral, logo coupé). La feuille (classe tc-imprime166) était retirée sur afterprint
// ou au retour de visibilité ; ces signaux peuvent arriver avant que le fichier soit fabriqué (le téléphone relit la page pour
// chaque fichier). Maintenant la feuille reste : elle s'en va au premier geste dans l'application, au retour du pont Android
// (onFinish), ou à l'impression suivante. L'écran ne change jamais.
// Ici : Chrome sans tête fabrique DEUX PDF de suite (le premier envoie afterprint, comme un vrai navigateur) : le second doit être
// la même feuille. Journée (portrait) et semaine (paysage), navigateur et pont de l'application. Sans réseau.
// Usage : node verif-imprimer190.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const j = (x) => JSON.stringify(x === undefined ? null : x);

console.log('-- A. Dans le code --');
const corps = (nom) => { const d = page.indexOf('function ' + nom + '('); if (d < 0) return ''; let n = 0; for (let k = page.indexOf('{', d); k < page.length; k++) { if (page[k] === '{') n++; else if (page[k] === '}') { n--; if (n === 0) return page.slice(d, k + 1); } } return ''; };
const lancer = corps('tcLancerImpression166'), finir = corps('tcFinImpression166');
verifie('plus aucune écoute de afterprint dans l’impression', lancer.length > 300 && !/addEventListener\('afterprint'/.test(lancer) && !/addEventListener\('afterprint'/.test(page));
verifie('le retour de visibilité ne retire plus la feuille (il note seulement que la page a été cachée)', /vis: function \(\) \{ if \(document\.visibilityState === 'hidden'\) cachee = true; \}/.test(lancer));
verifie('la fin retire ses trois écoutes (visibilité, geste, clavier) : rien ne reste accroché', /removeEventListener\('visibilitychange'/.test(finir) && /removeEventListener\('click', F\.geste, true\)/.test(finir) && /removeEventListener\('keydown', F\.geste, true\)/.test(finir));
const regles = page.split('\n').filter((l) => /tc-imprime166/.test(l) && /\{[^}]*\}/.test(l) && !/^\s*(\/\/|\*|\+|document\.|if |const |let )/.test(l));
const iMedia = page.indexOf('@media print {\n  body.tc-imprime166');
verifie('tc-imprime166 n’agit qu’à l’impression : ses ' + regles.length + ' règles sont toutes dans @media print', regles.length === 4 && iMedia > -1 && regles.every((l) => { const p = page.indexOf(l); return p > iMedia && p < iMedia + 800; }), j(regles.map((l) => l.slice(0, 60))));
let java = '';
try { java = fs.readFileSync(path.join(__dirname, '../../app/src/main/java/com/timecool/app/MainActivity.java'), 'utf8'); } catch (e) {}
if (java) {
  verifie('pont de l’application (lu dans MainActivity) : la page n’est prévenue qu’à onFinish, après la dernière écriture du fichier',
    /public void onFinish\(\) \{\s*base\.onFinish\(\);[\s\S]{0,300}tcFinImpression166 && window\.tcFinImpression166\(\)/.test(java) && java.split('tcFinImpression166').length - 1 === 3
    && /public void onWrite\([\s\S]{0,260}base\.onWrite\(pages, destination, signal, rappel\);/.test(java), java.split('tcFinImpression166').length - 1);
} else console.log('  (MainActivity.java absent à côté de cette suite : le pont est joué plus bas avec un faux pont)');

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.imprimer190@exemple-timecool.fr', reference: 'REFESSAI190' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 9, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p190')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p190', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; } catch (e) {}"
  + " window.__print = 0; window.print = function () { window.__print++; };"
  + " const rdv = function (id, date, h, m, eh, em, titre, extra) { return Object.assign({ id: id, date: date, startH: h, startM: m, endH: eh, endM: em, title: titre, cat: 'travail', mode: mode }, extra || {}); };"
  + " events.push(rdv('e1', '2026-12-07', 10, 0, 11, 0, 'Réunion d’équipe', { lieu: '40 boulevard Haussmann, 75009 Paris' }));"
  + " events.push(rdv('e2', '2026-12-09', 12, 30, 13, 30, 'Déjeuner d’essai', { lieu: '12 rue de la Paix, 75002 Paris' }));"
  + " events.push(rdv('e3', '2026-12-09', 16, 0, 17, 0, 'Point de la semaine'));"
  + " viewDate = new Date(2026, 11, 9); navigate('calendar');"
  // La visibilité de la page, commandée par l'essai (la fenêtre d'impression du téléphone cache la page, puis la rend).
  + " window.__vis = 'visible'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: function () { return window.__vis; } });"
  + " window.cacher = function () { window.__vis = 'hidden'; document.dispatchEvent(new Event('visibilitychange')); };"
  + " window.montrer = function () { window.__vis = 'visible'; document.dispatchEvent(new Event('visibilitychange')); };"
  + " window.toucher = function () { document.body.dispatchEvent(new Event('click', { bubbles: true })); };"
  + " window.classe = function () { return document.body.classList.contains('tc-imprime166'); };"
  // Ce qui serait imprimé maintenant (à lire en mode impression) : la feuille seule ?
  + " window.aLImpression = function () { const f = document.getElementById('tcImpression166');"
  + "  const autres = Array.from(document.body.children).filter(function (x) { return x !== f && x.tagName !== 'SCRIPT' && x.tagName !== 'STYLE' && getComputedStyle(x).display !== 'none'; }).length;"
  + "  return { feuille: f ? getComputedStyle(f).display : 'absente', autres: autres, cols: f ? f.querySelectorAll('.tci-col').length : 0, titre: f && f.querySelector('.tci-mois') ? f.querySelector('.tci-mois').textContent : '' }; };"
  // Ce que l'écran montre (à lire hors impression) : la feuille cachée, et la page telle quelle.
  + " window.aLEcran = function () { const f = document.getElementById('tcImpression166'), b = getComputedStyle(document.body);"
  + "  return [f ? getComputedStyle(f).display : 'none', b.display, b.overflow, b.height, b.backgroundColor, Array.from(document.body.children).filter(function (x) { return getComputedStyle(x).display !== 'none'; }).length, document.documentElement.scrollHeight].join('|'); };";

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-190-'));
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
    const impression = async (oui) => { await cdp('Emulation.setEmulatedMedia', { media: oui ? 'print' : '' }); };
    // Un fichier PDF, comme le téléphone le fabrique : la page relue telle qu'elle est à cet instant. Chrome envoie afterprint ensuite.
    const pdf = async () => { const p = await cdp('Page.printToPDF', { preferCSSPageSize: true, printBackground: true });
      const o = p.result && p.result.data ? Buffer.from(p.result.data, 'base64').toString('latin1') : '';
      return { pages: (o.match(/\/Type\s*\/Page[^s]/g) || []).length, taille: o.length, portrait: /\/MediaBox\s*\[\s*0\s+0\s+59[45](\.\d+)?\s+8[34]\d/.test(o), paysage: /\/MediaBox\s*\[\s*0\s+0\s+8[34]\d(\.\d+)?\s+59[45]/.test(o) }; };
    const lire = async () => { await impression(true); const r = await js('return aLImpression();'); await impression(false); return r; };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Paris' });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: PREPARER });
    await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/' }); await pause(2500);
    R.depart = await js(MONDE + " await new Promise(function (r) { setTimeout(r, 600); }); return { ecran: aLEcran(), classe: classe() };");

    // 1. « Imprimer mercredi 9 décembre » dans le navigateur : deux fichiers de suite. Le premier envoie afterprint.
    R.j0 = await js("tcImprimerJournee166(); await new Promise(function (r) { setTimeout(r, 200); }); return { print: window.__print, classe: classe(), ecran: aLEcran(), page: document.getElementById('tcPage166').textContent };");
    R.jPdf1 = await pdf();
    R.jApres1 = await js("await new Promise(function (r) { setTimeout(r, 300); }); return { classe: classe(), ecran: aLEcran() };");
    R.jLu = await lire();
    R.jPdf2 = await pdf();
    // 2. Le téléphone : la fenêtre d'impression cache la page, la rend (choix du dossier), la cache encore : la feuille reste.
    R.vis = await js("cacher(); montrer(); const a = classe(); cacher(); montrer(); window.dispatchEvent(new Event('afterprint')); return { apres1: a, apres2: classe(), ecran: aLEcran() };");
    R.visLu = await lire();
    R.jPdf3 = await pdf();
    // 3. Le premier geste dans l'application : la feuille s'en va, les écoutes aussi. L'écran n'a jamais changé.
    R.geste = await js("const avant = classe(); toucher(); return { avant: avant, apres: classe(), ecoutes: window.__tcFinImpression166 === null, ecran: aLEcran() };");
    R.gesteLu = await lire();
    // 4. Un geste parti trop tôt (la fenêtre d'impression n'est pas encore ouverte, la page n'a jamais été cachée) ne compte pas ;
    //    sur un ordinateur (page jamais cachée), le premier geste après 3 secondes compte ; une touche du clavier aussi.
    R.tot = await js("tcImprimerJournee166(); await new Promise(function (r) { setTimeout(r, 200); }); toucher(); const tot = classe();"
      + " await new Promise(function (r) { setTimeout(r, 3100); }); const sansGeste = classe(); toucher(); const tard = classe();"
      + " tcImprimerJournee166(); await new Promise(function (r) { setTimeout(r, 3300); }); const avant = classe(); document.body.dispatchEvent(new Event('keydown', { bubbles: true })); return { tot: tot, sansGeste: sansGeste, tard: tard, clavierAvant: avant, clavierApres: classe() };");

    // 5. « Imprimer la semaine du 7 au 13 décembre » (paysage) : même parcours.
    R.s0 = await js("tcImprimerSemaine166(); await new Promise(function (r) { setTimeout(r, 200); }); return { classe: classe(), page: document.getElementById('tcPage166').textContent };");
    R.sPdf1 = await pdf();
    R.sVis = await js("await new Promise(function (r) { setTimeout(r, 300); }); cacher(); montrer(); return { classe: classe(), ecran: aLEcran() };");
    R.sLu = await lire();
    R.sPdf2 = await pdf();
    // 6. Une nouvelle impression remplace la feuille d'avant (la journée après la semaine), sans geste entre les deux.
    R.remplace = await js("tcImprimerJournee166(); await new Promise(function (r) { setTimeout(r, 200); }); return { classe: classe() };");
    R.remplaceLu = await lire();
    await js("cacher(); montrer(); toucher(); return true;");

    // 7. Dans l'application Android (pont) : la feuille reste pendant que le téléphone fabrique le fichier ; onFinish la retire.
    R.pont = await js("window.__pont = []; window.TimeCoolNatif = { estNatif: function () { return true; }, imprimer: function (t) { window.__pont.push(['imprimer', t]); }, imprimerSens: function (t, s) { window.__pont.push(['imprimerSens', t, s]); } };"
      + " tcImprimerJournee166(); await new Promise(function (r) { setTimeout(r, 200); }); cacher(); await new Promise(function (r) { setTimeout(r, 200); }); montrer(); cacher(); window.dispatchEvent(new Event('afterprint'));"
      + " return { pont: window.__pont.slice(), classe: classe(), print: window.__print };");
    R.pontLu = await lire();
    R.pontPdf = await pdf();
    R.pontFin = await js("const avant = classe(); window.tcFinImpression166 && window.tcFinImpression166(); montrer(); const r = { avant: avant, apres: classe(), ecoutes: window.__tcFinImpression166 === null, ecran: aLEcran() };"
      + " window.__pont = []; tcImprimerSemaine166(); await new Promise(function (r2) { setTimeout(r2, 200); }); cacher(); montrer(); r.semaine = window.__pont.slice(); r.semaineClasse = classe(); return r;");
    R.pontSemaineLu = await lire();
    R.pontSemainePdf = await pdf();
    await js("window.tcFinImpression166(); delete window.TimeCoolNatif; return true;");
    R.finale = await js("return { classe: classe(), ecran: aLEcran() };");
    // 8. Grand écran : le même parcours court.
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    R.g0 = await js("await new Promise(function (r) { setTimeout(r, 400); }); const e0 = aLEcran(); tcImprimerJournee166(); await new Promise(function (r) { setTimeout(r, 200); }); return { e0: e0, e1: aLEcran() };");
    R.gPdf1 = await pdf();
    R.gLu = await lire();
    R.gPdf2 = await pdf();
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (mercredi 9 décembre 2026, 390x844 puis 1920x1080, sans réseau) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const seule = (x, cols) => !!x && x.feuille === 'block' && x.autres === 0 && x.cols === cols;
  const meme = (a, b) => !!a && !!b && a.pages === 1 && b.pages === 1 && a.taille > 3000 && Math.abs(a.taille - b.taille) <= a.taille * 0.02;
  const E0 = (R.depart || {}).ecran;
  verifie('au départ : pas de feuille, l’écran de l’agenda', R.depart && R.depart.classe === false && /^none\|/.test(E0 || ''), j(R.depart));
  verifie('« Imprimer mercredi 9 décembre » : l’impression du navigateur, A4 portrait, la feuille posée', R.j0 && R.j0.print === 1 && R.j0.classe === true && /size: A4 portrait/.test(R.j0.page || ''), j(R.j0));
  verifie('rien ne change à l’écran pendant que la feuille est posée (même écran qu’au départ)', R.j0 && R.j0.ecran === E0, j([E0, R.j0 && R.j0.ecran]));
  verifie('premier fichier : une page A4 portrait', R.jPdf1 && R.jPdf1.pages === 1 && R.jPdf1.portrait, j(R.jPdf1));
  verifie('après ce premier fichier (afterprint envoyé par le navigateur) : la feuille est toujours là', R.jApres1 && R.jApres1.classe === true, j(R.jApres1));
  verifie('ce qui serait imprimé maintenant : la feuille seule (une colonne, « Mercredi 9 décembre 2026 »), aucun morceau de l’application', seule(R.jLu, 1) && R.jLu.titre === 'Mercredi 9 décembre 2026', j(R.jLu));
  verifie('LE DÉFAUT : le deuxième fichier (le téléphone relit la page) est la même feuille que le premier, pas l’écran de l’application', meme(R.jPdf1, R.jPdf2) && R.jPdf2.portrait, j([R.jPdf1, R.jPdf2]));
  verifie('la page cachée puis rendue deux fois (fenêtre d’impression, choix du dossier) : la feuille reste', R.vis && R.vis.apres1 === true && R.vis.apres2 === true && seule(R.visLu, 1), j([R.vis, R.visLu]));
  verifie('troisième fichier, après ces allers-retours : toujours la même feuille', meme(R.jPdf1, R.jPdf3), j([R.jPdf1, R.jPdf3]));
  verifie('le premier geste dans l’application retire la feuille et ses écoutes', R.geste && R.geste.avant === true && R.geste.apres === false && R.geste.ecoutes === true, j(R.geste));
  verifie('après ce geste : l’impression du navigateur (menu ⋮ du navigateur) redonne la page, comme avant la mission', R.gesteLu && R.gesteLu.feuille === 'none' && R.gesteLu.autres > 0, j(R.gesteLu));
  verifie('l’écran n’a changé à aucun moment (départ, feuille posée, après les fichiers, après le geste)', [R.j0, R.jApres1, R.vis, R.geste].every((x) => x && x.ecran === E0), j([E0, R.jApres1 && R.jApres1.ecran, R.vis && R.vis.ecran, R.geste && R.geste.ecran]));
  const t = R.tot || {};
  verifie('un geste parti avant l’ouverture de la fenêtre d’impression (page jamais cachée, moins de 3 s) ne retire pas la feuille', t.tot === true && t.sansGeste === true, j(t));
  verifie('ordinateur (la page n’est jamais cachée) : le premier geste après 3 secondes la retire ; une touche du clavier aussi', t.tard === false && t.clavierAvant === true && t.clavierApres === false, j(t));
  verifie('« Imprimer la semaine du 7 au 13 décembre » : A4 paysage, premier fichier d’une page', R.s0 && R.s0.classe === true && /size: A4 landscape/.test(R.s0.page || '') && R.sPdf1 && R.sPdf1.pages === 1 && R.sPdf1.paysage, j([R.s0, R.sPdf1]));
  verifie('semaine : après afterprint et un aller-retour de visibilité, la feuille seule (7 colonnes) ; le deuxième fichier est la même feuille, en paysage', R.sVis && R.sVis.classe === true && R.sVis.ecran === E0 && seule(R.sLu, 7) && meme(R.sPdf1, R.sPdf2) && R.sPdf2.paysage, j([R.sVis, R.sLu, R.sPdf1, R.sPdf2]));
  verifie('une nouvelle impression remplace la feuille d’avant : la journée (une colonne) après la semaine', R.remplace && R.remplace.classe === true && seule(R.remplaceLu, 1), j([R.remplace, R.remplaceLu]));
  const p = R.pont || {};
  verifie('application Android : le pont imprimerSens(« TimeCool — 9 décembre 2026 », « portrait »), jamais l’impression du navigateur', j(p.pont) === j([['imprimerSens', 'TimeCool — 9 décembre 2026', 'portrait']]) && p.print === (R.remplace ? 5 : -1), j(p));
  verifie('application : page cachée, rendue, cachée, afterprint : la feuille reste, seule à l’impression ; le fichier fait une page portrait', p.classe === true && seule(R.pontLu, 1) && R.pontPdf && R.pontPdf.pages === 1 && R.pontPdf.portrait && meme(R.jPdf1, R.pontPdf), j([p, R.pontLu, R.pontPdf]));
  const pf = R.pontFin || {};
  verifie('application : la fin dite par le pont (onFinish → tcFinImpression166) retire la feuille et les écoutes', pf.avant === true && pf.apres === false && pf.ecoutes === true && pf.ecran === E0, j(pf));
  verifie('application, la semaine : imprimerSens(…, « paysage »), la feuille reste après un aller-retour, 7 colonnes, fichier d’une page paysage', Array.isArray(pf.semaine) && pf.semaine.length === 1 && pf.semaine[0][2] === 'paysage' && pf.semaineClasse === true && seule(R.pontSemaineLu, 7) && R.pontSemainePdf && R.pontSemainePdf.pages === 1 && R.pontSemainePdf.paysage, j([pf, R.pontSemaineLu, R.pontSemainePdf]));
  verifie('à la fin du parcours : plus de feuille, l’écran du départ', R.finale && R.finale.classe === false && R.finale.ecran === E0, j(R.finale));
  verifie('grand écran (1920x1080) : l’écran ne change pas quand la feuille est posée', R.g0 && R.g0.e0 === R.g0.e1 && /^none\|/.test(R.g0.e0 || ''), j(R.g0));
  verifie('grand écran : après le premier fichier, la feuille seule ; le deuxième fichier est la même feuille', seule(R.gLu, 1) && meme(R.gPdf1, R.gPdf2) && R.gPdf2.portrait, j([R.gLu, R.gPdf1, R.gPdf2]));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
