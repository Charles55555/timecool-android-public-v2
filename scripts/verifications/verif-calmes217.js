// Mission 217 (Charles, 26/12) : « Dis-le à Charly », les heures calmes. L'utilisateur dit à Charly quand il ne veut pas être
// dérangé, et Charly s'y tient. Défaut pour tous : de 21h30 à 6h30, heure du téléphone. Pendant ces heures, aucune notification
// de Charly (elle part à la fin) ; le rappel d'un rendez-vous et les alertes de sécurité (mission 213) partent toujours.
// Une ligne dans Paramètres, modifiable. Pas de filtre par sujet. Côté serveur : la bienvenue attend la fin des heures calmes.
// Le vrai parcours dans Chrome, serveur simulé, sans réseau ; les fonctions de l'API jouées par PHP. Noms inventés seulement.
// Usage : node verif-calmes217.js <index.html> <backend/api/index.php>
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
const api = fs.readFileSync(process.argv[3] || path.join(__dirname, '../../backend/api/index.php'), 'utf8');
let ko = 0, ok = 0;
function verifie(l, c, d) { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).replace(/\s*\n\s*/g, ' ⏎ ').slice(0, 900) : '')); }
function titre(t) { console.log(''); console.log('-- ' + t + ' --'); }
const fonctionDans = (src, nom) => { const d = src.indexOf('function ' + nom + '('); if (d < 0) return null; let k = 0; for (let j = src.indexOf('{', d); j < src.length; j++) { if (src[j] === '{') k++; else if (src[j] === '}') { k--; if (k === 0) return src.slice(d, j + 1); } } return null; };
const j = JSON.stringify;

titre('Dans le code de la page');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);
const intouchables = ['scheduleNativeNotification', 'tcProgrammerRappels', 'showReminderNotification', 'checkUpcomingReminders'];
verifie('les rappels de rendez-vous ne passent pas par les heures calmes (ils sonnent toujours) : ' + intouchables.join(', '),
  intouchables.every((n) => { const f = fonctionDans(page, n); return f && !/[Cc]alme/.test(f); }), intouchables.filter((n) => /[Cc]alme/.test(fonctionDans(page, n) || 'x')).join(', '));
const notif = fonctionDans(page, 'tcNotifierCompteRendu') || '';
verifie('la notification du compte rendu est gardée pendant les heures calmes', /tcRetenirSiCalme217\(texte\)\) return;/.test(notif), notif.slice(0, 300));

