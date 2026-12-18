// Mission 175 (Charles, 07/12) : la démonstration de Charly IA relue avec les 8 règles d'or.
// « Voir la démonstration » l'ouvre tout de suite (plus d'accord) ; Charly dit ce qu'il a créé (deux semaines), puis les exemples ;
// plus de bandeau sur la page de Charly (gardé ailleurs, un seul « Stopper la démo ») ; la liste ne revient plus seule après une
// réponse : « Voir d'autres exemples » ; le retard prévient le prochain rendez-vous, un seul ; malade : le jour dit, l'ancien et le
// nouveau moment, plus de bulle avant la réponse ; le dîner entre copines : Léa comprise, en personne, le soir ; les premières
// phrases reprennent la demande. Lundi 7/12/2026 à 15h42 (l'exemple du chef), sans réseau.
// Usage : node verif-demo175.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 900) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const NB = '\u00a0';

console.log('-- A. Dans le code --');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);
verifie('l exemple du retard : « Je suis en retard de 15 minutes, préviens mon prochain rendez-vous » (plus de « tout le monde »)',
  page.indexOf("{ id: 'retard', texte: 'Je suis en retard de 15 minutes, préviens mon prochain rendez-vous' }") > -1 && page.indexOf("préviens tout le monde' }") < 0);

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.demo175@exemple-timecool.fr', reference: 'REFESSAI175' });
// Lundi 7 décembre 2026, 15h42 : l'heure de l'exemple du chef (le café avec Emma à 16h15 est le prochain rendez-vous).
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 7, 15, 42, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p175')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p175', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; } catch (e) {}";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
const DER = ' const der = function () { return charlyIA.history[charlyIA.history.length - 1] || {}; };'
  + ' const autres = function () { const v = document.querySelector(".tc-voir-autres175"); return v ? v.innerText.trim() : ""; };'
  + ' const attendre = async function (f, ms) { for (let i = 0; i < ms / 200; i++) { if (f()) return true; await new Promise(function (r) { setTimeout(r, 200); }); } return false; };'
  + ' const listes = function () { return charlyIA.history.filter(function (m) { return m && m._demo && m._demo.phrases; }).length; };';

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-175-'));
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
    // 1. Hors démonstration : un retard sans rendez-vous aujourd'hui, et la phrase du malade (excuses seulement si elles sont envoyées).
    R.hors = await js(MONDE + " navigate('assistant');" + ATT(400) + DER
      + " charlyIA.history.length = 0; await tcPrevenirRetard('je suis en retard de 10 minutes', null); const vide = der().content;"
      + " return { vide: vide, avec: tcIntroMalade175({ periodeCle: 'demain', excuses: true }, 2, true), sans: tcIntroMalade175({ periodeCle: 'demain', excuses: false }, 2, true), seul: tcIntroMalade175({ periodeCle: 'aujourdhui' }, 1, false) };");
    // 2. « Voir la démonstration » : la démonstration tout de suite ; ce que Charly a créé, puis les exemples ; pas de bandeau ici.
    R.ouverture = await js(DER + " charlyIA.history.length = 0; renderCharlyChat(); document.getElementById('tcDemoEntete173').click(); (document.getElementById('tcFenetreDemo185Lancer') || { click: function () {} }).click(); " + ATT(3500)
      + " const b = document.getElementById('tcDemoBandeau');"
      + " return { demo: !!(_tcDemo && _tcDemo.valerie), textes: charlyIA.history.map(function (m) { return m.content; }), accord: charlyIA.history.some(function (m) { return m._demo && m._demo.accord; }),"
      + "  boutonsAccord: Array.from(document.querySelectorAll('#charlyChatBody button')).filter(function (x) { return /C’est parti|Pas maintenant/.test(x.textContent); }).length,"
      + "  exemples: document.querySelectorAll('#charlyChatBody .tc-demo-phrase').length, bandeau: !!(b && b.offsetParent), haut: document.getElementById('tcDemoEntete173').textContent.trim(),"
      + "  stopper: Array.from(document.querySelectorAll('button')).filter(function (x) { return x.offsetParent && /Stopper la démo/.test(x.textContent); }).length,"
      + "  semaines: TC_DEMO_V_SEMAINES, contacts: contactsList.filter(function (c) { return c.exemple; }).length };");
    // 3. Les autres pages gardent le bandeau, avec un seul « Stopper la démo ».
    R.agenda = await js("navigate('calendar');" + ATT(800) + " const b = document.getElementById('tcDemoBandeau');"
      + " const r = { bandeau: !!(b && b.offsetParent), stopper: Array.from(document.querySelectorAll('button')).filter(function (x) { return x.offsetParent && /Stopper la démo/.test(x.textContent); }).length };"
      + " navigate('assistant');" + ATT(500) + " return r;");
    // 4. Le retard : le prochain rendez-vous (16h15), un seul ; puis « Oui, envoie » ; puis « Voir d'autres exemples ».
    R.retard = await js(DER + " const n0 = charlyIA.history.length; tcDemoJouer('retard');" + ATT(6000)
      + " const q = _tcQuestionnaire; const carte = der().content; const pendant = autres();"
      + " const oui = Array.from(document.querySelectorAll('#charlyChatBody button')).filter(function (x) { return /Oui, envoie/.test(x.textContent); }).pop(); if (oui) oui.click(); await attendre(function () { return autres() !== ''; }, 20000);"
      + " return { carte: carte, rdv: q && q.reponses && q.reponses._retardRdv ? [q.reponses._retardRdv.id, q.reponses._retardRdv.startH, q.reponses._retardRdv.startM] : null, nb: q && q.reponses && q.reponses._rdvs ? q.reponses._rdvs.length : null,"
      + "  pendant: pendant, apres: autres(), listes: listes(), avantCarte: charlyIA.history.slice(n0).map(function (m) { return m.role + ':' + String(m.content || '').slice(0, 60); }) };");
    R.voir = await js(DER + " const n0 = charlyIA.history.length; const v = document.querySelector('.tc-voir-autres175 button'); if (v) v.click();" + ATT(600)
      + " return { suite: charlyIA.history.slice(n0).map(function (m) { return m.role + ':' + m.content; }), exemples: document.querySelectorAll('#charlyChatBody .tc-demo-phrase').length, bouton: autres() };");
    // 5. Malade : le jour dit, l'ancien et le nouveau moment ; plus de bulle « Sans contact enregistré » avant la réponse.
    R.malade = await js(DER + " const n0 = charlyIA.history.length; tcDemoJouer('malade'); await attendre(function () { return !!(der()._questionnaire && der()._questionnaire.etat === 'choix'); }, 30000);"
      + " return { suite: charlyIA.history.slice(n0).map(function (m) { return m.role + ':' + m.content; }), carte: der().content };");
    // 6. Le dîner entre copines : Emma, Léa et Inès ; en personne ; le soir ; la demande reprise.
    R.copines = await js(DER + " if (_tcQuestionnaire) tcQuestionnaireArreter(); const n0 = charlyIA.history.length; tcDemoJouer('copines'); await attendre(function () { return !!(der()._groupe && der()._groupe.etat === 'choix'); }, 30000);"
      + " const g = charlyIA.history.slice(n0).filter(function (m) { return m._groupe; }).pop();"
      + " return { question: charlyIA.history.slice(n0).some(function (m) { return m._questionType; }), invites: g ? (g._groupe.invites || []).map(function (x) { return x.prenom || x.name || x; }) : null,"
      + "  heures: g ? g._groupe.creneaux.map(function (s) { return s.heure; }) : null, texte: document.getElementById('charlyChatBody').innerText };");
    // 7. Une proposition qui attend « Valider mon agenda » : pas de « Voir d'autres exemples » en plus (une seule suite).
    R.note = await js(DER + " tcDemoJouer('note'); await attendre(function () { return !!tcPropositionEnAttente(); }, 20000);" + ATT(800) + " return { proposition: !!tcPropositionEnAttente(), bouton: autres() };");
    // 8. Les premières phrases (confiance, anglais).
    R.phrases = await js("const c = contactsList.find(function (x) { return x.id === 'demo_v_sophie'; });"
      + " return { confiance: tcDemoTexteConfianceV(1), anglais: c ? tcDemoTexteLangueV(c, 'en', tcDemoTraductionV('Bonjour Sophie, Valérie me demande de te dire : je l’appelle mardi soir.', 'en')) : null };");
    // 9. Examen : un repas est « en personne » seulement s'il est le rendez-vous ; « dîner » ne fait chercher après 19h que dans ce cas.
    R.repas = await js("const ty = function (x) { return tcTypeDansTexte(x); };"
      + " const repere = ['Réunion avec Paul demain après le déjeuner', 'rdv avec Marc avant le dîner', 'on se cale un point pendant la pause déjeuner', 'rdv à l heure du déjeuner avec Sophie'].map(ty);"
      + " const objet = ['un dîner avec Emma', 'déjeuner avec Paul jeudi', 'rdv au restaurant avec Paul'].map(ty);"
      + " const o1 = tcOptionsGroupeDepuisTexte('un verre avec Emma et Léa avant le dîner', null) || {}; const o2 = tcOptionsGroupeDepuisTexte('Organise un dîner entre copines avec Emma, Léa et Inès', null) || {};"
      + " return { repere: repere, objet: objet, avant: o1.des || null, diner: [o2.des || null, o2.titre || null] };");
    // 10. Examen (règle 2) : pendant « Je leur envoie ? », un autre exemple touché : sa bulle d'abord, puis « je laisse tomber… », puis la réponse.
    R.ordre = await js(DER + " if (_tcQuestionnaire) tcQuestionnaireArreter(); tcDemoJouer('retard'); await attendre(function () { return !!(der()._questionnaire && der()._questionnaire.etat === 'choix'); }, 30000);"
      + " const k = charlyIA.history.length; tcDemoJouer('malade'); await attendre(function () { return !!(der()._questionnaire && der()._questionnaire.etat === 'choix' && /malade/.test(der().content)); }, 30000);"
      + " const s = charlyIA.history.slice(k); const iB = s.findIndex(function (m) { return m.role === 'user' && /Je suis malade/.test(m.content); }); const iA = s.findIndex(function (m) { return /laisse tomber/.test(String(m.content || '')); });"
      + " return { suite: s.map(function (m) { return m.role + ':' + String(m.content || '').slice(0, 50); }), bulle: iB, abandon: iA, modele: tcHistoriquePourIA().some(function (m) { return /laisse tomber/.test(m.content); }) };");
    // ── Mission 176 (TESTEURS, 07/12 soir) : les huit écarts de la démonstration publiée, rejoués bouton après bouton. ──
    // Avant chaque geste : Charly libre (plus de réponse de contact en route), comme un vrai utilisateur qui lit la réponse.
    const LIBRE = " await attendre(function () { return !charlyIA.isLoading && _tcDemo && _tcDemo.occupe === 0 && _tcDemo.reponsesAttendues === 0 && !document.querySelector('#charlyChatBody .tc-etape-attente, #charlyChatBody [class*=attente]'); }, 30000);" + ATT(500);
    const CLIC = " const clic = function (re) { const b = Array.from(document.querySelectorAll('#charlyChatBody button')).reverse().find(function (x) { return x.getClientRects().length && !x.disabled && re.test(x.textContent.trim()); }); if (b) b.click(); return !!b; };";
    const SUITE = " const suite = function (k) { return charlyIA.history.slice(k).map(function (m) { return m.role + ':' + String(m.content || '').replace(/<[^>]+>/g, ' ').slice(0, 220); }); };";
    // 1. Dîner : la bulle du créneau touché, puis la confirmation complète, en dernier ; le créneau choisi est coché sur la carte.
    R.m176diner = await js(DER + CLIC + SUITE + " if (_tcQuestionnaire) tcQuestionnaireArreter(); tcDemoJouer('copines'); await attendre(function () { return !!(der()._groupe && der()._groupe.etat === 'choix'); }, 30000);"
      + " const k = charlyIA.history.length; clic(/^🕐/); await attendre(function () { return autres() !== ''; }, 20000);"
      + " const g = charlyIA.history.slice().reverse().find(function (m) { return m._groupe; });"
      + " return { suite: suite(k), coche: !!document.querySelector('#charlyChatBody') && /✓ /.test(document.getElementById('charlyChatBody').innerText), choisi: g ? g._groupe.choisi : null, agenda: Array.from(document.querySelectorAll('#charlyChatBody button')).filter(function (x) { return x.getClientRects().length && /Voir dans mon agenda/.test(x.textContent); }).length };");
    // 9. Examen : « ↻ Recommencer » : sa bulle, la carte laissée de côté, puis la demande d'origine relancée (nouvelle carte en dessous).
    R.m176recommencer = await js(DER + CLIC + LIBRE + " tcDemoJouer('note'); await attendre(function () { return !!tcPropositionEnAttente(); }, 20000);" + ATT(600)
      + " const p = tcPropositionEnAttente(); const k = charlyIA.history.length; clic(/Recommencer/); await attendre(function () { const q = tcPropositionEnAttente(); return !!q && q !== p; }, 20000);" + ATT(600)
      + " return { suite: charlyIA.history.slice(k).map(function (m) { return m.role + ':' + String(m.content || '').replace(/\\[AGENDA\\][\\s\\S]*?\\[\\/AGENDA\\]/g, '').slice(0, 80); }), ancienne: !!(p && p._abandonne), valider: Array.from(document.querySelectorAll('#charlyChatBody button')).filter(function (x) { return x.getClientRects().length && !x.disabled && /Valider mon agenda/.test(x.textContent); }).length };");
    // 10. Examen : une carte qui attend (piano non validé), puis l'exemple « Envoie trois créneaux à Julien » : la carte tombe, puis « Voir d'autres exemples ».
    R.m176attente = await js(DER + LIBRE + " const k = charlyIA.history.length; tcDemoJouer('creneaux'); await attendre(function () { return autres() !== ''; }, 30000);" + ATT(600)
      + " const s = charlyIA.history.slice(k).map(function (m) { return m.role + ':' + String(m.content || '').slice(0, 60); });"
      + " return { suite: s, valider: Array.from(document.querySelectorAll('#charlyChatBody button')).filter(function (x) { return x.getClientRects().length && !x.disabled && /Valider mon agenda/.test(x.textContent); }).length, bouton: autres() };");
    // 2. Piano : après « Valider mon agenda », la carte perd ses boutons et dit « ✓ Ajouté à ton agenda » (tout Charly).
    R.m176piano = await js(DER + CLIC + LIBRE + " tcDemoJouer('note'); await attendre(function () { return !!tcPropositionEnAttente(); }, 20000);" + ATT(600)
      + " const p = tcPropositionEnAttente(); clic(/Valider mon agenda/);" + ATT(1500)
      + " const actifs = Array.from(document.querySelectorAll('#charlyChatBody button')).filter(function (x) { return x.getClientRects().length && !x.disabled; }).map(function (x) { return x.textContent.trim(); });"
      + " return { ajoute: !!(p && p._ajoute176), dit: document.querySelectorAll('#charlyChatBody .tc-ajoute176').length, valider: actifs.filter(function (t) { return /Valider mon agenda|Modifier|Recommencer/.test(t); }).length };");
    // 3. « Qui m'a demandé un rendez-vous ? » puis « Ouvrir la messagerie » : sa bulle ; au retour sur Charly, « Voir d'autres exemples ».
    R.m176messagerie = await js(DER + LIBRE + " tcDemoJouer('demandes'); await attendre(function () { return /Je t’y emmène/.test(String(der().content || '')); }, 20000);"
      + " const k = charlyIA.history.length; tcOuvrirMessagerie();" + ATT(600) + " const page = currentPage; navigate('assistant');" + ATT(800)
      + " return { bulle: charlyIA.history.slice(k).filter(function (m) { return m.role === 'user'; }).map(function (m) { return m.content; }), page: page, bouton: autres() };");
    // 4. Sophie : des boutons « Oui, envoie » / « Non » ; puis le message (traduit) d'abord, « C'est envoyé » ensuite, sa réponse après.
    R.m176sophie = await js(DER + CLIC + LIBRE + " tcDemoJouer('anglais'); await attendre(function () { return !!der()._envoiEnAttente; }, 20000);" + ATT(400)
      + " const boutons = Array.from(document.querySelectorAll('#charlyChatBody .tc-envoi176 button')).map(function (x) { return x.textContent.trim(); });"
      + " document.getElementById('charlyInput').value = 'brouillon en cours'; const k = charlyIA.history.length; clic(/^Oui, envoie$/); await attendre(function () { return charlyIA.history.slice(k).some(function (m) { return /^Sa réponse, en français/.test(String(m.content || '')); }); }, 20000);"
      + " const s = charlyIA.history.slice(k).map(function (m) { return m.role + ':' + String(m.content || '').slice(0, 60); });"
      + " const i = function (re) { return s.findIndex(function (x) { return re.test(x); }); };"
      + " return { brouillon: document.getElementById('charlyInput').value, boutons: boutons, suite: s, bulle: i(/^user:Oui, envoie$/), message: i(/^assistant:Ok, je dis à Sophie/), envoye: i(/^assistant:C’est envoyé à Sophie/), reponse: i(/^assistant:Sa réponse, en français/) };");
    // 11. Chef : le bilan du malade ne répète pas la date ; des phrases courtes.
    R.m176bilan = await js(DER + CLIC + LIBRE + " tcDemoJouer('malade'); await attendre(function () { return !!(der()._questionnaire && der()._questionnaire.etat === 'choix'); }, 30000);"
      + " clic(/Oui, envoie/); await attendre(function () { return charlyIA.history.some(function (m) { return /^C’est fait\\. Repose-toi\\./.test(String(m.content || '')); }); }, 30000);"
      + " const b = charlyIA.history.filter(function (m) { return /^C’est fait\\. Repose-toi\\./.test(String(m.content || '')); }).pop(); return { bilan: b ? String(b.content) : null };");
    // 5. Stopper : la question « Tout supprimer / Garder » est la dernière chose à l'écran (plus de « Tu as tout vu » dessous).
    R.m176stop = await js(DER + LIBRE + " await tcDemanderStopDemo();" + ATT(600)
      + " const corps = document.getElementById('charlyChatBody'); const der2 = Array.from(corps.children).filter(function (x) { return x.getClientRects().length; }).pop();"
      + " const h = charlyIA.history; return { autres: autres(), dernier: der2 ? der2.innerText.replace(/\\s+/g, ' ').trim().slice(-60) : '', avant: h.length > 1 ? h[h.length - 2].role + ':' + h[h.length - 2].content : null, stop: !!(h[h.length - 1]._demo && h[h.length - 1]._demo.stop) };");
    // 6. Garder : sa bulle, puis « C'est gardé… « Supprimer les exemples » en haut. » ; un seul bouton « Supprimer les exemples ».
    R.m176garder = await js(DER + CLIC + " clic(/^Garder les exemples$/);" + ATT(2500)
      + " const h = charlyIA.history; return { fin: h.slice(-2).map(function (m) { return m.role + ':' + String(m.content || ''); }),"
      + "  supprimer: Array.from(document.querySelectorAll('button')).filter(function (x) { return x.getClientRects().length && /Supprimer les exemples/.test(x.textContent); }).length };");
    // 7. « Supprimer les exemples » puis « Oui » : sa bulle, puis ce qui est fait et comment revoir la démonstration.
    R.m176supprimer = await js("navigate('assistant');" + ATT(400) + " document.getElementById('tcDemoEntete173').click();" + ATT(800)
      + " const oui = document.getElementById('tcConfirmExemples173Oui'); if (oui) oui.click();" + ATT(1500)
      + " return { fin: charlyIA.history.slice(-2).map(function (m) { return m.role + ':' + String(m.content || ''); }), exemples: contactsList.filter(function (c) { return c.exemple; }).length, haut: document.getElementById('tcDemoEntete173').textContent.trim() };");
    R.erreurs = await js("return window.__erreurs175 || [];");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Dans Chrome (lundi 7/12/2026, 15h42, sans réseau) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const j = (x) => JSON.stringify(x || null);
  const h = R.hors || {};
  verifie('retard sans rendez-vous aujourd hui : « Tu n’as plus de rendez-vous aujourd’hui, je n’ai personne à prévenir. »', h.vide === 'Tu n’as plus de rendez-vous aujourd’hui, je n’ai personne à prévenir.', j(h));
  verifie('malade : « je m’excuse auprès de tes contacts » seulement quand le message envoyé contient des excuses (règle 6)',
    h.avec === 'Ok, tu es malade : je m’excuse auprès de tes contacts et je décale tes rendez-vous de demain.' && h.sans === 'Ok, tu es malade : je préviens tes contacts et je décale tes rendez-vous de demain.'
    && h.seul === 'Ok, tu es malade : je décale ton rendez-vous d’aujourd’hui.', j(h));
  const o = R.ouverture || {};
  const CREE = 'J’ai créé' + NB + ':\n1) 25 contacts inventés' + NB + ';\n2) deux semaines de rendez-vous inventés, pour simuler différentes actions' + NB + ';\n3) des disponibilités d’exemple, en fonction de tes contacts.\n'
    + 'Pas d’inquiétude' + NB + ': tes vrais contacts et tes vrais rendez-vous ne bougent pas. Quand tu arrêtes la démo, tout peut disparaître d’un seul geste.';
  verifie('« Voir la démonstration » ouvre la démonstration tout de suite : plus de question d’accord, ni « C’est parti » / « Pas maintenant »', o.demo === true && !o.accord && o.boutonsAccord === 0, j(o));
  verifie('premier message, au passé : « J’ai créé : 1) 25 contacts inventés ; 2) deux semaines… ; 3) des disponibilités d’exemple… »', Array.isArray(o.textes) && o.textes[0] === CREE, j(o.textes));
  verifie('règle 6 : le texte dit vrai (25 contacts d’exemple, deux semaines)', o.contacts === 25 && o.semaines === 2, j([o.contacts, o.semaines]));
  verifie('puis « Voici des exemples de demandes que tu peux me faire. Touche un exemple, et je te montre de quoi je suis capable. », avec les 12 exemples',
    Array.isArray(o.textes) && o.textes.length === 2 && o.textes[1] === 'Voici des exemples de demandes que tu peux me faire. Touche un exemple, et je te montre de quoi je suis capable.' && o.exemples === 12, j(o));
  verifie('page de Charly : plus de bandeau « Démonstration » ; un seul « Stopper la démo », en haut', o.bandeau === false && o.haut === 'Stopper la démo' && o.stopper === 1, j(o));
  verifie('agenda : le bandeau reste, avec un seul « Stopper la démo »', R.agenda && R.agenda.bandeau === true && R.agenda.stopper === 1, j(R.agenda));
  const r = R.retard || {};
  verifie('retard à 15h42 : le prochain rendez-vous (le café de 16h15), et lui seul', j(r.rdv) === j(['demo_v_bientot', 16, 15]) && r.nb === 1, j(r));
  verifie('retard : « Ok, tu es en retard de 15 minutes : je préviens Emma et Chez Marguerite, pour « Café avec Emma, Chez Marguerite » à 16h15. Voici le message : » (un lieu garde son nom)',
    /^Ok, tu es en retard de 15 minutes : je préviens Emma et Chez Marguerite, pour « Café avec Emma, Chez Marguerite » à 16h15\. Voici le message :\n« Bonjour Emma, .*15 minutes de retard.*Je serai là vers 16h30\. »\nJe leur envoie \?$/.test(r.carte || ''), r.carte);
  verifie('règle 7 : pendant la question « Je leur envoie ? », pas de « Voir d’autres exemples »', r.pendant === '', j(r));
  verifie('règle 2 : après la réponse, la liste ne revient plus seule ; un seul bouton « 💡 Voir d’autres exemples » dessous', r.listes === 1 && r.apres === '💡 Voir d’autres exemples', j(r));
  const v = R.voir || {};
  verifie('règle 1 : « Voir d’autres exemples » : sa bulle, puis « Voici d’autres exemples… » et les exemples pas encore vus (11), en dernier',
    j(v.suite) === j(['user:Voir d’autres exemples', 'assistant:Voici d’autres exemples. Touche-en un, et je te montre ce que je fais.']) && v.exemples === 11 && v.bouton === '', j(v));
  const m = R.malade || {};
  const L = String(m.carte || '').split('\n');
  verifie('malade : « Ok, tu es malade : je préviens tes contacts et je décale tes rendez-vous de demain. » puis « Demain, mardi 8 décembre, tu as 4 rendez-vous. »',
    L[0] === 'Ok, tu es malade : je préviens tes contacts et je décale tes rendez-vous de demain.' && L[1] === 'Demain, mardi 8 décembre, tu as 4 rendez-vous.'
    && L[2] === 'Je te propose de les déplacer ainsi, selon tes préférences et tes disponibilités enregistrées :', m.carte);
  verifie('malade : l’ancien moment et le nouveau ; sans contact, dit à sa place : « « Point client », prévu mardi à 9h30, n’a pas de contact : je le déplace à mercredi 9 décembre, 9h, sans prévenir personne. »',
    L[3] === '• « Point client », prévu mardi à 9h30, n’a pas de contact : je le déplace à mercredi 9 décembre, 9h, sans prévenir personne.'
    && /^• « Dentiste, Dr Fontaine », prévu mardi à 12h15 : je propose à Dr Claire Fontaine mercredi 9 décembre, .+ ou .+\.$/.test(L[4] || ''), m.carte);
  verifie('règle 2 : plus de bulle « Sans contact enregistré… » avant la réponse ; la réponse vient juste après la phrase',
    Array.isArray(m.suite) && m.suite.length === 2 && /^user:Je suis malade/.test(m.suite[0]) && !m.suite.some(function (x) { return /Sans contact enregistré|personne à prévenir/.test(x); }), j(m.suite));
  const c = R.copines || {};
  verifie('règle 6 : « Organise un dîner entre copines avec Emma, Léa et Inès » : Léa comprise, en personne (pas de question), le soir (19h ou plus)',
    !c.question && Array.isArray(c.invites) && c.invites.length === 3 && Array.isArray(c.heures) && c.heures.length > 0 && c.heures.every(function (x) { return x >= 19; }), j({ question: c.question, invites: c.invites, heures: c.heures }));
  verifie('copines : « Ok, un dîner entre copines avec Emma, Léa et Inès. Voici trois créneaux libres pour tous tes amis, selon vos préférences et vos disponibilités enregistrées. » (mission 205)', /Ok, un dîner entre copines avec Emma, Léa et Inès\. Voici (un créneau libre|deux créneaux libres|trois créneaux libres) pour tous tes amis, selon vos préférences et vos disponibilités enregistrées\./.test(c.texte || ''), String(c.texte || '').slice(-400));
  verifie('règle 7 : une proposition qui attend « Valider mon agenda » n’a pas de « Voir d’autres exemples » en plus', R.note && R.note.proposition === true && R.note.bouton === '', j(R.note));
  const p = R.phrases || {};
  verifie('confiance : « Ce que j’ai le droit de faire, c’est toi qui le choisis, en trois niveaux : »', /^Ce que j’ai le droit de faire, c’est toi qui le choisis, en trois niveaux\u00a0:\n/.test(p.confiance || ''), p.confiance);
  verifie('anglais : « Ok, je dis à Sophie que tu l’appelles mardi soir. » d’abord', /^Ok, je dis à Sophie que tu l’appelles mardi soir\.\nSophie lit et écrit en anglais\./.test(p.anglais || ''), p.anglais);
  const rp = R.repas || {};
  verifie('examen : un repas repère d’heure (« après le déjeuner », « avant le dîner », « pause déjeuner », « à l heure du déjeuner ») ne décide rien ; « un dîner », « déjeuner avec Paul », « au restaurant » : en personne',
    j(rp.repere) === j(['', '', '', '']) && j(rp.objet) === j(['physique', 'physique', 'physique']), j(rp));
  verifie('examen : « un verre … avant le dîner » ne cherche pas après 19h ; « un dîner entre copines » : 19h, « Dîner entre copines »', rp.avant === null && j(rp.diner) === j([19, 'Dîner entre copines']), j(rp));
  const od = R.ordre || {};
  verifie('examen (règle 2) : pendant « Je leur envoie ? », l’exemple « malade » touché : sa bulle, puis « je laisse tomber la question… » (jamais envoyée au modèle), puis la réponse',
    od.bulle === 0 && od.abandon === 1 && od.modele === false, j(od));
  console.log('-- C. Mission 176 : les huit écarts relevés sur la démonstration publiée --');
  const d1 = R.m176diner || {};
  verifie('176.1 (règles 2, 4) dîner : la bulle du créneau, puis « ✅ C’est noté : … avec Emma, Léa et Inès. Chacun l’a dans son agenda. » en dernier ; le créneau coché ; un seul « Voir dans mon agenda »',
    Array.isArray(d1.suite) && d1.suite.length >= 2 && /^user:/.test(d1.suite[0]) && /^assistant:✅ C’est noté : .+, avec Emma, Léa et Inès\. Chacun l’a dans son agenda\./.test(d1.suite[d1.suite.length - 1]) && !d1.suite.some(function (x) { return /C’est calé/.test(x); })
    && d1.coche && typeof d1.choisi === 'number' && d1.agenda === 1, j(d1));
  const d2 = R.m176piano || {};
  verifie('176.2 (règles 3, 7) piano : après « Valider mon agenda », la carte perd « Valider / Modifier / Recommencer » et dit « ✓ Ajouté à ton agenda »', d2.ajoute && d2.dit === 1 && d2.valider === 0, j(d2));
  const d3 = R.m176messagerie || {};
  verifie('176.3 (règles 1, 7) « Ouvrir la messagerie » : sa bulle ; au retour sur Charly, « 💡 Voir d’autres exemples »', j(d3.bulle) === j(['Ouvrir la messagerie']) && d3.page === 'messages' && d3.bouton === '💡 Voir d’autres exemples', j(d3));
  const d4 = R.m176sophie || {};
  verifie('176.4 (règle 2) Sophie : boutons « Oui, envoie » / « Non » ; puis sa bulle, le message traduit, « C’est envoyé à Sophie Carter. », sa réponse en français, dans cet ordre',
    j(d4.boutons) === j(['Oui, envoie', 'Non']) && d4.bulle === 0 && d4.message > d4.bulle && d4.envoye > d4.message && d4.reponse > d4.envoye, j(d4));
  const p8 = String((R.phrases || {}).confiance || '').split('\n');
  verifie('176.8 (règle 8) « Qu’est-ce que tu as le droit de faire ? » : des phrases courtes (20 mots au plus), à la deuxième personne',
    p8[1] === '1. Je te demande ton accord à chaque étape.' && p8[2] === '2. Je prépare tout. Je te demande ton accord avant d’écrire dans ton agenda ou à tes contacts.' && p8[3] === '3. Je fais tout seul. Tu n’as rien à valider.'
    && p8.join(' ').split(/(?:[.:?!]\s+)/).every(function (s) { return s.trim().split(/\s+/).length <= 20; }) && !/Charly attend ma validation/.test(p8.join(' ')), j(p8));
  verifie('176.4b (examen) « Oui, envoie » ne perd pas un brouillon déjà tapé dans le champ', d4.brouillon === 'brouillon en cours', j(d4.brouillon));
  const e2 = R.m176recommencer || {};
  verifie('176.9 (examen, règles 1 et 7) « ↻ Recommencer » : sa bulle, « D’accord, je recommence : « … » », la demande relancée et une nouvelle carte ; l’ancienne laissée de côté ; un seul « Valider mon agenda »',
    Array.isArray(e2.suite) && e2.suite[0] === 'user:Recommencer' && /^assistant:D’accord, je recommence : « Note un cours de piano avec Clara mercredi à 17h »\./.test(e2.suite[1] || '') && /^user:Note un cours de piano/.test(e2.suite[2] || '')
    && e2.ancienne && e2.valider === 1, j(e2));
  const e3 = R.m176attente || {};
  verifie('176.10 (examen, règle 7) piano non validé puis « Envoie trois créneaux à Julien » : la bulle, « J’ai laissé tomber… », plus aucun « Valider mon agenda », puis « Voir d’autres exemples »',
    Array.isArray(e3.suite) && /^user:Envoie trois créneaux à Julien/.test(e3.suite[0]) && /^assistant:J’ai laissé tomber la proposition précédente/.test(e3.suite[1] || '') && e3.valider === 0 && e3.bouton === '💡 Voir d’autres exemples', j(e3));
  const e4 = String((R.m176bilan || {}).bilan || '');
  verifie('176.11 (chef) bilan du malade : « … je propose à Dr Claire Fontaine mercredi 9 décembre : 11h, 14h ou 16h. » (la date une seule fois), phrases de 20 mots au plus',
    /• « Dentiste, Dr Fontaine » : je propose à Dr Claire Fontaine mercredi 9 décembre : 11h, 14h ou 16h\./.test(e4)
    && e4.replace(/<br\s*\/?>/g, '\n').split(/\n|(?:[.!?;]\s+)/).every(function (s) { return s.trim().split(/\s+/).filter(function (w) { return /[0-9A-Za-zÀ-ÿ]/.test(w); }).length <= 20; }), e4);
  verifie('176.12 (chef) l’invitation en phrases courtes : « TimeCool est un agenda qui parle aux autres agendas. Il simplifie la prise de rendez-vous… »',
    page.indexOf("'TimeCool est un agenda qui parle aux autres agendas. Il simplifie la prise de rendez-vous, et m") > -1);
  const d5 = R.m176stop || {};
  verifie('176.13 (examen, règle 1) « Stopper la démo » : sa bulle, puis la question', d5.avant === 'user:Stopper la démo' && d5.stop === true, j(d5));
  verifie('176.5 (règle 2) Stopper : la question « Tout supprimer / Garder » est la dernière chose à l’écran (plus de « Tu as tout vu » dessous)', d5.autres === '' && /Garder les exemples$/.test(d5.dernier), j(d5));
  const d6 = R.m176garder || {};
  verifie('176.6 (règles 1, 3) Garder : sa bulle, puis « C’est gardé… touche « Supprimer les exemples » en haut. » ; un seul bouton « Supprimer les exemples » (celui du haut)',
    Array.isArray(d6.fin) && d6.fin[0] === 'user:Garder les exemples' && /^assistant:C’est gardé\.[\s\S]*«\s?Supprimer les exemples\s?» en haut\.$/.test(d6.fin[1]) && d6.supprimer === 1, j(d6));
  const d7 = R.m176supprimer || {};
  verifie('176.7 (règles 5, 6) « Supprimer les exemples » puis « Oui » : sa bulle, puis « C’est fait : tous les exemples sont supprimés. … touche « Voir la démonstration » en haut. »',
    Array.isArray(d7.fin) && d7.fin[0] === 'user:Supprimer les exemples' && d7.fin[1] === 'assistant:C’est fait' + NB + ': tous les exemples sont supprimés. Tes vrais contacts et tes vrais rendez-vous n’ont pas bougé. Pour revoir la démonstration, touche «' + NB + 'Voir la démonstration' + NB + '» en haut.'
    && d7.exemples === 0 && d7.haut === 'Voir la démonstration', j(d7));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
