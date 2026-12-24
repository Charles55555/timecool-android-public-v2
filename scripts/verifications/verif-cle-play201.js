// Mission 201 (Charles, 16/12) : l'atelier « Exporter la clé pour Google Play » (.github/workflows/exporter-cle-play.yml)
// lance PEPK, l'outil officiel de Google, sur notre keystore, à la main seulement. La clé sort chiffrée avec la clé publique
// de Google (scripts/play/encryption_public_key.pem) ; les mots de passe ne quittent pas les secrets ; le keystore est effacé ;
// un seul artifact, le zip, gardé 1 jour. build-apk.yml ne change pas.
// Usage : node verif-cle-play201.js
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { spawnSync } = require('child_process');
const racine = path.join(__dirname, '../..');
const lire = (f) => { try { return fs.readFileSync(path.join(racine, f), 'utf8'); } catch (e) { return ''; } };
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 400) : '')); };
const yml = lire('.github/workflows/exporter-cle-play.yml');
const sh = lire('scripts/play/exporter-cle-play.sh');
const pem = lire('scripts/play/encryption_public_key.pem');
const sansCommentaires = (t) => t.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
const Y = sansCommentaires(yml), S = sansCommentaires(sh);

console.log('-- A. L atelier --');
verifie('l atelier existe', yml.length > 0);
verifie('lancé à la main seulement : workflow_dispatch, ni push ni pull_request ni programmation', /\non:\n  workflow_dispatch:\n/.test(Y) && !/\b(push|pull_request|pull_request_target|schedule|workflow_run|release):/.test(Y));
verifie('droits en lecture seulement', /\npermissions:\n  contents: read\n/.test(Y) && !/: write/.test(Y));
verifie('PEPK vient de l adresse officielle de Google, pas du dépôt', Y.includes('https://www.gstatic.com/play-apps-publisher-rapid/signing-tool/prod/pepk.jar') && !fs.existsSync(path.join(racine, 'scripts/play/pepk.jar')));
const secrets = Y.match(/\$\{\{\s*secrets\.[A-Z0-9_]+\s*\}\}/g) || [];
verifie('les quatre secrets ne sont lus qu une fois, dans l environnement de l étape d export', secrets.length === 4
  && ['KEYSTORE_BASE64', 'KEYSTORE_PASSWORD', 'KEY_ALIAS', 'KEY_PASSWORD'].every((s) => new RegExp('\\n          ' + s + ': \\$\\{\\{ secrets\\.' + s + ' \\}\\}\\n').test(Y)), j(secrets));
verifie('l export passe par le script, avec la sortie dans RUNNER_TEMP', Y.includes('run: bash scripts/play/exporter-cle-play.sh "$RUNNER_TEMP/pepk.jar" "$RUNNER_TEMP/cle-play/timecool-cle-play.zip"'));
const artefacts = Y.split('uses: actions/upload-artifact@').length - 1;
verifie('un seul artifact : TimeCool-cle-play, le zip seul, gardé 1 jour, erreur s il manque', artefacts === 1 && /name: TimeCool-cle-play\n\s+path: \$\{\{ runner\.temp \}\}\/cle-play\/timecool-cle-play\.zip\n\s+retention-days: 1\n\s+if-no-files-found: error/.test(Y));
verifie('aucune Release, aucun envoi ailleurs', !/gh release|softprops|upload-release|curl[^\n]*-T|scp /.test(Y));
verifie('nettoyage final, même en cas d échec', /if: always\(\)\n\s+run: rm -rf "\$RUNNER_TEMP\/timecool-export\.jks"/.test(Y));

