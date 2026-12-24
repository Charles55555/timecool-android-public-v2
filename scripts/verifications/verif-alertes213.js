// Mission 213 (Charles, 24/12) : alertes de sécurité du compte.
// A. « Ton compte a été modifié » : mot de passe changé (appli, « Mot de passe oublié ? »), compte supprimé, Google Agenda
//    relié ou délié. B. Alerte douce à la connexion depuis un appareil jamais vu (jamais à la première connexion, ni pour
//    un appareil connu, ni deux fois). C. Changer son mot de passe demande l'actuel (page + API).
// Les fonctions de l'API sont jouées pour de vrai par PHP (extraites du fichier, faux Conf / Db / Entree / envois) ;
// la fenêtre « Modifier mon mot de passe » est jouée dans un vrai Chrome sans tête (TC_CHROME).
// Usage : node verif-alertes213.js <index.html> <backend/api/index.php>
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const page = fs.readFileSync(process.argv[2], 'utf8');
const apiChemin = process.argv[3] || path.join(__dirname, '../../backend/api/index.php');
const api = fs.readFileSync(apiChemin, 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).replace(/\s*\n\s*/g, ' ').slice(0, 500) : '')); };
const titre = (t) => { console.log(''); console.log('-- ' + t + ' --'); };
const fonctionDans = (src, nom) => { const d = src.indexOf('function ' + nom + '('); if (d < 0) return null; let k = 0; for (let j = src.indexOf('{', d); j < src.length; j++) { if (src[j] === '{') k++; else if (src[j] === '}') { k--; if (k === 0) return src.slice(d, j + 1); } } return null; };
const fonction = (nom) => fonctionDans(api, nom);
const route = (r, suivante) => { const d = api.indexOf("case '" + r + "':"); if (d < 0) return ''; const f = api.indexOf("\n    case '", d + 10); return api.slice(d, f > d ? f : d + 6000); };
const fin = () => { if (!ok && !ko) { console.log('NON JOUÉ : 0 vérification'); process.exit(1); } console.log(''); console.log(ko + ' anomalie(s), ' + ok + ' vérifications.'); process.exit(ko ? 1 : 0); };

const PHP = ['/opt/plesk/php/8.3/bin/php', '/opt/plesk/php/8.2/bin/php', '/usr/bin/php', 'C:/php/php.exe'].find((p) => { try { return fs.existsSync(p); } catch (e) { return false; } });
if (!PHP) { console.log('NON JOUÉ : pas de PHP sur ce poste'); process.exit(1); }

titre('L’API se lit, les fonctions sont là');
const lint = cp.spawnSync(PHP, ['-l', apiChemin], { encoding: 'utf8' });
verifie('php -l : aucune erreur de syntaxe', lint.status === 0, (lint.stdout || lint.stderr || '').trim());
const noms = ['alerteCompteEssai', 'alerteQuand', 'alerteAppareilEnMots', 'alerteMessage', 'alerteEnvoyer', 'sessionAppareilMarque', 'alerteNouvelAppareil', 'alerteCompteModifie', 'emailHabille'];
const sources = noms.map(fonction);
verifie('les fonctions de la mission 213 sont dans l’API', sources.every(Boolean), noms.filter((n, i) => !sources[i]).join(', '));

