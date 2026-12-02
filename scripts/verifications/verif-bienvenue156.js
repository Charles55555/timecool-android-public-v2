// Mission 156 (Charles, 02/12) : un e-mail de bienvenue part tout seul juste après l'inscription.
// Les fonctions de l'API sont jouées pour de vrai par PHP (extraites du fichier, avec un faux Conf) :
// - le texte de Charles mot pour mot (« Merci de ton inscription »), avec et sans WhatsApp (réglage vide : « Réponds à cet e-mail. ») ;
// - l'HTML : habillage du site (couleurs, étoiles, TIME/COOL), « Ouvrir TimeCool », bouton WhatsApp seulement s'il y a un numéro,
//   prénom échappé, espaces insécables ; le lien wa.me fait des seuls chiffres, au format international ;
// - jamais pour un compte d'essai (@exemple-timecool.fr, « sonde. », « e2erdv ») ni en mode_test ;
// - dans POST /inscription (e-mail et Google) : après la création du compte, avant la réponse, protégé ; l'envoi part une fois la
//   réponse partie (register_shutdown_function), son échec n'est que noté ; Reply-To ; rien dans la connexion ; les rappels
//   (emailHabille) gardent leur habillage.
// Usage : node verif-bienvenue156.js <index.html> <backend/api/index.php>
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const apiChemin = process.argv[3] || path.join(__dirname, '../../backend/api/index.php');
const api = fs.readFileSync(apiChemin, 'utf8');
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 500) : '')); };
const fonction = (nom) => { const d = api.indexOf('\nfunction ' + nom + '('); if (d < 0) return null; let k = 0; for (let j = api.indexOf('{', d); j < api.length; j++) { if (api[j] === '{') k++; else if (api[j] === '}') { k--; if (k === 0) return api.slice(d + 1, j + 1); } } return null; };
const PHP = ['/opt/plesk/php/8.3/bin/php', '/opt/plesk/php/8.2/bin/php', '/usr/bin/php', 'C:/php/php.exe'].find((p) => { try { return fs.existsSync(p); } catch (e) { return false; } });
if (!PHP) { console.log('NON JOUÉ : pas de PHP sur ce poste'); process.exit(1); }
const lint = cp.spawnSync(PHP, ['-l', apiChemin], { encoding: 'utf8' });
verifie('php -l : aucune erreur de syntaxe', lint.status === 0, (lint.stdout || lint.stderr || '').trim());

