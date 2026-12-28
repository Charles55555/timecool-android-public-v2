require('./comptes-jetables'); // les comptes créés ici sont effacés en fin de passage
// Mission 231 (Charles, 28/12) : le coffre-fort des accès, sur les règles de Muse (9 règles validées une par une).
// A. Le repérage des secrets dans la conversation (sans gêner une phrase normale).
// B. L'API et la migration 023, lues.  C. L'API locale (php -S) : sans la table, 503 ; avec la table (migration jouée), le
// parcours complet, le secret chiffré en base et jamais renvoyé.  D. Dans Chrome : la carte, la conversation, les réglages.
// Usage : node verif-coffre231.js <index.html> [index.php]   (TC_CHROME)
const fs = require('fs'), path = require('path'), os = require('os'), net = require('net'), vm = require('vm');
const cp = require('child_process');
const RACINE = path.join(__dirname, '../..');
const page = fs.readFileSync(process.argv[2] || path.join(RACINE, 'app/src/main/assets/index.html'), 'utf8');
const FICHIER_API = process.argv[3] || path.join(RACINE, 'backend/api/index.php');
const api = fs.readFileSync(FICHIER_API, 'utf8');
const SQL = path.join(path.dirname(FICHIER_API), '../sql/023_coffre_acces.sql');
const sqlMig = fs.existsSync(SQL) ? fs.readFileSync(SQL, 'utf8') : '';
const PHP = ['/opt/plesk/php/8.3/bin/php', '/usr/bin/php'].find((x) => fs.existsSync(x));
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 700) : '')); };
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
const bloc = (page.match(/MISSION 231 \(Charles, 28\/12\)[\s\S]*?\nfunction tcCoffreAjouter231\(\) \{[\s\S]*?\n\}\n/) || [''])[0];

console.log('-- A. Le repérage des secrets --');
const ctx = {};
vm.createContext(ctx);
try {
  const constantes = (bloc.match(/const TC_MOTS_PAS_SECRETS_231 = [^\n]*\n/) || [''])[0].replace('const ', 'var ');
  vm.runInContext(constantes + fonction('tcLuhn231') + '\n' + fonction('tcSecretDansTexte231'), ctx);
} catch (e) { verifie('les fonctions se chargent', false, e.message); }
const rep = (t) => { try { return ctx.tcSecretDansTexte231(t); } catch (e) { return { erreur: e.message }; } };
const SECRETS = [
  ['mon mot de passe ameli c’est Soleil2024!', 'mdp', 'Soleil2024'], ['le mot de passe du wifi : 4F8K2', 'mdp', '4F8K2'], ['mdp = azerty', 'mdp', 'azerty'],
  ['Mon mot de passe impots est trucmuche', 'mdp', 'trucmuche'], ['password: Hello', 'mdp', 'Hello'], ['mot de passe Banque2026', 'mdp', 'Banque2026'],
  ['Xk9#mP2!qL', 'mdp', 'Xk9#mP2!qL'], ['code secret : 0573', 'mdp', '0573'],
  ['Mon code de vérification est 482913', 'code', '482913'], ['le code reçu par SMS : 7731', 'code', '7731'], ['code OTP 55120', 'code', '55120'],
  ['voici le code de connexion 123456', 'code', '123456'],
  ['ma carte 4012 8888 8888 1881', 'carte', '8888'], ['paie avec 4111111111111111', 'carte', '4111'], ['5555-5555-5555-4444 exp 12/28', 'carte', '4444']
];
SECRETS.forEach(([t, type, secret]) => { const r = rep(t); verifie('repéré (' + type + ') et masqué : « ' + t + ' »', r && r.type === type && r.masque.indexOf(secret) < 0 && /••••/.test(r.masque), j(r)); });
const NORMAUX = [
  'J’ai oublié mon mot de passe', 'change mon mot de passe demain à 10h', 'rappelle-moi de changer le mot de passe ameli lundi',
  'mon mot de passe est trop long', 'le mot de passe du wifi est sur la box', 'Note dentiste demain à 10h',
  'Appelle le 06 12 34 56 78 demain', 'rdv au 12 rue de la Paix 75002 Paris', 'Le code de la porte est 4589B', 'code postal 69001',
  'Envoie un SMS à Marc le 3 janvier 2027', 'Réunion RDV14h30 mardi', 'note voyage à Lyon du 3 au 5 novembre', 'mon numéro client est 12345678',
  'https://www.ameli.fr/assure', 'https://zoom.us/j/987654321?pwd=Xy12', 'change mon lien visio https://zoom.us/j/1?pwd=Ab12cd34', 'paul.martin@exemple.fr', 'Quel est mon mot de passe ?', 'garde mon mot de passe ameli'
];
NORMAUX.forEach((t) => { const r = rep(t); verifie('phrase normale, rien de repéré : « ' + t + ' »', r === null, j(r)); });
const lignes = [];
fs.readdirSync(__dirname).filter((x) => /phrases.*\.txt$/.test(x)).forEach((n) => lignes.push(...fs.readFileSync(path.join(__dirname, n), 'utf8').split(/\n/)));
const reperees = lignes.filter((l) => rep(l));
verifie('aucune des ' + lignes.length + ' phrases de test (dont celles de Charles) n est prise pour un secret', lignes.length > 100 && reperees.length === 0, j(reperees.slice(0, 5)));

