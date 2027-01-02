require('./comptes-jetables'); // les comptes créés ici sont effacés en fin de passage
// Mission 236 (Charles, 02/01) : mesurer quels écrans sont ouverts et où les gens s'arrêtent, sans nom, stocké chez nous.
// A. L'API et la migration 024, lues.  B. Les fonctions de l'API jouées par PHP (exclusions, rang du jour, lignes gardées).
// C. L'API locale (php -S) : sans session refusé ; un compte de test n'est jamais compté ; l'onglet Usage réservé à l'administrateur.
// D. Dans Chrome : la file, les gestes une fois par jour, l'envoi groupé sans nom, l'échec silencieux, l'onglet « Usage ».
// Usage : node verif-mesures236.js <index.html> [index.php]   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), net = require('net'), http = require('http');
const cp = require('child_process');
const RACINE = path.join(__dirname, '../..');
const page = fs.readFileSync(process.argv[2] || path.join(RACINE, 'app/src/main/assets/index.html'), 'utf8');
const FICHIER_API = process.argv[3] || path.join(RACINE, 'backend/api/index.php');
const api = fs.readFileSync(FICHIER_API, 'utf8');
const SQL = path.join(path.dirname(FICHIER_API), '../sql/024_mesures_usage.sql');
const sqlMig = fs.existsSync(SQL) ? fs.readFileSync(SQL, 'utf8') : '';
const PHP = ['/opt/plesk/php/8.3/bin/php', '/usr/bin/php'].find((x) => fs.existsSync(x));
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const j = (x) => JSON.stringify(x === undefined ? null : x);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
function fonction(nom, src) {
  src = src || page;
  const i = src.search(new RegExp('(async )?function ' + nom + '\\('));
  if (i < 0) return '';
  let n = 0;
  for (let k = src.indexOf('{', i); k < src.length; k++) {
    if (src[k] === '{') n++;
    else if (src[k] === '}') { n--; if (n === 0) return src.slice(i, k + 1); }
  }
  return '';
}
function entre(src, debut, fin) { const i = src.indexOf(debut); if (i < 0) return ''; const k = src.indexOf(fin, i + debut.length); return k < 0 ? '' : src.slice(i, k); }

const ECRANS = ['calendar', 'assistant', 'contacts', 'conv', 'messages', 'tasks', 'birthdays', 'holidays', 'calendars', 'dispo', 'google',
  'importagenda', 'documents', 'demarches', 'profile', 'settings', 'help', 'privacy', 'cgu', 'pros', 'premium', 'dashboard', 'configpro',
  'charly-quiz', 'aiconfig', 'auth-welcome', 'auth-signup', 'auth-verify-method', 'auth-verify-code', 'auth-login', 'auth-oubli',
  'auth-oubli-code', 'auth-success', 'auth-provenance'];
const GESTES = ['ouverture', 'inscription_finie', 'contacts_importes', 'rdv_cree', 'phrase_charly', 'reglages_ouverts'];

