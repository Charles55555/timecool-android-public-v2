// Mission 173 (Charles, 07/12) : la démonstration de Charly IA se lance, s'arrête et s'efface depuis l'en-tête, en trois états :
// « Voir la démonstration » (aucun exemple) · « Stopper la démo » (pendant) · « Supprimer les exemples » (exemples gardés, avec
// « Supprimer tous les exemples ? » Non / Oui). Le bouton bleu quitte l'accueil, qui garde son texte et dit où toucher.
// Mission 238 (Charles, 02/01) : téléphone et PC, tout sur une ligne ; au téléphone le bouton se réduit (avant, Charles, 07/12 : sa propre ligne).
// Pendant la démo : un seul « Stopper la démo » sur la page de Charly (le bandeau dit seulement « Démonstration ») ; sur les
// autres pages, le bandeau garde son bouton. Charly Pro IA ne change pas. Les textes passent par la traduction (16 langues).
// Mission 185 (Charles, 09/12) : le bouton du haut ouvre d'abord une petite fenêtre ; « Lancer la démonstration » fait ce qu'il
// faisait. L'accueil perd l'invitation et « Clique ci-dessus… ».
// Usage : node verif-demo-entete173.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const NB = '\u00A0';
// Mission 175 : la démonstration s'ouvre tout de suite : ce que Charly a créé, puis les exemples.
const CREE = 'J’ai créé' + NB + ':\n1) 25 contacts inventés' + NB + ';\n2) deux semaines de rendez-vous inventés, pour simuler différentes actions' + NB + ';\n3) des disponibilités d’exemple, en fonction de tes contacts.\nPas d’inquiétude' + NB + ': tes vrais contacts et tes vrais rendez-vous ne bougent pas. Quand tu arrêtes la démo, tout peut disparaître d’un seul geste.';
const INTRO = 'Voici des exemples de demandes que tu peux me faire. Touche un exemple, et je te montre de quoi je suis capable.';

