// Mission 205 (Charles, 18/12 ; atelier vidéo, scénario « réunion de famille ») : Charly dit ce qu'il fait quand il cherche un
// créneau commun. Avant la recherche (à la place de « Je m’en occupe. ») : « J’ai vu tes préférences pour ta réunion de famille.
// Je regarde maintenant les agendas et les préférences de chaque membre de ta famille, pour trouver le créneau libre qui convient
// à toute ta famille. » Avec les créneaux : « Voici trois créneaux libres pour toute ta famille, selon vos préférences et vos
// disponibilités enregistrées. » Les mots suivent la catégorie (famille, collaborateurs, amis ; mêlés : participants) ; le nombre
// est le vrai ; « J’ai vu tes préférences » seulement avec des plages réglées ; un invité sans TimeCool n'a pas d'agenda lu.
// La question « Par téléphone, en personne ou en visio ? » ne change pas. Démonstration de Valérie, Chrome, sans réseau,
// vendredi 18/12/2026 à 10h. Usage : node verif-charly-dit205.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net'), cp = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 900) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

console.log('-- A. Dans le code --');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);
const corps = (nom) => { const d = page.indexOf('function ' + nom + '('); if (d < 0) return ''; let n = 0; for (let j = page.indexOf('{', d); j < page.length; j++) { if (page[j] === '{') n++; else if (page[j] === '}') { n--; if (n === 0) return page.slice(d, j + 1); } } return ''; };
const textes205 = corps('tcDit205') + corps('tcPhraseCreneaux205');
verifie('les deux phrases existent', textes205.length > 500);
verifie('vocabulaire (règle d or 4) : jamais « tout le monde » ni « bientôt » dans les phrases de la mission 205', !/tout le monde|bientôt/i.test(textes205));
// Mission 206 : Charly tutoie ; « vos » seulement pour tous les participants (« selon vos préférences et vos disponibilités », « selon vos agendas »).
const code205 = textes205.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
verifie('tutoiement dans les phrases de la mission 205 (mission 206) : jamais « votre », « vous voyez » ni « vos » hors du pluriel voulu',
  !/\bvotre\b/.test(code205) && (code205.match(/\bvos\b/g) || []).length === 2 && /selon vos ' \+ \(d\.avecPlages \? 'préférences et vos disponibilités enregistrées\.' : 'agendas\.'\)/.test(code205)
  && /J’ai vu tes préférences pour/.test(code205) && /toute ta famille/.test(code205) && /tous tes collaborateurs/.test(code205) && /tous tes amis/.test(code205), code205.slice(0, 300));

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Lou', lastname: 'Essai', email: 'lou.essai205@exemple-timecool.fr', reference: 'REFESSAI205' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 18, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p205')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p205', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; } catch (e) {}";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
// Une phrase, puis « En personne » si Charly le demande ; les bulles de Charly et la carte des créneaux.
const JOUER = ' const der = function () { return charlyIA.history[charlyIA.history.length - 1] || {}; };'
  + ' const attendre = async function (f, ms) { for (let i = 0; i < ms / 200; i++) { if (f()) return true; await new Promise(function (r) { setTimeout(r, 200); }); } return false; };'
  + ' const texte = function (m) { return String((m && m.content) || "").replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim(); };'
  + ' const jouer = async function (phrase) {'
  + '   if (typeof _tcQuestionnaire !== "undefined" && _tcQuestionnaire) tcQuestionnaireArreter(); charlyIA.history.length = 0; renderCharlyChat();'
  + '   document.getElementById("charlyInput").value = phrase; await charlySendMessage();'
  + '   await attendre(function () { return charlyIA.history.some(function (m) { return m && m._questionType && m._questionType.etat === "choix"; }) || !!(der()._groupe); }, 20000);'
  + '   const q = charlyIA.history.slice().reverse().find(function (m) { return m && m._questionType; });'
  + '   if (q && q._questionType.etat === "choix") await tcRepondreTypeGroupe(q._questionType.id, "physique");'
  + '   await attendre(function () { return !!(der()._groupe && der()._groupe.etat === "choix"); }, 30000);'
  + '   const g = der()._groupe;'
  + '   return { bulles: charlyIA.history.filter(function (m) { return m && m.role === "assistant" && !m._groupe; }).map(texte), question: !!q,'
  + '     n: g ? g.creneaux.length : -1, complets: g ? g.creneaux.filter(function (c) { return !c.manquants.length; }).length : -1,'
  + '     carte: g ? tcRendreGroupe(der()).replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim() : "" };'
  + ' };';