console.log('-- A. L API et la migration 024, lues --');
const listePhp = (nom) => { const m = api.match(new RegExp('const ' + nom + ' = \\[([\\s\\S]*?)\\];')); return m ? (m[1].match(/'([^']+)'/g) || []).map((x) => x.slice(1, -1)) : []; };
const listePage = (nom) => { const m = page.match(new RegExp('const ' + nom + ' = \\[([\\s\\S]*?)\\];')); return m ? (m[1].match(/'([^']+)'/g) || []).map((x) => x.slice(1, -1)) : []; };
verifie('la même liste d écrans dans la page et dans l API', j(listePhp('MESURE_ECRANS')) === j(ECRANS) && j(listePage('TC_MESURE_ECRANS_236')) === j(ECRANS), j([listePhp('MESURE_ECRANS'), listePage('TC_MESURE_ECRANS_236')]));
verifie('la même liste de gestes dans la page et dans l API', j(listePhp('MESURE_GESTES')) === j(GESTES) && j(listePage('TC_MESURE_GESTES_236')) === j(GESTES));
const idsPages = Array.from(new Set((page.match(/<div class="page[^"]*" id="page-([a-z0-9-]+)"/g) || []).map((x) => x.match(/id="page-([a-z0-9-]+)"/)[1])));
verifie('chaque page de l appli est dans la liste des écrans, et rien d autre', idsPages.length > 30 && j(idsPages.slice().sort()) === j(ECRANS.slice().sort()), j(idsPages.filter((x) => ECRANS.indexOf(x) < 0)) + ' / ' + j(ECRANS.filter((x) => idsPages.indexOf(x) < 0)));
const libelles = page.match(/const TC_MESURE_LIBELLES_236 = \{([\s\S]*?)\};/);
verifie('chaque écran a un nom en français pour l administrateur', !!libelles && ECRANS.every((e) => libelles[1].indexOf("'" + e + "':") >= 0));
verifie('migration 024 : rejouable, une seule table, exactement les 7 colonnes permises', /CREATE TABLE IF NOT EXISTS mesures_usage \(/.test(sqlMig)
  && j((entre(sqlMig, 'CREATE TABLE IF NOT EXISTS mesures_usage (', ') ENGINE').match(/^\s{2}([a-z_]+)\s+[A-Z]/gm) || []).map((x) => x.trim().split(/\s+/)[0])) === j(['id', 'nom', 'le', 'visite', 'rang_jour', 'provenance', 'appareil']));
const ddl = entre(sqlMig, 'CREATE TABLE', 'ENGINE');
verifie('migration 024 : ni compte, ni e-mail, ni téléphone, ni adresse IP, ni texte, aucune clé vers comptes', ddl.length > 100 && !/compte|email|telephone|ip\b|adresse|texte|titre|message|REFERENCES/i.test(ddl), ddl);
const route = entre(api, "    case 'POST /mesures':", "    case 'POST /compte/provenance':");
verifie('POST /mesures : session exigée, lignes de mesureLignes, gardées seulement si la table existe', /\$compte = Auth::compte\(\);/.test(route) && /mesureLignes\(Entree::corps\(\), \$compte, time\(\)\)/.test(route) && /if \(\$lignes && tableMesures\(\)\)/.test(route));
verifie('POST /mesures : l insertion n écrit que nom, le (à la minute), visite, rang_jour, provenance, appareil', /INSERT INTO mesures_usage \(nom, le, visite, rang_jour, provenance, appareil\) VALUES/.test(route) && /DATE_FORMAT\(NOW\(\), '%Y-%m-%d %H:%i:00'\)/.test(route));
verifie('POST /mesures : jamais d erreur pour la page (catch, puis Rep::ok)', /catch \(Throwable \$e\)/.test(route) && /Rep::ok\(\['gardes' => \$gardes\]\);/.test(route) && !/Rep::erreur/.test(route));
verifie('purge : plus de 13 mois effacés, à la lecture de l onglet et de temps en temps à l écriture', /DELETE FROM mesures_usage WHERE le < NOW\(\) - INTERVAL ' \. MESURE_GARDE_MOIS \. ' MONTH/.test(fonction('mesuresPurger', api)) && /const MESURE_GARDE_MOIS = 13;/.test(api) && /random_int\(1, 50\) === 1\) \{\s+mesuresPurger\(\);/.test(route));
const usage = entre(api, "    case 'GET /admin/usage':", "    case 'GET /admin/petite-ia':");
verifie('GET /admin/usage : réservé à l administrateur ; sans la table, « pret » faux', /if \(\(int\) \(\$moi\['admin'\] \?\? 0\) !== 1\) \{\s+Rep::erreur\(403/.test(usage) && /if \(!tableMesures\(\)\) \{\s+Rep::ok\(\['pret' => false\]\);/.test(usage) && /mesuresPurger\(\);/.test(usage));
verifie('GET /admin/usage : visites distinctes sur 7 et 30 jours, dernier écran de la visite, entonnoir du premier jour', /COUNT\(DISTINCT CASE WHEN le >= NOW\(\) - INTERVAL 7 DAY THEN visite END\) AS visites_7/.test(usage)
  && /MAX\(id\) AS id FROM mesures_usage/.test(usage) && /SUM\(nom = 'ouverture' AND rang_jour = 7\) AS jour_7/.test(usage) && /SUM\(nom = 'contacts_importes' AND rang_jour = 0\)/.test(usage));
verifie('l API ne lit ni l adresse IP ni un texte pour la mesure', !/REMOTE_ADDR|HTTP_X_FORWARDED|texte|titre/.test(route + fonction('mesureLignes', api)));
if (PHP) { const l = cp.spawnSync(PHP, ['-l', FICHIER_API], { encoding: 'utf8' }); verifie('l API se lit sans erreur de syntaxe', l.status === 0, (l.stdout || '') + (l.stderr || '')); }
else verifie('l API se lit sans erreur de syntaxe (NON JOUÉ : pas de PHP sur ce poste)', false);

console.log('-- A bis. La politique de confidentialité de l appli le dit (textes du site, mot pour mot) --');
const confi = entre(page, '<div class="page" id="page-privacy">', '<div class="menu-overlay" id="menuOverlay"');
verifie('date de mise à jour : Janvier 2027, version 7.0', confi.indexOf('Dernière mise à jour : Janvier 2027 — Version 7.0</div>') >= 0 && confi.indexOf('Août 2026') < 0);
// Charles (02/01, par le chef de projet) : en phase de test, aucune mention reliée à un avocat sur les lignes de date (CGU, confidentialité).
verifie('lignes de date des CGU et de la confidentialité : plus de « validée par les conseils juridiques »', !/conseils juridiques/.test(page)
  && page.indexOf('Dernière mise à jour : Août 2026 — Version 6.0</div>') > 0);
verifie('section 14 : « Mesure d audience » renvoie à la section 21', confi.indexOf("<li><b>Mesure d'audience</b> : mesure d'usage interne, sur notre serveur, sans service extérieur ni cookie (voir section 21).</li>") >= 0 && confi.indexOf('consentement si applicable') < 0);
const s21 = entre(confi, "21. Mesure d'usage de l'application</h2>", '</ul>');
verifie('section 21 : les cinq lignes du site, dont « Une ligne n est reliée à aucun compte. », après la section 19', confi.indexOf('19. Contact RGPD') < confi.indexOf('21. Mesure d') && [
  "Pour améliorer l'application, nous comptons quels écrans sont ouverts et quelles étapes sont franchies.",
  "<li><b>Ce que nous notons</b> : le nom de l'écran ou de l'étape, le jour et l'heure, un numéro tiré au hasard qui change à chaque ouverture de l'application, le nombre de jours depuis l'inscription, la façon dont la personne a connu TimeCool si elle l'a dit, et le type d'appareil (web, Android, iPhone).</li>",
  "<li><b>Ce que nous ne notons jamais</b> : le compte, le nom, le téléphone, l'e-mail, l'adresse IP, ce que la personne écrit, ses rendez-vous, ce qu'elle dit à Charly. Une ligne n'est reliée à aucun compte.</li>",
  "<li><b>Étapes comptées</b> : l'ouverture de l'application, l'inscription terminée, les contacts importés, un rendez-vous créé, la première phrase à Charly, l'ouverture des réglages.</li>",
  "<li><b>Où et combien de temps</b> : tout reste sur notre serveur en Europe. Aucun service extérieur, aucun cookie, aucune publicité. Les lignes sont effacées après 13 mois.</li>"
].every((t) => s21.indexOf(t) >= 0) && (s21.match(/<li>/g) || []).length === 5, s21.slice(0, 300));

console.log('-- B. Les fonctions de l API, jouées par PHP --');
if (!PHP) verifie('PHP (NON JOUÉ : pas de PHP sur ce poste)', false);
else {
  const consts = ['MESURE_ECRANS', 'MESURE_GESTES', 'MESURE_APPAREILS'].map((n) => (api.match(new RegExp('const ' + n + ' = \\[[\\s\\S]*?\\];')) || [''])[0]).join('\n')
    + '\nconst MESURE_PAQUET_MAX = 50;\n';
  const src = '<?php\n' + consts + ['mesureExclue', 'mesureRangJour', 'mesureLignes'].map((n) => fonction(n, api)).join('\n') + `
$t = gmmktime(10, 0, 0, 1, 2, 2027);   // 02/01/2027, 11h à Paris
$c = ['email' => 'paul@exemple.fr', 'admin' => 0, 'cree_le' => '2027-01-01 22:30:00', 'provenance' => 'tiktok', 'range_tests_le' => null, 'prenom' => 'Paul', 'telephone' => '+33600000000', 'id' => 42];
$ok = ['visite' => '0123456789abcdef', 'appareil' => 'android', 'noms' => ['calendar', 'ouverture', 'inconnu', 5, 'rdv_cree', ['x']]];
$r = [];
$r['normal'] = mesureLignes($ok, $c, $t);
$r['minuit'] = mesureLignes($ok, ['cree_le' => '2027-01-01 23:30:00'] + $c, $t);
$r['sansProv'] = mesureLignes($ok, ['provenance' => null] + $c, $t);
foreach (['x@exemple-timecool.fr', 'X@Exemple-Test.fr', 'y@exemple-timecool.test', 'sonde.a@gmail.com', 'e2erdv1@gmail.com'] as $k => $e) { $r['test' . $k] = mesureLignes($ok, ['email' => $e] + $c, $t); }
$r['admin'] = mesureLignes($ok, ['admin' => 1] + $c, $t);
$r['range'] = mesureLignes($ok, ['range_tests_le' => '2026-12-01 10:00:00'] + $c, $t);
$r['visite'] = mesureLignes(['visite' => 'ABC'] + $ok, $c, $t);
$r['appareil'] = mesureLignes(['appareil' => 'windows'] + $ok, $c, $t);
$r['noms'] = mesureLignes(['noms' => 'calendar'] + $ok, $c, $t);
$r['pasTableau'] = mesureLignes('x', $c, $t);
$r['soixante'] = count(mesureLignes(['noms' => array_fill(0, 60, 'calendar')] + $ok, $c, $t));
$r['ete'] = mesureRangJour('2026-03-28 12:00:00', gmmktime(12, 0, 0, 3, 30, 2026));
$r['hiver'] = mesureRangJour('2026-10-24 12:00:00', gmmktime(12, 0, 0, 11, 1, 2026));
$r['futur'] = mesureRangJour('2027-02-01 00:00:00', $t);
echo json_encode($r);
`;
  const fic = path.join(os.tmpdir(), 'tc-m236-' + process.pid + '.php');
  fs.writeFileSync(fic, src);
  const x = cp.spawnSync(PHP, [fic], { encoding: 'utf8' });
  try { fs.unlinkSync(fic); } catch (e) {}
  let r = {};
  try { r = JSON.parse(x.stdout); } catch (e) { verifie('les fonctions se jouent', false, (x.stdout || '') + (x.stderr || '')); }
  verifie('un paquet normal : les noms connus seulement, chacun [nom, visite, rang, provenance, appareil]', j(r.normal) === j([['calendar', '0123456789abcdef', 1, 'tiktok', 'android'], ['ouverture', '0123456789abcdef', 1, 'tiktok', 'android'], ['rdv_cree', '0123456789abcdef', 1, 'tiktok', 'android']]), j(r.normal));
  verifie('rien du compte ne part dans une ligne (ni id, ni nom, ni e-mail, ni téléphone)', !/42|Paul|paul@|\+336/.test(j(r.normal)));
  verifie('rang du jour à l heure de Paris : inscrit le 02/01 à 0h30 (Paris) = jour 0 ; la veille à 23h30 = jour 1', r.minuit && r.minuit[0] && r.minuit[0][2] === 0 && r.normal && r.normal[0] && r.normal[0][2] === 1, j([r.minuit, r.normal]));
  verifie('provenance non renseignée : vide (NULL)', r.sansProv && r.sansProv[0] && r.sansProv[0][3] === null);
  verifie('comptes de test exclus (adresses d essai, « sonde. », « e2erdv »)', [0, 1, 2, 3, 4].every((k) => j(r['test' + k]) === '[]'), j([r.test0, r.test1, r.test2, r.test3, r.test4]));
  verifie('administrateur et compte rangé dans Tests exclus', j(r.admin) === '[]' && j(r.range) === '[]');
  verifie('paquet illisible : rien (visite, appareil, noms)', j(r.visite) === '[]' && j(r.appareil) === '[]' && j(r.noms) === '[]' && j(r.pasTableau) === '[]');
  verifie('50 noms au plus par paquet', r.soixante === 50, r.soixante);
  verifie('rang du jour juste aux changements d heure (mars, octobre), jamais négatif', r.ete === 2 && r.hiver === 8 && r.futur === 0, j([r.ete, r.hiver, r.futur]));
}

function sql(q) {
  const r = cp.spawnSync('mysql', ['--no-defaults', '-u', 'claudecode', '-N', '-r', '-e', q, 'timecool_prod'], { encoding: 'utf8' });
  if (r.status !== 0) { const r2 = cp.spawnSync('mysql', ['-N', '-r', '-e', q, 'timecool_prod'], { encoding: 'utf8' }); return (r2.stdout || '').trim(); }
  return (r.stdout || '').trim();
}
function portLibre() { return new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); }); }
const enfants = [];
process.on('exit', () => { for (const e of enfants) { try { e.kill(); } catch (x) {} } });
async function appel(base, methode, chemin, corps, jeton) {
  const r = await fetch(base + chemin, { method: methode, headers: Object.assign({ 'Content-Type': 'application/json' }, jeton ? { Authorization: 'Bearer ' + jeton } : {}), body: corps === undefined ? undefined : JSON.stringify(corps) });
  const texte = await r.text(); let d = null; try { d = JSON.parse(texte); } catch (x) {}
  return { code: r.status, d, texte };
}

(async () => {
  console.log('-- C. L API locale --');
  if (!PHP || !fs.existsSync(path.join(RACINE, 'backend/private/config.php'))) { verifie('API locale (configuration absente : lancer api-locale.sh demarrer)', false); }
  else {
    const port = await portLibre();
    const e = cp.spawn(PHP, ['-S', '127.0.0.1:' + port, 'backend/api/index.php'], { cwd: RACINE, env: process.env, stdio: 'ignore' });
    enfants.push(e);
    const base = 'http://127.0.0.1:' + port;
    for (let i = 0; i < 50; i++) { try { await fetch(base + '/mesures'); break; } catch (x) { await pause(100); } }
    const stamp = Date.now();
    let compte = null;
    for (let essai = 0; essai < 6 && !compte; essai++) {
      const id = { prenom: 'Sonde', nom: 'Mesure', ville: 'Lyon', code_postal: '69001', email: 'sonde.mesure' + stamp + essai + '@exemple-timecool.fr', telephone: '+3363998' + String(Math.floor(Math.random() * 10000)).padStart(4, '0'), mot_de_passe: 'Motdepasse-mesure-1' };
      const a = await appel(base, 'POST', '/inscription', id);
      if ((a.code === 200 || a.code === 201) && a.d && a.d.session) compte = { jeton: a.d.session.jeton, email: id.email };
    }
    verifie('compte d essai créé', !!compte);
    const visite = Array.from({ length: 16 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
    const paquet = { visite: visite, appareil: 'web', noms: ['calendar', 'ouverture', 'phrase_charly'] };
    let r = await appel(base, 'POST', '/mesures', paquet);
    verifie('sans session : refusé (401)', r.code === 401, r.code);
    const table = sql("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'mesures_usage'") === '1';
    if (compte) {
      r = await appel(base, 'POST', '/mesures', paquet, compte.jeton);
      verifie('compte de test : accepté sans erreur, rien gardé (gardes 0)', r.code === 200 && r.d && r.d.ok === true && r.d.gardes === 0, r.texte);
      r = await appel(base, 'POST', '/mesures', { visite: 'pas bon', noms: 'x' }, compte.jeton);
      verifie('paquet illisible : 200, rien gardé (la page n attend rien)', r.code === 200 && r.d && r.d.gardes === 0, r.texte);
      if (table) verifie('table présente : aucune ligne pour la visite du compte de test', sql("SELECT COUNT(*) FROM mesures_usage WHERE visite = '" + visite + "'") === '0');
      else console.log('  (table mesures_usage absente : migration 024 pas encore jouée ; rien n est écrit)');
      r = await appel(base, 'GET', '/admin/usage', undefined, compte.jeton);
      verifie('onglet Usage : un compte qui n est pas administrateur est refusé (403)', r.code === 403, r.code);
    }
  }

  console.log('-- D. Dans Chrome --');
  const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
  const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
  if (!exe) { verifie('Chrome (NON JOUÉ : pas de Chrome sur ce poste)', false); return fin(); }
  const serveur = http.createServer((q, rp) => { if (q.url.startsWith('/app/')) { rp.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rp.end(page); } rp.writeHead(404); rp.end(); });
  const pw = await portLibre(); await new Promise((o) => serveur.listen(pw, '127.0.0.1', o));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-236-'));
  const chrome = cp.spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  let ws = null;
  try {
    let cible = null;
    for (let i = 0; i < 60 && !cible; i++) { try { cible = (await (await fetch('http://127.0.0.1:' + pd + '/json/list')).json()).find((x) => x.type === 'page'); } catch (e) {} if (!cible) await pause(250); }
    ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
    let id = 0; const att = new Map();
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && att.has(d.id)) { att.get(d.id)(d); att.delete(d.id); } };
    const cdp = (method, params = {}) => new Promise((o) => { const i = ++id; att.set(i, o); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async (e) => { const d = await cdp('Runtime.evaluate', { expression: '(async function () { ' + e + ' })()', awaitPromise: true, returnByValue: true });
      if (d.result && d.result.exceptionDetails) return { erreur: JSON.stringify(d.result.exceptionDetails).slice(0, 400) }; return d.result && d.result.result ? d.result.result.value : null; };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    const ouvrir = async (w, h, mobile) => {
      await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
      await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/?w=' + w }); await pause(2500);
      return js("document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
        + " if (typeof hideAuthFlow === 'function') hideAuthFlow(); window.__envois = [];"
        + " window.fetch = function (url, opt) { if (/\\/mesures$/.test(String(url))) window.__envois.push({ url: String(url), methode: opt && opt.method, keepalive: !!(opt && opt.keepalive), entetes: opt && opt.headers, corps: opt && opt.body });"
        + "   return Promise.reject(new Error('hors ligne')); }; return 1;");
    };
    await ouvrir(390, 844, true);
    const attendre = "await new Promise(function (r) { setTimeout(r, 60); });";
    const R = await js("var R = {}; var erreurs = []; window.addEventListener('error', function (e) { erreurs.push(String(e.message)); }); window.addEventListener('unhandledrejection', function (e) { erreurs.push('rejet : ' + String(e.reason)); });"
      + " localStorage.removeItem('tc_session_jeton'); localStorage.removeItem('tcMesure236'); _tcMesureFile236 = []; _tcMesureEcran236 = null;"
      + " navigate('contacts'); " + attendre + " R.sansSession = _tcMesureFile236.slice();"
      + " localStorage.setItem('tc_session_jeton', 'a'.repeat(64)); userAccount = { reference: 'REF236', email: 'paul@exemple.fr', firstname: 'Paul', lastname: 'Essai' };"
      + " navigate('tasks'); " + attendre + " navigate('settings'); " + attendre + " navigate('settings'); " + attendre + " navigate('calendar'); " + attendre
      + " R.ecrans = _tcMesureFile236.slice(); R.minuteur = !!_tcMesureMinuteur236;"
      + " tcMesurer236('phrase_charly'); tcMesurer236('phrase_charly'); tcMesurer236('inconnu'); tcMesurer236('reglages_ouverts'); R.gestes = _tcMesureFile236.slice();"
      + " tcMesureRdv236(); for (var i = 0; i < 5; i++) events.push({ id: 'u_imp236_' + i, mode: 'user', date: '2027-01-05', startH: 9, startM: 0, endH: 10, endM: 0, title: 'Import ' + i });"
      + " tcMesureRdv236(); R.apresImport = _tcMesureFile236.indexOf('rdv_cree') >= 0;"
      + " events.push({ id: 'u_t236_1', mode: 'user', date: '2027-01-06', startH: 9, startM: 0, endH: 10, endM: 0, title: 'Dentiste Dupont' }); tcMesureRdv236();"
      + " R.apresCreation = _tcMesureFile236.filter(function (x) { return x === 'rdv_cree'; }).length;"
      + " events.push({ id: 'u_t236_2', mode: 'user', date: '2027-01-07', startH: 9, startM: 0, endH: 10, endM: 0, title: 'Sport' }); tcMesureRdv236();"
      + " R.deuxiemeCreation = _tcMesureFile236.filter(function (x) { return x === 'rdv_cree'; }).length;"
      + " R.file = _tcMesureFile236.slice(); tcMesureEnvoyer236(); " + attendre
      + " R.envois = window.__envois.slice(); R.fileApres = _tcMesureFile236.length; R.minuteurApres = !!_tcMesureMinuteur236;"
      + " R.stockage = localStorage.getItem('tcMesure236'); R.visite = _tcMesureVisite236;"
      + " R.cles = Object.keys(localStorage).filter(function (k) { return String(localStorage.getItem(k)).indexOf(_tcMesureVisite236) >= 0; });"
      + " var t0 = performance.now(); for (var k = 0; k < 19; k++) tcMesurer236(k % 2 ? 'contacts' : 'tasks'); R.avant20 = window.__envois.length; tcMesurer236('help'); R.apres20 = window.__envois.length;"
      + " for (var k2 = 0; k2 < 300; k2++) tcMesurer236('calendar'); R.duree = performance.now() - t0; R.fileMax = _tcMesureFile236.length;"
      + " tcMesureEnvoyer236(); " + attendre + " R.erreurs = erreurs; R.toast = (document.getElementById('toast') || { textContent: '' }).textContent;"
      + " R.appareil = tcMesureAppareil236(); return R;");
    if (!R || R.erreur) verifie('Chrome : le passage se joue', false, j(R));
    else {
      verifie('sans session : rien n est noté', j(R.sansSession) === '[]', j(R.sansSession));
      verifie('chaque écran ouvert est noté, une fois (pas deux de suite), et « ouverture » une fois en tête', j(R.ecrans) === j(['ouverture', 'tasks', 'settings', 'reglages_ouverts', 'calendar']), j(R.ecrans));
      verifie('la file attend 15 secondes (minuteur), elle ne part pas à chaque écran', R.minuteur === true && R.envois.length === 1);
      verifie('un geste compte une fois par jour ; un nom inconnu est ignoré', j(R.gestes) === j(['ouverture', 'tasks', 'settings', 'reglages_ouverts', 'calendar', 'phrase_charly']), j(R.gestes));
      verifie('rendez-vous : un import de 5 ne compte pas ; une création compte, une fois par jour', R.apresImport === false && R.apresCreation === 1 && R.deuxiemeCreation === 1, j([R.apresImport, R.apresCreation, R.deuxiemeCreation]));
      const e0 = R.envois[0] || {};
      let corps = {}; try { corps = JSON.parse(e0.corps); } catch (x) {}
      verifie('envoi groupé : un seul POST vers notre API /mesures, en keepalive, avec la session', R.envois.length >= 1 && /^https:\/\/api\.timecool\.fr\/mesures$/.test(e0.url) && e0.methode === 'POST' && e0.keepalive === true && e0.entetes && e0.entetes.Authorization === 'Bearer ' + 'a'.repeat(64), j(e0));
      verifie('le paquet ne contient que visite, appareil, noms', j(Object.keys(corps).sort()) === j(['appareil', 'noms', 'visite']) && /^[0-9a-f]{16}$/.test(corps.visite) && corps.appareil === 'web' && j(corps.noms) === j(R.file), e0.corps);
      verifie('aucun nom, e-mail, référence de compte ni titre de rendez-vous dans le paquet', !/Paul|paul@|REF236|Dentiste|Dupont|Sport|Import/.test(String(e0.corps)));
      verifie('après l envoi la file est vide ; l échec réseau est oublié sans erreur ni message', R.fileApres === 0 && R.minuteurApres === false && j(R.erreurs) === '[]' && !/mesure/i.test(R.toast), j([R.fileApres, R.erreurs, R.toast]));
      verifie('le numéro de visite n est gardé nulle part sur l appareil ; le carnet du jour ne garde que cle, jour, faits', R.cles.length === 0 && (function () { try { return j(Object.keys(JSON.parse(R.stockage)).sort()) === j(['cle', 'faits', 'jour']); } catch (x) { return false; } })(), j([R.cles, R.stockage]));
      verifie('dès 20 noms, le paquet part tout de suite', R.avant20 === 1 && R.apres20 === 2, j([R.avant20, R.apres20]));
      verifie('fluidité : 320 écrans notés en moins de 40 ms ; la file ne dépasse jamais 100 noms', R.duree < 40 && R.fileMax <= 100, j([R.duree, R.fileMax]));
      verifie('appareil : web sur un navigateur', R.appareil === 'web');
    }
    const R2 = await js("window.TimeCoolNatif = { estNatif: function () { return true; } }; var a = tcMesureAppareil236(); delete window.TimeCoolNatif; return a;");
    verifie('appareil : android dans l application (pont natif et navigateur Android)', R2 === 'android' || (R2 === 'iphone' && !/Android/.test(await js('return navigator.userAgent;'))), R2);
    // Le lien avec les gestes réels de l'appli.
    const R3 = await js("_tcMesureFile236 = []; localStorage.removeItem('tcMesure236');"
      + " if (typeof tcContactsRecus === 'function') tcContactsRecus(JSON.stringify([{ nom: 'Zoé Essai236', telephone: '0600000000' }]));"
      + " var apresContacts = _tcMesureFile236.slice(); var inp = document.getElementById('charlyInput'); return { contacts: apresContacts };");
    verifie('import de contacts réussi : « contacts_importes »', R3 && R3.contacts && R3.contacts.indexOf('contacts_importes') >= 0, j(R3));
    verifie('les gestes sont branchés : inscription finie, phrase à Charly, agenda enregistré', /function finishAuthSuccess\(\) \{\n  try \{ if \(typeof tcMesurer236 === 'function'\) tcMesurer236\('inscription_finie'\); \} catch \(e\) \{\}/.test(page)
      && /^async function charlySendMessage\(\) \{\n  const inp = document\.getElementById\('charlyInput'\);\n  try \{ if \(inp && inp\.value\.trim\(\) && typeof tcMesurer236 === 'function'\) tcMesurer236\('phrase_charly'\); \} catch \(e\) \{\}/.test(fonction('charlySendMessage'))
      && /async function saveEventsToStorage\(\) \{\n  try \{ if \(typeof tcMesureRdv236 === 'function'\) tcMesureRdv236\(\); \} catch \(e\) \{\}/.test(page));
    const bloc = entre(page, 'MISSION 236 (Charles, 02/01)', '═══ fin mission 236 ═══');
    verifie('page : aucun service extérieur, aucun cookie, aucun texte saisi lu, envoi en arrière-plan prévu', bloc.length > 5000 && !/document\.cookie|google-analytics|gtag|sendBeacon\(|\.value\b|console\./.test(bloc)
      && /visibilitychange/.test(bloc) && /pagehide/.test(bloc) && bloc.indexOf('(?<') < 0 && !/bient[oô]t/i.test(bloc));

    console.log('-- E. L onglet « Usage » de la page administrateur --');
    const DONNEES = { pret: true, ecrans: [{ nom: 'assistant', visites_7: 5, visites_30: 21, arrets_30: 3 }, { nom: 'calendar', visites_7: 12, visites_30: 40, arrets_30: 9 }, { nom: 'inconnu<b>', visites_7: 1, visites_30: 99, arrets_30: 1 }, { nom: 'auth-provenance', visites_7: 2, visites_30: 6, arrets_30: 4 }],
      entonnoir: { inscriptions: 10, contacts: 4, rendez_vous: 6, charly: 7, jour_1: 5, jour_7: 2 } };
    for (const [w, h, mobile] of [[360, 740, true], [1280, 800, false]]) {
      await ouvrir(w, h, mobile);
      const m = await js("window._adminAccess = true; navigate('aiconfig'); " + attendre + " _adminCurrentTab = 'usage'; _tcUsage236 = { etat: 'pret', donnees: " + JSON.stringify(DONNEES) + ", message: '' }; renderUsageTab236(); " + attendre
        + " var c = document.getElementById('aiconfigContent'); var btns = Array.from(c.querySelectorAll('button[id^=adminTab]'));"
        + " var lignes = Array.from(c.querySelectorAll('[data-usage236=ecrans] tbody tr')).map(function (tr) { return Array.from(tr.children).map(function (td) { return td.textContent.trim(); }); });"
        + " var ent = Array.from(c.querySelectorAll('[data-usage236=entonnoir] > div')).slice(1).map(function (d) { return d.textContent.replace(/\\s+/g, ' ').trim(); });"
        + " var t = c.querySelector('[data-usage236=ecrans]'); var tb = t ? t.getBoundingClientRect() : null;"
        + " return { onglets: btns.map(function (b) { return { id: b.id, texte: b.textContent, blanc: /background:\\s*white/.test(b.getAttribute('style')), deborde: b.scrollWidth > b.clientWidth + 1, d: Math.round(b.getBoundingClientRect().right) }; }),"
        + "   lignes: lignes, ent: ent, titre: (c.querySelector('[data-usage236=titre]') || {}).textContent, pageDeborde: document.documentElement.scrollWidth > window.innerWidth + 1, tableD: tb ? Math.round(tb.right) : 0, largeur: window.innerWidth,"
        + "   html: c.innerHTML.indexOf('<b>') >= 0 };");
      if (!m || m.erreur) { verifie(w + ' px : l onglet se dessine', false, j(m)); continue; }
      verifie(w + ' px : quatre onglets, « 📊 Usage » actif (blanc), aucun texte coupé, rien hors de l écran', m.onglets.length === 4 && m.onglets[3].id === 'adminTabUsage' && m.onglets[3].texte === '📊 Usage' && m.onglets[3].blanc && m.onglets.filter((o) => o.blanc).length === 1
        && m.onglets.every((o) => !o.deborde && o.d <= m.largeur), j(m.onglets));
      verifie(w + ' px : le titre redit l onglet touché (« 📊 Usage de l’appli »)', m.titre === '📊 Usage de l’appli', m.titre);
      verifie(w + ' px : l entonnoir du premier jour, avec les parts des inscrits', j(m.ent) === j(['Inscriptions finies10', 'Ont importé leurs contacts le jour même4 (40 %)', 'Ont créé un rendez-vous le jour même6 (60 %)',
        'Ont écrit ou parlé à Charly le jour même7 (70 %)', 'Sont revenus le lendemain (jour 1)5 (50 %)', 'Sont revenus au jour 72 (20 %)']), j(m.ent));
      verifie(w + ' px : les écrans, du plus visité au moins visité ; un nom inconnu n est pas montré', j(m.lignes) === j([['Agenda', '12', '40', '9'], ['Charly IA', '5', '21', '3'], ['Comment as-tu connu TimeCool ?', '2', '6', '4']]) && !m.html, j(m.lignes));
      verifie(w + ' px : le tableau tient dans l écran', !m.pageDeborde && m.tableD <= m.largeur, j([m.pageDeborde, m.tableD, m.largeur]));
    }
    const etats = await js("var t = {}; _tcUsage236 = { etat: 'absent', donnees: null, message: '' }; renderUsageTab236(); t.absent = document.getElementById('aiconfigContent').textContent;"
      + " _tcUsage236 = { etat: 'pret', donnees: { pret: true, ecrans: [], entonnoir: {} }, message: '' }; renderUsageTab236(); t.vide = document.getElementById('aiconfigContent').textContent;"
      + " adminShowTab('usage'); await new Promise(function (r) { setTimeout(r, 400); }); t.erreur = document.getElementById('aiconfigContent').textContent; t.onglet = _adminCurrentTab; return t;");
    verifie('sans la table sur le serveur : l onglet le dit', /pas encore installée sur le serveur \(table mesures_usage, migration 024\)/.test(etats.absent || ''), etats.absent);
    verifie('rien de mesuré : « Aucune visite mesurée sur les 30 derniers jours. » et l entonnoir à 0', /Aucune visite mesurée sur les 30 derniers jours\./.test(etats.vide || '') && /Inscriptions finies0/.test(etats.vide || ''), etats.vide);
    verifie('serveur injoignable : le message et « Réessayer »', etats.onglet === 'usage' && /Réessayer/.test(etats.erreur || ''), j(etats));
  } catch (e) { verifie('Chrome : le passage se joue jusqu au bout', false, e && e.stack); }
  finally { try { ws && ws.close(); } catch (e) {} chrome.kill(); serveur.close(); try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {} }
  fin();
})();
function fin() {
  console.log((ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) : 'OK : ' + ok + ' vérifications') + '.');
  process.exit(ko ? 1 : 0);
}