// ─── A. Les textes, mot pour mot ─────────────────────────────────────────────────────────────
console.log('-- A. Les textes validés par Charles (07/12) --');
const TEXTES = {
  voirDemo: 'Voir la démonstration',
  confirmerTitre: 'Supprimer tous les exemples' + NB + '?',
  confirmerRappel: 'Tes vrais contacts et tes vrais rendez-vous ne bougent pas.',
  confirmerOui: 'Oui', confirmerNon: 'Non',
  lancer185: 'Lancer la démonstration', fermer185: 'Fermer',   // mission 185 (accueilVoir n'existe plus)
};
Object.keys(TEXTES).forEach((k) => verifie('texte ' + k + ' : « ' + TEXTES[k] + ' »', page.indexOf('  ' + k + ": '" + TEXTES[k] + "',") > -1));
verifie('« Stopper la démo » et « Supprimer les exemples » : les textes d avant, inchangés', page.indexOf("  stopper: 'Stopper la démo',") > -1 && page.indexOf("  supprimerExemples: 'Supprimer les exemples',") > -1);
verifie('les messages « C’est gardé » disent « touche « Supprimer les exemples » » (plus « Paramètres, puis »)', page.indexOf('Pour les enlever' + NB + ': Paramètres, puis') < 0 && page.indexOf('Pour les enlever : Paramètres, puis') < 0
  && (page.match(/Pour les enlever[ \u00A0]: touche\u00A0«\u00A0Supprimer les exemples\u00A0» en haut\.'/g) || []).length === 2);   // mission 176 : « en haut »
verifie('l accueil garde son texte (l invitation et la phrase d exemple)', page.indexOf("const TC_CHARLY_ACCUEIL_DEMO = [\n  'Tu veux voir tout ce dont je suis capable" + NB + "?',\n  'Je te montre avec un agenda d’exemple et des contacts d’exemple.',\n  'Voir la démonstration'\n];") > -1);
verifie('le bouton de Paramètres reste (tcExemplesCadreHTML → tcSupprimerExemples)', /function tcExemplesCadreHTML\(\)[\s\S]{0,900}onclick="tcSupprimerExemples\(\)"/.test(page));
verifie('les nouveaux textes sont dans TC_DEMO_V_TEXTES : traduits d avance avec ceux de la démonstration (tcDemoTraduire)', /const TC_DEMO_V_TEXTES = \{[\s\S]{0,4000}confirmerTitre:/.test(page) && /Object\.keys\(TC_DEMO_V_TEXTES\)\.forEach/.test(page));
verifie('mission 185 : plus de « Clique ci-dessus sur le bouton « Voir la démonstration ». » dans la page', page.indexOf('accueilVoir') < 0 && page.indexOf('Clique ci-dessus sur le bouton «' + NB + 'Voir la démonstration') < 0);
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);

// ─── B. Dans Chrome ─────────────────────────────────────────────────────────────────────────
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.entete173@exemple-timecool.fr', reference: 'REFESSAI173' });
const PREPARER = "try { if (!sessionStorage.getItem('__p173')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p173', '1'); } } catch (e) {}";
// Ce que l'écran montre : le bouton du haut, sa place, l'accueil, le bandeau.
const ETAT = "const b = document.getElementById('tcDemoEntete173'), hd = document.querySelector('#page-assistant .conv-header'), ti = document.querySelector('#page-assistant .conv-name');"
  + " const rb = b.getBoundingClientRect(), rt = ti.getBoundingClientRect(), rr = document.getElementById('charlyResetBtn').getBoundingClientRect(), rh = hd.getBoundingClientRect();"
  + " const bd = document.querySelector('#tcDemoBandeau'), bdb = document.querySelector('#tcDemoBandeau button'); const lg = document.getElementById('tcAccueilLigne173');"
  + " return { texte: b.offsetParent !== null ? b.textContent : null, sousTitre: rb.top >= rt.bottom - 1, pleine: rb.width >= rh.width - 40, memeLigne: rb.top < rt.bottom && rb.bottom > rt.top,"
  + "  titreVisible: rt.width > 40 && ti.scrollWidth <= ti.clientWidth + 1, resetDedans: rr.right <= innerWidth + 0.5 && rr.width > 0, deborde: hd.scrollWidth > hd.clientWidth + 1,"
  + "  boutonAccueil: !!document.getElementById('tcBoutonDemo'), ligne: lg ? lg.textContent : null, accueil: (document.getElementById('tcAccueilCharly') || {}).textContent || null, dernier176: (charlyIA.history[charlyIA.history.length - 1] || {}).content || null,"
  + "  bandeau: bd ? bd.textContent.trim() : null, bandeauCache: bd ? getComputedStyle(bd).display === 'none' : null, bandeauDansCharly: !!document.querySelector('#page-assistant #tcDemoBandeau'), bandeauBouton: bdb ? bdb.offsetParent !== null : null,"
  + "  bandeauBoutonTexte: bdb ? bdb.textContent : null, dialogue: (document.getElementById('tcConfirmExemples173') || {}).innerText || null, exemples: tcExemplesGardes().total,"
  + "  demo: tcDemoActive(), vraiRdv: events.some(function (e) { return e.id === 'vrai173'; }), vraiContact: contactsList.some(function (c) { return c.id === 'vraic173'; }),"
  + "  messages: charlyIA.history.map(function (m) { return String(m.content || ''); }) };";

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-173-'));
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
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: PREPARER });
    const ouvrir = async (w, h, mobile) => {
      await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
      await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/?w=' + w }); await pause(2500);
      return js("document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
        + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
        + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; } catch (e) {}"
        + " tcRelais = async function () { throw new Error('modele'); }; tcCharlyPret = function () { return true; };"
        + " if (!events.some(function (e) { return e.id === 'vrai173'; })) events.push({ id: 'vrai173', mode: mode, date: '2026-12-20', startH: 9, startM: 0, endH: 10, endM: 0, title: 'Vrai kiné' });"
        + " if (!contactsList.some(function (c) { return c.id === 'vraic173'; })) contactsList.push({ id: 'vraic173', name: 'Gaëlle Vraie' });"
        + " navigate('assistant'); charlyIA.history.length = 0; renderCharlyChat(); " + attendre(400) + " return true;");
    };

    // 1. Téléphone (390) : les trois états, la confirmation, le retour.
    await ouvrir(390, 844, true);
    R.voir = await etat();
    // Mission 175 : plus de question d'accord : le bouton du haut ouvre la démonstration tout de suite.
    await js("document.getElementById('tcDemoEntete173').click(); " + attendre(300) + " " + "(document.getElementById('tcFenetreDemo185Lancer') || { click: function () {} }).click(); " + attendre(3500));   // mission 185
    R.accord = await etat();
    R.demo = R.accord;
    await js("navigate('calendar'); " + attendre(600));
    R.demoAgenda = await etat();
    await js("navigate('assistant'); " + attendre(600));
    R.demoRetour = await etat();
    await js("document.getElementById('tcDemoEntete173').click(); " + attendre(1500));
    R.stop = await etat();
    await js("tcRepondreStopDemo(true); " + attendre(2500));
    R.garde = await etat();
    await js("charlyIA.history.length = 0; renderCharlyChat(); " + attendre(500));
    R.accueilExemples = await etat();
    await js("document.getElementById('tcDemoEntete173').click(); " + attendre(400));
    R.dialogue = await etat();
    await js("document.getElementById('tcConfirmExemples173Non').click(); " + attendre(400));
    R.non = await etat();
    await js("document.getElementById('tcDemoEntete173').click(); " + attendre(400) + " document.getElementById('tcConfirmExemples173Oui').click(); " + attendre(1500));
    R.oui = await etat();
    // 2. Petit téléphone (320) et PC (1280).
    await ouvrir(320, 640, true);
    R.petit = await etat();
    await ouvrir(1280, 800, false);
    R.pc = await etat();
    // 3. Charly Pro IA : rien ne change (pas de bouton en haut, l'accueil garde son bouton).
    await ouvrir(390, 844, true);
    R.pro = await js("FEATURES.CHARLY_PRO = true; await tcPasserCharlyVariante('pro', { ouvrir: true }); " + attendre(800) + " charlyIA.history.length = 0; renderCharlyChat(); " + attendre(300)
      + " const r = { entete: document.getElementById('tcDemoEntete173').offsetParent !== null, boutonAccueil: !!document.getElementById('tcBoutonDemo'), ligne: !!document.getElementById('tcAccueilLigne173') };"
      + " await tcPasserCharlyVariante('ia', { ouvrir: true }); " + attendre(500) + " return r;");
    // 5. Examen (mission 175 : plus de question d'accord, une seule ouverture). Allemand, traduction lente (1,5 s), trois touchers
    // à 200 ms ; puis en français, deux touchers rapides. Chaque fois : la démonstration s'ouvre une fois, avec ses deux messages.
    await ouvrir(390, 844, true);
    R.toucher = await js("const vrai = translateText; TC_TRANSLATE_CACHE = {}; currentLanguage = 'de';"
      + " translateText = function (t, l) { return new Promise(function (r) { setTimeout(function () { TC_TRANSLATE_CACHE[l + ':' + t] = t; r(t); }, 1500); }); };"
      + " const cree = function () { return charlyIA.history.filter(function (m) { return m && m.content === TC_DEMO_V_TEXTES.cree; }).length; };"
      + " const b = document.getElementById('tcDemoEntete173'); b.click(); " + attendre(100) + " " + "(document.getElementById('tcFenetreDemo185Lancer') || { click: function () {} }).click(); " + attendre(100)
      + " const pendant = { disabled: b.disabled, texte: b.textContent }; b.click(); " + attendre(200) + " b.click(); " + attendre(6000)
      + " const n = cree(), demo = tcDemoActive(), nMessages = charlyIA.history.length;"
      + " const apres = { disabled: b.disabled, texte: b.textContent };"
      + " tcQuitterDemo({ sansRetour: true }); " + attendre(500)
      + " currentLanguage = 'fr'; translateText = vrai; charlyIA.history.length = 0; renderCharlyChat(); " + attendre(300)
      + " const b2 = document.getElementById('tcDemoEntete173'); b2.click(); b2.click(); " + "(document.getElementById('tcFenetreDemo185Lancer') || { click: function () {} }).click(); " + attendre(3000)
      + " const nFr = cree(), demoFr = tcDemoActive(), nMessagesFr = charlyIA.history.length;"
      + " tcQuitterDemo({ sansRetour: true }); " + attendre(500) + " charlyIA.history.length = 0; renderCharlyChat(); " + attendre(300)
      + " return { pendant: pendant, n: n, demo: demo, nMessages: nMessages, apres: apres, nFr: nFr, demoFr: demoFr, nMessagesFr: nMessagesFr, apresQuitter: tcDemoActive() };");
    // 4. Une autre langue : les textes passent par la traduction (cache), l'écran est redessiné.
    R.langue = await js("const vrai = translateText; translateText = async function (t, l) { TC_TRANSLATE_CACHE[l + ':' + t] = '[' + l + '] ' + t; return TC_TRANSLATE_CACHE[l + ':' + t]; };"
      + " currentLanguage = 'en'; charlyIA.history.length = 0; renderCharlyChat(); " + attendre(600)
      + " const r = { entete: document.getElementById('tcDemoEntete173').textContent, ligne: (document.getElementById('tcAccueilLigne173') || {}).textContent || null };"
      + " contactsList.push({ id: 'ex173', name: 'Exemple', exemple: true }); renderCharlyChat(); " + attendre(400) + " document.getElementById('tcDemoEntete173').click(); " + attendre(400)
      + " r.dialogue = (document.getElementById('tcConfirmExemples173') || {}).innerText || null; document.getElementById('tcConfirmExemples173Non').click();"
      + " contactsList = contactsList.filter(function (c) { return c.id !== 'ex173'; }); currentLanguage = 'fr'; translateText = vrai; return r;");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (sans réseau ni modèle) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const j = (x) => JSON.stringify(x || null);
  ['voir', 'accord', 'demo', 'demoAgenda', 'demoRetour', 'stop', 'garde', 'accueilExemples', 'dialogue', 'non', 'oui', 'petit', 'pc'].forEach((k) => { if (!R[k] || R[k].erreur || !Array.isArray(R[k].messages)) R[k] = Object.assign({ messages: [] }, R[k] || {}); });
  const v = R.voir || {};
  verifie('téléphone, aucun exemple : en haut « Voir la démonstration »', v.texte === 'Voir la démonstration', j(v));
  verifie('téléphone (mission 238) : tout sur une ligne, le bouton réduit ; le titre se lit en entier ; rien ne déborde', v.memeLigne && !v.sousTitre && v.titreVisible && v.resetDedans && !v.deborde, j(v));
  verifie('mission 185 : l accueil n a ni bouton bleu, ni l invitation, ni « Clique ci-dessus… » ; il garde le bonjour, « Je suis Charly… » et l exemple du dentiste', v.boutonAccueil === false && v.ligne === null
    && !/Tu veux voir tout ce dont/.test(v.accueil || '') && !/Je te montre avec un agenda/.test(v.accueil || '') && !/Clique ci-dessus/.test(v.accueil || '') && /^⚡Bon(jour|soir) Camille/.test(v.accueil || '') && /Je suis Charly, ton assistant TimeCool\./.test(v.accueil || '') && /Crée-moi un nouveau rendez-vous demain à 15h chez mon dentiste/.test(v.accueil || ''), j(v));
  const a = R.accord || {};
  verifie('mission 175 : le bouton du haut ouvre la démonstration tout de suite (plus de question d accord) : exactement deux messages, « J’ai créé : … » puis les exemples', a.demo === true && a.messages.length === 2 && a.messages[0] === CREE && a.messages[1] === INTRO, j(a.messages));
  const d = R.demo || {};
  verifie('pendant la démo : en haut « Stopper la démo »', d.demo === true && d.texte === 'Stopper la démo', j(d));
  verifie('pendant la démo, sur la page de Charly : le bandeau bleu est caché (mission 175), un seul « Stopper la démo », en haut', d.bandeauDansCharly && d.bandeauCache === true && d.bandeauBouton === false, j(d));
  verifie('pendant la démo, l accueil ne montre aucune ligne', d.ligne === null, j(d.ligne));
  const da = R.demoAgenda || {};
  verifie('sur les autres pages (agenda), le bandeau garde son bouton « Stopper la démo »', da.bandeauDansCharly === false && da.bandeauCache === false && da.bandeauBouton === true && da.bandeauBoutonTexte === 'Stopper la démo', j(da));
  const dr = R.demoRetour || {};
  verifie('retour sur Charly : de nouveau un seul « Stopper la démo », en haut', dr.texte === 'Stopper la démo' && dr.bandeauBouton === false, j(dr));
  const s = R.stop || {};
  verifie('« Stopper la démo » (en haut) pose la question d avant : « Tout supprimer » ou « Garder les exemples »', s.messages.some((m) => /^Tu veux que je supprime tout, ou tu préfères garder ces exemples/.test(m)), j(s.messages.slice(-2)));
  const g = R.garde || {};
  verifie('exemples gardés : en haut « 🗑️ Supprimer les exemples »', g.demo === false && g.exemples > 0 && g.texte === '🗑️ Supprimer les exemples', j(g));
  verifie('le message « C’est gardé » dit « Pour les enlever : touche « Supprimer les exemples » en haut. » (mission 176)', g.messages.some((m) => /^C’est gardé\./.test(m) && /Pour les enlever[ \u00A0]: touche\u00A0«\u00A0Supprimer les exemples\u00A0» en haut\.$/.test(m)), j(g.messages.slice(-1)));
  const ae = R.accueilExemples || {};
  verifie('mission 192 : accueil, exemples gardés : plus de phrase « Tu as gardé les exemples… », aucun bouton dans l accueil ; en haut « Supprimer les exemples »', ae.ligne === null && ae.boutonAccueil === false && ae.texte === '🗑️ Supprimer les exemples', j(ae));
  verifie('mission 192 : la phrase n est plus dans la page (ni son texte, ni sa ligne bleue)', page.indexOf('Tu as gardé les exemples de la démonstration') < 0 && page.indexOf('accueilExemples') < 0 && page.indexOf('tcAccueilLigne173') < 0);
  const dg = R.dialogue || {};
  verifie('« Supprimer les exemples » demande « Supprimer tous les exemples ? », le rappel, puis Non / Oui', dg.dialogue && dg.dialogue.indexOf(TEXTES.confirmerTitre) > -1 && dg.dialogue.indexOf(TEXTES.confirmerRappel) > -1
    && /Non[\s\S]*Oui/.test(dg.dialogue) && dg.exemples > 0, j(dg.dialogue));
  const n = R.non || {};
  verifie('« Non » : rien n est supprimé, le bouton reste « Supprimer les exemples »', !n.dialogue && n.exemples > 0 && n.texte === '🗑️ Supprimer les exemples', j(n));
  const o = R.oui || {};
  verifie('« Oui » : la même suppression que Paramètres (contacts, rendez-vous et horaires d exemple), plus aucun exemple', !o.dialogue && o.exemples === 0, j(o));
  verifie('« Oui » : les vrais contacts et les vrais rendez-vous ne bougent pas', o.vraiRdv === true && o.vraiContact === true, j([o.vraiRdv, o.vraiContact]));
  verifie('après la suppression : en haut, de nouveau « Voir la démonstration », et Charly dit comment la revoir (la phrase de l accueil, ou mission 176 : « … touche « Voir la démonstration » en haut. » en dernier)', o.texte === 'Voir la démonstration' && (o.ligne === null && (typeof o.dernier176 === 'string' && /^C’est fait\u00A0: tous les exemples sont supprimés\..*«\u00A0Voir la démonstration\u00A0» en haut\.$/.test(o.dernier176))), j(o));
  const p = R.petit || {};
  verifie('petit téléphone (320, mission 238) : tout sur une ligne (le bouton réduit à son icône, son texte gardé) ; titre, avatar et ⟳ dans l écran ; rien ne déborde', p.texte === 'Voir la démonstration' && p.memeLigne && !p.sousTitre && p.titreVisible && p.resetDedans && !p.deborde, j(p));
  const pc = R.pc || {};
  verifie('PC (1280) : tout sur une ligne (le bouton à côté du titre), rien ne déborde', pc.texte === 'Voir la démonstration' && pc.memeLigne && !pc.sousTitre && pc.titreVisible && !pc.deborde, j(pc));
  const pr = R.pro || {};
  verifie('Charly Pro IA ne change pas : pas de bouton en haut, l accueil garde son bouton « Voir la démonstration »', pr.entete === false && pr.boutonAccueil === true && pr.ligne === false, j(pr));
  const l = R.langue || {};
  verifie('une autre langue : le bouton du haut, la phrase de l accueil et la confirmation passent par la traduction', l.entete === '[en] Voir la démonstration' && l.ligne === null
    && (l.dialogue || '').indexOf('[en] ' + TEXTES.confirmerTitre) > -1 && (l.dialogue || '').indexOf('[en] ' + TEXTES.confirmerRappel) > -1, j(l));
  const tc = R.toucher || {};
  verifie('examen : allemand, traduction lente, trois touchers à 200 ms → la démonstration s ouvre une seule fois (« J’ai créé : … » une fois, deux messages)', tc.n === 1 && tc.demo === true && tc.nMessages === 2, j(tc));
  verifie('examen : pendant la traduction, le bouton du haut est grisé avec ⏳ ; ensuite il revient', tc.pendant && tc.pendant.disabled === true && /^⏳ /.test(tc.pendant.texte || '')
    && tc.apres && tc.apres.disabled === false && !/⏳/.test(tc.apres.texte || ''), j(tc));
  verifie('examen : en français, deux touchers rapides → la démonstration s ouvre une seule fois (deux messages) ; « Stopper » la ferme', tc.nFr === 1 && tc.demoFr === true && tc.nMessagesFr === 2 && tc.apresQuitter === false, j(tc));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
