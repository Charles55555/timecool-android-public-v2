// Mission 200 (Charles, 16/12) : page administrateur, onglet « Utilisateurs ». À droite de chaque fiche, « Dernières
// connexions » : les 5 dernières, date et heure de Paris, la plus récente en haut ; « Jamais revenu depuis l’inscription »
// sinon. La date d'inscription passe à gauche, à côté du nom : « Inscrit le 02/12/2026 à 14h04 ». Rien d'autre ne bouge.
// Côté serveur : table connexions (migration 022), une connexion = un passage après au moins 30 minutes sans activité du
// compte, notée avant chaque route (connexionNoter), 5 gardées par compte ; GET /admin/utilisateurs les rend (administrateur).
// Usage : node verif-connexions200.js <index.html> [index.php]   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net'), vm = require('vm');
const { spawn, spawnSync } = require('child_process');
const racine = path.join(__dirname, '../..');
const page = fs.readFileSync(process.argv[2] || path.join(racine, 'app/src/main/assets/index.html'), 'utf8');
const FICHIER_API = process.argv[3] || path.join(racine, 'backend/api/index.php');
const api = fs.readFileSync(FICHIER_API, 'utf8');
const SQL = path.join(path.dirname(FICHIER_API), '../sql/022_connexions.sql');
const sql = fs.existsSync(SQL) ? fs.readFileSync(SQL, 'utf8') : '';
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const j = (x) => JSON.stringify(x === undefined ? null : x);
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
function constante(nom) {
  const i = page.indexOf('const ' + nom + ' = [');
  if (i < 0) return '';
  return page.slice(i, page.indexOf('];', i) + 2).replace('const ', 'var ');
}

// Les comptes d'essai (heures UTC de la base). Alice : 7 dates dont une illisible ; Bruno : aucune ; Chloé : ancienne API.
const ALICE = { reference: 'R1', prenom: 'Alice', nom: 'Essai', email: 'alice@exemple.fr', cree_le: '2026-12-02 13:04:00',
  connexions: ['2026-12-10 08:00:00', '2026-12-16 08:04:00', '2026-12-12 19:30:00', '2026-12-14 07:00:00', '2026-12-11 12:00:00', '2026-12-09 10:00:00', 'pas une date'] };
const BRUNO = { reference: 'R2', prenom: 'Bruno', nom: 'Essai', email: 'bruno@exemple.fr', cree_le: '2026-07-01 10:00:00', connexions: [] };
const CHLOE = { reference: 'R3', prenom: 'Chloé', nom: 'Essai-Longuenom', email: 'chloe.tres.longue.adresse@exemple.fr', cree_le: '2026-11-14 23:30:00', bloque_le: '2026-12-01 10:00:00' };
const MOI = { reference: 'MOI', prenom: 'Admin', nom: 'Essai', email: 'admin@exemple.fr', cree_le: '2026-10-01 08:00:00', admin: 1, connexions: ['2026-12-16 07:00:00'] };
const ATTENDU_ALICE = ['16/12/2026 à 09h04', '14/12/2026 à 08h00', '12/12/2026 à 20h30', '11/12/2026 à 13h00', '10/12/2026 à 09h00'];