const PHRASES = {
  atelier: 'Charly, organise-moi une réunion de famille au domicile de mes parents, avec Camille, Hugo, Julien et Monique. Tu trouveras leurs coordonnées dans mes contacts.',
  famille: 'Organise une réunion de famille avec Camille, Julien et Monique.',
  travail: 'Organise une réunion avec Philippe, Sarah et Marc.',
  meles: 'Organise une réunion avec Sarah et Emma.'
};

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-205-'));
  const chrome = cp.spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore', env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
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
    R.demo = await js(MONDE + " navigate('assistant');" + ATT(400) + " charlyIA.history.length = 0; renderCharlyChat(); document.getElementById('tcDemoEntete173').click(); (document.getElementById('tcFenetreDemo185Lancer') || { click: function () {} }).click();" + ATT(3500)
      + " return { valerie: !!(_tcDemo && _tcDemo.valerie) };");
    for (const k of Object.keys(PHRASES)) R[k] = await js(JOUER + ' return await jouer(' + JSON.stringify(PHRASES[k]) + ');');
    // Sans plage réglée : pas de « J’ai vu tes préférences », la carte dit « selon vos agendas ».
    R.sansPlages = await js(" localStorage.setItem(TC_DISPO_KEY, '{}'); _dispoData = null;" + JOUER + ' return await jouer(' + JSON.stringify(PHRASES.famille) + ');');
  } catch (e) {
    R.exception = String(e && e.stack || e);
  } finally {
    try { ws && ws.close(); } catch (e) {}
    try { chrome.kill(); } catch (e) {}
    serveur.close();
    setTimeout(() => { try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {} }, 800);
  }
  const j = JSON.stringify;
  const NOMBRES = ['', 'un', 'deux', 'trois'];
  const tout = (x) => (x && x.bulles ? x.bulles.join(' | ') : '') + ' | ' + (x ? x.carte : '');
  verifie('la démonstration de Valérie est lancée', R.demo && R.demo.valerie === true, j(R.demo || R.exception));
  console.log('-- B. La phrase de l atelier (Hugo n a pas TimeCool) --');
  const a = R.atelier || {};
  verifie('la question « Par téléphone, en personne ou en visio ? » ne change pas', a.question === true && a.bulles.indexOf('Par téléphone, en personne ou en visio ?') > -1, j(a.bulles));
  verifie('mission 206 : la première réponse est « Ok, je m’en occupe tout de suite. Tu peux bosser tranquille ! », puis l invitation de Hugo (sans « Je m’en occupe. »)', a.bulles[0] === 'Ok, je m’en occupe tout de suite. Tu peux bosser tranquille !' && a.bulles[1] === 'Hugo n’a pas encore TimeCool. Je lui prépare une invitation par SMS ou par e-mail.' && a.bulles.indexOf('Hugo n’a pas encore TimeCool. Je lui prépare une invitation par SMS ou par e-mail.') > -1, j(a.bulles));
  verifie('avant la recherche : les préférences vues, puis les agendas lus de ceux qui ont TimeCool (Hugo n est pas compté)',
    a.bulles.some((b) => /^J’ai vu tes préférences pour ta réunion de famille\. Je regarde maintenant les agendas et les préférences de (Camille|Julien|Monique), (Camille|Julien|Monique) et (Camille|Julien|Monique), pour trouver le créneau libre qui vous convient\.$/.test(b)), j(a.bulles));
  verifie('la phrase vient après la question et avant la carte (règle d or 2)', a.bulles.findIndex((b) => /^J’ai vu tes préférences/.test(b)) > a.bulles.indexOf('Par téléphone, en personne ou en visio ?'), j(a.bulles));
  verifie('avec les créneaux : le vrai nombre, « pour vous tous » (Hugo n est pas lu), selon les préférences',
    a.n === 3 && a.complets === 3 && /Voici trois créneaux libres pour vous tous, selon vos préférences et vos disponibilités enregistrées\./.test(a.carte), j(a));
  console.log('-- C. Famille, collaborateurs, mêlés, sans plage --');
  const f = R.famille || {};
  verifie('famille : « J’ai vu tes préférences pour ta réunion de famille. Je regarde maintenant les agendas et les préférences de chaque membre de ta famille, pour trouver le créneau libre qui convient à toute ta famille. »',
    f.bulles && f.bulles.indexOf('J’ai vu tes préférences pour ta réunion de famille. Je regarde maintenant les agendas et les préférences de chaque membre de ta famille, pour trouver le créneau libre qui convient à toute ta famille.') > -1, j(f.bulles));
  verifie('famille : « Voici trois créneaux libres pour toute ta famille, selon vos préférences et vos disponibilités enregistrées. » (le nombre est le vrai)',
    f.complets === f.n && f.n > 0 && f.carte.indexOf('Voici ' + (NOMBRES[f.n] || f.n) + ' créneau' + (f.n > 1 ? 'x libres' : ' libre') + ' pour toute ta famille, selon vos préférences et vos disponibilités enregistrées.') > -1, j(f));
  const t = R.travail || {};
  verifie('collaborateurs : « J’ai vu tes préférences pour ta réunion. … de chacun de tes collaborateurs … à tous tes collaborateurs. »',
    t.bulles && t.bulles.indexOf('J’ai vu tes préférences pour ta réunion. Je regarde maintenant les agendas et les préférences de chacun de tes collaborateurs, pour trouver le créneau libre qui convient à tous tes collaborateurs.') > -1, j(t.bulles));
  verifie('collaborateurs : « … pour tous tes collaborateurs, selon vos préférences … »', t.complets === t.n && t.n > 0 && t.carte.indexOf('pour tous tes collaborateurs, selon vos préférences et vos disponibilités enregistrées.') > -1, j(t));
  const m = R.meles || {};
  verifie('catégories mêlées : formule neutre (« chaque participant », « tous les participants »)',
    m.bulles && m.bulles.some((b) => /de chaque participant, pour trouver le créneau libre qui convient à tous les participants\.$/.test(b)) && (m.complets !== m.n || m.carte.indexOf('pour tous les participants, selon vos') > -1), j(m));
  const s = R.sansPlages || {};
  verifie('sans plage réglée : pas de « J’ai vu tes préférences » (règle d or 6)', s.bulles && s.bulles.indexOf('Je regarde maintenant les agendas et les préférences de chaque membre de ta famille, pour trouver le créneau libre qui convient à toute ta famille.') > -1 && !/J’ai vu tes préférences/.test(tout(s)), j(s.bulles));
  verifie('sans plage réglée : « …pour toute ta famille, selon vos agendas. »', s.complets !== s.n || /pour toute ta famille, selon vos agendas\./.test(s.carte), j(s));
  ['atelier', 'famille', 'travail', 'meles', 'sansPlages'].forEach((k) => verifie(k + ' : jamais « tout le monde », un seul « Je regarde maintenant », un seul « je m’en occupe » (mission 206, en première réponse)', !/tout le monde/i.test(tout(R[k])) && (tout(R[k]).match(/je m’en occupe/gi) || []).length === 1 && R[k].bulles[0] === 'Ok, je m’en occupe tout de suite. Tu peux bosser tranquille !' && (tout(R[k]).match(/Je regarde maintenant/g) || []).length === 1, tout(R[k])));
  console.log('');
  console.log('Bilan : ' + ok + ' OK, ' + ko + ' KO');
  process.exit(ko ? 1 : 0);
})();