console.log('-- B. Le script --');
verifie('le script existe et se lit (bash -n)', sh.length > 0 && spawnSync('bash', ['-n', path.join(racine, 'scripts/play/exporter-cle-play.sh')]).status === 0);
verifie('jamais de trace des commandes (set -x)', !/set -[a-z]*x|set -o xtrace|bash -x/.test(S + Y));
verifie('arrêt à la première erreur (set -euo pipefail)', /(^|\n)set -euo pipefail\n/.test(S));
verifie('le keystore est écrit dans RUNNER_TEMP et effacé à la sortie, même en échec (trap)', /KS="\$TMP\/timecool-export\.jks"/.test(S) && /TMP=\$\{RUNNER_TEMP:-/.test(S) && /nettoyer\(\) \{ rm -f "\$KS"/.test(S) && /trap nettoyer EXIT/.test(S) && /umask 077/.test(S));
verifie('la commande PEPK demandée : --include-cert --rsa-aes-encryption --encryption-key-path, alias et mots de passe des secrets', /java -jar "\$PEPK" --keystore="\$KS" --alias="\$KEY_ALIAS" --output="\$SORTIE" --include-cert \\\n\s+--rsa-aes-encryption --encryption-key-path="\$PEM" \\\n\s+--keystore-pass="\$KEYSTORE_PASSWORD" --key-pass="\$KEY_PASS"/.test(S));
verifie('KEY_PASSWORD vide : celui du keystore', S.includes('KEY_PASS=${KEY_PASSWORD:-$KEYSTORE_PASSWORD}'));
verifie('aucune valeur de secret affichée (echo, printf vers le journal)', !/(echo|printf)[^\n]*\$\{?(KEYSTORE_PASSWORD|KEY_PASSWORD|KEY_PASS|KEYSTORE_BASE64)\b[^\n]*$/m.test(S.split('\n').filter((l) => !/\| base64 -d >/.test(l)).join('\n')));
verifie('le journal de PEPK n est jamais montré en entier (une ligne « Error: » au plus)', /> "\$JOURNAL" 2>&1/.test(S) && /grep -m1 -E '\^\(Error\|Exception\|Caused by\)' "\$JOURNAL"/.test(S) && !/cat "\$JOURNAL"/.test(S));
verifie('le zip ne contient que la clé chiffrée et le certificat', S.includes('[ "$CONTENU" = "certificate.pem encryptedPrivateKey " ]'));
verifie('le certificat exporté est comparé à celui du keystore (SHA-256), mot de passe par l environnement', /-storepass:env KEYSTORE_PASSWORD/.test(S) && /\[ "\$EXPORTE" = "\$ATTENDU" \]/.test(S));

console.log('-- C. La clé publique de Google --');
let cle = null;
try { cle = crypto.createPublicKey(pem); } catch (e) { cle = null; }
verifie('scripts/play/encryption_public_key.pem : une clé PUBLIQUE RSA de 3072 bits, rien de privé', !!cle && cle.type === 'public' && cle.asymmetricKeyType === 'rsa' && cle.asymmetricKeyDetails.modulusLength === 3072 && !/PRIVATE/.test(pem), cle ? j(cle.asymmetricKeyDetails) : 'illisible');
verifie('aucun keystore ni clé privée dans scripts/play', (fs.existsSync(path.join(racine, 'scripts/play')) ? fs.readdirSync(path.join(racine, 'scripts/play')) : ['absent.jks']).every((f) => !/\.(jks|keystore|p12|pfx|key)$/i.test(f)) && !/PRIVATE KEY/.test(sh + yml));

console.log('-- D. Rien d autre ne change --');
const empreinte = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(racine, f))).digest('hex');
verifie('build-apk.yml inchangé', empreinte('.github/workflows/build-apk.yml') === 'b3c6d62704c939c25d24af08d5f2eb34486b1f85f30fd4fdb37762f6e7b6173b');
verifie('ios.yml inchangé', empreinte('.github/workflows/ios.yml') === 'a2a5cbf532ab6b50ea9671eb61336c4eec9ce5a6b9735a712a836fa2ac3304ae');
function j(x) { return JSON.stringify(x, (k, v) => (typeof v === "bigint" ? String(v) : v)); }
console.log((ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) : 'OK : ' + ok + ' vérifications') + '.');
process.exit(ko ? 1 : 0);