console.log('-- A. La fiche, dessinée par la page --');
const ecrans = {}, fichiers = [];
const ctx = {
  console, window: { _adminAccess: true }, _tcUsersMoi: 'MOI', _tcUsersEtat: 'pret', _tcUsersMessage: '',
  _tcTriUsers: 'alpha', _adminCurrentTab: 'users', _tcUsersServeur: [ALICE, BRUNO, CHLOE, MOI], _tcFiltreBloques157: false,
  document: { getElementById: (id) => (ecrans[id] = ecrans[id] || { innerHTML: '' }) },
  TC_PROVENANCE_LABELS: {}, tcLibelleProvenance: () => 'Non renseigné',
  showToast: () => {}, tcTelechargerFichier: async (nom, contenu) => { fichiers.push(contenu); return true; }
};
vm.createContext(ctx);
try {
  vm.runInContext(['tcEstAdresseDeTest', 'tcEstCompteTest', 'tcUsersDeLOnglet', 'tcOngletsAdmin', 'tcUserDepuisServeur', 'tcDateServeurUTC',
    'tcDateHeureParis', 'tcTrierUsers', 'escapeHTMLSafe', 'renderUsersTab', 'exportUsersCsv'].map((n) => fonction(n)).join('\n')
    + '\n' + constante('TC_TRIS_USERS'), ctx);
} catch (e) { verifie('les fonctions se chargent', false, e.message); }
let conv = {};
try { conv = vm.runInContext('tcUserDepuisServeur', ctx)(ALICE, 0); } catch (e) { conv = { erreur: e.message }; }
verifie('les connexions venues du serveur : 5 au plus, valides, la plus récente d abord, en UTC', j(conv.connexions) === j(['2026-12-16T08:04:00Z', '2026-12-14T07:00:00Z', '2026-12-12T19:30:00Z', '2026-12-11T12:00:00Z', '2026-12-10T08:00:00Z']), j(conv.connexions));
let html = '';
try { vm.runInContext('renderUsersTab()', ctx); html = ecrans.aiconfigContent.innerHTML; } catch (e) { html = 'erreur ' + e.message; }
const fiches = {};
html.split('border-radius:12px; padding:14px 16px; margin-bottom:10px;').slice(1).forEach((f) => { const m = f.match(/>(Alice|Bruno|Chloé|Admin) Essai/); if (m) fiches[m[1]] = f; });
const texte = (f) => String(f || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const dates = (f) => (String(f || '').split('Dernières connexions')[1] || '').match(/\d\d\/\d\d\/\d{4} à \d\dh\d\d/g) || [];
verifie('quatre fiches dessinées', Object.keys(fiches).length === 4, Object.keys(fiches));
verifie('Alice : « Inscrit le 02/12/2026 à 14h04 » (heure de Paris), juste après le nom', /Alice Essai<\/div>\s*<span data-inscrit200="1"[^>]*>Inscrit le 02\/12\/2026 à 14h04<\/span>/.test(fiches.Alice || ''), texte(fiches.Alice));
verifie('Alice : « Dernières connexions », puis les 5 dernières, la plus récente en haut', j(dates(fiches.Alice)) === j(ATTENDU_ALICE), j(dates(fiches.Alice)));
verifie('Alice : la sixième (09/12) n est pas montrée', !/09\/12\/2026 à/.test(fiches.Alice || ''));
verifie('Bruno (été) : « Inscrit le 01/07/2026 à 12h00 » et « Jamais revenu depuis l’inscription »', /Inscrit le 01\/07\/2026 à 12h00/.test(fiches.Bruno || '') && /Dernières connexions<\/div>\s*<div[^>]*>Jamais revenu depuis l’inscription<\/div>/.test(fiches.Bruno || ''), texte(fiches.Bruno));
verifie('Chloé (réponse sans « connexions ») : « Jamais revenu depuis l’inscription » ; minuit de Paris : « Inscrit le 15/11/2026 à 00h30 »', /Jamais revenu depuis l’inscription/.test(fiches['Chloé'] || '') && /Inscrit le 15\/11\/2026 à 00h30/.test(fiches['Chloé'] || ''), texte(fiches['Chloé']));
verifie('la liste est à droite : son bloc vient après celui du nom, dans la même rangée', Object.values(fiches).every((f) => f.indexOf('data-connexions200') > f.indexOf('data-inscrit200') && f.indexOf('data-inscrit200') > 0));
verifie('la date d inscription n est plus en haut à droite (plus de « JJ/MM/AAAA HH:MM » dans la rangée des badges)', !/\d\d\/\d\d\/\d{4} \d\d:\d\d/.test(html) && html.indexOf('${dateStr}') < 0 && fonction('renderUsersTab').indexOf('dateStr') < 0);
verifie('un seul titre « Dernières connexions » par fiche', (html.match(/Dernières connexions/g) || []).length === 4);
verifie('les boutons ne bougent pas : Bloquer, Supprimer, Ranger dans Tests, accès administrateur', /toggleBlockUser\('R1', true\)/.test(fiches.Alice || '') && /supprimerUtilisateur\('R1'\)/.test(fiches.Alice || '')
  && /tcRangerDansTests\('R1', true\)/.test(fiches.Alice || '') && /tcDesignerAdmin\('R1', true\)/.test(fiches.Alice || '') && /Débloquer/.test(fiches['Chloé'] || ''));
verifie('sa propre fiche : « C’est votre compte », sans bouton, avec ses connexions', /C’est votre compte/.test(fiches.Admin || '') && !/toggleBlockUser\('MOI'/.test(fiches.Admin || '') && j(dates(fiches.Admin)) === j(['16/12/2026 à 08h00']), texte(fiches.Admin));
verifie('le tri, le bouton « Comptes bloqués » et l export CSV restent', /tcChangerTriUsers\(/.test(html) && /tcBoutonBloques157/.test(html) && /exportUsersCsv\(\)/.test(html));

(async () => {
  try { await vm.runInContext('exportUsersCsv()', ctx); } catch (e) { verifie('l export se lance', false, e.message); }
  const enTete = String(fichiers[0] || '').replace(/^\uFEFF/, '').split('\r\n')[0];
  verifie('l export CSV ne change pas (mêmes colonnes)', enTete === ['Nom', 'Prénom', 'Email', 'Téléphone', 'Code postal', 'Ville', 'Provenance', 'Date d\'inscription'].map((c) => '"' + c + '"').join(';'), enTete);

  console.log('-- B. Le serveur --');
  verifie('migration 022 : table connexions (compte, date), une ligne par compte et par seconde, effacée avec le compte', /CREATE TABLE IF NOT EXISTS connexions \(/.test(sql)
    && /compte_id BIGINT UNSIGNED NOT NULL/.test(sql) && /PRIMARY KEY \(compte_id, le\)/.test(sql) && /REFERENCES comptes \(id\) ON DELETE CASCADE/.test(sql), sql.slice(0, 200));
  verifie('migration 022 : reprise du dernier passage connu, 30 minutes après l inscription, seulement pour les comptes sans ligne', /INSERT IGNORE INTO connexions \(compte_id, le\)\s+SELECT s\.compte_id, MAX\(s\.vu_le\)/.test(sql)
    && /s\.vu_le > c\.cree_le \+ INTERVAL 30 MINUTE/.test(sql) && /NOT EXISTS \(SELECT 1 FROM connexions x WHERE x\.compte_id = s\.compte_id\)/.test(sql));
  const noter = fonction('connexionNoter', api), ajouter = fonction('connexionsAjouter', api);
  verifie('30 minutes sans activité, 5 connexions gardées', /const CONNEXION_PAUSE_MINUTES = 30;/.test(api) && /const CONNEXIONS_GARDEES = 5;/.test(api));
  verifie('connexionNoter est appelée avant les routes (donc avant qu Auth::compte note le passage)', /\nconnexionNoter\(\);\n\nswitch \(\$route\) \{\n/.test(api));
  verifie('activité = le dernier passage du compte, une session toute neuve ne compte pas ; sinon la date d inscription', /COALESCE\(\(SELECT MAX\(s2\.vu_le\) FROM sessions s2\s+WHERE s2\.compte_id = c\.id AND NOT \(s2\.id = s\.id AND s2\.vu_le <= s2\.cree_le\)\), c\.cree_le\)\s+< NOW\(\) - INTERVAL ' \. CONNEXION_PAUSE_MINUTES \. ' MINUTE AS revient/.test(noter));
  verifie('une seule ligne pour deux requêtes parties ensemble', /INSERT IGNORE INTO connexions \(compte_id, le\)[\s\S]{0,120}WHERE NOT EXISTS \(SELECT 1 FROM connexions WHERE compte_id = \? AND le > NOW\(\) - INTERVAL/.test(noter));
  verifie('au-delà de 5, les plus anciennes sont effacées', /ORDER BY le DESC LIMIT 1 OFFSET ' \. \(CONNEXIONS_GARDEES - 1\)/.test(noter) && /DELETE FROM connexions WHERE compte_id = \? AND le < \?/.test(noter));
  verifie('rien n échoue : sans table, ou en cas d erreur, la requête suit son cours', /catch \(Throwable \$e\)/.test(noter) && /!tableConnexions\(\)/.test(noter) && /catch \(Throwable \$e\)/.test(ajouter));
  const admin = (api.match(/case 'GET \/admin\/utilisateurs':[\s\S]*?case 'POST \/admin\/bloquer':/) || [''])[0];
  verifie('GET /admin/utilisateurs : réservé à l administrateur, ajoute les connexions', /if \(\(int\) \(\$moi\['admin'\] \?\? 0\) !== 1\) \{\s+Rep::erreur\(403/.test(admin) && /'utilisateurs' => connexionsAjouter\(Db::tous\(/.test(admin) && /ORDER BY cree_le DESC'\n\s+\)\),/.test(admin));
  verifie('avant la migration 022 : le dernier passage connu, s il vient plus de 30 minutes après l inscription', /MAX\(s\.vu_le\) AS le FROM sessions s JOIN comptes c ON c\.id = s\.compte_id\s+WHERE s\.vu_le > c\.cree_le \+ INTERVAL ' \. CONNEXION_PAUSE_MINUTES \. ' MINUTE GROUP BY c\.reference/.test(ajouter));
  verifie('connexionsAjouter ne garde que 5 dates par compte, et met une liste vide aux autres', /count\(\$par\[\$r\] \?\? \[\]\) < CONNEXIONS_GARDEES/.test(ajouter) && /\['connexions'\] = \$par\[\(string\) \(\$u\['reference'\] \?\? ''\)\] \?\? \[\];/.test(ajouter));
  const binPhp = ['/opt/plesk/php/8.3/bin/php', '/usr/bin/php'].find((x) => fs.existsSync(x));
  if (binPhp) { const l = spawnSync(binPhp, ['-l', FICHIER_API], { encoding: 'utf8' }); verifie('l API se lit sans erreur de syntaxe', l.status === 0, (l.stdout || '') + (l.stderr || '')); }
  else verifie('l API se lit sans erreur de syntaxe (NON JOUÉ : pas de PHP sur ce poste)', false);

  console.log('-- C. Dans Chrome : téléphone 360 px et PC 1280 px --');
  const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
  const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
  if (!exe) { verifie('Chrome (NON JOUÉ : pas de Chrome sur ce poste)', false); return fin(); }
  const portLibre = () => new Promise((ok2) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok2(p)); }); });
  const serveur = http.createServer((q, r) => { if (q.url.startsWith('/app/')) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(page); } r.writeHead(404); r.end(); });
  const pw = await portLibre(); await new Promise((ok2) => serveur.listen(pw, '127.0.0.1', ok2));
  const pd = await portLibre();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-200-'));
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=' + pd, '--user-data-dir=' + profil, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  let ws = null;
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
    const MESURER = "const r = (e) => { const b = e.getBoundingClientRect(); return { g: Math.round(b.left), d: Math.round(b.right), h: Math.round(b.top), b: Math.round(b.bottom) }; };"
      + " const croise = (a, b) => a.g < b.d - 1 && b.g < a.d - 1 && a.h < b.b - 1 && b.h < a.b - 1;"
      + " return Array.from(document.querySelectorAll('#aiconfigContent [data-connexions200]')).map(function (l) {"
      + "   const rangee = l.parentElement, fiche = rangee.parentElement, gauche = rangee.firstElementChild;"
      + "   const nom = gauche.querySelector('div[style*=\"font-size:15px\"]'), ins = gauche.querySelector('[data-inscrit200]');"
      + "   const dates = Array.from(l.children).slice(1);"
      + "   return { nom: nom.textContent, rNom: r(nom), rIns: ins ? r(ins) : null, rListe: r(l), rGauche: r(gauche), rFiche: r(fiche),"
      + "     croiseNom: croise(r(nom), r(l)), croiseGauche: croise(r(gauche), r(l)), croiseIns: ins ? croise(r(ins), r(l)) : false,"
      + "     lignes: dates.map(function (x) { return x.textContent; }), hauteurs: dates.map(function (x) { return Math.round(x.getBoundingClientRect().height); }) };"
      + " }).concat([{ deborde: document.documentElement.scrollWidth > window.innerWidth + 1, largeur: window.innerWidth }]);";
    const ouvrir = async (w, h, mobile) => {
      await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
      await cdp('Page.navigate', { url: 'http://127.0.0.1:' + pw + '/app/?w=' + w }); await pause(2500);
      return js("document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });"
        + " if (typeof hideAuthFlow === 'function') hideAuthFlow();"
        + " window._adminAccess = true; navigate('aiconfig'); await new Promise(function (r) { setTimeout(r, 400); });"
        + " _adminCurrentTab = 'users'; _tcUsersMoi = 'MOI'; _tcUsersEtat = 'pret'; _tcTriUsers = 'alpha'; _tcFiltreBloques157 = false;"
        + " _tcUsersServeur = " + JSON.stringify([ALICE, BRUNO, CHLOE, MOI]) + "; renderUsersTab();"
        + " await new Promise(function (r) { setTimeout(r, 300); }); " + MESURER);
    };
    for (const [w, h, mobile] of [[360, 740, true], [1280, 800, false]]) {
      const m = await ouvrir(w, h, mobile);
      if (!Array.isArray(m)) { verifie(w + ' px : la page s ouvre et dessine l onglet', false, j(m)); continue; }
      const fichesC = m.filter((x) => x.nom), page2 = m[m.length - 1];
      const a = fichesC.find((x) => /^Alice/.test(x.nom)) || {};
      verifie(w + ' px : quatre fiches avec « Dernières connexions »', fichesC.length === 4, j(m).slice(0, 300));
      verifie(w + ' px : la liste n écrase ni le nom ni « Inscrit le … » (aucun chevauchement)', fichesC.length === 4 && fichesC.every((x) => !x.croiseNom && !x.croiseGauche && !x.croiseIns), j(fichesC.map((x) => [x.nom, x.rNom, x.rListe, x.rGauche])));
      verifie(w + ' px : la liste tient dans la fiche, rien ne déborde de l écran', fichesC.length === 4 && fichesC.every((x) => x.rListe.d <= x.rFiche.d && x.rListe.g >= x.rFiche.g) && !page2.deborde, j([page2, a.rListe, a.rFiche]));
      verifie(w + ' px : Alice, les 5 dates lisibles, une par ligne, la plus récente en haut', j(a.lignes) === j(ATTENDU_ALICE) && (a.hauteurs || []).every((x) => x > 0 && x < 26), j([a.lignes, a.hauteurs]));
      verifie(w + ' px : « Inscrit le … » à côté du nom (même ligne, ou juste dessous)', fichesC.length === 4 && fichesC.every((x) => x.rIns && x.rIns.h >= x.rNom.h - 6 && x.rIns.h <= x.rNom.b + 4), j(fichesC.map((x) => [x.nom, x.rNom, x.rIns])));
      if (w >= 1000) verifie(w + ' px : la liste est à droite du nom, en haut de la fiche', fichesC.length === 4 && fichesC.every((x) => x.rListe.g > x.rGauche.d && x.rListe.h <= x.rNom.h + 6), j(fichesC.map((x) => [x.nom, x.rGauche, x.rListe])));
      else verifie(w + ' px : la liste est à droite du nom, ou sous les coordonnées', fichesC.length === 4 && fichesC.every((x) => x.rListe.g > x.rGauche.d || x.rListe.h >= x.rGauche.b - 1), j(fichesC.map((x) => [x.nom, x.rGauche, x.rListe])));
    }
  } catch (e) { verifie('Chrome : le passage se joue jusqu au bout', false, e && e.stack); }
  finally { try { ws && ws.close(); } catch (e) {} chrome.kill(); serveur.close(); try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {} }
  fin();
})();
function fin() {
  console.log((ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) : 'OK : ' + ok + ' vérifications') + '.');
  process.exit(ko ? 1 : 0);
}
