// Mission 183 (chef, 08/12 ; vidéo des investisseurs) : « Tu peux me prendre un rendez-vous chez mon dentiste, le Dr … ? » quand
// le professionnel est dans « Mes Professionnels » (tc_mes_pros182) : « Oui bien sûr, je m'en occupe tout de suite. », les enveloppes
// (5 s), « Demande effectuée dans l'agenda du Dr … », 3 s, les enveloppes reviennent, « L'agenda du Dr … te demande : pour
// quel type de consultation ? » (boutons = les types, ou la réponse tapée), « Ok, super. Maintenant je synchronise… » (5 s), « Voici
// trois créneaux libres. Lequel préfères-tu ? » (boutons, ou « le deuxième », « jeudi 11h »), « Parfait. Rendez-vous créé et
// confirmé… » et un seul bouton, « Voir dans mon agenda » (pas d'« Annuler »). Les créneaux sont vraiment libres (agenda chargé,
// exemples, journées entières, plusieurs jours, « Mon temps libre ») ; la batterie de dates (fériés, week-ends, changement d'heure).
// « non », « laisse tomber », une autre phrase : l'écran reste propre. « dentiste demain 15h » ne change pas.
// Mardi 8 décembre 2026, 10h ; sans réseau ; le modèle est compté. Professionnel d'essai (aucune personne réelle).
// Usage : node verif-pro-charly183.js <index.html>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net');
const { spawn } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 900) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const j = (x) => JSON.stringify(x === undefined ? null : x);

console.log('-- A. Dans le code --');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);
{ const NOM = ['Oph', 'élie Had', 'dad'].join(''); const ici = fs.readFileSync(__filename, 'utf8');
  verifie('aucun nom réel de professionnel dans la page ni dans cette vérification (noms d’essai seulement)', page.indexOf(NOM) < 0 && page.indexOf(NOM.normalize('NFD')) < 0 && ici.indexOf(NOM) < 0); }
verifie('les durées voulues pour la vidéo : 5 s, 3 s (puis le retour), 5 s', /const TC_DUREES183 = \{ envoi: 5000, pause: 3000, retour: 3000, synchro: 5000 \};/.test(page));

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Lucas', lastname: 'Essai', email: 'lucas.pro183@exemple-timecool.fr', reference: 'REFESSAI183' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p183')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p183', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " charlyIA.config.enabled = true; tcCharlyPret = function () { return true; }; window.__modele = 0;"
  + " tcRelais = async function () { window.__modele++; throw new Error('modele'); }; callOpenAI = async function () { window.__modele++; throw new Error('modele'); };"
  + " navigate('assistant');"
  // Les outils de la vérification : l'état de l'écran, une phrase envoyée, un bouton touché.
  + " window.__etat = function () { var corps = document.getElementById('charlyChatBody'); var h = charlyIA.history;"
  + "   var txt = function (sel) { return [].slice.call(corps.querySelectorAll(sel)).map(function (b) { return b.textContent.replace(/\\s+/g, ' ').trim(); }); };"
  + "   return { msgs: h.slice(window.__depuis || 0).map(function (m) { return (m.role === 'user' ? 'L: ' : 'C: ') + String(m.content || '').replace(/\\u00a0/g, ' '); }), insec: h.filter(function (m) { return m._m183 && /\\u00a0\\?$/.test(String(m.content || '')) && /^L’agenda |^Voici/.test(String(m.content || '')); }).length, insecDr: h.some(function (m) { return /du Dr\\u00a0Claire Essai\\.$/.test(String(m.content || '')); }),"
  + "     types: txt('.tc-type183'), creneaux: txt('.tc-creneau183'), voir: txt('.tc-voir-agenda'), valider: txt('.tc-valider183'),"
  + "     feuilles: corps.querySelectorAll('.tc-cond183').length, feuille: (function () { var l = corps.querySelectorAll('.tc-cond183'); return l.length ? l[l.length - 1].innerText.replace(/\\s+/g, ' ').trim() : ''; })(),"
  + "     tampon: (function () { var l = corps.querySelectorAll('.tc-tampon183'); return l.length ? l[l.length - 1].textContent : ''; })(),"
  + "     annuler: txt('button').filter(function (t) { return /annuler/i.test(t); }), boutons: txt('button'),"
  + "     env: !!document.querySelector('#charlyAttente .tc-env183:not(.retour)'), envR: !!document.querySelector('#charlyAttente .tc-env183.retour'),"
  + "     sync: !!document.querySelector('#charlyAttente .tc-sync183'), attente: !!document.getElementById('charlyAttente'), charge: !!charlyIA.isLoading,"
  + "     etape: _tcRdv183 ? _tcRdv183.etape : null, type: _tcRdv183 ? _tcRdv183.type : null, modele: window.__modele,"
  + "     evts: events.filter(function (e) { return e.mode === 'user'; }).map(function (e) { return { t: e.title, d: e.date, h: e.startH * 60 + (e.startM || 0), f: e.endH * 60 + (e.endM || 0), cat: e.cat, lieu: e.lieu || '', id: e.id }; }) }; };"
  + " window.__dire = async function (p) { document.getElementById('charlyInput').value = p; try { await charlySendMessage(); } catch (e) {} };"
  + " window.__toucher = function (sel, texte) { var b = [].slice.call(document.querySelectorAll('#charlyChatBody ' + sel)).filter(function (x) { return !texte || x.textContent.indexOf(texte) > -1; })[0]; if (!b) return false; b.click(); return true; };";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
const PRO = { civilite: 'Dr', nom: 'Claire Essai', metier: 'Chirurgien-dentiste', cabinet: 'Cabinet dentaire Essai', adresse: '10 rue de l’Essai, 75015 Paris',
  types: ['Consultation dentaire', 'Consultation d’esthétique dentaire', 'Détartrage'] };
const COND = { ponctualite: '4,8', acces: ['Rez-de-chaussée', 'Accès handicapé'], telephone: '01 23 45 67 89', paiements: ['Chèques', 'Espèces', 'Carte bancaire'],
  tarif: 'Conventionné', tarifDetail: 'Tiers payant pour la Sécurité sociale et la mutuelle.',
  aApporter: ['Votre carte Vitale à jour.', 'Si besoin, votre carte de mutuelle ou votre attestation de droits à jour.'],
  engagement: 'Si elle a plus de 5 minutes de retard, elle vous préviendra au travers de la messagerie sécurisée TimeCool, avec l’espoir de vous faire attendre le moins longtemps possible dans la salle d’attente.',
  annulation: 'Si vous annulez moins de 24 heures avant le rendez-vous, le Dr Claire Essai ne vous proposera plus de nouveau rendez-vous.' };