let R = null;
if (sources.every(Boolean)) {
  const php = String.raw`<?php
final class Conf { public static array $v = []; public static function get(string $k, $d = null) { return self::$v[$k] ?? $d; } }
final class Entree { public static array $c = []; public static function corps(): array { return self::$c; } }
final class Db {
  public static array $sessions = []; public static array $comptes = [];
  public static function tous(string $sql, array $p): array {
    return array_values(array_map(fn ($s) => ['appareil' => $s['appareil']], array_filter(self::$sessions, fn ($s) => $s['compte_id'] === $p[0] && $s['id'] !== $p[1])));
  }
  public static function un(string $sql, array $p): ?array { return self::$comptes[$p[0]] ?? null; }
}
$GLOBALS['mails'] = []; $GLOBALS['sms'] = []; $GLOBALS['smsRecents'] = 0;
function envoyerEmail(string $vers, string $sujet, string $texte, ?string $html = null, array $e = []): void { $GLOBALS['mails'][] = ['vers' => $vers, 'sujet' => $sujet, 'texte' => $texte, 'html' => $html]; }
function smsEnvoyer(string $n, string $m): array { $GLOBALS['sms'][] = ['vers' => $n, 'texte' => $m]; return []; }
function smsEnvoisRecents(int $h, ?string $d, ?string $ip): int { return $GLOBALS['smsRecents']; }
__SOURCES__
$r = [];
$UA = [
  'win_chrome' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'win_edge'   => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  'mac_safari' => 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  'iphone'     => 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  'android_app'=> 'Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36',
  'android_chrome' => 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  'linux_firefox' => 'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
  'inconnu' => 'curl/8.5',
];
$r['mots'] = array_map('alerteAppareilEnMots', $UA);
$r['quand'] = alerteQuand();

// sessionAppareilMarque
Entree::$c = ['appareil_id' => 'tc_m4abc12_x9y8z7w6']; $r['marque'] = sessionAppareilMarque($UA['win_chrome']);
$r['marqueLongue'] = mb_strlen((string) sessionAppareilMarque(str_repeat('a', 300)));
Entree::$c = ['appareil_id' => '<script>']; $r['marqueFausse'] = sessionAppareilMarque($UA['win_chrome']);
Entree::$c = []; $r['marqueSans'] = sessionAppareilMarque($UA['win_chrome']); $r['marqueRien'] = sessionAppareilMarque(null);
Entree::$c = ['appareil_id' => 'tc_m4abc12_x9y8z7w6']; $A = substr((string) sessionAppareilMarque('x'), 0, 22);
Entree::$c = ['appareil_id' => 'tc_autre_appareil_42']; $B = substr((string) sessionAppareilMarque('x'), 0, 22);

// alerteNouvelAppareil : chaque cas part d'une base neuve ; on compte les e-mails partis à la fin (shutdown).
$vrai = ['id' => 1, 'email' => 'camille.martin@gmail.com', 'telephone' => '+33639980001', 'prenom' => 'Camille', 'range_tests_le' => null];
$cas = function (string $nom, array $compte, array $avant, ?string $nouvelle) use (&$r) {
  Db::$comptes = [1 => $compte]; Db::$sessions = [];
  $i = 1; foreach ($avant as $a) { Db::$sessions[] = ['id' => $i++, 'compte_id' => 1, 'appareil' => $a]; }
  Db::$sessions[] = ['id' => 99, 'compte_id' => 1, 'appareil' => $nouvelle];
  $avantMails = count($GLOBALS['mails_planifies'] ?? []);
  alerteNouvelAppareil(1, 99, $nouvelle);
  $r['planifie'][$nom] = true;
};
// Les envois partent en fin de script : on lit leur nombre par cas en enregistrant un repère après chaque cas.
$reperes = [];
$jouer = function (string $nom, array $compte, array $avant, ?string $nouvelle) use (&$reperes, $cas) {
  $cas($nom, $compte, $avant, $nouvelle);
  register_shutdown_function(function () use ($nom, &$reperes) { $reperes[$nom] = count($GLOBALS['mails']) + count($GLOBALS['sms']); });
};
$jouer('inscription_seule', $vrai, [$A . 'x'], $B . $UA['iphone']);
$jouer('meme_appareil', $vrai, [$A . $UA['win_chrome'], $A . $UA['win_chrome']], $A . $UA['win_chrome']);
$jouer('nouvel_appareil', $vrai, [$A . $UA['win_chrome'], $A . $UA['win_chrome']], $B . $UA['iphone']);
$jouer('meme_description_autre_id', $vrai, [$A . $UA['win_chrome'], $A . $UA['win_chrome']], $B . $UA['win_chrome']);
$jouer('ancien_connu', $vrai, [$UA['win_chrome'], $UA['android_app']], $B . $UA['win_chrome']);
$jouer('ancien_inconnu', $vrai, [$UA['win_chrome'], $UA['android_app']], $B . $UA['mac_safari']);
$jouer('deja_alerte', $vrai, [$UA['win_chrome'], $UA['android_app'], $B . $UA['mac_safari']], $B . $UA['mac_safari']);
$jouer('page_sans_id_connue', $vrai, [$A . $UA['win_chrome'], $A . $UA['android_app']], $UA['android_app']);
$jouer('essai_exemple', array_merge($vrai, ['email' => 'zoe@exemple-timecool.fr']), [$A . 'x', $A . 'x'], $B . $UA['iphone']);
$jouer('essai_sonde', array_merge($vrai, ['email' => 'sonde.123@gmail.com']), [$A . 'x', $A . 'x'], $B . $UA['iphone']);
$jouer('essai_e2erdv', array_merge($vrai, ['email' => 'x.e2erdv.7@gmail.com']), [$A . 'x', $A . 'x'], $B . $UA['iphone']);
$jouer('essai_range', array_merge($vrai, ['range_tests_le' => '2026-12-01 10:00:00']), [$A . 'x', $A . 'x'], $B . $UA['iphone']);
Conf::$v = ['mode_test' => true];
$jouer('mode_test', $vrai, [$A . 'x', $A . 'x'], $B . $UA['iphone']);
Conf::$v = [];

// A : les cinq changements, par e-mail ; puis sans adresse (SMS), puis SMS au plafond (rien).
foreach (['mot_de_passe', 'mot_de_passe_oublie', 'suppression', 'google_relie', 'google_delie'] as $q) {
  alerteCompteModifie($vrai, $q, ['canal' => 'email', 'google' => 'camille.martin@gmail.com']);
  register_shutdown_function(function () use ($q, &$reperes) { $reperes['A_' . $q] = count($GLOBALS['mails']) + count($GLOBALS['sms']); });
}
alerteCompteModifie(array_merge($vrai, ['email' => '']), 'mot_de_passe');
register_shutdown_function(function () use (&$reperes) { $reperes['A_sms'] = count($GLOBALS['mails']) + count($GLOBALS['sms']); $GLOBALS['smsRecents'] = 1000; });
alerteCompteModifie(array_merge($vrai, ['email' => '']), 'suppression');
register_shutdown_function(function () use (&$reperes) { $reperes['A_sms_plafond'] = count($GLOBALS['mails']) + count($GLOBALS['sms']); });
alerteCompteModifie(array_merge($vrai, ['email' => 'zoe@exemple-timecool.fr']), 'suppression');
register_shutdown_function(function () use (&$reperes) { $reperes['A_essai'] = count($GLOBALS['mails']) + count($GLOBALS['sms']); });
$r['echappe'] = alerteMessage('Titre', '<b>Zoé</b>', ['un & deux'])['html'];
register_shutdown_function(function () use (&$r, &$reperes) {
  $r['reperes'] = $reperes; $r['mails'] = $GLOBALS['mails']; $r['sms'] = $GLOBALS['sms'];
  echo json_encode($r, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
});
`.replace('__SOURCES__', () => sources.join('\n'));
  const f = path.join(os.tmpdir(), 'verif-alertes213-' + process.pid + '.php');
  fs.writeFileSync(f, php);
  const r = cp.spawnSync(PHP, [f], { encoding: 'utf8' });
  fs.rmSync(f, { force: true });
  try { R = JSON.parse(r.stdout); } catch (e) { verifie('PHP joue les fonctions', false, (r.stdout || '').slice(0, 300) + (r.stderr || '')); }
  if (process.env.TC_VOIR && R) console.log(JSON.stringify(R, null, 1));
}