console.log('-- B. L API et la migration --');
verifie('migration 023 : table coffre_acces, effacée avec le compte, un accès par site et identifiant, rejouable', /CREATE TABLE IF NOT EXISTS coffre_acces \(/.test(sqlMig)
  && /compte_id\s+BIGINT UNSIGNED NOT NULL/.test(sqlMig) && /secret\s+TEXT NOT NULL/.test(sqlMig) && /mode\s+ENUM\('demander','seul'\) NOT NULL DEFAULT 'demander'/.test(sqlMig)
  && /UNIQUE KEY uniq_coffre_acces \(compte_id, site, identifiant\)/.test(sqlMig) && /REFERENCES comptes \(id\) ON DELETE CASCADE/.test(sqlMig), sqlMig.slice(0, 200));
verifie('migration 023 : le retour arrière est écrit', /DROP TABLE IF EXISTS coffre_acces;/.test(sqlMig));
const blocApi = (api.match(/MISSION 231 \(Charles, 28\/12\) : LE COFFRE-FORT[\s\S]*?\nfunction coffreAccesDuCompte[\s\S]*?\n\}\n/) || [''])[0];
const routes = (api.match(/case 'GET \/coffre':[\s\S]*?case 'POST \/relais\/tester':/) || [''])[0];
verifie('quatre routes, chacune avec la session de l utilisateur', ['GET /coffre', 'POST /coffre', 'POST /coffre/mode', 'POST /coffre/supprimer'].every((r) => routes.includes("case '" + r + "':")) && (routes.match(/Auth::compte\(\)/g) || []).length === 4);
verifie('le mot de passe est chiffré par le Coffre avant d entrer en base', /Coffre::chiffrer\(\$mdp\)/.test(blocApi));
verifie('le secret ne ressort jamais : aucune lecture de la colonne secret', !/SELECT[^;]*\bsecret\b/.test(blocApi + routes) && !/Coffre::dechiffrer/.test(blocApi + routes));
verifie('aucun journal ne cite le mot de passe', !/error_log\([^;]*(\$mdp|\$c\b|mot_de_passe)/.test(blocApi + routes));
verifie('« garder » à false : rien n est écrit', /if \(\(\$c\['garder'\] \?\? true\) === false\) \{\s+unset\(\$mdp, \$c\);\s+Rep::ok\(\['garde' => false\]\);/.test(blocApi));
verifie('un accès d un autre compte n est jamais touché (compte_id dans chaque requête)', /WHERE id = \? AND compte_id = \?/.test(blocApi) && (routes.match(/AND compte_id = \?/g) || []).length === 2);
verifie('par défaut, Charly demande à chaque fois', /: 'demander';/.test(blocApi));
verifie('avant la migration : 503 « coffre_indisponible »', /information_schema\.TABLES[\s\S]{0,120}coffre_acces/.test(blocApi) && /Rep::erreur\(503, 'coffre_indisponible'/.test(blocApi));
if (PHP) { const l = cp.spawnSync(PHP, ['-l', FICHIER_API], { encoding: 'utf8' }); verifie('l API se lit sans erreur de syntaxe', l.status === 0, (l.stdout || '') + (l.stderr || '')); }
verifie('page : rien du coffre ne passe par le modèle, ni par un journal (aucun console.log, aucun localStorage dans le bloc)', bloc.length > 5000 && !/console\.(log|error)|localStorage|callOpenAI/.test(bloc));
verifie('page : Charly n a aucun geste pour supprimer un accès (seul le bouton des réglages appelle la suppression)', (page.match(/\/coffre\/supprimer/g) || []).length === 1 && /async function tcCoffreSupprimer231[\s\S]{0,600}'\/coffre\/supprimer'/.test(bloc));
verifie('page : le contrôle passe juste après la lecture du message, avant tout le reste de charlySendMessage', /_tcTexteTape = \{ tape: texteTape, corrige: text \};\n  if \(!text\) return;\n  \/\/ Mission 231[^\n]*\n[^\n]*\n  if \(texteTape && typeof tcGarderSecret231 === 'function' && tcGarderSecret231\(texteTape\)\) return;\n  if \(texteTape && typeof tcEntreeCoffre231 === 'function' && tcEntreeCoffre231\(texteTape\)\) return;\n  if \(typeof _tcTour163 === 'number'\)/.test(page));
verifie('page : pas de lookbehind, pas de « bientôt »', bloc.indexOf('(?<') < 0 && !/bient[oô]t/i.test(bloc));

function sql(q) {
  const r = cp.spawnSync('mysql', ['--no-defaults', '-u', 'claudecode', '-N', '-r', '-e', q, 'timecool_prod'], { encoding: 'utf8' });
  if (r.status !== 0) { const r2 = cp.spawnSync('mysql', ['-N', '-r', '-e', q, 'timecool_prod'], { encoding: 'utf8' }); return (r2.stdout || '').trim(); }
  return (r.stdout || '').trim();
}
function portLibre() { return new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); }); }
const enfants = [];
process.on('exit', () => { for (const e of enfants) { try { e.kill(); } catch (x) {} } });
let journaux = '';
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
    const e = cp.spawn(PHP, ['-S', '127.0.0.1:' + port, 'backend/api/index.php'], { cwd: RACINE, env: process.env });
    e.stdout.on('data', (b) => { journaux += b; }); e.stderr.on('data', (b) => { journaux += b; });
    enfants.push(e);
    const base = 'http://127.0.0.1:' + port;
    for (let i = 0; i < 50; i++) { try { await fetch(base + '/coffre'); break; } catch (x) { await new Promise((r) => setTimeout(r, 100)); } }
    const stamp = Date.now();
    let compte = null;
    for (let essai = 0; essai < 6 && !compte; essai++) {
      const id = { prenom: 'Sonde', nom: 'Coffre', ville: 'Lyon', code_postal: '69001', email: 'sonde.coffre' + stamp + essai + '@exemple-timecool.fr', telephone: '+3363998' + String(Math.floor(Math.random() * 10000)).padStart(4, '0'), mot_de_passe: 'Motdepasse-coffre-1' };
      const a = await appel(base, 'POST', '/inscription', id);
      if ((a.code === 200 || a.code === 201) && a.d && a.d.session) compte = { jeton: a.d.session.jeton, email: id.email };
    }
    verifie('compte d essai créé', !!compte);
    let r = await appel(base, 'GET', '/coffre');
    verifie('sans session : refusé', r.code === 401, r.code);
    const table = sql("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'coffre_acces'") === '1';
    if (!table) {
      r = await appel(base, 'GET', '/coffre', undefined, compte && compte.jeton);
      verifie('avant la migration 023 : 503 et une phrase simple, rien d autre ne casse', r.code === 503 && r.d && r.d.erreur === 'coffre_indisponible', r.code + ' ' + r.texte);
      r = await appel(base, 'POST', '/coffre', { site: 'ameli.fr', identifiant: 'paul', mot_de_passe: 'Secret-essai-1', garder: true }, compte && compte.jeton);
      verifie('avant la migration 023 : rien n est rangé (503)', r.code === 503, r.code);
      console.log('  (parcours avec la table : NON JOUÉ, la migration 023 n est pas encore jouée ; il se jouera seul ensuite)');
    } else {
      const SECRET = 'Secret-essai-' + stamp + '-Zq9';
      r = await appel(base, 'POST', '/coffre', { site: 'https://www.Ameli.fr/assure', identifiant: 'paul.essai', mot_de_passe: SECRET, garder: true, mode: 'demander' }, compte.jeton);
      verifie('ranger un accès : le site est rangé sans https ni www, le secret ne revient pas', r.code === 200 && r.d.garde === true && r.d.acces && r.d.acces.site === 'ameli.fr' && r.d.acces.mode === 'demander' && !r.texte.includes(SECRET), r.texte);
      const idCf = r.d && r.d.acces ? r.d.acces.id : 0;
      const enBase = sql('SELECT secret FROM coffre_acces WHERE id = ' + Number(idCf));
      verifie('en base, le mot de passe est chiffré (jamais en clair)', enBase.length > 20 && !enBase.includes(SECRET) && !enBase.includes('Secret-essai'), enBase.slice(0, 20));
      r = await appel(base, 'POST', '/coffre', { site: 'impots.gouv.fr', identifiant: 'paul', mot_de_passe: 'Autre-secret-1', garder: false }, compte.jeton);
      verifie('« Garder cet accès » décochée : rien n est rangé', r.code === 200 && r.d.garde === false && sql("SELECT COUNT(*) FROM coffre_acces WHERE site = 'impots.gouv.fr' AND identifiant = 'paul' AND compte_id = (SELECT id FROM comptes WHERE email = '" + compte.email + "')") === '0', r.texte);
      r = await appel(base, 'GET', '/coffre', undefined, compte.jeton);
      verifie('la liste : site, identifiant, choix ; jamais le secret', r.code === 200 && r.d.acces.length === 1 && j(Object.keys(r.d.acces[0]).sort()) === j(['cree_le', 'id', 'identifiant', 'mode', 'site']) && !r.texte.includes(SECRET), r.texte);
      r = await appel(base, 'POST', '/coffre/mode', { id: idCf, mode: 'seul' }, compte.jeton);
      verifie('le choix « Charly s en sert seul »', r.code === 200 && r.d.acces[0].mode === 'seul', r.texte);
      r = await appel(base, 'POST', '/coffre/mode', { id: idCf, mode: 'nimporte' }, compte.jeton);
      verifie('un choix inconnu : refusé', r.code === 400, r.code);
      r = await appel(base, 'POST', '/coffre', { site: 'ameli.fr', identifiant: 'paul.essai', mot_de_passe: '', garder: true }, compte.jeton);
      verifie('sans mot de passe : refusé', r.code === 400, r.code);
      r = await appel(base, 'POST', '/coffre/supprimer', { id: idCf }, compte.jeton);
      verifie('supprimer (depuis les réglages) : l accès part', r.code === 200 && r.d.acces.length === 0 && sql('SELECT COUNT(*) FROM coffre_acces WHERE id = ' + Number(idCf)) === '0', r.texte);
      r = await appel(base, 'POST', '/coffre/supprimer', { id: idCf }, compte.jeton);
      verifie('supprimer deux fois : 404', r.code === 404, r.code);
    }
    verifie('le journal du serveur ne cite aucun mot de passe d essai', !/Secret-essai|Autre-secret/.test(journaux));
  }

  console.log('-- D. Dans Chrome --');
  const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
  const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
  if (!exe) { verifie('Chrome (NON JOUÉ : pas de Chrome sur ce poste)', false); return fin(); }
  const js = `<script>window.addEventListener('load', function () { setTimeout(async function () {
    var attendre = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var R = {};
    try {
      document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach(function (e) { e.style.display = 'none'; });
      localStorage.setItem('tc_permissions_shown', '1');
      localStorage.setItem('tc_session_jeton', 'a'.repeat(64));
      var envois = []; window.__envois = envois;
      var liste = [{ id: 7, site: 'ameli.fr', identifiant: 'paul.essai', mode: 'demander', cree_le: '2026-12-28 22:00:00' }];
      window.fetch = function (url, opt) {
        var u = String(url), m = (opt && opt.method) || 'GET', b = opt && opt.body ? JSON.parse(opt.body) : null;
        var rep = function (code, corps) { return Promise.resolve(new Response(JSON.stringify(corps), { status: code, headers: { 'Content-Type': 'application/json' } })); };
        if (/\\/coffre(\\/mode|\\/supprimer)?$/.test(u)) {
          envois.push({ m: m, c: u.replace(/^.*(\\/coffre.*)$/, '$1'), b: b });
          if (m === 'GET') return rep(200, { ok: true, acces: liste });
          if (/supprimer$/.test(u)) { liste = liste.filter(function (a) { return a.id !== b.id; }); return rep(200, { ok: true, acces: liste }); }
          if (/mode$/.test(u)) { liste.forEach(function (a) { if (a.id === b.id) a.mode = b.mode; }); return rep(200, { ok: true, acces: liste }); }
          return rep(200, { ok: true, garde: true, acces: { id: 8, site: b.site, identifiant: b.identifiant, mode: b.mode, cree_le: 'x' } });
        }
        return Promise.reject(new Error('hors ligne'));
      };
      userAccount = { firstname: 'Charles', lastname: 'Essai', reference: 'REFTEST' };
      tcCharlyPret = function () { return true; };
      window.__modele = 0;
      var vraiModele = window.callOpenAI;
      window.callOpenAI = function () { window.__modele++; return vraiModele.apply(this, arguments); };
      hideAuthFlow(); navigate('assistant'); await attendre(800);
      var inp = document.getElementById('charlyInput');
      var bulles = function () { return charlyIA.history.map(function (m) { return (m.role === 'user' ? 'U: ' : 'C: ') + (m._coffre231 ? '[CARTE]' : (typeof m.content === 'string' ? m.content : '')); }); };
      var tout = function () { return JSON.stringify(charlyIA.history) + localStorage.getItem(tcCleHistoriqueCharly()) + document.getElementById('charlyChatBody').innerHTML + JSON.stringify(typeof demarches !== 'undefined' ? demarches : []); };
      // 1. Un mot de passe tapé : masqué, ni envoyé au modèle ni gardé ; la carte est proposée.
      var n0 = charlyIA.history.length, m0 = window.__modele;
      inp.value = 'mon mot de passe ameli c’est Soleil2024!'; await charlySendMessage(); await attendre(500);
      R.mdpBulles = bulles().slice(n0);
      R.mdpPasModele = window.__modele === m0;
      R.mdpNullePart = tout().indexOf('Soleil2024') < 0 && inp.value === '';
      R.mdpJournal = (demarches || []).some(function (d) { return /Mot de passe effacé de la conversation/.test(d.title || ''); });
      // 2. La carte : le mot de passe part au serveur, le champ est vidé, rien de secret ne reste ; Charly dit ce qu'il a fait.
      var carte = charlyIA.history.filter(function (m) { return m._coffre231 && !m._coffre231.fait; }).pop();
      var id = carte._coffre231.id;
      var el = function (s) { return document.getElementById('tcCf_' + id + '_' + s); };
      R.carteChamps = !!el('site') && !!el('id') && el('mdp').type === 'password' && el('garder').checked === true
        && document.querySelector('input[name="tcCf_' + id + '_mode"]:checked').value === 'demander';
      R.carteTexte = (document.querySelector('form[data-coffre231="' + id + '"]') || {}).innerText || '';
      el('site').value = 'https://www.Ameli.fr/'; el('id').value = 'paul.essai'; el('mdp').value = 'Lune-Rouge-77';
      document.querySelector('input[name="tcCf_' + id + '_mode"][value="seul"]').checked = true;
      var n1 = charlyIA.history.length;
      el('ok').click(); await attendre(600);
      R.envoi = envois.filter(function (e) { return e.m === 'POST' && e.c === '/coffre'; }).pop();
      R.apresCarte = bulles().slice(n1);
      R.carteNullePart = tout().indexOf('Lune-Rouge-77') < 0;
      R.carteFaite = carte._coffre231.fait;
      R.journalRange = (demarches || []).filter(function (d) { return /Accès rangé dans le coffre-fort : ameli\\.fr/.test(d.title || ''); }).map(function (d) { return d.detail; });
      // 3. « Garder cet accès » décochée : rien n'est envoyé.
      tcCoffreAjouter231(); await attendre(300);
      var c2 = charlyIA.history.filter(function (m) { return m._coffre231 && !m._coffre231.fait; }).pop()._coffre231.id;
      var el2 = function (s) { return document.getElementById('tcCf_' + c2 + '_' + s); };
      el2('site').value = 'impots.gouv.fr'; el2('id').value = 'paul'; el2('mdp').value = 'Nuage-Bleu-12';
      el2('garder').checked = false; tcCoffreCase231(c2, false);
      R.boutonSansGarder = el2('ok').textContent;
      var e0 = envois.length, n2 = charlyIA.history.length;
      el2('ok').click(); await attendre(500);
      R.sansGarderRienEnvoye = envois.length === e0 && tout().indexOf('Nuage-Bleu-12') < 0;
      R.sansGarder = bulles().slice(n2);
      // 4. Un code reçu, un numéro de carte : masqués, jamais gardés.
      var n3 = charlyIA.history.length;
      inp.value = 'Mon code de vérification est 482913'; await charlySendMessage(); await attendre(300);
      inp.value = 'ma carte 4012 8888 8888 1881'; await charlySendMessage(); await attendre(300);
      R.codeCarte = bulles().slice(n3);
      R.codeCarteNullePart = tout().indexOf('482913') < 0 && tout().indexOf('4012 8888') < 0 && tout().indexOf('1881') < 0;
      // 5. Charly ne voit jamais un mot de passe, et ne supprime rien.
      var n4 = charlyIA.history.length;
      inp.value = 'Quel est mon mot de passe ameli ?'; await charlySendMessage(); await attendre(500);
      inp.value = 'supprime mon mot de passe ameli'; await charlySendMessage(); await attendre(300);
      R.voirSupprimer = bulles().slice(n4);
      R.aucuneSuppression = envois.filter(function (e) { return /supprimer/.test(e.c); }).length === 0;
      // 6. Une phrase normale suit son chemin habituel.
      var n5 = charlyIA.history.length;
      inp.value = 'J’ai oublié mon mot de passe'; await charlySendMessage(); await attendre(1500);
      R.normale = bulles().slice(n5);
      // 7. Les réglages : la ligne Coffre-fort, la liste, le choix, supprimer (l'utilisateur).
      navigate('settings'); await attendre(800);
      var blocR = document.getElementById('tcCoffreBloc231');
      R.reglages = blocR ? blocR.innerText : '';
      var sel = blocR.querySelector('select'); sel.value = 'seul'; sel.dispatchEvent(new Event('change')); await attendre(300);
      R.mode = envois.filter(function (e) { return e.c === '/coffre/mode'; }).pop();
      window.confirm = function () { return true; };
      blocR.querySelector('[data-acces231="7"] button').click(); await attendre(500);
      R.supprime = envois.filter(function (e) { return e.c === '/coffre/supprimer'; }).pop();
      R.vide = document.getElementById('tcCoffreListe231').innerText;
      R.journalReglages = (demarches || []).filter(function (d) { return /Choix changé pour ameli\\.fr|Accès supprimé du coffre-fort : ameli\\.fr/.test(d.title || ''); }).length;
      R.journalSansSecret = JSON.stringify(demarches || []).indexOf('Lune-Rouge') < 0 && JSON.stringify(demarches || []).indexOf('Soleil2024') < 0;
      // 8. « Ajouter un accès » ouvre la carte dans la conversation.
      document.querySelector('#tcCoffreListe231 button').click(); await attendre(600);
      R.ajouter = document.getElementById('page-assistant').classList.contains('active') && !!charlyIA.history.filter(function (m) { return m._coffre231 && !m._coffre231.fait; }).length;
      R.voix = tcVoixTexteBulle230(charlyIA.history.filter(function (m) { return m._coffre231 && !m._coffre231.fait; }).pop());
    } catch (e) { R.erreur = String(e && e.stack || e); }
    var pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(R); document.body.appendChild(pre);
  }, 1200); });</script>`;
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-231-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('</body>', () => js + '</body>'));
  const r = cp.spawnSync(exe, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--user-data-dir=' + path.join(dossier, 'pr'), '--window-size=390,844', '--virtual-time-budget=60000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')], { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 28 });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let S = null;
  try { S = m ? JSON.parse(m[1].replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { S = null; }
  if (!S) verifie('la page a rejoué les parcours', false, (r.stdout || '').slice(-300) + (r.stderr || '').slice(-300));
  else if (S.erreur) verifie('aucune erreur', false, S.erreur);
  else {
    verifie('règle 4 : le mot de passe tapé est masqué dans la bulle', S.mdpBulles[0] === 'U: mon mot de passe ameli c’est ••••••••', j(S.mdpBulles));
    verifie('règle 4 : Charly dit qu il ne l a pas gardé et propose la carte', /^C: Je n’ai pas gardé ce que tu viens d’écrire : on dirait un mot de passe\. Je ne l’ai envoyé nulle part\./.test(S.mdpBulles[1] || '') && S.mdpBulles[2] === 'C: [CARTE]', j(S.mdpBulles));
    verifie('règle 4 : rien n est parti au modèle', S.mdpPasModele === true);
    verifie('règle 4 : le mot de passe n est nulle part (historique, appareil, écran, journal), le champ est vide', S.mdpNullePart === true);
    verifie('règle 9 : le Journal d activité le dit, sans le mot de passe', S.mdpJournal === true);
    verifie('règle 1 et 2 : la carte a site, identifiant, mot de passe masqué, « Garder cet accès » cochée, « demande à chaque fois » par défaut', S.carteChamps === true);
    verifie('règle 3 : la carte dit que Charly ne voit jamais le mot de passe, et ce qui marche aujourd hui', /Je ne vois jamais ton mot de passe/.test(S.carteTexte) && /Aujourd’hui, Charly ne se connecte encore à aucun site\./.test(S.carteTexte) && /Garder cet accès/.test(S.carteTexte), S.carteTexte);
    verifie('la carte envoie l accès tout droit au serveur (site, identifiant, mot de passe, choix)', S.envoi && S.envoi.b.site === 'ameli.fr' && S.envoi.b.identifiant === 'paul.essai' && S.envoi.b.mot_de_passe === 'Lune-Rouge-77' && S.envoi.b.mode === 'seul' && S.envoi.b.garder === true, j(S.envoi && Object.assign({}, S.envoi, { b: Object.assign({}, S.envoi.b, { mot_de_passe: S.envoi.b.mot_de_passe ? 'présent' : '' }) })));
    verifie('… puis le mot de passe n est plus nulle part dans la page', S.carteNullePart === true);
    verifie('règles d or 1 et 5 : le bouton touché se rappelle, puis Charly dit ce qu il a fait et comment revenir en arrière', S.apresCarte.length === 2 && S.apresCarte[0] === 'U: Ranger dans mon coffre-fort' && /^C: C’est rangé : ton accès pour « ameli\.fr » est dans ton coffre-fort, chiffré\. Je ne vois jamais ton mot de passe\. Aujourd’hui, je ne me connecte encore à aucun site\. Pour l’enlever : Paramètres, puis Coffre-fort, puis Supprimer\.$/.test(S.apresCarte[1]), j(S.apresCarte));
    verifie('la carte devient une ligne courte, sans champs (un seul bouton à la fois)', S.carteFaite && S.carteFaite.site === 'ameli.fr' && S.carteFaite.garde === true && !('identifiant' in S.carteFaite), j(S.carteFaite));
    verifie('règle 9 : « Accès rangé » au Journal, avec le choix, sans le mot de passe', S.journalRange.length === 1 && /Charly s’en sert seul/.test(S.journalRange[0]) && !/Lune/.test(S.journalRange[0]), j(S.journalRange));
    verifie('règle 2 : décochée, le bouton dit « Valider sans garder »', S.boutonSansGarder === 'Valider sans garder', S.boutonSansGarder);
    verifie('règle 2 : décochée, rien n est envoyé ni gardé, et Charly le dit', S.sansGarderRienEnvoye === true && S.sansGarder[0] === 'U: Valider sans garder' && /^C: C’est noté : ton accès pour « impots\.gouv\.fr » n’est pas gardé\./.test(S.sansGarder[1] || ''), j(S.sansGarder));
    verifie('règle 7 : un code reçu est masqué, Charly dit qu il ne le garde jamais', S.codeCarte[0] === 'U: Mon code de vérification est ••••••' && /^C: Je ne garde jamais les codes reçus par SMS ou par e-mail\./.test(S.codeCarte[1] || ''), j(S.codeCarte));
    verifie('règle 8 : un numéro de carte bancaire est masqué, Charly dit qu il ne le garde jamais', S.codeCarte[2] === 'U: ma carte •••• •••• •••• ••••' && /^C: Je ne garde jamais un numéro de carte bancaire\./.test(S.codeCarte[3] || ''), j(S.codeCarte));
    verifie('règles 7 et 8 : ni le code ni le numéro ne restent nulle part', S.codeCarteNullePart === true);
    verifie('règle 3 : « Quel est mon mot de passe ? » : Charly ne le voit jamais, il sait seulement pour quels sites un accès existe', /^C: Je ne vois jamais tes mots de passe, même ceux de ton coffre-fort\. Je sais seulement pour quels sites un accès existe : ameli\.fr\.$/.test(S.voirSupprimer[1] || ''), j(S.voirSupprimer));
    verifie('règle 6 : Charly ne supprime pas un accès, il dit où l utilisateur le fait', /^C: Je ne peux pas supprimer un accès de ton coffre-fort : toi seul le peux\. Va dans Paramètres, puis Coffre-fort/.test(S.voirSupprimer[3] || '') && S.aucuneSuppression === true, j(S.voirSupprimer));
    verifie('une phrase normale (« J’ai oublié mon mot de passe ») suit son chemin habituel', S.normale[0] === 'U: J’ai oublié mon mot de passe' && !S.normale.some((b) => /carte sécurisée|Je n’ai pas gardé/.test(b)), j(S.normale));
    verifie('réglages : la ligne « Coffre-fort » dit ce qu elle fait, la liste montre site et identifiant', /COFFRE-FORT|Coffre-fort/.test(S.reglages) && /Charly ne voit jamais tes mots de passe/.test(S.reglages) && /ameli\.fr/.test(S.reglages) && /paul\.essai/.test(S.reglages) && /Toi seul peux supprimer un accès/.test(S.reglages), S.reglages);
    verifie('règle 5 : le choix « seul » ou « à chaque fois », envoyé au serveur', S.mode && S.mode.b.id === 7 && S.mode.b.mode === 'seul', j(S.mode));
    verifie('règle 6 : l utilisateur supprime l accès dans ses réglages', S.supprime && S.supprime.b.id === 7 && /Ton coffre-fort est vide\./.test(S.vide), j([S.supprime, S.vide]));
    verifie('règle 9 : le choix et la suppression entrent au Journal, jamais un mot de passe', S.journalReglages === 2 && S.journalSansSecret === true, S.journalReglages);
    verifie('« Ajouter un accès » ouvre la carte sécurisée dans la conversation', S.ajouter === true);
    verifie('à la voix, la carte se lit sans ses champs', S.voix === '🔐 Carte sécurisée du coffre-fort\nTape ton accès ici : il va tout droit dans ton coffre-fort, chiffré. Je ne vois jamais ton mot de passe, et il ne s’écrit pas dans notre conversation.', j(S.voix));
  }
  fin();
})().catch((e) => { verifie('aucune erreur', false, e && e.stack); fin(); });

function fin() {
  console.log(ko ? ko + ' anomalie(s) : ' + ok + ' vérifications' : 'OK : ' + ok + ' vérifications');
  process.exit(ko ? 1 : 0);
}
