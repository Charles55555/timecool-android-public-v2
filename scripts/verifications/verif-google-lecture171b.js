// Mission 171b (chef, 08/12) : Charly lit tout le Google Agenda, si la case « Laisser Charly lire tout mon Google Agenda »
// est cochée (décochée par défaut). L'agenda principal, les 30 prochains jours, en miroir : uid « gg_… », google: true,
// marqués « Google », en lecture seule dans TimeCool (fiche, glisser, Charly), jamais renvoyés vers Google, jamais remontés
// par la synchronisation ; décocher ou désynchroniser les retire. Ce que TimeCool a envoyé (marque) n'est jamais relu ici.
// A. L'API sous PHP (faux Google, fausse base). B. La page dans Chrome (mardi 8 décembre 2026, 10h, sans réseau).
// Usage : node verif-google-lecture171b.js <index.html> <backend/api/index.php>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net'), cp = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
const apiChemin = process.argv[3] || path.join(__dirname, '../../backend/api/index.php');
const api = fs.readFileSync(apiChemin, 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const titre = (t) => { console.log(''); console.log('-- ' + t + ' --'); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const j = (x) => JSON.stringify(x === undefined ? null : x);
function fonction(texte, nom) {
  const d = texte.indexOf('function ' + nom + '(');
  if (d < 0) return null;
  let n = 0;
  for (let k = texte.indexOf('{', texte.indexOf(')', d)); k < texte.length; k++) {
    if (texte[k] === '{') n++;
    else if (texte[k] === '}') { n--; if (n === 0) return texte.slice(d, k + 1); }
  }
  return null;
}
const constante = (nom) => (api.match(new RegExp('const ' + nom + ' = [^;]+;')) || [''])[0];
const PHP = ['/opt/plesk/php/8.3/bin/php', '/opt/plesk/php/8.2/bin/php', '/usr/bin/php', 'C:/php/php.exe'].find((p) => { try { return fs.existsSync(p); } catch (e) { return false; } });

titre('A. L’API (sous PHP, faux Google et fausse base)');
if (!PHP) { console.log('NON JOUÉ : pas de PHP sur ce poste'); process.exit(1); }
const lint = cp.spawnSync(PHP, ['-l', apiChemin], { encoding: 'utf8' });
verifie('php -l : aucune erreur de syntaxe', lint.status === 0, (lint.stdout || lint.stderr || '').trim());
const NOMS = ['googleAgendaInstant', 'googleAgendaRdvDepuisGoogle', 'googleAgendaUidLu', 'googleAgendaRdvLu', 'googleAgendaLecturePlan', 'googleAgendaDoitEnvoyer'];
const SOURCES = NOMS.map((n) => fonction(api, n));
verifie('les fonctions existent', SOURCES.every(Boolean), NOMS.filter((n, i) => !SOURCES[i]).join(', '));
const jouer = (corps, entree) => {
  const f = path.join(os.tmpdir(), 'verif-google-lecture171b-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.php');
  fs.writeFileSync(f, '<?php\ndeclare(strict_types=1);\n' + SOURCES.join('\n') + '\n' + corps);
  const r = cp.spawnSync(PHP, [f], { encoding: 'utf8', input: entree === undefined ? '' : JSON.stringify(entree) });
  try { fs.unlinkSync(f); } catch (e) {}
  let v = null; try { v = JSON.parse(r.stdout); } catch (e) {}
  return v || { erreur: (r.stderr || '') + (r.stdout || '').slice(0, 500) };
};
const P = jouer(`
$f = 'Europe/Paris';
$ev = fn(string $id, array $x = []) => array_replace_recursive(['id' => $id, 'status' => 'confirmed', 'summary' => 'Réunion',
  'start' => ['dateTime' => '2026-12-09T10:00:00+01:00'], 'end' => ['dateTime' => '2026-12-09T11:00:00+01:00'], 'updated' => '2026-12-08T09:00:00.000Z'], $x);
$o = [];
$o['lu'] = googleAgendaRdvLu($ev('a1', ['location' => 'Salle B']), $f);
$o['annule'] = googleAgendaRdvLu($ev('a2', ['status' => 'cancelled']), $f);
$o['marque'] = googleAgendaRdvLu($ev('a3', ['extendedProperties' => ['private' => ['timecool_uid' => 'r1']]]), $f);
$o['lieuTravail'] = googleAgendaRdvLu($ev('a4', ['eventType' => 'workingLocation']), $f);
$o['anniv'] = googleAgendaRdvLu($ev('a5', ['eventType' => 'birthday']), $f);
$sans = $ev('a6'); unset($sans['summary']); $o['sansTitre'] = googleAgendaRdvLu($sans, $f);
$o['occurrence'] = googleAgendaRdvLu($ev('a7_20261210', ['recurringEventId' => 'a7', 'start' => ['dateTime' => '2026-12-10T08:30:00+01:00'], 'end' => ['dateTime' => '2026-12-10T09:00:00+01:00']]), $f);
$o['journee'] = googleAgendaRdvLu($ev('a8', ['start' => ['date' => '2026-12-12', 'dateTime' => null], 'end' => ['date' => '2026-12-13', 'dateTime' => null]]), $f);
$u1 = googleAgendaUidLu('a1'); $u9 = googleAgendaUidLu('z9'); $up = googleAgendaUidLu('passe');
$deja = $o['lu'];
$items = [$ev('a1', ['location' => 'Salle B']), $ev('a7_20261210', ['recurringEventId' => 'a7'])];
$existants = [$u1 => $deja, $u9 => ['id' => $u9, 'date' => '2026-12-15', 'google' => true], $up => ['id' => $up, 'date' => '2026-12-01', 'google' => true]];
$o['planComplet'] = googleAgendaLecturePlan($items, $existants, $f, '2026-12-08', '2027-01-06', true);
$o['planIncomplet'] = googleAgendaLecturePlan($items, $existants, $f, '2026-12-08', '2027-01-06', false);
$o['planChange'] = googleAgendaLecturePlan([$ev('a1', ['location' => 'Salle C'])], [$u1 => $deja], $f, '2026-12-08', '2027-01-06', true);
$o['uid'] = [$u1, strlen($u1)];
$o['envoyer'] = [googleAgendaDoitEnvoyer(['title' => 'x'], $u1, null, '2026-12-08 10:00:00', null), googleAgendaDoitEnvoyer(['google' => true], 'abc', 'g1', null, null),
  googleAgendaDoitEnvoyer(['title' => 'mien'], 'new_1', null, '2026-12-08 10:00:00', null)];
echo json_encode($o, JSON_UNESCAPED_UNICODE);
`);
if (P.erreur) verifie('PHP joue les fonctions sans erreur', false, P.erreur);
const lu = P.lu || {};
verifie('un événement de Google devient un rendez-vous TimeCool « gg_… », google: true, mode user, perso, lieu repris', lu.id === (P.uid || [])[0] && lu.google === true && lu.mode === 'user' && lu.cat === 'perso' && lu.title === 'Réunion'
  && lu.date === '2026-12-09' && lu.startH === 10 && lu.endH === 11 && lu.lieu === 'Salle B' && lu.googleId === 'a1', j(lu));
verifie('l’uid est stable et court : « gg_ » + 40 caractères', P.uid && /^gg_[0-9a-f]{40}$/.test(P.uid[0]) && P.uid[1] === 43, j(P.uid));
verifie('jamais : un annulé, un envoyé par TimeCool (marque), un lieu de travail, un anniversaire de Google', P.annule === null && P.marque === null && P.lieuTravail === null && P.anniv === null, j([P.annule, P.marque, P.lieuTravail, P.anniv]));
verifie('sans titre : « Rendez-vous Google »', P.sansTitre && P.sansTitre.title === 'Rendez-vous Google', j(P.sansTitre));
verifie('une occurrence d’un événement répété vient (8h30 le 10) ; une journée entière aussi', P.occurrence && P.occurrence.date === '2026-12-10' && P.occurrence.startH === 8 && P.occurrence.startM === 30 && P.journee && P.journee.allDay === true && P.journee.date === '2026-12-12', j([P.occurrence, P.journee]));
const pc = P.planComplet || {}, pi = P.planIncomplet || {};
verifie('miroir : rien de neuf n’est réécrit, le nouveau est écrit, ce qui a disparu de la fenêtre est retiré, le passé reste', pc.ecrire && Object.keys(pc.ecrire).length === 1 && Object.keys(pc.ecrire)[0] !== (P.uid || [])[0]
  && j(pc.retirer) === j([(P.uid ? 'gg_' : '')].length ? pc.retirer.filter((u) => u !== P.uid[0]) : null) && pc.retirer.length === 1 && pc.retirer[0] !== P.uid[0], j(pc));
verifie('fenêtre lue en partie (trop de pages) : rien n’est retiré (dans le doute, on garde)', pi.retirer && pi.retirer.length === 0 && Object.keys(pi.ecrire).length === 1, j(pi));
verifie('changé dans Google (lieu) : réécrit', P.planChange && Object.keys(P.planChange.ecrire).length === 1 && Object.values(P.planChange.ecrire)[0].lieu === 'Salle C', j(P.planChange));
verifie('la recopie n’envoie jamais vers Google un rendez-vous lu (gg_ ou google: true) ; les autres comme avant', j(P.envoyer) === j([false, false, true]), j(P.envoyer));

// La boucle (googleAgendaLireTout) avec un faux Google et une fausse base.
const lire = fonction(api, 'googleAgendaLireTout'), retirer = fonction(api, 'googleAgendaRetirerLecture');
verifie('googleAgendaLireTout et googleAgendaRetirerLecture existent', !!lire && !!retirer);
const BOUCLE = constante('GOOGLE_AGENDA_EVENEMENTS') + '\n' + constante('GOOGLE_AGENDA_LIRE_JOURS') + '\n' + constante('GOOGLE_AGENDA_LIRE_PAGES') + '\n' + (lire || '') + '\n' + (retirer || '') + `
$etat = json_decode((string) stream_get_contents(STDIN), true);
$journal = ['appels' => [], 'poses' => [], 'req' => []];
function googleAgendaLiaison(int $c): ?array { global $etat; return $etat['liaison']; }
function googleAgendaAcces(int $c): ?string { return 'jeton-faux'; }
function googleAppel(string $m, string $url, array $o = []): array { global $etat, $journal; $journal['appels'][] = $m . ' ' . urldecode($url); $r = array_shift($etat['google']); return [$r[0], $r[1]]; }
function elementsPoser(array $e): void { global $journal; foreach ($e as $x) { $journal['poses'][] = [$x['uid'], $x['contenu'] === null ? null : ($x['contenu']['title'] ?? '?')]; } }
class Db {
  static function un(string $sql, array $p = []): ?array { global $journal; if (strpos($sql, 'GET_LOCK') !== false) { $journal['req'][] = 'lock'; return ['ok' => 1]; }
    if (strpos($sql, 'RELEASE_LOCK') !== false) { $journal['req'][] = 'release'; return ['ok' => 1]; } return ['fuseau' => 'Europe/Paris']; }
  static function tous(string $sql, array $p = []): array { global $etat; return array_map(fn($u) => ['uid' => $u, 'contenu' => json_encode($etat['existants'][$u])], array_keys($etat['existants'])); }
  static function req(string $sql, array $p = []): void { global $journal; $journal['req'][] = trim(preg_replace('/\\s+/', ' ', $sql)); }
}
googleAgendaLireTout(7);
echo json_encode($journal, JSON_UNESCAPED_UNICODE);
`;
const ev = (id, titre, jour) => ({ id, status: 'confirmed', summary: titre, start: { dateTime: '2026-12-' + jour + 'T10:00:00+01:00' }, end: { dateTime: '2026-12-' + jour + 'T11:00:00+01:00' } });
const liaison = { lire_tout: 1, envoyer: 0, erreur: null, relu_le: null };
const b1 = jouer(BOUCLE, { liaison, existants: {}, google: [[200, { items: [ev('e1', 'Dentiste', '09')], nextPageToken: 'p2' }], [200, { items: [ev('e2', 'Pilates', '11')] }]] });
verifie('case cochée (même « Envoyer » décoché) : la fenêtre est lue en entier (occurrences, de maintenant à 30 jours), sans jamais écrire chez Google', b1.appels && b1.appels.length === 2 && b1.appels.every((a) => /^GET /.test(a))
  && /singleEvents=true/.test(b1.appels[0]) && /timeMin=2026-|timeMin=20\d\d-/.test(b1.appels[0]) && /timeMax=/.test(b1.appels[0]) && /pageToken=p2/.test(b1.appels[1]), j(b1.appels || b1));
verifie('… les deux rendez-vous arrivent dans TimeCool ; verrou pris puis rendu ; relu_le posé', b1.poses && b1.poses.length === 2 && b1.poses.map((p) => p[1]).join(',') === 'Dentiste,Pilates' && b1.poses.every((p) => /^gg_/.test(p[0]))
  && b1.req[0] === 'lock' && b1.req.slice(-1)[0] === 'release' && b1.req.some((q) => /SET relu_le = NOW\(\)/.test(q)), j(b1));
const b2 = jouer(BOUCLE, { liaison, existants: { gg_x: { id: 'gg_x', date: '2026-12-20', title: 'Vieux' } }, google: [[500, {}]] });
verifie('Google en panne (500) : rien ne change (rien d’écrit, rien de retiré)', b2.poses && b2.poses.length === 0, j(b2));
const b3 = jouer(BOUCLE, { liaison: Object.assign({}, liaison, { lire_tout: 0 }), existants: { gg_a: { id: 'gg_a', date: '2026-12-20' }, gg_b: { id: 'gg_b', date: '2026-12-21' } }, google: [] });
verifie('case décochée : Google n’est pas appelé, les rendez-vous lus quittent TimeCool', b3.appels && b3.appels.length === 0 && j(b3.poses) === j([['gg_a', null], ['gg_b', null]]), j(b3));
const b4 = [Object.assign({}, liaison, { erreur: 'acces_retire' }), { lire_tout: 1, envoyer: 0, erreur: null }].map((li) => jouer(BOUCLE, { liaison: li, existants: {}, google: [] }));
verifie('accès retiré, ou migration 021 pas jouée : rien', b4.every((b) => b.appels && b.appels.length === 0 && b.poses.length === 0), j(b4));

// Les déclencheurs.
const bientot = fonction(api, 'googleAgendaRelireBientot') || '';
verifie('à l’ouverture de l’appli : la relecture fait aussi la lecture large, aussi pour un compte qui lit sans envoyer', /googleAgendaLireTout\(\$compteId\);/.test(bientot) && /SELECT envoyer, lire_tout, erreur/.test(bientot) && /\(\(int\) \$r\['envoyer'\] !== 1 && \(int\) \$r\['lire_tout'\] !== 1\)/.test(bientot));
const tache = api.slice(api.indexOf("case 'GET /taches/google-relire':"), api.indexOf("case 'GET /taches/rappels':"));
verifie('la tâche de 10 minutes : comptes qui envoient OU lisent, lecture large après la relecture', /WHERE \(envoyer = 1 OR lire_tout = 1\) AND erreur IS NULL/.test(tache) && /googleAgendaLireTout\(\(int\) \$c\['compte_id'\]\);/.test(tache));
const reglages = api.slice(api.indexOf("case 'POST /google/agenda/reglages':"), api.indexOf("case 'POST /google/agenda/deconnecter':"));
verifie('la case cochée : la lecture part tout de suite (relu_le remis à zéro) ; décochée : les rendez-vous lus sont retirés', /if \(\$corps\['lire_tout'\]\)/.test(reglages) && /SET relu_le = NULL/.test(reglages) && /googleAgendaRelireBientot\(/.test(reglages) && /googleAgendaRetirerLecture\(/.test(reglages));
const delier = api.slice(api.indexOf("case 'POST /google/agenda/deconnecter':"), api.indexOf("case 'GET /parametres':"));
verifie('désynchroniser retire aussi les rendez-vous lus', /googleAgendaRetirerLecture\(\(int\) \$compte\['id'\]\);/.test(delier) && delier.indexOf('googleAgendaRetirerLecture') < delier.indexOf('DELETE FROM google_agenda'));

titre('B. La page (Chrome, mardi 8 décembre 2026, 10h, sans réseau)');
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.google171b@exemple-timecool.fr', reference: 'REFESSAI171B' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 8, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p171b')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p171b', '1'); } } catch (e) {}";
const GG = 'gg_' + 'a'.repeat(40);
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; tcSyncBientot = function () {}; } catch (e) {}"
  + " events.length = 0;"
  + " events.push({ id: '" + GG + "', title: 'Réunion Google', date: '2026-12-08', startH: 15, startM: 0, endH: 16, endM: 0, mode: 'user', cat: 'perso', calendarId: 'cal_default', google: true, googleId: 'a1' },"
  + "  { id: 'new_1', title: 'Dentiste', date: '2026-12-08', startH: 11, startM: 0, endH: 12, endM: 0, mode: 'user', cat: 'perso', calendarId: 'cal_default' });"
  + " try { saveEventsToStorage(); } catch (e) {} viewDate = new Date(2026, 11, 8); navigate('calendar'); switchView('day');";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-171b-'));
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
    // 1. La vue Jour : la marque « Google » ; la fiche ; la lecture seule.
    R.vue = await js(MONDE + ATT(400) + " const b = Array.prototype.filter.call(document.querySelectorAll('#dayBody .day-event'), function (x) { return /Réunion Google/.test(x.textContent); })[0];"
      + " const d = Array.prototype.filter.call(document.querySelectorAll('#dayBody .day-event'), function (x) { return /Dentiste/.test(x.textContent); })[0];"
      + " return { google: b ? b.textContent : null, dentiste: d ? d.textContent : null, deplacable: [tcRdvDeplacable(events[0]), tcRdvDeplacable(events[1])] };");
    R.fiche = await js(" let toasts = []; const st = showToast; showToast = function (m) { toasts.push(m); return st.apply(this, arguments); };"
      + " openEventModal(events[0]);" + ATT(200) + " const titre = document.getElementById('emTitle').textContent; const actions = document.getElementById('emActions');"
      + " const vis = function (x) { return !!(x && x.getClientRects().length); }; const fermer = Array.prototype.filter.call(document.querySelectorAll('#eventModal button'), function (x) { return vis(x) && x.textContent.trim() === 'Fermer'; }).length; const documents = /Documents/i.test(document.getElementById('emBody').innerText); const boutons = Array.prototype.map.call(actions.querySelectorAll('button'), function (x) { return x.textContent.trim(); }); const texte = actions.innerText;"
      + " const prevenir = document.getElementById('emPrevenirRow').innerText; const corps = document.getElementById('emBody').innerText;"
      + " openEditEventModal(); await Promise.race([deleteCurrentEvent(), new Promise(function (r) { setTimeout(r, 800); })]);"
      + " document.querySelectorAll('.tc-mod-ov').forEach(function (x) { x.remove(); }); try { closeEditEventModal && closeEditEventModal(); } catch (e) {} closeEventModal(); showToast = st;"
      + " openEventModal(events[1]);" + ATT(150) + " const autres = Array.prototype.map.call(document.getElementById('emActions').querySelectorAll('button'), function (x) { return x.textContent.trim(); }); closeEventModal();"
      + " return { fermer: fermer, documents: documents, titre: titre, boutons: boutons, texte: texte, prevenir: prevenir, crayons: (corps.match(/✏️/g) || []).length, ajouter: /Ajouter un lieu|Ajouter un contact/.test(corps), toasts: toasts, reste: events.some(function (e) { return e.id === '" + GG + "'; }), autres: autres };");
    // 2. Charly : supprimer ou déplacer laisse le rendez-vous de Google, et le dit ; l'autre se fait.
    R.charly = await js(" charlyIA.history = []; const g = events[0], d = events[1];"
      + " tcSupprimerRdvs([g, d], {});" + ATT(100) + " const apresSupp = events.map(function (e) { return e.id; });"
      + " const msgSupp = charlyIA.history.filter(function (m) { return m.role === 'system_info'; }).map(function (m) { return m.content; });"
      + " charlyIA.history = []; tcAppliquerDeplacement([{ ev: g, p: { date: '2026-12-09', startH: 9, startM: 0, endH: 10, endM: 0 } }], {});"
      + " const msgDep = charlyIA.history.filter(function (m) { return m.role === 'system_info'; }).map(function (m) { return m.content; });"
      + " return { apresSupp: apresSupp, msgSupp: msgSupp, msgDep: msgDep, gPlace: [g.date, g.startH] };");
    // 3. L'agenda montré au modèle.
    R.snap = await js(" const s = tcAgendaSnapshotPourIA(new Date()); return { ligne: (s.match(/15:00-16:00 Réunion Google[^;\\n]*/) || [''])[0], regle: /marqué \\[Google\\] vient de Google Agenda/.test(s) };");
    // 4. La synchronisation : un rendez-vous de Google ne remonte jamais (changé ou supprimé).
    R.sync = await js(" let envoye = null; const ta = tcAppel; tcAppel = async function (m, c, corps) { if (c === '/sync' && m === 'POST') { envoye = corps; return { version: 1, appliques: [] }; } return ta.apply(this, arguments); };"
      + " const ancien = window.tcJeton; try { window.tcJeton = function () { return 'x'; }; } catch (e) {}"
      + " events[0].title = 'Réunion Google changée ici'; let n = null; try { n = await tcSyncPousser(); } catch (e) { n = 'erreur ' + e.message; }"
      + " tcAppel = ta; return { n: n, uids: envoye && envoye.elements ? envoye.elements.map(function (x) { return x.type + ':' + x.uid; }) : [] };");
    // 4 bis. Charly, par le vrai chemin (modèle compté, jamais appelé) : Dentiste demain 10h et Salon du livre jeudi (Google),
    //        Réunion équipe demain 14h (TimeCool).
    const MONDE2 = " charlyIA.config.enabled = true; tcCharlyPret = function () { return true; }; window.__modele = 0;"
      + " tcRelais = async function () { window.__modele++; throw new Error('modele'); }; callOpenAI = async function () { window.__modele++; throw new Error('modele'); };"
      + " events.length = 0; events.push({ id: 'gg_' + 'b'.repeat(40), title: 'Dentiste', date: '2026-12-09', startH: 10, startM: 0, endH: 11, endM: 0, mode: 'user', cat: 'perso', calendarId: 'cal_default', google: true },"
      + "  { id: 'new_2', title: 'Réunion équipe', date: '2026-12-09', startH: 14, startM: 0, endH: 15, endM: 0, mode: 'user', cat: 'perso', calendarId: 'cal_default' },"
      + "  { id: 'gg_' + 'c'.repeat(40), title: 'Salon du livre', date: '2026-12-10', allDay: true, startH: 0, startM: 0, endH: 23, endM: 59, mode: 'user', cat: 'perso', calendarId: 'cal_default', google: true });"
      + " try { saveEventsToStorage(); } catch (e) {} navigate('assistant');";
    const DIRE = (p, garder) => " " + (garder ? '' : "charlyIA.history = []; try { _tcSuppressionEnAttente = null; _tcDeplacementEnAttente = null; _tcSuppressionChoix = null; } catch (e) {}")
      + " const avant = window.__modele; document.getElementById('charlyInput').value = " + JSON.stringify(p) + "; try { await charlySendMessage(); } catch (e) {}" + ATT(700)
      + " const h = charlyIA.history; const iu = h.map(function (m) { return m.role; }).lastIndexOf('user');"
      + " return { apres: h.slice(iu + 1).map(function (m) { return String(m.content || '').replace(/<[^>]+>/g, ' '); }), attente: !!(typeof _tcSuppressionEnAttente !== 'undefined' && _tcSuppressionEnAttente), deplacement: !!(typeof _tcDeplacementEnAttente !== 'undefined' && _tcDeplacementEnAttente),"
      + "  modele: window.__modele - avant, rdv: events.map(function (e) { return [e.title, e.date, e.startH]; }) };";
    R.p0 = await js(MONDE2 + ATT(300) + " return 1;");
    R.p1 = await js(DIRE('supprime le dentiste'));
    R.p2 = await js(DIRE('annule le rendez-vous de demain à 10h'));
    R.p3 = await js(DIRE('supprime le salon du livre'));
    R.p4 = await js(DIRE('annule ma journée de demain'));
    R.p4b = await js(DIRE('oui', true));
    R.p5 = await js(MONDE2 + ATT(200) + DIRE('décale ma journée de demain d’une heure'));
    R.p5b = await js(DIRE('oui', true));
    // 5. L'écran Google : la case, décochée, puis cochée.
    R.ecran = await js(" let appels = []; const ta = tcAppel; tcAppel = async function (m, c, corps) { appels.push([m, c, corps || null]); if (c === '/google/agenda/etat') return { disponible: true, relie: true, email: 'test@exemple-timecool.fr', envoyer: true, lire_tout: appels.length > 2, depuis: null, erreur: null }; return {}; };"
      + " let toasts = []; const st = showToast; showToast = function (m) { toasts.push(m); return st.apply(this, arguments); };"
      + " navigate('google');" + ATT(300) + " await tcGoogleAgendaAfficher();" + ATT(100) + " const z = document.getElementById('tcGoogleAgendaZone'); const avant = z.innerText; const caseL = document.getElementById('tcGoogleAgendaLire');"
      + " const cochee = caseL ? caseL.checked : null; if (caseL) { caseL.checked = true; caseL.dispatchEvent(new Event('change')); }" + ATT(400)
      + " const apres = document.getElementById('tcGoogleAgendaZone').innerText; tcAppel = ta; showToast = st;"
      + " return { avant: avant, cochee: cochee, apres: apres, appels: appels.filter(function (a) { return a[1] === '/google/agenda/reglages'; }), toasts: toasts };");
  } catch (e) { R.erreur = String(e && e.stack || e); }
  try { ws && ws.close(); } catch (e) {}
  chrome.kill(); serveur.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}

  if (R.erreur) verifie('la page joue le parcours', false, R.erreur);
  const v = R.vue || {};
  verifie('vue Jour : « Réunion Google » porte le mot « Google » ; « Dentiste » non', /^Réunion GoogleGoogle/.test(v.google || '') && !/Google/.test(v.dentiste || ''), j(v));
  verifie('un rendez-vous de Google ne se glisse pas ; les autres si', j(v.deplacable) === j([false, true]), j(v.deplacable));
  const f = R.fiche || {};
  const SEUL = 'Ce rendez-vous vient de Google Agenda : change-le dans Google Agenda.';
  verifie('la fiche : « · Google » dans le titre, la phrase qui dit où le changer, un seul « Fermer » (celui du haut), ni Prévenir, ni crayon, ni « Ajouter un lieu », ni documents', /· Google$/.test(f.titre || '') && j(f.boutons) === j([]) && f.fermer === 1 && f.documents === false && (f.texte || '').indexOf(SEUL) > -1 && !(f.prevenir || '').trim() && f.crayons === 0 && f.ajouter === false, j(f));
  verifie('« Modifier » et « Supprimer » appelés quand même : refusés, avec la phrase ; le rendez-vous reste', j(f.toasts) === j([SEUL, SEUL]) && f.reste === true, j(f));
  verifie('la fiche d’un rendez-vous TimeCool garde Modifier et Supprimer (« Fermer » est en haut, mission 177)', f.autres && f.autres.length === 2 && /Modifier/.test(f.autres[0]) && /Supprimer/.test(f.autres[1]), j(f.autres));
  const c = R.charly || {};
  verifie('Charly supprime « Dentiste » mais laisse « Réunion Google », et le dit', j(c.apresSupp) === j([GG]) && (c.msgSupp || []).some((m) => m === '« Réunion Google » vient de Google Agenda : je n’y touche pas. Pour le supprimer : dans Google Agenda.'), j(c));
  verifie('Charly ne déplace pas « Réunion Google », et le dit', j(c.gPlace) === j(['2026-12-08', 15]) && j(c.msgDep) === j(['« Réunion Google » vient de Google Agenda : je n’y touche pas. Pour le déplacer : dans Google Agenda.']), j(c));
  const s = R.snap || {};
  verifie('l’agenda montré au modèle marque [Google], avec la règle (compte pour les créneaux, jamais déplacé ni annulé)', /\[Google\]/.test(s.ligne || '') && s.regle === true, j(s));
  const sy = R.sync || {};
  verifie('synchronisation : un rendez-vous de Google changé ici ne remonte pas', Array.isArray(sy.uids) && !sy.uids.some((u) => u.indexOf('rdv:gg_') === 0), j(sy));
  verifie('… et une suppression ici ne remonte jamais (règle dans le code)', /if \(type === 'rdv' && cle\.slice\(i \+ 1\)\.indexOf\('gg_'\) === 0\) return;/.test(page));
  const e = R.ecran || {};
  verifie('l’écran : « Laisser Charly lire tout mon Google Agenda », décochée par défaut, avec ce que ça fait', /Laisser Charly lire tout mon Google Agenda/.test(e.avant || '') && e.cochee === false && /Décoché : Charly ne voit pas votre Google Agenda/.test(e.avant || ''), j(e));
  verifie('cochée : enregistrée sur le serveur (lire_tout: true), le message dit ce qui arrive et comment arrêter', e.appels && e.appels.length === 1 && j(e.appels[0][2]) === j({ lire_tout: true })
    && (e.toasts || []).some((t) => t === '✅ C’est fait : vos rendez-vous Google des 30 prochains jours arrivent dans votre agenda, marqués « Google ». Pour arrêter : décochez la case.') && /Vos rendez-vous Google des 30 prochains jours sont dans votre agenda TimeCool/.test(e.apres || ''), j(e));
  const DC = 'Ce rendez-vous vient de Google Agenda : change-le dans Google Agenda.', JL = (x) => 'Je laisse « ' + x + ' » : il vient de Google Agenda.';
  ['p1', 'p2', 'p3'].forEach((k, i) => { const x = R[k] || {};
    verifie(['« supprime le dentiste »', '« annule le rendez-vous de demain à 10h »', '« supprime le salon du livre »'][i] + ' : le refus tout de suite, sans question ni « oui / non »', j(x.apres) === j([DC]) && x.attente === false && x.modele === 0, j(x)); });
  const p4 = R.p4 || {}, p4b = R.p4b || {};
  verifie('« annule ma journée de demain » : « Je laisse « Dentiste »… », puis la question pour « Réunion équipe » seule', p4.apres && p4.apres[0] === JL('Dentiste') && p4.apres.length === 2 && /Réunion équipe/.test(p4.apres[1]) && !/Dentiste/.test(p4.apres[1]) && /Tu veux annuler ce rendez-vous/.test(p4.apres[1]), j(p4));
  verifie('… « oui » : « Réunion équipe » supprimée, « Dentiste » inchangé', p4b.rdv && !p4b.rdv.some((r) => r[0] === 'Réunion équipe') && p4b.rdv.some((r) => r[0] === 'Dentiste' && r[1] === '2026-12-09' && r[2] === 10), j(p4b));
  const p5 = R.p5 || {}, p5b = R.p5b || {};
  verifie('« décale ma journée de demain d’une heure » : « Je laisse « Dentiste »… », puis la relecture de « Réunion équipe » seule', p5.apres && p5.apres[0] === JL('Dentiste') && p5.apres.length === 2 && /Réunion équipe/.test(p5.apres[1]) && !/Dentiste/.test(p5.apres[1]), j(p5));
  verifie('… « oui » : « Réunion équipe » à 15h, « Dentiste » toujours à 10h', p5b.rdv && p5b.rdv.some((r) => r[0] === 'Réunion équipe' && r[2] === 15) && p5b.rdv.some((r) => r[0] === 'Dentiste' && r[2] === 10), j(p5b));
  verifie('aucun rappel TimeCool pour un rendez-vous de Google (page et serveur)', /const upcomingEvents = events\.filter\(e => \(e\.date === today \|\| e\.date === tomorrow\) && !\(typeof tcEstGoogle171b === 'function' && tcEstGoogle171b\(e\)\)\)/.test(page)
    && /if \(!empty\(\$rdv\['google'\]\) \|\| strncmp\(\(string\) \$ligne\['uid'\], 'gg_', 3\) === 0\) \{\s+continue;/.test(api));
  verifie('Charly ne dit plus qu’il ne lit pas Google : il explique la case', page.indexOf("il ne lit pas Google. Pour reprendre ton ancien agenda") < 0 && /reply: 'Oui : menu ☰ → Synchroniser avec mon ancien agenda → coche « Laisser Charly lire tout mon Google Agenda »/.test(page)
    && /Tu lis Google Agenda SEULEMENT si la case « Laisser Charly lire tout mon Google Agenda » est cochée/.test(page));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})();