if (R) {
  titre('B. L’appareil en mots simples, la date');
  const M = R.mots;
  verifie('« un ordinateur Windows, navigateur Chrome » / Edge / Mac Safari / iPhone Safari', M.win_chrome === 'un ordinateur Windows, navigateur Chrome' && M.win_edge === 'un ordinateur Windows, navigateur Edge' && M.mac_safari === 'un Mac, navigateur Safari' && M.iphone === 'un iPhone, navigateur Safari', JSON.stringify(M));
  verifie('l’application Android (WebView) : « un téléphone Android, application TimeCool » ; Chrome Android ; Firefox Linux ; inconnu', M.android_app === 'un téléphone Android, application TimeCool' && M.android_chrome === 'un téléphone Android, navigateur Chrome' && M.linux_firefox === 'un ordinateur Linux, navigateur Firefox' && M.inconnu === 'un appareil inconnu', JSON.stringify(M));
  verifie('la date : « le jeudi 24 décembre 2026 à 15h42 (heure de Paris) » (forme)', /^le (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) \d{1,2}(er)? (janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre) 20\d\d à \d{1,2}h\d\d \(heure de Paris\)$/.test(R.quand), R.quand);

  titre('B. L’empreinte de l’appareil dans la session');
  verifie('avec identifiant : « tcid:<16 hex> » puis le navigateur ; l’identifiant lui-même n’est jamais gardé', /^tcid:[0-9a-f]{16} Mozilla\/5\.0 \(Windows/.test(R.marque || '') && (R.marque || '').indexOf('tc_m4abc12') < 0, R.marque);
  verifie('jamais plus de 160 caractères ; identifiant faux ou absent : le navigateur seul ; rien du tout : null', R.marqueLongue === 160 && R.marqueFausse === R.marqueSans && /^Mozilla/.test(R.marqueSans || '') && R.marqueRien === null, [R.marqueLongue, R.marqueFausse, R.marqueRien].join(' | '));

  titre('B. Qui reçoit l’alerte « nouvelle connexion »');
  const P = R.reperes || {};
  const ordre = ['inscription_seule', 'meme_appareil', 'nouvel_appareil', 'meme_description_autre_id', 'ancien_connu', 'ancien_inconnu', 'deja_alerte', 'page_sans_id_connue', 'essai_exemple', 'essai_sonde', 'essai_e2erdv', 'essai_range', 'mode_test'];
  const partis = {}; let prec = 0; ordre.forEach((n) => { partis[n] = (P[n] || 0) - prec; prec = P[n] || 0; });
  const attendu = { inscription_seule: 0, meme_appareil: 0, nouvel_appareil: 1, meme_description_autre_id: 1, ancien_connu: 0, ancien_inconnu: 1, deja_alerte: 0, page_sans_id_connue: 0, essai_exemple: 0, essai_sonde: 0, essai_e2erdv: 0, essai_range: 0, mode_test: 0 };
  verifie('première connexion après l’inscription : rien', partis.inscription_seule === 0, JSON.stringify(partis));
  verifie('appareil déjà vu (même identifiant) : rien', partis.meme_appareil === 0, JSON.stringify(partis));
  verifie('appareil jamais vu : une alerte ; même modèle mais autre appareil (autre identifiant) : une alerte', partis.nouvel_appareil === 1 && partis.meme_description_autre_id === 1, JSON.stringify(partis));
  verifie('sessions d’avant la mission (sans empreinte) : la description fait foi (pas d’alerte en masse à la mise en ligne)', partis.ancien_connu === 0 && partis.ancien_inconnu === 1, JSON.stringify(partis));
  verifie('jamais deux fois pour le même appareil', partis.deja_alerte === 0, JSON.stringify(partis));
  verifie('page sans identifiant (ancienne version) sur un appareil connu : rien', partis.page_sans_id_connue === 0, JSON.stringify(partis));
  verifie('comptes d’essai (@exemple-timecool.fr, « sonde. », « e2erdv », rangés dans Tests) et mode_test : rien', ['essai_exemple', 'essai_sonde', 'essai_e2erdv', 'essai_range', 'mode_test'].every((n) => partis[n] === 0), JSON.stringify(partis));
  verifie('au total : exactement les cas attendus', JSON.stringify(partis) === JSON.stringify(attendu), JSON.stringify(partis));
  const mailB = (R.mails || []).find((m) => /NOUVELLE CONNEXION/.test(m.sujet) && /iPhone/.test(m.texte)) || { texte: '', html: '' };
  const TEXTE_B = 'Bonjour Camille,\n\nTon compte TimeCool vient d\'être ouvert sur un appareil qu\'il n\'avait jamais utilisé.\n\nAppareil : un iPhone, navigateur Safari.\n\nDate : ' + R.quand + '.\n\nC\'est toi ? Tu n\'as rien à faire.\n\nCe n\'est pas toi ? Change ton mot de passe tout de suite : dans TimeCool, ouvre le menu, puis « Mon profil », et touche « Modifier mon mot de passe ». Tes autres appareils seront déconnectés.\n\n— TimeCool\n';
  verifie('le texte de l’alerte, mot pour mot (appareil, date, quoi faire), objet « TIMECOOL - NOUVELLE CONNEXION À TON COMPTE »', mailB.texte === TEXTE_B && mailB.sujet === 'TIMECOOL - NOUVELLE CONNEXION À TON COMPTE', JSON.stringify(mailB.texte) + ' / ' + mailB.sujet);
  verifie('l’e-mail a la mise en page TimeCool (emailHabille : « Message automatique — TimeCool »), vers l’adresse du compte', /Message automatique — TimeCool/.test(mailB.html || '') && mailB.vers === 'camille.martin@gmail.com');

  titre('A. « Ton compte a été modifié »');
  const A = ['mot_de_passe', 'mot_de_passe_oublie', 'suppression', 'google_relie', 'google_delie'];
  const mailsA = (R.mails || []).slice(-1 - A.length - 0);
  const parSujet = (re) => (R.mails || []).filter((m) => re.test(m.sujet));
  const mdp = parSujet(/TON MOT DE PASSE A ÉTÉ CHANGÉ/);
  verifie('mot de passe changé dans l’appli : quand, « depuis l’application », autres appareils déconnectés, « Mot de passe oublié ? » si ce n’est pas lui', mdp.some((m) => m.texte.indexOf('a été changé ' + R.quand + ', depuis l\'application.') > 0 && /Tes autres appareils connectés à ce compte ont été déconnectés\./.test(m.texte) && /touche « Mot de passe oublié \? »\. Puis écris-nous à contact@timecool\.fr\./.test(m.texte)), mdp.map((m) => m.texte).join(' || '));
  verifie('mot de passe changé par « Mot de passe oublié ? » : le canal du code, tous les appareils déconnectés', mdp.some((m) => /avec un code envoyé par e-mail \(« Mot de passe oublié \? »\)\./.test(m.texte) && /Tous les appareils connectés à ce compte ont été déconnectés\./.test(m.texte)));
  const sup = parSujet(/TON COMPTE A ÉTÉ SUPPRIMÉ/)[0] || { texte: '' };
  verifie('compte supprimé : quand, données effacées, comment revenir (nouveau compte), contact si ce n’est pas lui ; aucune promesse de restauration', sup.texte.indexOf('Ton compte TimeCool a été supprimé ' + R.quand) > 0 && /Pour revenir un jour, crée un nouveau compte\./.test(sup.texte) && /Écris-nous tout de suite à contact@timecool\.fr\./.test(sup.texte) && !/restaur|récupér/i.test(sup.texte), sup.texte);
  const gr = parSujet(/GOOGLE AGENDA EST SYNCHRONISÉ/)[0] || { texte: '' }, gd = parSujet(/GOOGLE AGENDA N'EST PLUS SYNCHRONISÉ/)[0] || { texte: '' };
  verifie('le mot « relié » n’est jamais écrit (vocabulaire : « synchronisé »)', !(R.mails || []).some((m) => /reli[ée]/i.test(m.texte + m.sujet)) && !(R.sms || []).some((s) => /relie/i.test(s.texte)));
  verifie('Google Agenda relié : l’adresse Google, quand, « Désynchroniser » puis changer le mot de passe si ce n’est pas lui', gr.texte.indexOf('est synchronisé avec Google Agenda (camille.martin@gmail.com) depuis ' + R.quand) > 0 && /« Synchroniser avec mon ancien agenda », et touche « Désynchroniser »/.test(gr.texte), gr.texte);
  verifie('Google Agenda délié : quand, les rendez-vous copiés restent, comment le relier, changer le mot de passe si ce n’est pas lui', gd.texte.indexOf('n\'est plus synchronisé avec Google Agenda (camille.martin@gmail.com), depuis ' + R.quand) > 0 && /Les rendez-vous déjà copiés restent dans Google Agenda\./.test(gd.texte) && /Pour le synchroniser à nouveau/.test(gd.texte) && /« Modifier mon mot de passe »/.test(gd.texte), gd.texte);
  const chaque = A.map((q) => P['A_' + q]);
  verifie('un e-mail par changement, rien de plus', chaque.every((v, i) => v === (i === 0 ? P.mode_test + 1 : chaque[i - 1] + 1)), JSON.stringify(chaque));
  verifie('chaque message : « C’est toi ? » puis « Ce n’est pas toi ? » (règle 5 : ce qui est fait, puis comment revenir)', (R.mails || []).every((m) => /C'est toi \?/.test(m.texte) && /Ce n'est pas toi \?/.test(m.texte)));
  verifie('sans adresse : un SMS court au numéro du compte ; SMS au plafond du jour : rien ; compte d’essai : rien', P.A_sms === P.A_google_delie + 1 && (R.sms || []).length === 1 && R.sms[0].vers === '+33639980001' && P.A_sms_plafond === P.A_sms && P.A_essai === P.A_sms, JSON.stringify(P) + ' ' + JSON.stringify(R.sms));
  verifie('le SMS : moins de 160 caractères, sans accent hors alphabet SMS (un seul SMS)', (R.sms || []).every((s) => s.texte.length <= 160 && /^[A-Za-z0-9 .,:;'"?!()\-+@éèùàÉ]*$/.test(s.texte)), JSON.stringify(R.sms));
  verifie('le prénom et le texte sont échappés dans l’HTML', R.echappe.indexOf('<b>Zoé</b>') < 0 && R.echappe.indexOf('&lt;b&gt;Zoé&lt;/b&gt;') > 0 && R.echappe.indexOf('un &amp; deux') > 0);
}

titre('Les branchements dans l’API');
const os_ = fonction('ouvrirSession') || '';
verifie('ouvrirSession : l’empreinte de l’appareil pour toute session ; l’alerte seulement à la connexion (e-mail, téléphone, Google), jamais à l’inscription ni à l’appairage', /\$appareil = sessionAppareilMarque\(\$appareil\);/.test(os_) && /in_array\(\$GLOBALS\['route'\] \?\? '', \['POST \/connexion', 'POST \/connexion\/google'\], true\)/.test(os_) && /alerteNouvelAppareil\(\$compteId, \(int\) Db::pdo\(\)->lastInsertId\(\), \$appareil\)/.test(os_));
const mdpR = route('POST /compte/mot-de-passe');
const iAnc = mdpR.indexOf("'ancien_requis'"), iVer = mdpR.indexOf('password_verify($ancien'), iUpd = mdpR.indexOf('UPDATE comptes SET mot_de_passe_hash'), iAl = mdpR.indexOf("alerteCompteModifie($compte, 'mot_de_passe')"), iRev = mdpR.indexOf('UPDATE sessions SET revoque_le');
verifie('C. changer son mot de passe : l’actuel est exigé (ancien_requis) et vérifié (mot_de_passe_incorrect, 403 : la session reste ouverte) avant l’écriture', iAnc > 0 && iVer > iAnc && iUpd > iVer && /Rep::erreur\(403, 'mot_de_passe_incorrect'/.test(mdpR));
verifie('A. après l’écriture et la déconnexion des autres appareils : l’alerte', iAl > iRev && iRev > iUpd);
const reinit = route('POST /mot-de-passe/reinitialiser');
verifie('A. « Mot de passe oublié ? » : l’alerte après la transaction, avec le canal du code', reinit.indexOf("alerteCompteModifie($compteChange, 'mot_de_passe_oublie', ['canal' => $parEmail ? 'email' : 'sms'])") > reinit.indexOf('$pdo->commit();'));
const sup = route('POST /compte/supprimer');
verifie('A. suppression : l’alerte avec l’adresse lue AVANT l’effacement', sup.indexOf("alerteCompteModifie($moi, 'suppression')") > 0 && sup.indexOf("alerteCompteModifie($moi, 'suppression')") < sup.indexOf('compteEffacer('));
const ret = route('GET /google/agenda/retour'), dec = route('POST /google/agenda/deconnecter');
verifie('A. Google Agenda : relié (après l’enregistrement, avant la page de retour) et délié (après l’effacement de la liaison)', ret.indexOf("'google_relie'") > ret.indexOf('INSERT INTO google_agenda') && ret.indexOf("'google_relie'") < ret.indexOf('googleAgendaPage(true') && dec.indexOf("'google_delie'") > dec.indexOf('DELETE FROM google_agenda'));
const env = fonction('alerteEnvoyer') || '';
verifie('l’envoi part une fois la réponse rendue (register_shutdown_function, fastcgi_finish_request) ; un échec est seulement noté', /register_shutdown_function/.test(env) && /fastcgi_finish_request/.test(env) && /catch \(Throwable \$e\)[\s\S]*error_log/.test(env));
verifie('rien d’autre : bienvenue, rappels et emailHabille inchangés (« Message automatique — TimeCool »)', (api.match(/bienvenueEnvoyerPlusTard\(/g) || []).length === 2 && /Message automatique — TimeCool/.test(fonction('emailHabille') || ''));

titre('La page');
verifie('l’identifiant de l’appareil part avec l’inscription, la connexion et la connexion Google (3 envois)', (page.match(/appareil_id: \(typeof TC_USER_ID === 'string' \? TC_USER_ID : undefined\)/g) || []).length === 3
  && ['/inscription', '/connexion', '/connexion/google'].every((c) => new RegExp("tcAppel\\('POST', '" + c.replace(/\//g, '\\/') + "', \\{[^}]*appareil_id").test(page)));
verifie('l’identifiant de l’appareil reste sur l’appareil (gardé à la déconnexion, jamais transféré)', /'tc_device_user_id',\s+\/\/ TC_DEVICE_ID_KEY/.test(page));
verifie('changerMotDePasse envoie l’ancien et le nouveau', /async changerMotDePasse\(nouveauMotDePasse, ancienMotDePasse\) \{[\s\S]{0,300}ancien_mot_de_passe: ancienMotDePasse,\s*nouveau_mot_de_passe: nouveauMotDePasse/.test(page));

titre('La fenêtre « Modifier mon mot de passe », dans un vrai Chrome');
const exe = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((c) => { try { return fs.existsSync(c); } catch (e) { return false; } });
if (!exe) { console.log('  (non joué : pas de Chrome sur ce poste)'); fin(); }
const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-alertes213-'));
const sonde = `<script>
window.addEventListener('load', function () { setTimeout(function () {
  document.querySelectorAll('#onboardingScreen,[id^=ob]').forEach(function (e) { e.style.display = 'none'; });
  var res = { appels: [] }, i = 0;
  var toast = function () { var t = document.getElementById('toast'); return t ? t.textContent : ''; };
  var boite = function () { return document.querySelector('.tc-mod-ov .tc-mod'); };
  var champs = function () { var b = boite(); return b ? [].slice.call(b.querySelectorAll('input[type=password]')) : []; };
  var erreurTxt = function () { var b = boite(); if (!b) return ''; var d = [].slice.call(b.querySelectorAll('div')).filter(function (x) { return /var\\(--g-red\\)|rgb\\(2/.test(x.getAttribute('style') || '') && x.textContent; }); return d.length ? d[d.length - 1].textContent : ''; };
  var oui = function () { var b = boite(); var x = b && b.querySelector('.tc-mod-ok'); if (x) x.click(); };
  var echec = null;
  TC_BACKEND.changerMotDePasse = function (n, a) { res.appels.push([n, a]); if (echec) { var e = new Error('x'); e.code = echec; return Promise.reject(e); } return Promise.resolve(); };
  var etapes = [
    function () { tcModifierMotDePasse(); },
    function () { var c = champs(); var b = boite();
      res.ouverture = { titre: b ? b.querySelector('.tc-mod-tt').textContent : '', places: c.map(function (x) { return x.placeholder; }), auto: c.map(function (x) { return x.autocomplete; }), focus: document.activeElement === c[0], aide: b ? b.textContent.indexOf('Tu l’as oublié ? Déconnecte-toi, puis touche « Mot de passe oublié ? ».') >= 0 : false, boutons: b ? [].slice.call(b.querySelectorAll('button')).map(function (x) { return x.textContent.trim(); }).filter(function (t) { return t; }) : [] };
      c[1].value = 'NouveauMdp2026!'; c[2].value = 'NouveauMdp2026!'; oui(); },
    function () { res.sansAncien = erreurTxt(); var c = champs(); c[0].value = 'NouveauMdp2026!'; oui(); },
    function () { res.pareil = erreurTxt(); var c = champs(); c[0].value = 'AncienMdp2026!'; oui(); },
    function () { res.ouvertApres = !!boite(); res.toastOk = toast(); echec = 'mot_de_passe_incorrect'; tcModifierMotDePasse(); },
    function () { var c = champs(); c[0].value = 'Faux1234567'; c[1].value = 'NouveauMdp2026!'; c[2].value = 'NouveauMdp2026!'; oui(); },
    function () { res.toastFaux = toast(); }
  ];
  var suite = function () { if (i >= etapes.length) { var pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); return; }
    try { etapes[i++](); } catch (e) { res['erreur' + i] = e.message; } setTimeout(suite, 600); };
  suite();
}, 1500); });
</script>`;
fs.writeFileSync(path.join(dossier, 'index-local.html'), page.replace('</body>', () => sonde + '</body>'));
const rr = cp.spawnSync(exe, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--user-data-dir=' + path.join(dossier, 'p'), '--window-size=390,844', '--virtual-time-budget=20000', '--dump-dom', 'file:///' + path.join(dossier, 'index-local.html').replace(/\\/g, '/')], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
const m = (rr.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
let C = null;
try { C = m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'")) : null; } catch (e) { C = null; }
try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
if (process.env.TC_VOIR) console.log(JSON.stringify(C, null, 1));
verifie('la fenêtre a été jouée', !!C && !Object.keys(C).some((k) => /^erreur/.test(k)), C ? JSON.stringify(C).slice(0, 300) : 'rien');
if (C) {
  const o = C.ouverture || {};
  verifie('règle 1 : le titre redit le bouton touché (« 🔒 Modifier mon mot de passe »)', o.titre === '🔒 Modifier mon mot de passe', o.titre);
  verifie('trois champs masqués : « Mot de passe actuel » d’abord (current-password, curseur dedans), puis le nouveau deux fois', JSON.stringify(o.places) === JSON.stringify(['Mot de passe actuel', 'Nouveau mot de passe (10 caractères min.)', 'Confirme le nouveau mot de passe']) && o.auto[0] === 'current-password' && o.focus, JSON.stringify(o));
  verifie('règles 7 et 8 : une suite claire si on l’a oublié (« Tu l’as oublié ? Déconnecte-toi, puis touche « Mot de passe oublié ? ». »)', o.aide === true);
  verifie('règle 3 : un seul bouton par action (Annuler, Modifier ; les yeux sans texte)', JSON.stringify(o.boutons) === JSON.stringify(['Annuler', 'Modifier']), JSON.stringify(o.boutons));
  verifie('sans le mot de passe actuel : « Écris ton mot de passe actuel. », rien n’est envoyé', C.sansAncien === 'Écris ton mot de passe actuel.' && C.appels.length >= 0, C.sansAncien);
  verifie('nouveau identique à l’actuel : « Le nouveau mot de passe doit être différent de l’actuel. »', C.pareil === 'Le nouveau mot de passe doit être différent de l’actuel.', C.pareil);
  verifie('rempli : l’ancien et le nouveau partent au serveur, la fenêtre se ferme', JSON.stringify(C.appels[0]) === JSON.stringify(['NouveauMdp2026!', 'AncienMdp2026!']) && C.ouvertApres === false, JSON.stringify(C.appels));
  verifie('règle 5 : ce qui est fait (« ✅ Mot de passe modifié : tes autres appareils sont déconnectés. »)', C.toastOk === '✅ Mot de passe modifié : tes autres appareils sont déconnectés.', C.toastOk);
  verifie('mauvais mot de passe actuel : « rien n’a changé », et comment réessayer', C.toastFaux === '❌ Mot de passe actuel incorrect : rien n’a changé. Touche « Modifier mon mot de passe » pour réessayer.', C.toastFaux);
}
fin();
