// Mission 204 (Charles, 18/12 ; atelier vidéo, scénario « réunion de famille ») : Charly ne propose jamais un créneau commun
// dans le temps libre protégé de celui qui organise ; quand ses invités sont des contacts classés, les créneaux tombent dans
// les plages de LEUR catégorie chez lui, jusqu'à la fin de la plage (« Ma famille » 19h-21h : 19h et 20h).
// Sans invité classé, ou sans plage réglée pour eux : de 8h à 20h comme avant, sans son temps libre. Une heure dite par
// lui-même (mission 194) : vérifiée sans ses plages. Les plages des invités comptent toujours.
//  A. Les règles de l'API, exécutées sous PHP (creneauxCommuns et la confirmation).
//  B. La phrase de l'atelier dans la démonstration de Valérie, dans Chrome, sans réseau, vendredi 18/12/2026 à 10h.
// Noms inventés seulement. Usage : node verif-creneaux-plages204.js <index.html> <index.php>   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net'), cp = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
const api = fs.readFileSync(process.argv[3] || path.join(__dirname, '../../backend/api/index.php'), 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 900) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
function fonction(texte, nom) {
  let d = texte.indexOf('function ' + nom + '(');
  if (d < 0) return null;
  let n = 0;
  for (let j = texte.indexOf('{', d); j < texte.length; j++) {
    if (texte[j] === '{') n++;
    else if (texte[j] === '}') { n--; if (n === 0) return texte.slice(d, j + 1); }
  }
  return null;
}

console.log('-- A. Les règles de l API, sous PHP --');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);
verifie('la confirmation accepte jusqu à 23h, seulement dans les plages de l organisateur', /\$heure < 0 \|\| \$heure \+ \$duree > 23\)/.test(api)
  && /if \(\$heure < 8 \|\| \$heure \+ \$duree > 20\) \{\s*\$dispoOrg = dispoDuCompte\(\(int\) \$moi\['id'\]\);/.test(api));
verifie('la route lit mes_plages (false : heure dite par soi-même)', api.indexOf("$mesPlages = !(array_key_exists('mes_plages', $corps) && $corps['mes_plages'] === false);") > -1
  && api.indexOf('creneauxCommuns((int) $moi[\'id\'], $invites, $duree, $combien, $depuis, $jusqua, $parJour, $des, $mesPlages)') > -1);
verifie('la page : heure dite (mission 194) envoyée sans ses plages ; l appel au serveur transmet mes_plages',
  page.indexOf("combien: 12, par_jour: 12, mes_plages: false })") > -1 && page.indexOf('if (options && options.mes_plages === false) corps.mes_plages = false;') > -1);
const PHP = ['/opt/plesk/php/8.3/bin/php', '/opt/plesk/php/8.2/bin/php', '/usr/bin/php'].find((p) => fs.existsSync(p));
const noms = ['memeReference', 'fichesDe', 'categoriesToutesPourRdv', 'rdvPlagesParJour', 'rdvOccupation', 'creneauEstLibre', 'plagesDeCategorie',
  'retirerPlages', 'dispoPlagesDuJour', 'dispoDuCompte', 'heuresPermisesDuJour', 'personneDisponible', 'categoriesOrganisateurGroupe',
  'organisateurAPlages', 'heuresOrganisateurDuJour', 'creneauxCommuns'];
