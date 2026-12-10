// Mission 185 (Charles, 09/12) : sur Charly IA, l'invitation à la démonstration quitte l'accueil (« Tu veux voir tout ce dont je
// suis capable ? », « Je te montre avec un agenda d'exemple et des contacts d'exemple. », « Clique ci-dessus sur le bouton
// « Voir la démonstration ». »). Le bouton bleu du haut « Voir la démonstration » ouvre une petite fenêtre au milieu : le titre
// « Voir la démonstration », ce texte, un bouton « Lancer la démonstration » (le même geste qu'avant : la démonstration s'ouvre)
// et une croix qui ferme sans rien changer. La démonstration elle-même, Charly Pro IA et « Supprimer les exemples » ne changent pas.
// Usage : node verif-demo-fenetre185.js <index.html>   (TC_CHROME ; TC_CAPTURES=<dossier> pour les images)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const NB = '\u00A0';
const INVITE1 = 'Tu veux voir tout ce dont je suis capable' + NB + '?';
const INVITE2 = 'Je te montre avec un agenda d’exemple et des contacts d’exemple.';
const TEXTE = INVITE1 + ' ' + INVITE2;
const CREE = 'J’ai créé' + NB + ':\n1) 25 contacts inventés' + NB + ';\n2) deux semaines de rendez-vous inventés, pour simuler différentes actions' + NB + ';\n3) des disponibilités d’exemple, en fonction de tes contacts.\nPas d’inquiétude' + NB + ': tes vrais contacts et tes vrais rendez-vous ne bougent pas. Quand tu arrêtes la démo, tout peut disparaître d’un seul geste.';
const INTRO = 'Voici des exemples de demandes que tu peux me faire. Touche un exemple, et je te montre de quoi je suis capable.';