const PRO_COND = Object.assign({}, PRO, { conditions: COND });
const AUTRE = { civilite: '', nom: 'Inès Exemple', metier: 'Ostéopathe', cabinet: '', adresse: '', types: [] };
const PHRASE = 'Tu peux me prendre un rendez-vous chez mon dentiste, le Dr Claire Essai ?';
// Remet tout à zéro : l'agenda, les professionnels, les disponibilités (_dispoData), les durées.
const RESET = (evs, pros, dispo, rapide) => " if (_tcRdv183) tcArreter183(); tcDefinirStatutCharly(TC_STATUT_REPOS, false);"
  + " events.length = 0; " + j(evs || []) + ".forEach(function (e) { events.push(Object.assign({ mode: 'user', cat: 'perso', calendarId: 'cal_default' }, e)); }); try { saveEventsToStorage(); } catch (e) {}"
  + " localStorage.setItem('tc_mes_pros182', " + j(JSON.stringify(pros === undefined ? [PRO, AUTRE] : pros)) + ");"
  + " _dispoData = " + j(dispo || {}) + ";"
  + (rapide ? " TC_DUREES183.envoi = 60; TC_DUREES183.pause = 60; TC_DUREES183.retour = 60; TC_DUREES183.synchro = 60;" : " TC_DUREES183.envoi = 5000; TC_DUREES183.pause = 3000; TC_DUREES183.retour = 3000; TC_DUREES183.synchro = 5000;")
  + " charlyIA.history = []; window.__depuis = 0; renderCharlyChat(); return 1;";
const DIRE = (p, ms) => " await window.__dire(" + j(p) + ");" + ATT(ms === undefined ? 600 : ms) + " return window.__etat();";
const TOUCHER = (sel, t, ms) => " var ok = window.__toucher(" + j(sel) + ", " + j(t) + ");" + ATT(ms === undefined ? 600 : ms) + " var e = window.__etat(); e.touche = ok; return e;";
const ETAT = (ms) => ATT(ms || 0) + " return window.__etat();";
const CRENEAUX = (y, mo, d, h, mi, evs) => " var r = tcCreneauxPro183(new Date(" + [y, mo - 1, d, h, mi || 0].join(', ') + "), " + j((evs || []).map((e) => Object.assign({ mode: 'user' }, e))) + "); return r;";

// Les jours fériés (calculés ici, sans la page) et les mots du jour.
const FERIES = new Set(['2026-01-01', '2026-04-06', '2026-05-01', '2026-05-08', '2026-05-14', '2026-05-25', '2026-07-14', '2026-08-15', '2026-11-01', '2026-11-11', '2026-12-25',
  '2027-01-01', '2027-03-29', '2027-05-01', '2027-05-06', '2027-05-08', '2027-05-17', '2027-07-14', '2027-08-15', '2027-11-01', '2027-11-11', '2027-12-25']);
const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const jourDe = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const labelAttendu = (iso, debut) => { const [, m, d] = iso.split('-').map(Number); return JOURS[jourDe(iso)] + ' ' + d + ' ' + MOIS[m - 1] + ' à ' + Math.floor(debut / 60) + 'h' + (debut % 60 ? String(debut % 60).padStart(2, '0') : ''); };
// La feuille, dans l'ordre du modèle de Charles (avant / après « Ok, je valide »).
const FEUILLE = (quand, confirme) => ['TIMECOOL', 'Votre agenda intelligent', confirme ? 'Rendez-vous confirmé' : 'À valider', 'Conditions particulières du Dr Claire Essai',
  'Rendez-vous du ' + quand, 'Voici tout ce qu’il faut savoir avant de venir.', 'Le professionnel', 'Dr Claire Essai', 'Chirurgien-dentiste', 'Détartrage', '★ 4,8/5', 'Ponctualité',
  'Le patient', 'Lucas Essai', 'Rendez-vous pris avec Charly IA'].concat(confirme ? ['Noté dans votre agenda TimeCool'] : [], ['Se rendre au cabinet', 'Cabinet dentaire Essai',
  '10 rue de l’Essai, 75015 Paris', 'Rez-de-chaussée', 'Accès handicapé', 'Téléphone du cabinet : 01 23 45 67 89', 'Moyens de paiement', 'Chèques', 'Espèces', 'Carte bancaire',
  'Tarifs et remboursement', 'Conventionné', 'Tiers payant pour la Sécurité sociale et la mutuelle.', 'À apporter le jour du rendez-vous', 'Votre carte Vitale à jour.',
  'Si besoin, votre carte de mutuelle ou votre attestation de droits à jour.', 'L’engagement du Dr Claire Essai', COND.engagement, 'Attention : annulation', COND.annulation,
  'Récapitulatif préparé par Charly IA, l’assistant de TimeCool', 'timecool.fr']);
// innerText met les titres h4 en majuscules (text-transform) : on compare sans la casse, chaque morceau après le précédent.
const tcDansLOrdre = (texte, morceaux) => { const t = String(texte || '').toLowerCase().replace(/\u00a0/g, ' '); let i = 0;
  for (const m of morceaux) { const k = t.indexOf(m.toLowerCase(), i); if (k < 0) { console.log('    (manque : « ' + m + ' »)'); return false; } i = k + m.length; } return true; };
let CHARGE = [];   // l'agenda chargé (section D)
const TYPES_DITS = [['détartrage', 'Détartrage'], ['Un détartrage s’il te plaît', 'Détartrage'], ['le troisième', 'Détartrage'], ['esthétique dentaire', 'Consultation d’esthétique dentaire'],
  ['Consultation dentaire stp', 'Consultation dentaire'], ['la première', 'Consultation dentaire']];
const CRENEAUX_DITS = [['le premier', 'Mardi 8 décembre à 10h30'], ['Je prends le dernier', 'Jeudi 10 décembre à 17h'], ['va pour le deuxième stp', 'Mercredi 9 décembre à 14h30'],
  ['mercredi', 'Mercredi 9 décembre à 14h30'], ['celui de 17h', 'Jeudi 10 décembre à 17h'], ['Je préfère celui du mercredi 9 à 14h30', 'Mercredi 9 décembre à 14h30'],
  ['mardi 10h et demie', 'Mardi 8 décembre à 10h30'], ['Le 10 décembre', 'Jeudi 10 décembre à 17h'], ['le 2', 'Mercredi 9 décembre à 14h30'], ['jeudi après-midi', 'Jeudi 10 décembre à 17h'],
  ['je prends demain', 'Mercredi 9 décembre à 14h30'], ['demain', 'Mercredi 9 décembre à 14h30'], ['aujourd’hui', 'Mardi 8 décembre à 10h30'], ['après-demain', 'Jeudi 10 décembre à 17h'],
  ['deux', 'Mercredi 9 décembre à 14h30'], ['le deux', 'Mercredi 9 décembre à 14h30'], ['trois', 'Jeudi 10 décembre à 17h'], ['demain après-midi', 'Mercredi 9 décembre à 14h30']];