const src = noms.map((n) => fonction(api, n));
verifie('les fonctions existent dans l API', src.every(Boolean), noms.filter((n, i) => !src[i]).join(','));
if (!PHP) console.log('  (PHP absent : partie A sous PHP non jouée sur ce poste)');
if (PHP && src.every(Boolean)) {
  const h = `<?php
declare(strict_types=1);
date_default_timezone_set('Europe/Paris');
class Empreinte {
  public static function normaliserTelephone(string $t): string { return preg_replace('/\\D+/', '', $t) ?? ''; }
  public static function normaliserEmail(string $e): string { return strtolower(trim($e)); }
}
class Db {
  public static array $fiches = [];
  public static array $dispo = [];
  public static array $rdv = [];
  public static function tous(string $s, array $p = []): array {
    if (str_contains($s, 'type = "contact"')) { return array_map(static fn($c) => ['contenu' => json_encode($c)], self::$fiches[$p[0]] ?? []); }
    return array_map(static fn($c) => ['contenu' => json_encode($c)], self::$rdv[$p[0]] ?? []);
  }
  public static function un(string $s, array $p = []): ?array {
    $d = self::$dispo[$p[0]] ?? null;
    return $d === null ? null : ['contenu' => json_encode(['id' => 'x', 'v' => json_encode($d)])];
  }
}
${src.join('\n')}
$res = []; function t(string $n, bool $ok, string $d = ''): void { global $res; $res[] = [$n, $ok, $d]; }
$tous = [1, 2, 3, 4, 5, 6, 7];
// Lundi prochain, puis sept jours : chaque jour de la semaine une fois.
$lundi = date('Y-m-d', strtotime('next monday'));
$dimanche = date('Y-m-d', strtotime('+6 day', strtotime($lundi)));
$heures = static function (array $c): array { $o = []; foreach ($c as $x) { $o[$x['date']][] = $x['heure']; } return $o; };
$cherche = static fn(array $inv, int $duree = 1, bool $mesPlages = true, int $des = 8): array => creneauxCommuns(1, $inv, $duree, 100, $lundi, $dimanche, 12, $des, $mesPlages);
// L'organisateur (1) : comme la démonstration (« Ma famille » tous les jours 19h-21h et dimanche 11h-17h ; temps libre dimanche 7h-12h, chaque soir 21h-23h59).
$dispoOrg = ['famille' => [['jours' => $tous, 'debut' => '19:00', 'fin' => '21:00'], ['jours' => [7], 'debut' => '11:00', 'fin' => '17:00']],
  'travail' => [['jours' => [1, 2, 3, 4, 5], 'debut' => '09:00', 'fin' => '12:00']],
  'personnel' => [['jours' => [7], 'debut' => '07:00', 'fin' => '12:00'], ['jours' => $tous, 'debut' => '21:00', 'fin' => '23:59']]];
// Deux invités (2, 3), libres et ouverts toute la journée de leur côté.
$ouvert = ['famille' => [['jours' => $tous, 'debut' => '00:00', 'fin' => '23:59']]];
Db::$dispo = [1 => $dispoOrg, 2 => $ouvert, 3 => $ouvert];
$A = ['id' => 2, 'prenom' => 'Alice', 'categories' => ['famille'], 'compte' => ['reference' => 'REFA', 'telephone' => '', 'email' => '']];
$B = ['id' => 3, 'prenom' => 'Basile', 'categories' => ['famille'], 'compte' => ['reference' => 'REFB', 'telephone' => '', 'email' => '']];
$ficheA = ['id' => 'fa', 'referenceCompte' => 'REFA', 'categories' => ['famille']];
$ficheB = ['id' => 'fb', 'referenceCompte' => 'REFB', 'categories' => ['famille']];

// 1. Invités classés « Ma famille » : seulement ses plages famille, jusqu'à leur fin, jamais son temps libre.
Db::$fiches = [1 => [$ficheA, $ficheB]];
$h = $heures($cherche([$A, $B]));
t('famille : chaque soir de semaine, 19h et 20h (la plage fait la fenêtre, jusqu à 21h)', ($h[$lundi] ?? null) === [19, 20], json_encode($h));
t('famille : dimanche, 12h à 16h puis 19h et 20h (11h est dans son temps libre de 7h à 12h)', ($h[$dimanche] ?? null) === [12, 13, 14, 15, 16, 19, 20], json_encode($h[$dimanche] ?? null));
t('famille : jamais 8h, jamais dans le temps libre', !array_filter($cherche([$A, $B]), static fn($c) => $c['heure'] < 12 || $c['heure'] >= 21));
t('famille, deux heures : 19h-21h tient dans la plage', in_array(19, $heures($cherche([$A, $B], 2))[$lundi] ?? [], true) && !in_array(20, $heures($cherche([$A, $B], 2))[$lundi] ?? [], true));
// 2. Ses plages travail ne servent pas à sa famille.
t('famille : rien entre 9h et 12h un lundi (ce sont les plages travail)', !array_intersect($h[$lundi] ?? [], [9, 10, 11]));
// 3. Les plages des invités comptent toujours : Basile n'est ouvert qu'à 20h.
Db::$dispo[3] = ['famille' => [['jours' => $tous, 'debut' => '20:00', 'fin' => '21:00']]];
$c = $cherche([$A, $B]);
$lun = array_values(array_filter($c, static fn($x) => $x['date'] === $lundi));
t('les plages de l invité comptent : lundi 20h pour tous, 19h sans Basile', count($lun) === 2 && $lun[0]['heure'] === 20 && $lun[0]['manquants'] === [] && $lun[1]['heure'] === 19 && $lun[1]['manquants'] === ['Basile'], json_encode($lun));
Db::$dispo[3] = $ouvert;
// 4. Un seul invité porte la pastille « Mon temps libre » : le temps libre reste protégé ; tous la portent : dimanche 11h possible.
Db::$fiches = [1 => [$ficheA, $ficheB + ['categories' => ['famille', 'personnel']]]];
Db::$fiches[1][1]['categories'] = ['famille', 'personnel'];
t('pastille « temps libre » sur un seul invité : dimanche 11h reste protégé', !in_array(11, $heures($cherche([$A, $B]))[$dimanche] ?? [], true));
Db::$fiches[1][0]['categories'] = ['famille', 'personnel'];
t('pastille « temps libre » sur tous les invités : dimanche 11h possible', in_array(11, $heures($cherche([$A, $B]))[$dimanche] ?? [], true));
// 5. Aucun invité classé chez lui : de 8h à 20h comme avant, sans son temps libre (dimanche avant 12h).
Db::$fiches = [1 => []];
$h = $heures($cherche([$A, $B]));
t('non classés : lundi de 8h à 19h, comme avant', ($h[$lundi] ?? null) === range(8, 19), json_encode($h[$lundi] ?? null));
t('non classés : dimanche à partir de 12h (son temps libre de 7h à 12h est protégé)', ($h[$dimanche] ?? null) === range(12, 19), json_encode($h[$dimanche] ?? null));
// 6. Invités classés, mais aucune plage réglée pour leur catégorie : comme 5.
Db::$fiches = [1 => [$ficheA, $ficheB]];
Db::$dispo[1] = ['personnel' => $dispoOrg['personnel']];
$h = $heures($cherche([$A, $B]));
t('classés sans plage famille réglée : de 8h à 20h sans le temps libre', ($h[$lundi] ?? null) === range(8, 19) && ($h[$dimanche] ?? null) === range(12, 19), json_encode($h));
// 7. Rien de réglé du tout : exactement comme avant.
Db::$dispo[1] = [];
t('aucun réglage : de 8h à 20h, comme avant', ($heures($cherche([$A, $B]))[$dimanche] ?? null) === range(8, 19));
// 8. Une heure dite par lui-même (mission 194, mes_plages = false) : sans ses plages ni son temps libre, de 8h à 20h.
Db::$dispo[1] = $dispoOrg;
t('heure dite par soi-même : dimanche 8h vérifiée (son choix)', ($heures($cherche([$A, $B], 1, false))[$dimanche] ?? null) === range(8, 19));
// 9. « Après le boulot » (dès 18h) avec ses plages : 19h et 20h.
t('dès 18h avec ses plages famille : 19h et 20h', ($heures($cherche([$A, $B], 1, true, 18))[$lundi] ?? null) === [19, 20]);
// 10. Un invité classé, l'autre pas : la catégorie du classé.
Db::$fiches = [1 => [$ficheA]];
t('un invité classé famille, l autre pas : les plages famille', ($heures($cherche([$A, $B]))[$lundi] ?? null) === [19, 20]);
echo json_encode($res);
`;
  const f = path.join(os.tmpdir(), 'verif-plages204-' + process.pid + '.php');
  fs.writeFileSync(f, h);
  const lint = cp.spawnSync(PHP, ['-l', f], { encoding: 'utf8' });
  verifie('harnais valide', lint.status === 0, lint.stdout + lint.stderr);
  const r = cp.spawnSync(PHP, [f], { encoding: 'utf8' });
  try { fs.unlinkSync(f); } catch (e) {}
  let res = null; try { res = JSON.parse(r.stdout); } catch (e) {}
  verifie('PHP s exécute (mode strict)', Array.isArray(res), (r.stderr || r.stdout).slice(0, 400));
  if (Array.isArray(res)) res.forEach((x) => verifie(x[0], x[1] === true, x[2]));
}

