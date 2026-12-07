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
    R.ouverture = await js(DER + " charlyIA.history.length = 0; renderCharlyChat(); document.getElementById('tcDemoEntete173').click();" + ATT(3500)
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
  verifie('copines : « Ok, un dîner entre copines avec Emma, Léa et Inès : voici les soirs où vous êtes tous libres : »', /Ok, un dîner entre copines avec Emma, Léa et Inès : voici les soirs où vous êtes tous libres :/.test(c.texte || ''), String(c.texte || '').slice(-400));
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
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