titre('Dans l’API (jouée par PHP)');
const PHP = ['/opt/plesk/php/8.3/bin/php', '/opt/plesk/php/8.2/bin/php', '/usr/bin/php', 'C:/php/php.exe'].find((p) => { try { return fs.existsSync(p); } catch (e) { return false; } });
if (!PHP) verifie('PHP présent sur ce poste', false, 'pas de PHP');
else {
  const noms = ['heuresCalmesLire', 'heuresCalmesDuCompte', 'heuresCalmesFin', 'bienvenuesEnAttenteTable', 'bienvenueAttendreHeuresCalmes', 'bienvenuesEnAttenteEnvoyer', 'bienvenueDoitPartir'];
  const sources = noms.map((n) => fonctionDans(api, n));
  verifie('les fonctions de la mission 217 sont dans l’API', sources.every(Boolean), noms.filter((n, i) => !sources[i]).join(', '));
  const env = fonctionDans(api, 'bienvenueEnvoyerPlusTard') || '';
  verifie('la bienvenue attend la fin des heures calmes (après bienvenueDoitPartir, avant l’envoi)',
    /if \(!bienvenueDoitPartir\(\$compte\)\) \{\s*return;\s*\}\s*\/\/[^\n]*\n\s*if \(bienvenueAttendreHeuresCalmes\(\$compte\)\) \{\s*return;\s*\}\s*register_shutdown_function/.test(env), env.slice(0, 400));
  verifie('la tâche des rappels (chaque minute) envoie aussi les bienvenues gardées', /Rep::ok\(rappelsEnvoyer\(\) \+ \['bienvenues' => bienvenuesEnAttenteEnvoyer\(\)\]\);/.test(api));
  const exemptes = ['alerteEnvoyer', 'rappelEnvoyerUn', 'rappelsEnvoyer'];
  verifie('les alertes de sécurité et les rappels par e-mail partent toujours (aucune heure calme dedans)', exemptes.every((n) => { const f = fonctionDans(api, n); return f && !/[Cc]alme/.test(f); }));
  if (sources.every(Boolean)) {
    const php = String.raw`<?php
final class Conf { public static array $v = []; public static function get(string $k, $d = null) { return self::$v[$k] ?? $d; } }
final class Res { public function __construct(public int $n) {} public function rowCount(): int { return $this->n; } }
final class Db {
  public static ?string $reglage = null; public static array $req = []; public static array $attente = [];
  public static function un(string $sql, array $p): ?array { return self::$reglage === null ? null : ['contenu' => json_encode(['v' => self::$reglage])]; }
  public static function tous(string $sql, array $p): array { return array_values(array_filter(self::$attente, fn ($l) => $l['a_partir_de'] <= $p[0])); }
  public static function req(string $sql, array $p = []): Res {
    self::$req[] = [preg_replace('/\s+/', ' ', trim($sql)), $p];
    if (str_starts_with(trim($sql), 'DELETE')) { $n = count(self::$attente); self::$attente = array_values(array_filter(self::$attente, fn ($l) => $l['compte_id'] !== $p[0])); return new Res($n - count(self::$attente)); }
    return new Res(1);
  }
}
$GLOBALS['mails'] = [];
function envoyerEmail(string $vers, string $sujet, string $texte, ?string $html = null, array $e = []): void { $GLOBALS['mails'][] = ['vers' => $vers, 'sujet' => $sujet, 'entetes' => $e]; }
function emailBienvenue(string $prenom): array { return ['sujet' => 'Bienvenue sur TimeCool', 'texte' => 'Bonjour ' . $prenom, 'html' => '<p>x</p>']; }
__SOURCES__
$r = [];
$r['lire'] = [heuresCalmesLire(null), heuresCalmesLire('22:00-07:00'), heuresCalmesLire('aucune'), heuresCalmesLire('25:00-07:00'), heuresCalmesLire('07:00-07:00')];
$z = new DateTimeZone('Europe/Paris');
$f = fn ($hc, $q) => ($x = heuresCalmesFin($hc, new DateTime($q, $z))) === null ? null : $x->format('Y-m-d H:i');
$r['fin'] = [$f([1290, 390], '2026-12-11 23:00'), $f([1290, 390], '2026-12-12 03:10'), $f([1290, 390], '2026-12-11 12:00'), $f([1290, 390], '2026-12-11 21:29'),
  $f([1290, 390], '2026-12-11 21:30'), $f([1290, 390], '2026-12-12 06:30'), $f(null, '2026-12-11 23:00'), $f([600, 720], '2026-12-11 11:00')];
Db::$reglage = null; $r['compteDefaut'] = heuresCalmesDuCompte(5);
Db::$reglage = 'aucune'; $r['compteAucune'] = heuresCalmesDuCompte(5);
// Maintenant (heure de Paris) dans les heures calmes : la bienvenue est gardée jusqu'à leur fin.
$m = (int) (new DateTime('now', $z))->format('G') * 60 + (int) (new DateTime('now', $z))->format('i');
$deux = fn ($x) => sprintf('%02d:%02d', intdiv(($x + 1440) % 1440, 60), (($x + 1440) % 1440) % 60);
Db::$reglage = $deux($m - 60) . '-' . $deux($m + 60); Db::$req = [];
$r['garde'] = bienvenueAttendreHeuresCalmes(['id' => 7, 'email' => 'lucie.calmes217@gmail.com', 'prenom' => 'Lucie']);
$r['gardeSql'] = Db::$req;
Db::$reglage = $deux($m + 60) . '-' . $deux($m + 120); Db::$req = [];
$r['horsCalme'] = bienvenueAttendreHeuresCalmes(['id' => 7, 'email' => 'lucie.calmes217@gmail.com']);
Db::$reglage = 'aucune';
$r['aucune'] = bienvenueAttendreHeuresCalmes(['id' => 7, 'email' => 'lucie.calmes217@gmail.com']);
// La tâche : seule la bienvenue échue part, une fois ; un compte fermé ou d'essai n'en reçoit pas.
Db::$attente = [
  ['compte_id' => 7, 'id' => 7, 'email' => 'lucie.calmes217@gmail.com', 'prenom' => 'Lucie', 'cloture_le' => null, 'a_partir_de' => '2000-01-01 06:30:00'],
  ['compte_id' => 8, 'id' => 8, 'email' => 'paul.calmes217@gmail.com', 'prenom' => 'Paul', 'cloture_le' => null, 'a_partir_de' => '2999-01-01 06:30:00'],
  ['compte_id' => 9, 'id' => 9, 'email' => 'zoe.calmes217@gmail.com', 'prenom' => 'Zoé', 'cloture_le' => '2026-12-01 10:00:00', 'a_partir_de' => '2000-01-01 06:30:00'],
  ['compte_id' => 10, 'id' => 10, 'email' => 'essai@exemple-timecool.fr', 'prenom' => 'Essai', 'cloture_le' => null, 'a_partir_de' => '2000-01-01 06:30:00'],
];
Conf::$v = ['email_reponse' => 'contact@timecool.fr'];
$r['envoyees'] = bienvenuesEnAttenteEnvoyer();
$r['mails'] = $GLOBALS['mails'];
$r['reste'] = array_map(fn ($l) => $l['compte_id'], Db::$attente);
$r['encore'] = bienvenuesEnAttenteEnvoyer();
echo json_encode($r, JSON_UNESCAPED_UNICODE);
`.replace('__SOURCES__', () => sources.join('\n\n'));
    const f = path.join(os.tmpdir(), 'tc-calmes217-' + process.pid + '.php');
    fs.writeFileSync(f, php);
    const rr = cp.spawnSync(PHP, [f], { encoding: 'utf8', env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
    try { fs.unlinkSync(f); } catch (e) {}
    let R = null;
    try { R = JSON.parse(rr.stdout); } catch (e) {}
    if (!R) verifie('PHP a joué les fonctions', false, (rr.stdout || '') + (rr.stderr || ''));
    else {
      verifie('le réglage lu : rien → de 21h30 à 6h30 ; « 22:00-07:00 » ; « aucune » ; illisible → le défaut', j(R.lire) === j([[1290, 390], [1320, 420], null, [1290, 390], [1290, 390]]), j(R.lire));
      verifie('la fin des heures calmes : 23h → 6h30 le lendemain, 3h10 → 6h30, midi → aucune, 21h29 → aucune, 21h30 → 6h30, 6h30 → finies, « aucune » → jamais, 10h-12h à 11h → 12h',
        j(R.fin) === j(['2026-12-12 06:30', '2026-12-12 06:30', null, null, '2026-12-12 06:30', null, null, '2026-12-11 12:00']), j(R.fin));
      verifie('un compte sans réglage : de 21h30 à 6h30 (comptes existants compris) ; « aucune » : à toute heure', j(R.compteDefaut) === j([1290, 390]) && R.compteAucune === null, j([R.compteDefaut, R.compteAucune]));
      const ins = (R.gardeSql || []).find((q) => /^INSERT INTO bienvenues_en_attente/.test(q[0]));
      verifie('inscription pendant les heures calmes : la bienvenue est gardée jusqu’à leur fin (une heure plus tard)', R.garde === true && ins && ins[1][0] === 7 && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:00$/.test(ins[1][1]), j(R.gardeSql));
      verifie('hors des heures calmes, ou « à toute heure » : la bienvenue part tout de suite', R.horsCalme === false && R.aucune === false, j([R.horsCalme, R.aucune]));
      verifie('la tâche des rappels : la bienvenue échue part une fois (Reply-To gardé) ; celle de demain attend ; compte fermé ou d’essai : rien',
        R.envoyees === 1 && R.mails.length === 1 && R.mails[0].vers === 'lucie.calmes217@gmail.com' && R.mails[0].sujet === 'Bienvenue sur TimeCool' && j(R.mails[0].entetes) === j(['Reply-To: <contact@timecool.fr>']) && j(R.reste) === j([8]) && R.encore === 0, j(R));
    }
  }
}

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) {
  console.log('NON JOUÉ : pas de Chrome sur ce poste (sur le serveur : bash scripts/verifications/installer-chrome-serveur.sh, puis TC_CHROME=~/outils-tc/chrome)');
  process.exit(1);
}

/** Dans la page. */
async function dansLaPage() {
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const fin = (res) => { const pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); };
  const R = { cas: {} };
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach((e) => { e.style.display = 'none'; });
    if (typeof hideAuthFlow === 'function') hideAuthFlow();
    tcCharlyPret = function () { return true; };
    let modele = 0;
    tcRelais = async function () { modele++; throw new Error('modele'); };
    TC_BACKEND.estConnecte = function () { return true; };
    tcSyncTour = function () {};
    const CLE = 'tc_heures_calmes';
    const lire = () => localStorage.getItem(CLE);
    const texte = (m) => String((m && m.content) || '').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/[\u00a0\u202f]/g, ' ').replace(/[ \t]+/g, ' ').trim();
    R.defaut = { cle: lire(), texte: tcCalmesTexte217(), transfert: tcCleTransferable(CLE), attenteTransfert: tcCleTransferable('tcCalmesEnAttente217') };
    // Paramètres : la ligne, un seul bouton.
    navigate('settings'); await attendre(400);
    const ligne = () => { const el = document.getElementById('tcCalmesLigne217'); return el ? el.textContent.replace(/\s+/g, ' ').trim() : null; };
    R.parametres = { ligne: ligne(), boutons: document.querySelectorAll('#settingsContent [onclick*="tcOuvrirCalmes217"]').length,
      apresSonneries: (() => { const s = document.getElementById('sonneriesToggle'); const l = document.getElementById('tcCalmesLigne217'); return !!(s && l && (s.compareDocumentPosition(l) & 4)); })() };
    document.getElementById('tcCalmesLigne217').click(); await attendre(300);
    const fen = document.getElementById('tcCalmesFenetre217');
    R.fenetre = fen ? { texte: fen.textContent.replace(/\s+/g, ' ').trim(), debut: document.getElementById('tcCalmesDebut217').value, fin: document.getElementById('tcCalmesFin217').value,
      boutons: Array.from(fen.querySelectorAll('button')).map((b) => b.textContent.trim()) } : null;
    if (fen) {
      document.getElementById('tcCalmesDebut217').value = '22:00'; document.getElementById('tcCalmesFin217').value = '07:00';
      Array.from(fen.querySelectorAll('button')).find((b) => b.textContent.trim() === 'Enregistrer').click(); await attendre(400);
    }
    R.apresEnregistrer = { cle: lire(), ligne: ligne(), fenetre: !!document.getElementById('tcCalmesFenetre217'), toast: (document.getElementById('toast') || {}).textContent || '' };
    document.getElementById('tcCalmesLigne217').click(); await attendre(300);
    const fen2 = document.getElementById('tcCalmesFenetre217');
    if (fen2) { Array.from(fen2.querySelectorAll('button')).find((b) => /toute heure/.test(b.textContent)).click(); await attendre(400); }
    R.apresToute = { cle: lire(), ligne: ligne() };
    // Charly.
    navigate('assistant'); await attendre(300);
    const dire = async (t) => { document.getElementById('charlyInput').value = t; await charlySendMessage(); await attendre(1200); };
    const jouer = async (nom, phrase, depart) => {
      if (depart === undefined) localStorage.removeItem(CLE); else localStorage.setItem(CLE, depart);
      charlyIA.history.length = 0; renderCharlyChat();
      await dire(phrase);
      const h = charlyIA.history;
      R.cas[nom] = { cle: lire(), bulles: h.map(texte), dernier: h.length ? h[h.length - 1].role : null };
    };
    await jouer('apres21', 'Ne me dérange jamais après 21h');
    await jouer('avant8', 'Pas de message avant 8h');
    await jouer('entre', 'Ne me dérange pas entre 22h et 7h');
    await jouer('toute', 'Tu peux me déranger à toute heure');
    await jouer('etat', 'C’est quoi mes heures calmes ?');
    await jouer('etatAucune', 'C’est quoi mes heures calmes ?', 'aucune');
    await jouer('sujet', 'Préviens-moi seulement pour le médical');
    await jouer('flou', 'Ne me dérange pas trop');
    await jouer('bizarre', 'Ne me dérange pas après 8h');
    await jouer('retourEntre', 'heures calmes de 21h30 à 6h30', '22:00-07:00');
    await jouer('retourToute', 'heures calmes de 21h30 à 6h30', 'aucune');
    await jouer('retourApres21', 'Tu peux me déranger à toute heure', '21:00-06:30');
    await jouer('deja', 'Ne me dérange pas entre 21h30 et 6h30');
    // Les notifications : à 23h (heures calmes), gardées ; à 6h31, elles partent ; à 10h, tout de suite.
    const envoyees = [];
    window.Notification = function (t, o) { envoyees.push(o && o.body); };
    window.Notification.permission = 'granted';
    currentPage = 'calendar';
    localStorage.removeItem(CLE);
    await tcNotifierCompteRendu('Charly a avancé : son compte rendu t’attend');
    R.notif = { a23h: envoyees.length, garde: localStorage.getItem('tcCalmesEnAttente217') };
    window.__decalage = (7 * 60 + 31) * 60000;   // 23h → 6h31
    tcLivrerCalmes217(); await attendre(200);
    R.notif.a6h31 = envoyees.slice();
    R.notif.vide = localStorage.getItem('tcCalmesEnAttente217');
    window.__decalage = (11 * 60) * 60000;   // 10h
    await tcNotifierCompteRendu('Charly a avancé : 10h');
    R.notif.a10h = envoyees.slice();
    window.__decalage = 0;   // 23h, « à toute heure »
    localStorage.setItem(CLE, 'aucune');
    await tcNotifierCompteRendu('Charly a avancé : 23h sans heures calmes');
    R.notif.aucune = envoyees.slice();
    R.modele = modele;
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function lancer(largeur) {
  const compte = JSON.stringify({ firstname: 'Lucie', lastname: 'Essai', email: 'lucie.calmes217@exemple-timecool.fr', reference: 'REFESSAICALMES217' });
  const tete = '<script>(function () { window.__erreurs = []; window.__decalage = 0;'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' var Vrai = Date; var T = new Vrai(2026, 11, 11, 23, 0, 0).getTime(), t0 = Vrai.now(); var mt = function () { return T + (Vrai.now() - t0) + window.__decalage; };'
    + ' window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new Vrai(mt()).toString(); return arguments.length ? new (Function.prototype.bind.apply(Vrai, [null].concat([].slice.call(arguments)))) : new Vrai(mt()); };'
    + ' window.Date.prototype = Vrai.prototype; window.Date.now = function () { return mt(); }; window.Date.UTC = Vrai.UTC; window.Date.parse = Vrai.parse;'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); } catch (e) {}'
    + ' })();</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-calmes217-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=' + largeur + ',900', '--virtual-time-budget=900000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')];
  const r = cp.spawnSync(exe, args, { encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

const dernier = (o) => (o && o.bulles && o.bulles.length ? o.bulles[o.bulles.length - 1] : '');
const RAPPELS = 'Les rappels de tes rendez-vous sonnent quand même.';
titre('Dans Chrome : vendredi 11/12/2026, 23h (heure du téléphone)');
const T = lancer(390);
if (T.erreur || T.exception || !T.cas) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 900));
else {
  verifie('par défaut, pour tous (aucun réglage enregistré) : de 21h30 à 6h30', T.defaut.cle === null && T.defaut.texte === 'de 21h30 à 6h30', j(T.defaut));
  verifie('le réglage part au compte comme les autres (tc_heures_calmes) ; les notifications gardées restent sur l’appareil', T.defaut.transfert === true && T.defaut.attenteTransfert === false, j(T.defaut));
  verifie('Paramètres > Notifications, sous les sonneries : « Heures calmes : de 21h30 à 6h30 », un seul bouton « Modifier »',
    T.parametres.ligne && T.parametres.ligne.indexOf('Heures calmes : de 21h30 à 6h30') === 0 && /sonnent quand même\. Modifier ›$/.test(T.parametres.ligne) && T.parametres.boutons === 1 && T.parametres.apresSonneries, j(T.parametres));
  verifie('la fenêtre redit le réglage (« 🌙 Heures calmes », « En ce moment : de 21h30 à 6h30 »), deux heures, « Enregistrer » et « Me prévenir à toute heure »',
    T.fenetre && /^🌙 Heures calmes ?En ce moment : de 21h30 à 6h30\. Pendant ces heures, Charly ne t’envoie aucune notification\. Les rappels de tes rendez-vous sonnent quand même\./.test(T.fenetre.texte)
    && T.fenetre.debut === '21:30' && T.fenetre.fin === '06:30' && j(T.fenetre.boutons) === j(['Enregistrer', 'Me prévenir à toute heure']), j(T.fenetre));
  verifie('« Enregistrer » 22:00 → 07:00 : réglage « 22:00-07:00 », la ligne dit « de 22h à 7h », le message aussi',
    T.apresEnregistrer.cle === '22:00-07:00' && T.apresEnregistrer.ligne.indexOf('Heures calmes : de 22h à 7h') === 0 && !T.apresEnregistrer.fenetre && /Heures calmes : de 22h à 7h/.test(T.apresEnregistrer.toast), j(T.apresEnregistrer));
  verifie('« Me prévenir à toute heure » : réglage « aucune », la ligne dit « Heures calmes : aucune · Charly peut te prévenir à toute heure. »',
    T.apresToute.cle === 'aucune' && /^Heures calmes : aucune ?Charly peut te prévenir à toute heure\. Modifier ›$/.test(T.apresToute.ligne), j(T.apresToute));
  const c = T.cas;
  const regle = (o, cle, heures, retour) => o && o.cle === cle && o.dernier === 'assistant'
    && dernier(o) === 'C’est fait : tes heures calmes vont maintenant ' + heures + ', à l’heure de ton téléphone. Pendant ces heures, je ne t’envoie aucune notification. Elles arrivent à ' + heures.split(' à ')[1] + '. ' + RAPPELS + ' Pour revenir comme avant, dis-moi « ' + retour + ' ».';
  verifie('« Ne me dérange jamais après 21h » : de 21h à 6h30, puis comment revenir en arrière', regle(c.apres21, '21:00-06:30', 'de 21h à 6h30', 'heures calmes de 21h30 à 6h30'), j(c.apres21));
  verifie('« Pas de message avant 8h » : de 21h30 à 8h', regle(c.avant8, '21:30-08:00', 'de 21h30 à 8h', 'heures calmes de 21h30 à 6h30'), j(c.avant8));
  verifie('« Ne me dérange pas entre 22h et 7h » : de 22h à 7h', regle(c.entre, '22:00-07:00', 'de 22h à 7h', 'heures calmes de 21h30 à 6h30'), j(c.entre));
  verifie('« Tu peux me déranger à toute heure » : plus d’heures calmes, et comment revenir', c.toute.cle === 'aucune'
    && dernier(c.toute) === 'C’est fait : je peux te prévenir à toute heure. Tu n’as plus d’heures calmes. Pour revenir comme avant, dis-moi « heures calmes de 21h30 à 6h30 ».', j(c.toute));
  verifie('« C’est quoi mes heures calmes ? » : lu dans le réglage, rien ne change', c.etat.cle === null
    && dernier(c.etat) === 'Tes heures calmes : de 21h30 à 6h30, à l’heure de ton téléphone. Pendant ces heures, je ne t’envoie aucune notification. Elles arrivent à 6h30. ' + RAPPELS + ' Pour les changer, dis-moi par exemple : « ne me dérange pas entre 22h et 7h ».', j(c.etat));
  verifie('… sans heures calmes : « Tu n’as pas d’heures calmes : je peux te prévenir à toute heure. »', c.etatAucune.cle === 'aucune' && /^Tu n’as pas d’heures calmes : je peux te prévenir à toute heure\./.test(dernier(c.etatAucune)), j(c.etatAucune));
  verifie('« Préviens-moi seulement pour le médical » : Charly dit qu’il ne règle que les heures, rien ne change', c.sujet.cle === null
    && /^Je sais régler seulement les heures où je ne te dérange pas\. Je ne sais pas choisir selon le sujet du message\. Je n’ai rien changé\. Tes heures calmes : de 21h30 à 6h30\./.test(dernier(c.sujet)), j(c.sujet));
  verifie('« Ne me dérange pas trop » : Charly dit qu’il n’a pas compris, ne devine pas, donne un exemple', c.flou.cle === null
    && dernier(c.flou) === 'Je n’ai pas compris quelles heures tu veux. Je n’ai rien changé. Dis-moi par exemple : « ne me dérange pas entre 22h et 7h ». En ce moment, tes heures calmes : de 21h30 à 6h30.', j(c.flou));
  verifie('« Ne me dérange pas après 8h » (de 8h à 6h30, presque toute la journée) : Charly demande, ne change rien', c.bizarre.cle === null
    && /^Je n’ai pas compris\. Ça ferait des heures calmes de 8h à 6h30, presque toute la journée\. Je n’ai rien changé\./.test(dernier(c.bizarre)), j(c.bizarre));
  verifie('l’exemple de retour marche tel qu’il est écrit : « heures calmes de 21h30 à 6h30 » remet le défaut (depuis 22h-7h et depuis « aucune »)',
    regle(c.retourEntre, '21:30-06:30', 'de 21h30 à 6h30', 'heures calmes de 22h à 7h') && regle(c.retourToute, '21:30-06:30', 'de 21h30 à 6h30', 'tu peux me déranger à toute heure'), j([c.retourEntre, c.retourToute]));
  verifie('le retour depuis « à toute heure » redit les heures d’avant (« heures calmes de 21h à 6h30 »)', c.retourApres21.cle === 'aucune' && /dis-moi « heures calmes de 21h à 6h30 »\.$/.test(dernier(c.retourApres21)), j(c.retourApres21));
  verifie('déjà réglé : « Tes heures calmes sont déjà de 21h30 à 6h30 … Je n’ai rien changé. »', c.deja.cle === null && /^Tes heures calmes sont déjà de 21h30 à 6h30, à l’heure de ton téléphone\. Je n’ai rien changé\./.test(dernier(c.deja)), j(c.deja));
  verifie('chaque fois : la phrase de l’utilisateur, puis la réponse de Charly en dernier', Object.keys(c).every((k) => c[k].dernier === 'assistant' && c[k].bulles.length === 2), Object.keys(c).filter((k) => c[k].bulles.length !== 2).join(', '));
  verifie('à 23h (heures calmes) : la notification du compte rendu est gardée, rien ne part', T.notif.a23h === 0 && /Charly a avancé : son compte rendu t’attend/.test(T.notif.garde || ''), j(T.notif));
  verifie('à 6h31 : elle part, une fois', j(T.notif.a6h31) === j(['Charly a avancé : son compte rendu t’attend']) && T.notif.vide === null, j(T.notif));
  verifie('à 10h : une notification part tout de suite', T.notif.a10h.length === 2 && T.notif.a10h[1] === 'Charly a avancé : 10h', j(T.notif));
  verifie('« à toute heure » : à 23h, elle part tout de suite', T.notif.aucune.length === 3, j(T.notif));
  verifie('tout se fait sans le modèle d’IA', T.modele === 0, T.modele);
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