console.log('');
console.log('-- B. La phrase de l atelier, dans la démonstration (Chrome, sans réseau, vendredi 18/12/2026 à 10h) --');
const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) { console.log('NON JOUÉ : pas de Chrome sur ce poste'); process.exit(1); }
const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
const compte = JSON.stringify({ firstname: 'Lou', lastname: 'Essai', email: 'lou.essai204@exemple-timecool.fr', reference: 'REFESSAI204' });
const PREPARER = "(function () { var V = Date, T = new V(2026, 11, 18, 10, 0, 0).getTime(), t0 = V.now();"
  + " window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new V(T + (V.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(V, [null].concat([].slice.call(arguments)))) : new V(T + (V.now() - t0)); };"
  + " window.Date.prototype = V.prototype; window.Date.now = function () { return T + (V.now() - t0); }; window.Date.UTC = V.UTC; window.Date.parse = V.parse; })();"
  + " try { if (!sessionStorage.getItem('__p204')) { localStorage.clear(); localStorage.setItem('timecool_user_account', " + JSON.stringify(compte) + ");"
  + " localStorage.setItem('timecool_session_active', 'true'); localStorage.setItem('tc_onboarding_done', '1'); localStorage.setItem('tc_permissions_shown', '1');"
  + " sessionStorage.setItem('__p204', '1'); } } catch (e) {}";