const DEBUTS = [600, 630, 660, 690, 720, 840, 870, 900, 930, 960, 990, 1020, 1050, 1080];
// Un créneau [debut, debut + 60) chevauche-t-il un rendez-vous (calcul indépendant de la page) ?
const chevauche = (c, evs) => evs.some((e) => {
  const fin = e.fin || e.date;
  if (!(e.date <= c.date && c.date <= fin)) return false;
  if (e.allDay) return true;
  const a = e.date === c.date ? e.startH * 60 + (e.startM || 0) : 0, b = fin === c.date ? e.endH * 60 + (e.endM || 0) : 1440;
  return a < c.debut + 60 && b > c.debut;
});
const minutesDe = (iso, mn) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / 60000 + mn; };
// La batterie de dates : chaque créneau est un jour ouvré, pas férié, après maintenant, dans les 7 jours, aux heures du cabinet,
// trois jours différents, et son libellé dit le bon jour, la bonne date, la bonne heure.
const batterie = (nom, maintenant, res, attendus, evs) => {
  const [y, mo, d, h, mi] = maintenant;
  const now = minutesDe([y, String(mo).padStart(2, '0'), String(d).padStart(2, '0')].join('-'), h * 60 + (mi || 0));
  const fautes = [];
  if (!Array.isArray(res)) { verifie(nom, false, j(res)); return; }
  if (attendus !== undefined && res.length !== attendus) fautes.push(res.length + ' créneaux au lieu de ' + attendus);
  if (new Set(res.map((c) => c.date)).size !== res.length) fautes.push('deux créneaux le même jour');
  res.forEach((c) => {
    const js2 = jourDe(c.date), t = minutesDe(c.date, c.debut);
    if (js2 === 0 || js2 === 6) fautes.push(c.date + ' : week-end');
    if (FERIES.has(c.date)) fautes.push(c.date + ' : férié');
    if (t <= now) fautes.push(c.label + ' : passé');
    if (t > now + 7 * 24 * 60 + 60) fautes.push(c.label + ' : au-delà de 7 jours');
    if (DEBUTS.indexOf(c.debut) < 0) fautes.push(c.label + ' : hors des heures du cabinet');
    if (c.label !== labelAttendu(c.date, c.debut)) fautes.push(c.label + ' ≠ ' + labelAttendu(c.date, c.debut));
    if (evs && chevauche(c, evs)) fautes.push(c.label + ' : chevauche un rendez-vous');
  });
  verifie(nom + ' : ' + res.map((c) => c.label).join(' / '), !fautes.length, fautes.join(' ; ') + ' — ' + j(res));
};

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-183-'));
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
      if (d.result && d.result.exceptionDetails) return { erreur: JSON.stringify(d.result.exceptionDetails).slice(0, 600) }; return d.result && d.result.result ? d.result.result.value : null; };
    // TC_CAPTURES=<dossier> : les écrans du parcours de la vidéo, en images (pour la relecture).
    const capture = async (nom) => { if (!process.env.TC_CAPTURES) return; const d = await cdp('Page.captureScreenshot', { format: 'png' }); if (d.result && d.result.data) fs.writeFileSync(path.join(process.env.TC_CAPTURES, nom + '.png'), Buffer.from(d.result.data, 'base64')); };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Paris' });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: PREPARER });
    await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/' }); await pause(2500);
    R.monde = await js(MONDE + ATT(300) + ' return typeof tcDemarrer183;');

    // 1. Le parcours de la vidéo, aux vraies durées, tout aux boutons. Un rendez-vous d'exemple mercredi 10h (jamais proposé).
    const EX = [{ id: 'ex1', title: 'Réunion d’équipe', date: '2026-12-09', startH: 10, startM: 0, endH: 11, endM: 0, exemple: true }];
    await js(RESET(EX, [PRO_COND, AUTRE], {}, false));
    R.v0 = await js(DIRE(PHRASE, 1000)); await capture("1-enveloppes");            // t ≈ 1 s : les enveloppes partent
    R.v1 = await js(ETAT(3500));                    // t ≈ 4,5 s : toujours les enveloppes, pas encore « Demande effectuée »
    R.v2 = await js(ETAT(1300)); await capture("2-demande-effectuee");                    // t ≈ 5,8 s : « Demande effectuée… », plus d'attente (les 3 s)
    R.v3 = await js(ETAT(3000)); await capture("3-retour");                    // t ≈ 8,8 s : les enveloppes reviennent
    R.v4 = await js(ETAT(3200)); await capture("4-type");                    // t ≈ 12 s : la question et ses boutons
    R.v5 = await js(TOUCHER('.tc-type183', 'Détartrage', 1000)); await capture("5-synchro");   // la synchronisation (5 s)
    R.v6 = await js(ETAT(4800)); await capture("6-creneaux");                    // les trois créneaux
    R.v6b = R.v6 && R.v6.creneaux ? R.v6.creneaux.slice() : [];
    R.v7s = await js(TOUCHER('.tc-creneau183', (R.v6b[0] || '').replace(/^📅 /, ''), 600)); await capture("7-conditions-bas");
    await js("document.querySelector('.tc-cond183').scrollIntoView(); return 1;"); await pause(200); await capture("7-conditions-haut");
    await js("document.querySelector('.tc-cond183 .tc-plein183').scrollIntoView(); return 1;"); await pause(200); await capture("7-conditions-milieu");
    R.v7 = await js(TOUCHER('.tc-valider183', 'Ok, je valide', 600)); await capture("8-cree");
    R.v8 = await js(" var ok = window.__toucher('.tc-voir-agenda');" + ATT(800) + " return { ok: ok, page: currentPage, vue: tcISO(viewDate) };");

    // 2. Tout au clavier (ou à la voix, qui écrit dans la même case) : « Détartrage », puis « le deuxième ».
    await js(RESET([], undefined, {}, true));
    R.c1 = await js(DIRE('Prends-moi un rdv chez mon dentiste', 600));
    R.c2 = await js(DIRE('Détartrage', 600));
    R.c2b = R.c2 && R.c2.creneaux ? R.c2.creneaux.slice() : [];
    R.c3 = await js(DIRE('le deuxième', 600));
    // « Je préfère celui du mercredi 9 à 10h » : le jour, la date et l'heure du premier, dits.
    await js(RESET([], undefined, {}, true));
    await js(DIRE(PHRASE, 500)); const e1 = await js(DIRE('un détartrage stp', 600));
    const c0 = ((e1 && e1.creneaux) || [])[0] || '';
    const mC = c0.replace(/^📅 /, '').match(/^(\S+) (\d+) \S+ à (\S+)$/) || [];
    R.dit1 = { phrase: 'Je préfère celui du ' + (mC[1] || '').toLowerCase() + ' ' + mC[2] + ' à ' + mC[3], creneau: c0 };
    R.d1 = await js(DIRE(R.dit1.phrase, 600));
    // « jeudi 11h » : le jour et l'heure du troisième.
    await js(RESET([], undefined, {}, true));
    await js(DIRE(PHRASE, 500)); const e2 = await js(DIRE('Consultation dentaire', 600));
    const c2 = ((e2 && e2.creneaux) || [])[2] || '';
    const mD = c2.replace(/^📅 /, '').match(/^(\S+) \d+ \S+ à (\S+)$/) || [];
    R.dit2 = { phrase: (mD[1] || '').toLowerCase() + ' ' + mD[2], creneau: c2 };
    R.d2 = await js(DIRE(R.dit2.phrase, 600));
    // « esthétique » seul ; « consultation » (deux possibles) : « Lequel : … ? » et ses deux boutons.
    await js(RESET([], undefined, {}, true));
    await js(DIRE(PHRASE, 500)); R.t1 = await js(DIRE('esthétique', 600));
    await js(RESET([], undefined, {}, true));
    await js(DIRE(PHRASE, 500)); R.t2 = await js(DIRE('une consultation', 600));
    R.t3 = await js(TOUCHER('.tc-type183', 'esthétique', 600));
    // Un créneau qui n'est pas dans la liste : Charly le dit, les boutons passent sous la nouvelle question.
    R.t4 = await js(DIRE('samedi 18h', 600));
    R.t5 = await js(DIRE('3', 600));
    // D'autres façons de dire le type, puis le créneau (agenda vide : Mardi 8 à 10h30, Mercredi 9 à 14h30, Jeudi 10 à 17h).
    R.typesDits = [];
    for (const [dit, attendu] of TYPES_DITS) { await js(RESET([], undefined, {}, true)); await js(DIRE(PHRASE, 500)); R.typesDits.push([dit, attendu, await js(DIRE(dit, 300))]); }
    R.creneauxDits = [];
    for (const [dit, attendu] of CRENEAUX_DITS) {
      await js(RESET([], undefined, {}, true)); await js(DIRE(PHRASE, 500)); await js(DIRE('Détartrage', 600));
      R.creneauxDits.push([dit, attendu, await js(DIRE(dit, 500))]);
    }

    // 3. Un agenda chargé : aucun créneau proposé ni créé ne chevauche un rendez-vous (exemples, journée entière, plusieurs jours,
    //    « Mon temps libre »).
    CHARGE = [
      { id: 'a1', title: 'Travail', date: '2026-12-08', startH: 9, startM: 0, endH: 16, endM: 10 },
      { id: 'a2', title: 'Séminaire', date: '2026-12-09', allDay: true },
      { id: 'a3', title: 'Client', date: '2026-12-10', startH: 10, startM: 0, endH: 11, endM: 30 },
      { id: 'a4', title: 'Déjeuner', date: '2026-12-10', startH: 12, startM: 30, endH: 14, endM: 45, exemple: true },
      { id: 'a5', title: 'Réunion', date: '2026-12-10', startH: 15, startM: 0, endH: 16, endM: 0 },
      { id: 'a6', title: 'Point', date: '2026-12-10', startH: 16, startM: 30, endH: 19, endM: 0 },
      { id: 'a7', title: 'Voyage', date: '2026-12-11', dateFin: '2026-12-14', startH: 8, startM: 0, endH: 11, endM: 20 },
      { id: 'a8', title: 'Yoga', date: '2026-12-14', startH: 17, startM: 0, endH: 18, endM: 0 },
      { id: 'a9', title: 'Formation', date: '2026-12-15', startH: 10, startM: 0, endH: 12, endM: 0 }
    ];
    const LIBRE = { personnel: [{ jours: [1], debut: '12:00', fin: '14:00' }] };   // « Mon temps libre » le lundi midi
    await js(RESET(CHARGE, undefined, LIBRE, true));
    R.ch1 = await js(DIRE(PHRASE, 500)); R.ch2 = await js(DIRE('Détartrage', 600));
    R.chList = await js(" return _tcRdv183 ? _tcRdv183.creneaux : null;");
    R.ch3 = await js(DIRE('le troisième', 600));
    // Le même calcul, l'agenda plein jusqu'au bout : aucun créneau, Charly le dit, rien n'est créé.
    const PLEIN = []; for (let k = 8; k <= 16; k++) PLEIN.push({ id: 'p' + k, title: 'Plein', date: '2026-12-' + String(k).padStart(2, '0'), startH: 8, startM: 0, endH: 20, endM: 0 });
    await js(RESET(PLEIN, undefined, {}, true));
    await js(DIRE(PHRASE, 500)); R.plein = await js(DIRE('Détartrage', 600));
    // Les préférences du compte (plages ouvertes mardi et jeudi 14h-16h) : d'abord dedans.
    await js(RESET([], undefined, { travail: [{ jours: [2, 4], debut: '14:00', fin: '16:00' }] }, true));
    await js(DIRE(PHRASE, 500)); R.pref = await js(DIRE('Détartrage', 600));
    // Le créneau pris entre-temps (un rendez-vous ajouté pendant que les boutons attendent) : jamais créé par-dessus.
    await js(RESET([], undefined, {}, true));
    await js(DIRE(PHRASE, 500)); const pr = await js(DIRE('Détartrage', 600));
    R.prisAvant = pr;
    R.pris = await js(" var c = _tcRdv183.creneaux[0]; events.push({ id: 'intrus', title: 'Intrus', date: c.date, startH: Math.floor(c.debut / 60), startM: c.debut % 60, endH: Math.floor(c.debut / 60) + 1, endM: c.debut % 60, mode: 'user' });"
      + " window.__toucher('.tc-creneau183', c.label);" + ATT(600) + " return window.__etat();");

    // 4. La batterie de dates (le calcul seul, à différents moments).
    const MOMENTS = [[2026, 12, 8, 10, 0], [2026, 12, 11, 18, 30], [2026, 12, 12, 9, 0], [2026, 12, 13, 20, 0], [2026, 12, 21, 10, 0], [2026, 12, 24, 9, 0], [2026, 12, 28, 10, 0],
      [2026, 12, 31, 12, 0], [2026, 3, 27, 18, 0], [2026, 4, 30, 9, 0], [2026, 5, 12, 11, 0], [2026, 7, 13, 17, 30], [2026, 10, 23, 10, 0], [2026, 11, 10, 13, 0], [2026, 2, 27, 10, 0]];
    R.batt = [];
    for (const mmt of MOMENTS) R.batt.push([mmt, await js(CRENEAUX(...mmt))]);
    R.battCharge = await js(CRENEAUX(2026, 12, 8, 10, 0, CHARGE.concat([{ id: 'x', date: '2026-12-15', startH: 13, startM: 0, endH: 19, endM: 0 }])));

    // 5. Les sorties : l'écran reste propre.
    await js(RESET([], undefined, {}, false));
    await js(DIRE(PHRASE, 1500));
    R.s1 = await js(DIRE('laisse tomber', 300));
    R.s1b = await js(ETAT(12000));                  // plus rien ne vient après
    await js(RESET([], undefined, {}, true));
    await js(DIRE(PHRASE, 500)); R.s2 = await js(DIRE('non', 600));
    await js(RESET([], undefined, {}, true));
    await js(DIRE(PHRASE, 500)); await js(DIRE('Détartrage', 600));
    R.s3 = await js(DIRE('Ajoute piscine vendredi à 18h', 900));

    // 7. La feuille au clavier ou à la voix : « ok je valide », « je valide », « ok », « oui » ; « non » ; une autre phrase.
    R.valides = [];
    for (const dit of ['ok je valide', 'Je valide', 'ok', 'oui', 'Ok, je valide.', 'j’accepte']) {
      await js(RESET([], [PRO_COND], {}, true)); await js(DIRE(PHRASE, 500)); await js(DIRE('Détartrage', 600)); await js(DIRE('le premier', 500));
      R.valides.push([dit, await js(DIRE(dit, 500))]);
    }
    await js(RESET([], [PRO_COND], {}, true)); await js(DIRE(PHRASE, 500)); await js(DIRE('Détartrage', 600)); await js(DIRE('le premier', 500));
    R.refus = await js(DIRE('non', 600));
    await js(RESET([], [PRO_COND], {}, true)); await js(DIRE(PHRASE, 500)); await js(DIRE('Détartrage', 600)); await js(DIRE('le premier', 500));
    R.autre = await js(DIRE('Ajoute piscine vendredi à 18h', 900));
    await js(RESET([], [PRO_COND], {}, true)); await js(DIRE(PHRASE, 500)); await js(DIRE('Détartrage', 600)); await js(DIRE('le premier', 500));
    R.autre2 = await js(DIRE('Qu’est-ce que j’ai demain ?', 1200));
    R.feuilleDite = [];
    for (const dit of ['je prends demain', 'deux']) { await js(RESET([], [PRO_COND], {}, true)); await js(DIRE(PHRASE, 500)); await js(DIRE('détartrage', 600)); R.feuilleDite.push([dit, await js(DIRE(dit, 500))]); }
    // Une fiche sans conditions : pas de feuille, le rendez-vous au choix du créneau (aussi tout C).
    await js(RESET([], [PRO], {}, true)); await js(DIRE(PHRASE, 500)); await js(DIRE('Détartrage', 600));
    R.sansCond = await js(DIRE('le premier', 500));
    // 6. Ce qui ne change pas : « dentiste demain 15h », une phrase sans professionnel de la liste, une liste vide.
    await js(RESET([], undefined, {}, true));
    R.n1 = await js(DIRE('Rendez-vous chez le dentiste demain 15h', 900));
    await js(RESET([], undefined, {}, true));
    R.n2 = await js(DIRE('Prends-moi un rendez-vous chez mon coiffeur', 900));
    await js(RESET([], [], {}, true));
    R.n3 = await js(DIRE(PHRASE, 900));
    await js(RESET([], undefined, {}, true));
    R.n4 = await js(DIRE('Quand est mon rendez-vous chez mon dentiste ?', 900));
    // L'ostéopathe (sans type) : directement la synchronisation ; « au » / « de » sans « Dr ».
    await js(RESET([], undefined, {}, true));
    R.o1 = await js(DIRE('Je voudrais un rendez-vous avec Inès Exemple', 700));
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  console.log('-- B. Le parcours de la vidéo, aux vraies durées, aux boutons (mardi 8 décembre 2026, 10h) --');
  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  verifie('le parcours existe dans la page', R.monde === 'function', j(R.monde));
  const D = (x) => (x && x.msgs) || [];
  const v0 = R.v0 || {};
  verifie('« ' + PHRASE + ' » : « Oui bien sûr, je m’en occupe tout de suite. », et les enveloppes partent (gauche → droite)',
    j(D(v0)) === j(['L: ' + PHRASE, 'C: Oui bien sûr, je m’en occupe tout de suite.']) && v0.env && !v0.envR, j(v0));
  verifie('… à 4,5 s, toujours les enveloppes, pas encore « Demande effectuée »', (R.v1 || {}).env && D(R.v1).length === 2, j(R.v1));
  verifie('… à 5,8 s : « Demande effectuée dans l’agenda du Dr Claire Essai. », plus d’enveloppes (les 3 s)',
    D(R.v2)[2] === 'C: Demande effectuée dans l’agenda du Dr Claire Essai.' && D(R.v2).length === 3 && !(R.v2 || {}).attente, j(R.v2));
  verifie('… à 8,8 s : les enveloppes reviennent (droite → gauche)', (R.v3 || {}).envR && !(R.v3 || {}).env && D(R.v3).length === 3, j(R.v3));
  const v4 = R.v4 || {};
  verifie('… puis (mission 191) « L’agenda du Dr Claire Essai te demande : pour quel type de consultation ? », en dernier',
    D(v4)[3] === 'C: L’agenda du Dr Claire Essai te demande : pour quel type de consultation ?' && D(v4).length === 4 && !v4.attente, j(v4));
  verifie('mission 191 : le professionnel est nommé comme dans la bulle d’avant (« Demande effectuée dans l’agenda du Dr Claire Essai. »)',
    String(D(R.v2)[2] || '').replace(/^C: Demande effectuée dans /, '').replace(/\.$/, '') === String(D(v4)[3] || '').replace(/^C: L/, 'l').replace(/ te demande : pour quel type de consultation \?$/, ''), j([D(R.v2)[2], D(v4)[3]]));
  { const vm191 = require('vm'), c191 = {}; vm191.createContext(c191);
    const fn191 = (n) => { const a = page.indexOf('function ' + n + '('); return a < 0 ? '' : page.slice(a, page.indexOf('\n', page.indexOf(n === 'tcDuPro183' ? '\n}' : '}', a) + 1)); };
    let noms191 = [];
    try { vm191.runInContext(fn191('tcNomInsec183') + '\n' + fn191('tcEstDocteur183') + '\n' + fn191('tcDuPro183'), c191);
      noms191 = [{ civilite: 'Dr', nom: 'Claire Essai' }, { civilite: 'Mme', nom: 'Paule Essai' }, { nom: 'Inès Exemple' }, { nom: 'Paul Essai' }].map((p) => ('L’agenda ' + c191.tcDuPro183(p) + ' te demande').replace(/\u00a0/g, ' ')); } catch (e) { noms191 = [String(e)]; }
    verifie('mission 191 : un professionnel qui n’est pas docteur : « L’agenda de Mme Paule Essai te demande », « L’agenda d’Inès Exemple te demande », « L’agenda de Paul Essai te demande »',
      j(noms191) === j(['L’agenda du Dr Claire Essai te demande', 'L’agenda de Mme Paule Essai te demande', 'L’agenda d’Inès Exemple te demande', 'L’agenda de Paul Essai te demande']), j(noms191));
    verifie('mission 191 : plus de « Le chirurgien-dentiste … te demande » dans la page (l’ancienne écriture est partie)', page.indexOf('tcQuiDemande183') < 0 && page.indexOf("'L’agenda ' + tcDuPro183(s.pro) + ' te demande : pour quel type de consultation\\u00a0?'") > -1); }
  verifie('… « ? » et « Dr » jamais seuls en début de ligne (espaces insécables)', (R.v6 || {}).insec === 2 && (R.v6 || {}).insecDr, j([(R.v6 || {}).insec, (R.v6 || {}).insecDr]));
  verifie('… un bouton par type de la fiche', j(v4.types) === j(PRO.types), j(v4.types));
  const v5 = R.v5 || {};
  verifie('« Détartrage » touché : sa bulle, puis « Ok, super. Maintenant je synchronise ton agenda et celui du Dr Claire Essai. Je cherche les créneaux libres de vos 2 agendas, selon tes préférences. »',
    v5.touche && j(D(v5).slice(4)) === j(['L: Détartrage', 'C: Ok, super. Maintenant je synchronise ton agenda et celui du Dr Claire Essai. Je cherche les créneaux libres de vos 2 agendas, selon tes préférences.']), j(v5));
  verifie('… les deux agendas se synchronisent (animation), les boutons des types ont disparu', v5.sync && !(v5.types || []).length, j(v5));
  const v6 = R.v6 || {};
  verifie('… après 5 s : « Voici trois créneaux libres. Lequel préfères-tu ? », trois boutons, en dernier',
    D(v6)[6] === 'C: Voici trois créneaux libres. Lequel préfères-tu ?' && D(v6).length === 7 && (v6.creneaux || []).length === 3 && !v6.attente, j(v6));
  verifie('… les trois créneaux évitent le rendez-vous d’exemple (mercredi 10h)', !(v6.creneaux || []).some((c) => /Mercredi 9 décembre à 10h$/.test(c)), j(v6.creneaux));
  batterie('… les trois créneaux de l’écran (jours, dates, heures)', [2026, 12, 8, 10, 0], (R.v6b || []).map((l) => {
    const m = l.replace(/^📅 /, '').match(/^\S+ (\d+) (\S+) à (\d+)h(\d*)$/) || [];
    const iso = '2026-' + String(MOIS.indexOf(m[2]) + 1).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0');
    return { date: iso, debut: Number(m[3]) * 60 + Number(m[4] || 0), label: l.replace(/^📅 /, '') };
  }), 3);
  const v7 = R.v7 || {};
  const choisi = (R.v6b[0] || '').replace(/^📅 /, '');
  const quand = choisi.charAt(0).toLowerCase() + choisi.slice(1);
  const v7s = R.v7s || {};
  verifie('le premier créneau touché : sa bulle, puis « Pour confirmer le rendez-vous, le Dr Claire Essai te demande d’accepter ses conditions particulières. Les voici : »',
    v7s.touche && j(D(v7s).slice(7)) === j(['L: ' + choisi, 'C: Pour confirmer le rendez-vous, le Dr Claire Essai te demande d’accepter ses conditions particulières. Les voici :']), j(v7s));
  verifie('… la feuille, en entier, avec les données de la fiche et le vrai créneau', tcDansLOrdre(v7s.feuille, FEUILLE(quand, false)), v7s.feuille);
  verifie('… tampon « À valider » ; un seul bouton « Ok, je valide », en dernier ; rien n’est encore créé ; pas de « Voir dans mon agenda »',
    v7s.tampon === 'À valider' && j(v7s.valider) === j(['Ok, je valide']) && (v7s.boutons || []).slice(-1)[0] === 'Ok, je valide' && (v7s.evts || []).length === 1 && !(v7s.voir || []).length && !(v7s.creneaux || []).length, j(v7s));
  verifie('« Ok, je valide » touché : sa bulle, puis « Parfait. Rendez-vous créé et confirmé dans l’agenda du Dr Claire Essai et dans ton agenda : Détartrage, ' + quand + '. »',
    v7.touche && j(D(v7).slice(9)) === j(['L: Ok, je valide', 'C: Parfait. Rendez-vous créé et confirmé dans l’agenda du Dr Claire Essai et dans ton agenda : Détartrage, ' + quand + '.']), j(v7));
  verifie('… la feuille reste au-dessus : tampon « Rendez-vous confirmé », « Noté dans votre agenda TimeCool » ; plus de « Ok, je valide »',
    v7.tampon === 'Rendez-vous confirmé' && tcDansLOrdre(v7.feuille, FEUILLE(quand, true)) && !(v7.valider || []).length, j([v7.tampon, v7.feuille]));
  const cree = (v7.evts || []).filter((e) => e.id !== 'ex1');
  verifie('… le rendez-vous est dans l’agenda : « 🦷 Détartrage — Dr Claire Essai », une heure, Santé, au cabinet',
    cree.length === 1 && cree[0].t === '🦷 Détartrage — Dr Claire Essai' && cree[0].f - cree[0].h === 60 && cree[0].cat === 'sante' && cree[0].lieu === 'Cabinet dentaire Essai, 10 rue de l’Essai, 75015 Paris'
      && labelAttendu(cree[0].d, cree[0].h) === choisi, j(v7.evts));
  verifie('… un seul bouton : « Voir dans mon agenda » ; aucun « Annuler » ; plus de créneaux',
    j(v7.voir) === j(['📅 Voir dans mon agenda']) && !(v7.annuler || []).length && !(v7.creneaux || []).length && !(v7.types || []).length && !(v7.valider || []).length && (v7.boutons || []).slice(-1)[0] === '📅 Voir dans mon agenda', j(v7.boutons));
  verifie('… « Voir dans mon agenda » ouvre l’agenda sur le jour du rendez-vous', (R.v8 || {}).ok && R.v8.page === 'calendar' && cree[0] && R.v8.vue === cree[0].d, j(R.v8));
  verifie('… le modèle n’a jamais été appelé', v7.modele === 0, j(v7.modele));

  console.log('-- C. Au clavier ou à la voix (la dictée écrit dans la même case) --');
  verifie('« Prends-moi un rdv chez mon dentiste » (le seul dentiste de la liste) : le même début', D(R.c1)[1] === 'C: Oui bien sûr, je m’en occupe tout de suite.', j(R.c1));
  verifie('« Détartrage » écrit : « Ok, super. Maintenant je synchronise… », puis les trois créneaux',
    D(R.c2).indexOf('C: Ok, super. Maintenant je synchronise ton agenda et celui du Dr Claire Essai. Je cherche les créneaux libres de vos 2 agendas, selon tes préférences.') > -1 && (R.c2b || []).length === 3, j(R.c2));
  const c3 = R.c3 || {}; const deux = (R.c2b[1] || '').replace(/^📅 /, '');
  verifie('« le deuxième » : le deuxième créneau est créé (' + deux + ')', (c3.evts || []).length === 1 && labelAttendu(c3.evts[0].d, c3.evts[0].h) === deux
    && D(c3).slice(-1)[0] === 'C: Parfait. Rendez-vous créé et confirmé dans l’agenda du Dr Claire Essai et dans ton agenda : Détartrage, ' + deux.charAt(0).toLowerCase() + deux.slice(1) + '.', j(c3));
  const d1 = R.d1 || {};
  verifie('« ' + (R.dit1 || {}).phrase + ' » : ce créneau-là est créé', (d1.evts || []).length === 1 && labelAttendu(d1.evts[0].d, d1.evts[0].h) === String((R.dit1 || {}).creneau).replace(/^📅 /, ''), j([R.dit1, d1]));
  const d2 = R.d2 || {};
  verifie('« ' + (R.dit2 || {}).phrase + ' » : ce créneau-là est créé (Consultation dentaire)', (d2.evts || []).length === 1 && labelAttendu(d2.evts[0].d, d2.evts[0].h) === String((R.dit2 || {}).creneau).replace(/^📅 /, '')
    && d2.evts[0].t === '🦷 Consultation dentaire — Dr Claire Essai', j([R.dit2, d2]));
  verifie('« esthétique » : « Consultation d’esthétique dentaire »', D(R.t1).indexOf('L: esthétique') > -1 && (R.t1 || {}).type === 'Consultation d’esthétique dentaire', j(R.t1));
  const t2 = R.t2 || {};
  verifie('« une consultation » : « Lequel : Consultation dentaire ou Consultation d’esthétique dentaire ? », et ces deux boutons seulement',
    D(t2).slice(-1)[0] === 'C: Lequel : Consultation dentaire ou Consultation d’esthétique dentaire ?' && j(t2.types) === j(['Consultation dentaire', 'Consultation d’esthétique dentaire']), j(t2));
  verifie('… le bouton touché suit le parcours', (R.t3 || {}).touche && D(R.t3).indexOf('L: Consultation d’esthétique dentaire') > -1 && ((R.t3 || {}).creneaux || []).length === 3, j(R.t3));
  const t4 = R.t4 || {};
  verifie('« samedi 18h » (pas dans la liste) : « Ce créneau n’est pas dans ma liste. Lequel préfères-tu ? Touche un créneau, ou dis « le premier », « le deuxième » ou « le troisième ». »',
    D(t4).slice(-1)[0] === 'C: Ce créneau n’est pas dans ma liste. Lequel préfères-tu ? Touche un créneau, ou dis « le premier », « le deuxième » ou « le troisième ».' && (t4.creneaux || []).length === 3 && !(t4.evts || []).length, j(t4));
  verifie('… « 3 » : le troisième est créé', ((R.t5 || {}).evts || []).length === 1 && /Parfait\. Rendez-vous créé/.test(D(R.t5).slice(-1)[0] || ''), j(R.t5));
  for (const [dit, attendu, x] of (R.typesDits || [])) verifie('type dit « ' + dit + ' » : ' + attendu, (x || {}).type === attendu && D(x).indexOf('L: ' + dit) > -1, j(x));
  for (const [dit, attendu, x] of (R.creneauxDits || [])) {
    const ev = ((x || {}).evts || [])[0];
    verifie('créneau dit « ' + dit + ' » : ' + attendu, ((x || {}).evts || []).length === 1 && labelAttendu(ev.d, ev.h) === attendu
      && D(x).slice(-1)[0] === 'C: Parfait. Rendez-vous créé et confirmé dans l’agenda du Dr Claire Essai et dans ton agenda : Détartrage, ' + attendu.charAt(0).toLowerCase() + attendu.slice(1) + '.', j(x));
  }

  console.log('-- D. Un agenda chargé : jamais une heure prise --');
  const libresCharge = Array.isArray(R.chList) ? R.chList : [];
  batterie('les créneaux proposés, agenda chargé (exemple, journée entière, plusieurs jours, « Mon temps libre » le lundi midi)', [2026, 12, 8, 10, 0], libresCharge, 3,
    CHARGE.map((e) => Object.assign({}, e, { fin: e.dateFin })).concat([{ date: '2026-12-14', startH: 12, startM: 0, endH: 14, endM: 0 }]));
  verifie('… jeudi, le seul trou d’une heure (11h30-12h30) est trouvé ; mardi, après le travail (16h10) : 16h30',
    libresCharge.some((c) => c.date === '2026-12-10' && c.debut === 690) && libresCharge.some((c) => c.date === '2026-12-08' && c.debut === 990), j(libresCharge));
  const ch3 = R.ch3 || {}; const creeCh = (ch3.evts || []).filter((e) => !/^a\d$/.test(e.id));
  verifie('… le rendez-vous créé tombe dans un vrai trou', creeCh.length === 1 && !chevauche({ date: creeCh[0].d, debut: creeCh[0].h }, CHARGE.map((e) => Object.assign({}, e, { fin: e.dateFin })).concat([{ date: '2026-12-14', startH: 12, startM: 0, endH: 14, endM: 0 }])), j(ch3.evts));
  verifie('agenda plein toute la semaine : « Je ne trouve aucun créneau libre dans vos 2 agendas d’ici mardi 15 décembre. Aucun rendez-vous n’a été créé. … », sans bouton',
    D(R.plein).slice(-1)[0] === 'C: Je ne trouve aucun créneau libre dans vos 2 agendas d’ici mardi 15 décembre. Aucun rendez-vous n’a été créé. Libère un moment dans ton agenda, puis redemande-moi.'
      && !((R.plein || {}).creneaux || []).length && (R.plein || {}).etape === null && ((R.plein || {}).evts || []).length === 9, j(R.plein));
  const pref = R.pref || {};
  verifie('plages ouvertes mardi et jeudi 14h-16h (ses préférences) : d’abord dedans (Mardi 8 et Jeudi 10, entre 14h et 16h), puis un jour du cabinet',
    (pref.creneaux || []).filter((c) => /^📅 (Mardi 8|Jeudi 10) décembre à 1[45]h(30)?$/.test(c)).length === 2 && (pref.creneaux || []).length === 3, j(pref.creneaux));
  verifie('un créneau pris entre-temps n’est jamais créé par-dessus : « Ce créneau n’est plus libre dans ton agenda. » et de nouveaux créneaux',
    /^C: Ce créneau n’est plus libre dans ton agenda\.\nVoici trois créneaux libres\. Lequel préfères-tu \?$/.test(D(R.pris).slice(-1)[0] || '') && ((R.pris || {}).evts || []).length === 1, j(R.pris));

  console.log('-- E. La batterie de dates (le calcul des trois créneaux) --');
  for (const [mmt, res] of (R.batt || [])) batterie(mmt.slice(0, 3).reverse().join('/') + ' ' + mmt[3] + 'h' + String(mmt[4]).padStart(2, '0'), mmt, res, 3);
  batterie('8/12 10h, agenda chargé', [2026, 12, 8, 10, 0], R.battCharge, undefined, CHARGE.map((e) => Object.assign({}, e, { fin: e.dateFin })).concat([{ date: '2026-12-15', startH: 13, startM: 0, endH: 19, endM: 0 }]));

  console.log('-- F. Les sorties, ce qui ne change pas --');
  const s1 = R.s1 || {}, s1b = R.s1b || {};
  verifie('« laisse tomber » pendant les enveloppes : « D’accord, je laisse tomber. Aucun rendez-vous n’a été créé avec le Dr Claire Essai. », plus d’attente',
    D(s1).slice(-2).join(' | ') === 'L: laisse tomber | C: D’accord, je laisse tomber. Aucun rendez-vous n’a été créé avec le Dr Claire Essai.' && !s1.attente && !s1.charge && s1.etape === null, j(s1));
  verifie('… 12 s plus tard, rien ne s’est ajouté (ni « Demande effectuée », ni question)', j(D(s1b)) === j(D(s1)) && !s1b.attente && !(s1b.types || []).length, j(s1b));
  const s2 = R.s2 || {};
  verifie('« non » à la question du type : Charly le dit, les boutons disparaissent, rien n’est créé',
    D(s2).slice(-1)[0] === 'C: D’accord, je laisse tomber. Aucun rendez-vous n’a été créé avec le Dr Claire Essai.' && !(s2.types || []).length && !(s2.evts || []).length && s2.etape === null, j(s2));
  const s3 = R.s3 || {};
  verifie('une autre phrase devant les créneaux (« Ajoute piscine vendredi à 18h ») : le parcours s’arrête, ses boutons disparaissent, la phrase suit son chemin',
    s3.etape === null && !(s3.creneaux || []).length && D(s3).indexOf('L: Ajoute piscine vendredi à 18h') > -1 && !D(s3).some((x) => /Rendez-vous créé et confirmé/.test(x)), j(s3));
  const pasLeParcours = (x) => !D(x).some((m) => /je m’en occupe tout de suite|Demande effectuée/.test(m)) && (x || {}).etape === null;
  verifie('« Rendez-vous chez le dentiste demain 15h » : pas ce parcours (la demande ordinaire)', pasLeParcours(R.n1), j(R.n1));
  verifie('« Prends-moi un rendez-vous chez mon coiffeur » (pas dans la liste) : pas ce parcours', pasLeParcours(R.n2), j(R.n2));
  verifie('liste « Mes Professionnels » vide : la phrase de la vidéo ne prend pas ce parcours', pasLeParcours(R.n3), j(R.n3));
  verifie('« Quand est mon rendez-vous chez mon dentiste ? » : pas ce parcours', pasLeParcours(R.n4), j(R.n4));
  const o1 = R.o1 || {};
  verifie('l’ostéopathe sans type (« Je voudrais un rendez-vous avec Inès Exemple ») : pas de question de type, « celui d’Inès Exemple »',
    D(o1).indexOf('C: Demande effectuée dans l’agenda d’Inès Exemple.') > -1 && D(o1).indexOf('C: Maintenant je synchronise ton agenda et celui d’Inès Exemple. Je cherche les créneaux libres de vos 2 agendas, selon tes préférences.') > -1
      && (o1.creneaux || []).length === 3, j(o1));
  console.log('-- G. Les conditions particulières au clavier ou à la voix, le refus, une autre phrase --');
  for (const [dit, x] of (R.valides || [])) verifie('« ' + dit + ' » devant la feuille : le rendez-vous est créé, « Parfait. Rendez-vous créé et confirmé… », tampon « Rendez-vous confirmé »',
    ((x || {}).evts || []).length === 1 && /^C: Parfait\. Rendez-vous créé et confirmé dans l’agenda du Dr Claire Essai et dans ton agenda : Détartrage, mardi 8 décembre à 10h30\.$/.test(D(x).slice(-1)[0] || '')
      && (x || {}).tampon === 'Rendez-vous confirmé' && j((x || {}).voir) === j(['📅 Voir dans mon agenda']), j(x));
  const rf = R.refus || {};
  verifie('« non » : « D’accord : je n’ai pas créé le rendez-vous avec le Dr Claire Essai. », rien de créé, tampon « Non validé », plus de bouton',
    j(D(rf).slice(-2)) === j(['L: non', 'C: D’accord : je n’ai pas créé le rendez-vous avec le Dr Claire Essai.']) && !(rf.evts || []).length && rf.tampon === 'Non validé'
      && !(rf.valider || []).length && !(rf.voir || []).length && rf.etape === null, j(rf));
  const PAS_CREE = 'C: Je n’ai pas créé le rendez-vous avec le Dr Claire Essai : ses conditions particulières n’ont pas été validées.';
  for (const [x, phrase] of [[R.autre || {}, 'Ajoute piscine vendredi à 18h'], [R.autre2 || {}, 'Qu’est-ce que j’ai demain ?']]) {
    const k = D(x).findIndex((m) => /^C: Pour confirmer le rendez-vous/.test(m)); const apres = D(x).slice(k + 1);
    verifie('« ' + phrase + ' » devant la feuille : sa bulle (une fois), puis « Je n’ai pas créé le rendez-vous avec le Dr Claire Essai : ses conditions particulières n’ont pas été validées. », puis la réponse, en dernier',
      k > -1 && apres[0] === 'L: ' + phrase && apres[1] === PAS_CREE && apres.length >= 3 && /^C: /.test(apres[apres.length - 1]) && apres.filter((m) => m === 'L: ' + phrase).length === 1
        && !(x.evts || []).some((e) => /Claire Essai/.test(e.t)) && x.tampon === 'Non validé' && !(x.valider || []).length && x.etape === null, j(apres));
  }
  for (const [dit, x] of (R.feuilleDite || [])) verifie('« ' + dit + ' » au choix du créneau : la feuille du mercredi 9 décembre à 14h30, sans le modèle',
    /Rendez-vous du mercredi 9 décembre à 14h30/.test((x || {}).feuille || '') && j((x || {}).valider) === j(['Ok, je valide']) && (x || {}).modele === 0, j(x));
  const sc = R.sansCond || {};
  verifie('une fiche sans conditions : pas de feuille, le rendez-vous est créé au choix du créneau', (sc.evts || []).length === 1 && !sc.feuilles && /^C: Parfait\. Rendez-vous créé/.test(D(sc).slice(-1)[0] || ''), j(sc));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