const noms = ['bienvenueLienWhatsapp', 'bienvenueDoitPartir', 'bienvenueBouton', 'emailBienvenueHabille', 'emailBienvenue'];
const sources = noms.map(fonction);
verifie('les fonctions de la bienvenue sont dans l’API', sources.every(Boolean), noms.filter((n, i) => !sources[i]).join(', '));
let R = null;
if (sources.every(Boolean)) {
  const code = '<?php\nfinal class Conf { public static array $v = []; public static function get(string $k, $d = null) { return self::$v[$k] ?? $d; } }\n' + sources.join('\n') + '\n'
    + "$r = [];\n"
    + "Conf::$v = ['whatsapp_contact' => '+33 6 39 98 00 00']; $r['avec'] = emailBienvenue('Camille'); $r['echappe'] = emailBienvenue('<b>Zoé</b>');\n"
    + "Conf::$v = []; $r['sans'] = emailBienvenue('Camille'); $r['sansPrenom'] = emailBienvenue('');\n"
    + "$r['wa'] = []; foreach (['06 39 98 00 00', '+33 6 39 98 00 00', '0033639980000', '', 'abc', '12'] as $n) { Conf::$v = ['whatsapp_contact' => $n]; $r['wa'][] = bienvenueLienWhatsapp(); }\n"
    + "Conf::$v = []; $r['part'] = []; foreach (['camille.martin@gmail.com', 'zoe@exemple-timecool.fr', 'sonde.123@gmail.com', 'x.e2erdv.1@gmail.com', 'pas-une-adresse', ''] as $e) { $r['part'][] = bienvenueDoitPartir(['email' => $e]); }\n"
    + "Conf::$v = ['mode_test' => true]; $r['part'][] = bienvenueDoitPartir(['email' => 'camille.martin@gmail.com']);\n"
    + "echo json_encode($r, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);\n";
  const f = path.join(os.tmpdir(), 'verif-bienvenue156-' + process.pid + '.php');
  fs.writeFileSync(f, code);
  const r = cp.spawnSync(PHP, [f], { encoding: 'utf8' });
  fs.rmSync(f, { force: true });
  try { R = JSON.parse(r.stdout); } catch (e) { verifie('PHP joue les fonctions', false, (r.stdout || '') + (r.stderr || '')); }
}
if (R) {
  const TEXTE = (wa) => 'Bonjour Camille,\n\nMerci de ton inscription sur TimeCool.\n\nPour bien commencer, essaie ceci :\n1. Ouvre Charly IA et touche « Voir la démonstration ».\n2. Dis-lui simplement : « Crée-moi un rendez-vous demain à 15h ».\n\n'
    + 'Ouvrir TimeCool : https://timecool.fr/app/\n\nUne question, ou quelque chose qui ne marche pas comme tu veux ?\n'
    + (wa ? 'Réponds à cet e-mail, ou écris-nous sur WhatsApp.\nÉcrire à TimeCool sur WhatsApp : https://wa.me/33639980000?text=Bonjour%20TimeCool%2C%20\n' : 'Réponds à cet e-mail.\n')
    + '\nÀ très vite,\nL\'équipe TimeCool\n';
  verifie('l’objet : « Bienvenue sur TimeCool »', R.avec.sujet === 'Bienvenue sur TimeCool', R.avec.sujet);
  verifie('le texte seul : celui de Charles, mot pour mot, avec WhatsApp', R.avec.texte === TEXTE(true), JSON.stringify(R.avec.texte));
  verifie('réglage WhatsApp vide : pas de lien, « Réponds à cet e-mail. »', R.sans.texte === TEXTE(false), JSON.stringify(R.sans.texte));
  verifie('sans prénom : « Bonjour, »', /^Bonjour,\n/.test(R.sansPrenom.texte), R.sansPrenom.texte.slice(0, 30));
  const H = R.avec.html, HS = R.sans.html;
  verifie('l’HTML : les étoiles de l’appli, TIME rouge, COOL jaune, les quatre couleurs du site', /icone-192\.png/.test(H) && /color:#ea4335;">TIME</.test(H) && /color:#fbbc04;">COOL</.test(H) && ['#1a73e8', '#ea4335', '#fbbc04', '#34a853'].every((c) => H.indexOf(c) > -1));
  verifie('l’HTML : « Ouvrir TimeCool » vers https://timecool.fr/app/, et le bouton WhatsApp vers wa.me', /href="https:\/\/timecool\.fr\/app\/"[^>]*>Ouvrir TimeCool</.test(H) && /href="https:\/\/wa\.me\/33639980000\?text=[^"]*"[^>]*>Écrire à TimeCool sur WhatsApp</.test(H));
  verifie('sans numéro : pas de bouton WhatsApp, ni le mot WhatsApp', HS.indexOf('wa.me') < 0 && HS.indexOf('WhatsApp') < 0 && /Réponds à cet e-mail\./.test(HS));
  verifie('les phrases de Charles dans l’HTML (espaces insécables avant « : », « ? », « » »)', /Merci de ton inscription sur TimeCool\./.test(H) && /Ouvre Charly IA et touche «&nbsp;Voir la démonstration&nbsp;»\./.test(H)
    && /Dis-lui simplement&nbsp;: «&nbsp;Crée-moi un rendez-vous demain à 15h&nbsp;»\./.test(H) && /comme tu veux&nbsp;\?/.test(H) && /À très vite,<br>L’équipe TimeCool/.test(H));
  verifie('le prénom est échappé (« <b>Zoé</b> » s’affiche tel quel, sans balise)', R.echappe.html.indexOf('<b>Zoé</b>') < 0 && R.echappe.html.indexOf('&lt;b&gt;Zoé&lt;/b&gt;') > -1);
  verifie('le lien WhatsApp : chiffres seuls, au format international (06…, +33…, 0033… → 33639980000) ; vide ou faux : rien', JSON.stringify(R.wa) === JSON.stringify(['https://wa.me/33639980000?text=Bonjour%20TimeCool%2C%20', 'https://wa.me/33639980000?text=Bonjour%20TimeCool%2C%20', 'https://wa.me/33639980000?text=Bonjour%20TimeCool%2C%20', '', '', '']), JSON.stringify(R.wa));
  verifie('qui la reçoit : une vraie adresse oui ; @exemple-timecool.fr, « sonde. », « e2erdv », une adresse fausse ou vide, et le mode_test : non', JSON.stringify(R.part) === JSON.stringify([true, false, false, false, false, false, false]), JSON.stringify(R.part));
}

// Le branchement dans l'API.
const ins = (() => { const d = api.indexOf("case 'POST /inscription':"); const f = api.indexOf("case 'POST /connexion':", d); return d > -1 && f > d ? api.slice(d, f) : ''; })();
const iInsert = ins.indexOf('INSERT INTO comptes'), iBienv = ins.indexOf('bienvenueEnvoyerPlusTard('), iOk = ins.lastIndexOf('Rep::ok(');
verifie('POST /inscription (e-mail et Google) : la bienvenue après la création du compte, avant la réponse, dans un try/catch', iInsert > -1 && iBienv > iInsert && iBienv < iOk && /try \{\s*bienvenueEnvoyerPlusTard\(\$ligne \?\? \[\]\);\s*\} catch \(Throwable \$e\)/.test(ins), [iInsert, iBienv, iOk].join(' '));
const env = fonction('bienvenueEnvoyerPlusTard') || '';
verifie('l’envoi part une fois la réponse partie (register_shutdown_function, fastcgi_finish_request) ; un échec est noté, jamais remonté', /if \(!bienvenueDoitPartir\(\$compte\)\)/.test(env) && /register_shutdown_function/.test(env) && /fastcgi_finish_request/.test(env) && /catch \(Throwable \$e\) \{\s*error_log\('bienvenue/.test(env), env.slice(0, 200));
verifie('les réponses vont à email_reponse, sinon à l’expéditeur (Reply-To)', /Conf::get\('email_reponse', Conf::get\('email_expediteur', ''\)\)/.test(env) && /'Reply-To: <' \. \$reponse \. '>'/.test(env));
verifie('une seule fois par compte : nulle part ailleurs (ni connexion, ni connexion Google)', (api.match(/bienvenueEnvoyerPlusTard\(/g) || []).length === 2);
verifie('les rappels gardent leur habillage (emailHabille inchangé : « Message automatique — TimeCool »)', /function emailHabille\(string \$titre, string \$corpsHtml\): string[\s\S]{0,3500}Message automatique — TimeCool/.test(api));
verifie('aucun numéro WhatsApp écrit dans l’API (il vient de config.php)', !/wa\.me\/\d/.test(api) && !/'whatsapp_contact'\s*=>/.test(api));
if (!ok && !ko) { console.log('NON JOUÉ : 0 vérification'); process.exit(1); }
console.log((ko ? ko + ' anomalie(s)' : 'OK') + ' : ' + ok + ' vérifications');
process.exit(ko ? 1 : 0);