const MONDE = "document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
  + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
  + " try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; } catch (e) {}";
const ATT = (ms) => ' await new Promise(function (r) { setTimeout(r, ' + ms + '); });';
const DER = ' const der = function () { return charlyIA.history[charlyIA.history.length - 1] || {}; };'
  + ' const attendre = async function (f, ms) { for (let i = 0; i < ms / 200; i++) { if (f()) return true; await new Promise(function (r) { setTimeout(r, 200); }); } return false; };'
  + ' const texte = function (m) { return String((m && m.content) || "").replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim(); };';
const PHRASE = 'Charly, organise-moi une réunion de famille au domicile de mes parents, avec Camille, Hugo, Julien et Monique. Tu trouveras leurs coordonnées dans mes contacts.';

(async () => {
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-204-'));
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
    // « Voir la démonstration », puis « Lancer la démonstration ».
    R.demo = await js(MONDE + " navigate('assistant');" + ATT(400) + " charlyIA.history.length = 0; renderCharlyChat(); document.getElementById('tcDemoEntete173').click(); (document.getElementById('tcFenetreDemo185Lancer') || { click: function () {} }).click();" + ATT(3500)
      + " return { valerie: !!(_tcDemo && _tcDemo.valerie) };");
    // La phrase de l'atelier, puis « En personne ».
    R.famille = await js(DER + " if (typeof _tcQuestionnaire !== 'undefined' && _tcQuestionnaire) tcQuestionnaireArreter(); const n0 = charlyIA.history.length;"
      + " document.getElementById('charlyInput').value = " + JSON.stringify(PHRASE) + "; await charlySendMessage();"
      + " await attendre(function () { return charlyIA.history.some(function (m) { return m && m._questionType && m._questionType.etat === 'choix'; }) || !!(der()._groupe); }, 20000);"
      + " const q = charlyIA.history.slice().reverse().find(function (m) { return m && m._questionType; });"
      + " if (q && q._questionType.etat === 'choix') await tcRepondreTypeGroupe(q._questionType.id, 'physique');"
      + " await attendre(function () { return !!(der()._groupe && der()._groupe.etat === 'choix'); }, 30000);"
      + " const g = der()._groupe;"
      + " return { question: !!q, bulles: charlyIA.history.slice(n0).map(texte), creneaux: g ? g.creneaux.map(function (c) { return { date: c.date, heure: c.heure, manquants: c.manquants }; }) : null,"
      + "  carte: g ? tcRendreGroupe(der()).replace(/<[^>]+>/g, ' ').replace(/\\s+/g, ' ').trim() : '' };");
    // Le temps libre de Valérie, sans invité classé : hors démonstration de catégorie, dimanche jamais avant 12h.
    R.nonClasses = await js(" const refs = contactsList.filter(function (c) { return c.exemple && ['Camille', 'Julien', 'Monique'].indexOf(c.firstname || String(c.name).split(' ')[0]) > -1; }).map(function (c) { return c.referenceCompte; });"
      + " const sauve = contactsList.map(function (c) { return c.categories; }); contactsList.forEach(function (c) { if (refs.indexOf(c.referenceCompte) > -1) c.categories = []; });"
      + " const r = await TC_BACKEND.proposerRdvGroupe(refs, 1, 'physique', { combien: 40, par_jour: 12 });"
      + " contactsList.forEach(function (c, i) { c.categories = sauve[i]; });"
      + " const r2 = await TC_BACKEND.proposerRdvGroupe(refs, 1, 'physique', { combien: 40, par_jour: 12 });"
      + " const r3 = await TC_BACKEND.proposerRdvGroupe(refs, 1, 'physique', { combien: 40, par_jour: 12, mes_plages: false });"
      + " const dim = function (l) { return l.creneaux.filter(function (c) { return c.date === '2026-12-20'; }).map(function (c) { return c.heure; }); };"
      + " return { refs: refs.length, sans: dim(r), avec: dim(r2), dite: dim(r3), autres: r2.creneaux.filter(function (c) { return new Date(c.date + 'T12:00:00').getDay() !== 0; }).map(function (c) { return c.heure; }) };");
  } catch (e) {
    R.exception = String(e && e.stack || e);
  } finally {
    try { ws && ws.close(); } catch (e) {}
    try { chrome.kill(); } catch (e) {}
    serveur.close();
    setTimeout(() => { try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {} }, 800);
  }
  const j = JSON.stringify;
  verifie('la démonstration de Valérie est lancée', R.demo && R.demo.valerie === true, j(R.demo || R.exception));
  const f = R.famille || {};
  const cr = f.creneaux || [];
  const dansFamille = (c) => { const js = new Date(c.date + 'T12:00:00').getDay(); return c.heure === 19 || c.heure === 20 || (js === 0 && c.heure >= 12 && c.heure <= 16); };
  verifie('atelier : la phrase passe par la question « Par téléphone, en personne ou en visio ? » (sans modèle)', f.question === true, j(f.bulles));
  verifie('atelier : trois créneaux proposés', cr.length === 3, j(f));
  verifie('atelier : tous dans « Ma famille » (19h ou 20h, ou dimanche de 12h à 16h ; jamais dimanche 8h)', cr.length === 3 && cr.every(dansFamille), j(cr));
  verifie('atelier : le premier sur le week-end qui vient (samedi 19 ou dimanche 20 décembre)', cr.length > 0 && (cr[0].date === '2026-12-19' || cr[0].date === '2026-12-20'), j(cr));
  verifie('atelier : la carte dit les mêmes heures (19h, 20h, ou de 12h à 16h)', cr.length === 3 && cr.every((c) => f.carte.indexOf(c.heure + 'h') > -1), f.carte);
  const n = R.nonClasses || {};
  verifie('sans catégorie : dimanche jamais avant 12h (son temps libre), jusqu à 19h', Array.isArray(n.sans) && n.sans.length > 0 && n.sans.every((h) => h >= 12 && h <= 19), j(n));
  verifie('classés « Ma famille » : dimanche seulement de 12h à 16h, 19h et 20h (hors de ses rendez-vous)', Array.isArray(n.avec) && n.avec.length > 0 && n.avec.every((h) => (h >= 12 && h <= 16) || h === 19 || h === 20), j(n));
  verifie('classés « Ma famille » : les autres jours, 19h ou 20h seulement', Array.isArray(n.autres) && n.autres.length > 0 && n.autres.every((h) => h === 19 || h === 20), j(n.autres));
  verifie('heure dite par soi-même (mes_plages false) : dimanche dès 8h, comme avant', Array.isArray(n.dite) && n.dite[0] === 8, j(n.dite));
  console.log('');
  console.log('Bilan : ' + ok + ' OK, ' + ko + ' KO');
  process.exit(ko ? 1 : 0);
})();