// ─── A. Dans le code ─────────────────────────────────────────────────────────────────────────
console.log('-- A. Le code --');
verifie('les textes de la fenêtre : « Lancer la démonstration », « Fermer » (traduits d avance avec ceux de la démonstration)',
  /const TC_DEMO_V_TEXTES = \{[\s\S]{0,6000}\n  lancer185: 'Lancer la démonstration',\n  fermer185: 'Fermer',/.test(page));
verifie('la phrase bleue « Clique ci-dessus… » n existe plus', page.indexOf('accueilVoir') < 0 && page.indexOf('Clique ci-dessus sur le bouton «' + NB + 'Voir la démonstration') < 0);
verifie('l invitation reste mot pour mot (elle fait le texte de la fenêtre ; Charly Pro IA la garde dans son accueil)',
  page.indexOf("const TC_CHARLY_ACCUEIL_DEMO = [\n  '" + INVITE1 + "',\n  '" + INVITE2 + "',\n  'Voir la démonstration'\n];") > -1);
verifie('le bouton du haut, état « voir » : la fenêtre (tcFenetreDemo185) ; « Stopper » et « Supprimer les exemples » comme avant',
  /function tcDemoEnteteClic173\(\) \{\n  const etat = tcDemoEtat173\(\);\n  if \(etat === 'voir'\) return tcFenetreDemo185\(\);[^\n]*\n  if \(etat === 'demo'\) return tcDemanderStopDemo\(\);\n  if \(etat === 'exemples'\) return tcConfirmerSuppressionExemples173\(\);/.test(page));
verifie('« Lancer la démonstration » fait exactement ce que faisait le bouton : tcDemanderAccordDemo, qui ouvre la démonstration de Valérie',
  /#tcFenetreDemo185Lancer'\)\.onclick = function \(\) \{ fermer\(\); return tcDemanderAccordDemo\(\); \};/.test(page) && page.indexOf('if (_ouvrir175) return tcOuvrirDemo({ valerie: true });') > -1);
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);

// ─── B. Dans Chrome ─────────────────────────────────────────────────────────────────────────
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.fenetre185@exemple-timecool.fr', reference: 'REFESSAI185' });
const PREPARER = "try { if (!sessionStorage.getItem('__p185')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p185', '1'); } } catch (e) {}";
// Ce que l'écran montre : l'accueil, le bouton du haut, la fenêtre (sa place, ses textes, ses boutons), et ce qui ne doit pas bouger.
const ETAT = "const f = document.getElementById('tcFenetreDemo185'), d = f ? f.querySelector('[role=dialog]') : null, b = document.getElementById('tcDemoEntete173');"
  + " const r = d ? d.getBoundingClientRect() : null, ti = document.getElementById('tcFenetreDemo185Titre'), tx = document.getElementById('tcFenetreDemo185Texte');"
  + " const la = document.getElementById('tcFenetreDemo185Lancer'), fe = document.getElementById('tcFenetreDemo185Fermer'), lg = document.getElementById('tcAccueilLigne173');"
  + " return { fenetre: !!f, nbFenetres: document.querySelectorAll('#tcFenetreDemo185').length,"
  + "  titre: ti ? ti.textContent : null, texte: tx ? tx.textContent : null, lancer: la ? la.textContent : null, croix: fe ? fe.textContent : null, croixNom: fe ? fe.getAttribute('aria-label') : null,"
  + "  boutons: d ? Array.from(d.querySelectorAll('button')).map(function (x) { return x.textContent; }) : null,"
  + "  centre: r ? Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 2 && Math.abs((r.top + r.bottom) / 2 - innerHeight / 2) < 2 : null,"
  + "  dedans: r ? r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 : null, largeur: r ? Math.round(r.width) : null,"
  + "  titreEntier: ti ? ti.scrollWidth <= ti.clientWidth + 1 : null, lancerEntier: la ? la.scrollWidth <= la.clientWidth + 1 : null, croixTaille: fe ? Math.round(fe.getBoundingClientRect().width) : null,"
  + "  dessus: (function () { if (!la) return null; const q = la.getBoundingClientRect(); const e = document.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2); return e === la || la.contains(e); })(),"
  + "  haut: b && b.offsetParent !== null ? b.textContent : null, accueil: (document.getElementById('tcAccueilCharly') || {}).textContent || null, ligne: lg ? lg.textContent : null,"
  + "  boutonAccueil: !!document.getElementById('tcBoutonDemo'), confirmer: !!document.getElementById('tcConfirmExemples173'),"
  + "  demo: tcDemoActive(), messages: charlyIA.history.map(function (m) { return String(m.content || ''); }), nEvents: events.length, nContacts: contactsList.length,"
  + "  page: currentPage };";

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-185-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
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
    const attendre = (ms) => "await new Promise(function (r) { setTimeout(r, " + ms + "); });";
    const etat = () => js(ETAT);
    const capture = async (nom) => {
      if (!process.env.TC_CAPTURES) return;
      const c = await cdp('Page.captureScreenshot', { format: 'png' });
      if (c.result && c.result.data) fs.writeFileSync(path.join(process.env.TC_CAPTURES, nom), Buffer.from(c.result.data, 'base64'));
    };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: PREPARER });
    const ouvrir = async (w, h, mobile) => {
      await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
      await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/?w=' + w }); await pause(2500);
      return js("document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
        + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
        + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; } catch (e) {}"
        + " tcRelais = async function () { throw new Error('modele'); }; tcCharlyPret = function () { return true; };"
        + " if (!events.some(function (e) { return e.id === 'vrai185'; })) events.push({ id: 'vrai185', mode: mode, date: '2026-12-20', startH: 9, startM: 0, endH: 10, endM: 0, title: 'Vrai kiné' });"
        + " if (!contactsList.some(function (c) { return c.id === 'vraic185'; })) contactsList.push({ id: 'vraic185', name: 'Gaëlle Vraie' });"
        + " navigate('assistant'); charlyIA.history.length = 0; renderCharlyChat(); " + attendre(400) + " return true;");
    };
    const toucher = (sel, ms) => js("const x = document.querySelector(" + JSON.stringify(sel) + "); if (x) x.click(); " + attendre(ms) + " return !!x;");

    // 1. Téléphone (390) : l'accueil, la fenêtre, la croix, un toucher à côté, puis « Lancer la démonstration ».
    await ouvrir(390, 844, true);
    R.accueil = await etat();
    await capture('185-accueil.png');
    await toucher('#tcDemoEntete173', 300);
    R.fenetre = await etat();
    await capture('185-fenetre.png');
    await toucher('#tcDemoEntete173', 300);   // un deuxième toucher sur le bouton du haut : pas de deuxième fenêtre
    R.deux = await etat();
    await toucher('#tcFenetreDemo185Fermer', 300);
    R.croix = await etat();
    await toucher('#tcDemoEntete173', 300);
    R.coin = await js("const f = document.getElementById('tcFenetreDemo185'); if (f) f.dispatchEvent(new MouseEvent('click', { bubbles: true })); " + attendre(300) + " return true;");
    R.cote = await etat();
    await toucher('#tcDemoEntete173', 300);
    await toucher('#tcFenetreDemo185Lancer', 3500);
    R.lance = await etat();
    await capture('185-demo.png');
    await js("tcQuitterDemo({ sansRetour: true }); " + attendre(500) + " charlyIA.history.length = 0; renderCharlyChat(); " + attendre(300) + " return true;");
    R.apres = await etat();
    // 2. Petit téléphone (320 x 568) et PC (1280).
    await ouvrir(320, 568, true);
    await toucher('#tcDemoEntete173', 300);
    R.petit = await etat();
    await capture('185-petit.png');
    await toucher('#tcFenetreDemo185Fermer', 300);
    await ouvrir(1280, 800, false);
    await toucher('#tcDemoEntete173', 300);
    R.pc = await etat();
    await toucher('#tcFenetreDemo185Fermer', 300);
    // 3. Exemples gardés : l'accueil dit comment les enlever ; le bouton du haut demande « Supprimer tous les exemples ? » (pas la fenêtre).
    await ouvrir(390, 844, true);
    R.exemples = await js("contactsList.push({ id: 'ex185', name: 'Exemple', exemple: true }); tcMajDemoEntete173(); charlyIA.history.length = 0; renderCharlyChat(); " + attendre(400) + ETAT.replace(/^/, ' const __x = 1;').replace('return {', 'const __e = {') + " document.getElementById('tcDemoEntete173').click(); " + attendre(400)
      + " __e.confirmerApres = !!document.getElementById('tcConfirmExemples173'); __e.fenetreApres = !!document.getElementById('tcFenetreDemo185');"
      + " const n = document.getElementById('tcConfirmExemples173Non'); if (n) n.click(); contactsList = contactsList.filter(function (c) { return c.id !== 'ex185'; }); tcMajDemoEntete173(); renderCharlyChat(); return __e;");
    // 4. Une autre langue : les textes de la fenêtre passent par la traduction.
    R.langue = await js("const vrai = translateText; translateText = async function (t, l) { TC_TRANSLATE_CACHE[l + ':' + t] = '[' + l + '] ' + t; return TC_TRANSLATE_CACHE[l + ':' + t]; };"
      + " currentLanguage = 'en'; charlyIA.history.length = 0; renderCharlyChat(); " + attendre(500) + " document.getElementById('tcDemoEntete173').click(); " + attendre(600)
      + " const r = { titre: (document.getElementById('tcFenetreDemo185Titre') || {}).textContent || null, texte: (document.getElementById('tcFenetreDemo185Texte') || {}).textContent || null,"
      + "  lancer: (document.getElementById('tcFenetreDemo185Lancer') || {}).textContent || null, croixNom: (document.getElementById('tcFenetreDemo185Fermer') || { getAttribute: function () { return null; } }).getAttribute('aria-label') };"
      + " const fe = document.getElementById('tcFenetreDemo185Fermer'); if (fe) fe.click(); currentLanguage = 'fr'; translateText = vrai; renderCharlyChat(); return r;");
    // 5. Charly Pro IA : rien ne change (pas de bouton en haut, l'accueil garde l'invitation et son bouton).
    await ouvrir(390, 844, true);
    R.pro = await js("FEATURES.CHARLY_PRO = true; await tcPasserCharlyVariante('pro', { ouvrir: true }); " + attendre(800) + " charlyIA.history.length = 0; renderCharlyChat(); " + attendre(300)
      + " const a = (document.getElementById('tcAccueilCharly') || {}).textContent || '';"
      + " const r = { entete: document.getElementById('tcDemoEntete173').offsetParent !== null, boutonAccueil: !!document.getElementById('tcBoutonDemo'), invitation: a.indexOf(" + JSON.stringify(INVITE1) + ") > -1 && a.indexOf('contacts clients d’exemple') > -1 };"
      + " await tcPasserCharlyVariante('ia', { ouvrir: true }); " + attendre(500) + " return r;");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (sans réseau ni modèle) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const j = (x) => JSON.stringify(x || null);
  const a = R.accueil || {};
  verifie('accueil : ni « Tu veux voir… », ni « Je te montre… », ni « Clique ci-dessus… »', !!a.accueil && !/Tu veux voir tout ce dont/.test(a.accueil) && !/Je te montre avec un agenda/.test(a.accueil) && !/Clique ci-dessus/.test(a.accueil) && a.ligne === null, j(a));
  verifie('accueil : le reste ne bouge pas (bonjour, « Je suis Charly… », l exemple du dentiste) ; pas de bouton dans l accueil', /^⚡Bon(jour|soir) Camille/.test(a.accueil || '') && /Je suis Charly, ton assistant TimeCool\./.test(a.accueil || '')
    && /«.Crée-moi un nouveau rendez-vous demain à 15h chez mon dentiste.»$/.test(a.accueil || '') && a.boutonAccueil === false, j(a.accueil));
  verifie('en haut, le bouton bleu « Voir la démonstration »', a.haut === 'Voir la démonstration' && a.fenetre === false, j(a));
  const f = R.fenetre || {};
  verifie('le bouton du haut ouvre la petite fenêtre, au milieu de l écran, dans l écran', f.fenetre === true && f.centre === true && f.dedans === true, j(f));
  verifie('titre « Voir la démonstration » (le bouton touché se rappelle)', f.titre === 'Voir la démonstration', j(f.titre));
  verifie('texte « Tu veux voir tout ce dont je suis capable ? Je te montre avec un agenda d’exemple et des contacts d’exemple. »', f.texte === TEXTE, j(f.texte));
  verifie('deux boutons seulement : la croix (nommée « Fermer », 36 px) et « Lancer la démonstration », visible et touchable', j(f.boutons) === j(['✕', 'Lancer la démonstration']) && f.croixNom === 'Fermer' && f.croixTaille === 36 && f.dessus === true && f.lancerEntier === true, j(f));
  verifie('la fenêtre ne lance rien : pas de démonstration, la conversation reste vide', f.demo === false && f.messages.length === 0, j(f));
  const dx = R.deux || {};
  verifie('un deuxième toucher sur « Voir la démonstration » : toujours une seule fenêtre', dx.nbFenetres === 1, j(dx.nbFenetres));
  const c = R.croix || {};
  verifie('la croix ferme sans rien changer (pas de démonstration, conversation vide, mêmes rendez-vous et contacts, en haut toujours « Voir la démonstration »)',
    c.fenetre === false && c.demo === false && c.messages.length === 0 && c.nEvents === a.nEvents && c.nContacts === a.nContacts && c.haut === 'Voir la démonstration', j(c));
  const co = R.cote || {};
  verifie('un toucher à côté de la fenêtre la ferme aussi, sans rien changer', R.coin === true && co.fenetre === false && co.demo === false && co.messages.length === 0, j(co));
  const l = R.lance || {};
  verifie('« Lancer la démonstration » : la fenêtre se ferme et la démonstration s ouvre comme avant (« J’ai créé : … », puis les exemples)',
    l.fenetre === false && l.demo === true && l.messages.length === 2 && l.messages[0] === CREE && l.messages[1] === INTRO, j(l.messages));
  verifie('pendant la démonstration, en haut « Stopper la démo » (inchangé)', l.haut === 'Stopper la démo', j(l.haut));
  const ap = R.apres || {};
  verifie('après la démonstration : en haut de nouveau « Voir la démonstration », l accueil sans invitation', ap.demo === false && ap.haut === 'Voir la démonstration' && !/Tu veux voir tout ce dont/.test(ap.accueil || ''), j(ap));
  const p = R.petit || {};
  verifie('petit téléphone (320 x 568) : la fenêtre tient dans l écran, au milieu ; le titre et le bouton se lisent en entier', p.fenetre === true && p.dedans === true && p.centre === true && p.titreEntier === true && p.lancerEntier === true && p.texte === TEXTE, j(p));
  const pc = R.pc || {};
  verifie('PC (1280) : la même fenêtre, au milieu, 340 px de large au plus', pc.fenetre === true && pc.centre === true && pc.largeur <= 340 && pc.titre === 'Voir la démonstration', j(pc));
  const e = R.exemples || {};
  verifie('mission 192 : exemples gardés : l accueil ne dit plus « Tu as gardé les exemples… » (ni l invitation)', e.ligne === null && !!e.accueil && !/Tu as gardé les exemples/.test(e.accueil) && !/Pour les enlever/.test(e.accueil) && !/Tu veux voir tout ce dont/.test(e.accueil), j(e));
  verifie('mission 192 : exemples gardés : le reste de l accueil est le même, mot pour mot, que sans exemples (bonjour, « Je suis Charly… », les exemples de phrases)', !!e.accueil && e.accueil === a.accueil, j([a.accueil, e.accueil]));
  verifie('mission 192 : exemples gardés : en haut, toujours « Supprimer les exemples »', /Supprimer les exemples$/.test(e.haut || ''), j(e.haut));
  verifie('exemples gardés : le bouton du haut demande « Supprimer tous les exemples ? » (inchangé), pas la fenêtre', e.confirmerApres === true && e.fenetreApres === false, j(e));
  const lg = R.langue || {};
  verifie('une autre langue : le titre, le texte, le bouton et le nom de la croix passent par la traduction',
    lg.titre === '[en] Voir la démonstration' && lg.texte === '[en] ' + INVITE1 + ' [en] ' + INVITE2 && lg.lancer === '[en] Lancer la démonstration' && lg.croixNom === '[en] Fermer', j(lg));
  const pr = R.pro || {};
  verifie('Charly Pro IA ne change pas : pas de bouton en haut ; l accueil garde l invitation et son bouton « Voir la démonstration »', pr.entete === false && pr.boutonAccueil === true && pr.invitation === true, j(pr));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
