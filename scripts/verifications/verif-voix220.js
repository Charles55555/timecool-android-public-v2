// Mission 220 (Charles, 27/12) : l'appel vocal avec Charly, étape 1 — la route du jeton et les limites.
// Partie A : le code de l'API (routes, consignes, outil unique, aucune clé dans le dépôt, rien d'enregistré).
// Partie B : deux API locales (php -S) avec un faux Google : l'une sans clé (« pas encore activée »),
// l'autre avec une fausse clé d'essai. Aucun appel ne part chez Google, aucune dépense.
// Usage : node verif-voix220.js <page> <api>
require('./comptes-jetables');
const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');
const cp = require('child_process');

const API_FICHIER = process.argv[3] || 'backend/api/index.php';
const RACINE = path.resolve(__dirname, '../..');
const PHP = '/opt/plesk/php/8.3/bin/php';
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else { ko++; console.log('  KO ' + l + (d !== undefined ? ' ' + d : '')); } };
const sql = (q) => cp.execFileSync('mysql', ['--no-defaults', '-u', 'claudecode', '-N', '-B', 'timecool_prod', '-e', q], { encoding: 'utf8' }).trim();

// ── Partie A : le code ──
const api = fs.readFileSync(API_FICHIER, 'utf8');
verifie('route GET /voix/etat', api.includes("case 'GET /voix/etat':"));
verifie('route POST /voix/jeton', api.includes("case 'POST /voix/jeton':"));
verifie('route POST /voix/fin', api.includes("case 'POST /voix/fin':"));
verifie('le modèle Gemini Live est figé', /const VOIX_MODELE = 'models\/gemini-live-1';/.test(api));
verifie('5 minutes par appel', /const VOIX_SECONDES_APPEL = 300;/.test(api));
verifie('30 minutes par mois', /const VOIX_SECONDES_MOIS = 1800;/.test(api));
verifie('un seul outil : demander_a_charly', (api.match(/'name'\s*=>\s*'demander_a_charly'/g) || []).length === 1);
verifie('mission 235 : la voix parle avec ses mots, passe par Charly pour l agenda, n invente rien, en dit l essentiel', /VOIX_CONSIGNES[\s\S]{0,600}avec tes propres mots[\s\S]{0,600}tu appelles l'outil demander_a_charly avec la phrase de l'utilisateur, mot pour mot[\s\S]{0,200}Tu n'inventes jamais un rendez-vous, une date, une heure, un nom, ni « c'est fait »[\s\S]{0,300}tu en dis l'essentiel/.test(api) && /'outputAudioTranscription' => new stdClass\(\),   \/\/ mission 235/.test(api));
verifie('les consignes disent « mot pour mot » et « jamais une date »', /VOIX_CONSIGNES[\s\S]{0,900}mot pour mot[\s\S]{0,300}calcules jamais une date/.test(api));
verifie('la clé vient de Configuration IA ou de config.php', /cleAdministrateur\('gemini_live'\)/.test(api) && /Conf::get\('gemini_live_cle'/.test(api));
verifie('la clé d essai ne vaut qu avec le faux service', /function voixCle\(\)[\s\S]{0,700}getenv\('TC_RELAIS_FAUX'\)[\s\S]{0,200}TC_VOIX_CLE_ESSAI/.test(api));
verifie('aucune clé Google écrite dans le dépôt', !/AIza[0-9A-Za-z_\-]{20,}/.test(api));
const corpsVoix = (api.match(/MISSION 220[\s\S]*?\/\*\* Le compte du relais/) || [''])[0];
verifie('le bloc de la voix est trouvé', corpsVoix.length > 2000);
verifie('rien d enregistré : pas d INSERT hors du compteur', (corpsVoix.match(/INSERT/g) || []).length === 1 && /INSERT IGNORE INTO relais_compteurs/.test(corpsVoix));
verifie('le journal du serveur ne cite ni la clé ni le jeton', !/error_log\([^;]*(\$cle|\$jeton|\$corps|\$r\b)/.test(corpsVoix));
verifie('les routes passent par le compte du relais (bloqué, clôturé : 403)', (api.match(/voix(Jeton|Fin)\(relaisCompte\(\)\)/g) || []).length === 2);

// ── Partie B : deux API locales et un faux Google ──
function portLibre() {
  return new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
}
const enfants = [];
process.on('exit', () => { for (const e of enfants) { try { e.kill(); } catch (x) {} } });
let journaux = '';
async function apiLocale(fauxPort, cleEssai) {
  const port = await portLibre();
  const env = Object.assign({}, process.env, { TC_RELAIS_FAUX: 'http://127.0.0.1:' + fauxPort, TC_VOIX_CLE_ESSAI: cleEssai });
  const e = cp.spawn(PHP, ['-S', '127.0.0.1:' + port, 'backend/api/index.php'], { cwd: RACINE, env });
  e.stdout.on('data', (b) => { journaux += b; });
  e.stderr.on('data', (b) => { journaux += b; });
  enfants.push(e);
  const base = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 50; i++) {
    try { await fetch(base + '/voix/etat'); return base; } catch (x) { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error('API locale muette sur ' + base);
}
async function appel(base, methode, chemin, corps, jeton) {
  const r = await fetch(base + chemin, {
    method: methode,
    headers: Object.assign({ 'Content-Type': 'application/json' }, jeton ? { Authorization: 'Bearer ' + jeton } : {}),
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
  const texte = await r.text();
  let d = null;
  try { d = JSON.parse(texte); } catch (x) {}
  return { code: r.status, d, texte };
}

(async () => {
  if (!fs.existsSync(path.join(RACINE, 'backend/private/config.php'))) {
    console.log('  KO configuration locale absente (backend/private) : lancer api-locale.sh demarrer');
    console.log('verif-voix220 : non joué');
    process.exit(1);
  }
  const recues = [];
  let reponse = { code: 200, corps: '{"name":"auth_tokens/essai-voix","uses":1}' };
  const faux = http.createServer((req, res) => {
    let b = '';
    req.on('data', (c) => { b += c; });
    req.on('end', () => { recues.push({ url: req.url, h: req.headers, corps: b }); res.writeHead(reponse.code, { 'Content-Type': 'application/json' }); res.end(reponse.corps); });
  });
  await new Promise((r) => faux.listen(0, '127.0.0.1', r));
  const fauxPort = faux.address().port;
  const SANS = await apiLocale(fauxPort, '');
  const AVEC = await apiLocale(fauxPort, 'cle-voix-essai');

  const stamp = Date.now();
  const identite = { prenom: 'Sonde', nom: 'Voix', ville: 'Lyon', code_postal: '69001', email: 'sonde.voix' + stamp + '@exemple-timecool.fr', telephone: '+3363998' + String(stamp).slice(-4), mot_de_passe: 'Motdepasse-voix-1' };
  const a = await appel(AVEC, 'POST', '/inscription', identite);
  verifie('compte de test créé', (a.code === 200 || a.code === 201) && a.d && a.d.session, a.code + ' ' + a.texte.slice(0, 120));
  const jeton = a.d.session.jeton;
  const id = Number(sql(`SELECT id FROM comptes WHERE email = '${identite.email}'`));
  const mois = sql("SELECT DATE_FORMAT(CURDATE(), '%Y-%m-01')");
  const ligne = () => sql(`SELECT CONCAT(n_jour, '/', n_minute, '/', refus) FROM relais_compteurs WHERE compte_id = ${id} AND service = 'voix' AND jour = '${mois}'`);

  // Sans session
  for (const [m, c] of [['GET', '/voix/etat'], ['POST', '/voix/jeton'], ['POST', '/voix/fin']]) {
    const r = await appel(AVEC, m, c, m === 'POST' ? {} : undefined);
    verifie('sans session, refusé : ' + c, r.code === 401, r.code);
  }

  // Sans clé : le cas normal aujourd'hui
  let r = await appel(SANS, 'GET', '/voix/etat', undefined, jeton);
  verifie('sans clé : l état dit « pas encore activé »', r.code === 200 && r.d.active === false && r.d.raison === 'pas_activee' && /pas encore activé/.test(r.d.message), r.texte);
  r = await appel(SANS, 'POST', '/voix/jeton', {}, jeton);
  verifie('sans clé : le jeton est refusé proprement (503)', r.code === 503 && r.d.erreur === 'voix_pas_activee', r.code + ' ' + r.texte);
  verifie('sans clé : rien ne part chez Google', recues.length === 0, recues.length);
  verifie('sans clé : aucune minute comptée', ligne() === '', ligne());

  // Avec la clé d'essai
  r = await appel(AVEC, 'GET', '/voix/etat', undefined, jeton);
  verifie('avec clé : 30 minutes ce mois-ci, 5 par appel', r.code === 200 && r.d.active === true && r.d.appel_possible === true && r.d.secondes_restantes_mois === 1800 && r.d.minutes_restantes_mois === 30 && r.d.secondes_max_appel === 300, r.texte);
  r = await appel(AVEC, 'POST', '/voix/jeton', {}, jeton);
  verifie('le jeton revient', r.code === 200 && r.d.jeton === 'auth_tokens/essai-voix' && r.d.modele === 'models/gemini-live-1', r.code + ' ' + r.texte);
  verifie('la réponse dit ce qu il reste', r.d && r.d.secondes_max_appel === 300 && r.d.secondes_restantes_mois === 1500 && r.d.minutes_restantes_mois === 25, r.texte);
  verifie('la clé ne revient jamais au téléphone', !r.texte.includes('cle-voix-essai'));
  const g = recues[recues.length - 1] || { h: {}, corps: '{}', url: '' };
  verifie('vers le service des jetons de Google', g.url === '/generativelanguage.googleapis.com/v1beta/auth_tokens', g.url);
  verifie('avec la clé dans l en-tête, pas dans l adresse', g.h['x-goog-api-key'] === 'cle-voix-essai' && !g.url.includes('cle'));
  verifie('notre jeton de session ne part pas chez Google', !g.h.authorization);
  let dem = {};
  try { dem = JSON.parse(g.corps); } catch (x) {}
  const setup = dem.bidiGenerateContentSetup || {};
  verifie('un seul appel par jeton', dem.uses === 1);
  verifie('le modèle, la voix seule', setup.model === 'models/gemini-live-1' && JSON.stringify(setup.generationConfig) === '{"responseModalities":["AUDIO"]}', JSON.stringify(setup).slice(0, 200));
  const outils = ((setup.tools || [])[0] || {}).functionDeclarations || [];
  verifie('l outil unique demander_a_charly(phrase)', (setup.tools || []).length === 1 && outils.length === 1 && outils[0].name === 'demander_a_charly' && JSON.stringify(outils[0].parameters.required) === '["phrase"]', JSON.stringify(setup.tools));
  const consignes = (((setup.systemInstruction || {}).parts || [])[0] || {}).text || '';
  verifie('les consignes en français, figées dans le jeton', /Bonjour, c'est Charly. Je t'écoute/.test(consignes) && /tu parles en premier, tout de suite/.test(consignes) && /mot pour mot/.test(consignes) && /tu le tutoies/.test(consignes), consignes.slice(0, 80));
  const fin = Date.parse(dem.expireTime), debut = Date.parse(dem.newSessionExpireTime);
  verifie('le jeton s éteint au bout des 5 minutes', fin - debut === 300000, dem.expireTime + ' ' + dem.newSessionExpireTime);
  verifie('il faut démarrer dans la minute', Math.abs(debut - Date.now() - 60000) < 15000, dem.newSessionExpireTime);
  verifie('les 5 minutes sont comptées dès le jeton', ligne() === '300/300/0', ligne());

  r = await appel(AVEC, 'POST', '/voix/fin', { secondes: 5 }, jeton);
  verifie('fin d appel : au moins 1 minute comptée, le reste revient', r.code === 200 && r.d.secondes_restantes_mois === 1740 && ligne() === '60/0/0', r.texte + ' ' + ligne());
  r = await appel(AVEC, 'POST', '/voix/fin', { secondes: 5 }, jeton);
  verifie('une deuxième fin ne rend rien de plus', r.code === 200 && ligne() === '60/0/0', ligne());
  r = await appel(AVEC, 'POST', '/voix/fin', { secondes: 'x' }, jeton);
  verifie('durée illisible : 400', r.code === 400, r.code);
  // Mission 229 : un appel qui casse de notre côté (code M ou V) dans les 25 premières secondes ne coûte rien.
  r = await appel(AVEC, 'POST', '/voix/jeton', {}, jeton);
  r = await appel(AVEC, 'POST', '/voix/fin', { secondes: 4, echec: 'M3' }, jeton);
  verifie('mission 229 : panne signalée tout de suite : rien compté', r.code === 200 && ligne() === '60/0/0' && r.d.secondes_restantes_mois === 1740, r.texte + ' ' + ligne());
  r = await appel(AVEC, 'POST', '/voix/jeton', {}, jeton);
  sql(`UPDATE relais_compteurs SET minute = NOW() - INTERVAL 40 SECOND WHERE compte_id = ${id} AND service = 'voix' AND jour = '${mois}'`);
  r = await appel(AVEC, 'POST', '/voix/fin', { secondes: 40, echec: 'M4' }, jeton);
  verifie('mission 229 : panne signalée après 25 s : la minute reste comptée', r.code === 200 && ligne() === '120/0/0', ligne());
  r = await appel(AVEC, 'POST', '/voix/jeton', {}, jeton);
  r = await appel(AVEC, 'POST', '/voix/fin', { secondes: 3, echec: 'toi' }, jeton);
  verifie('mission 229 : code de panne inconnu : la minute reste comptée', r.code === 200 && ligne() === '180/0/0', ligne());
  sql(`UPDATE relais_compteurs SET n_jour = 60 WHERE compte_id = ${id} AND service = 'voix' AND jour = '${mois}'`);
  // Mission 232 : le compte administrateur : pas de limite par mois, 15 minutes par appel ; les autres comptes ne changent pas.
  sql(`UPDATE comptes SET admin = 1 WHERE id = ${id}`);
  sql(`UPDATE relais_compteurs SET n_jour = 1790 WHERE compte_id = ${id} AND service = 'voix' AND jour = '${mois}'`);
  r = await appel(AVEC, 'GET', '/voix/etat', undefined, jeton);
  verifie('mission 232 : administrateur, mois presque épuisé : l appel reste possible, sans limite par mois', r.code === 200 && r.d.appel_possible === true && r.d.illimite === true && r.d.secondes_max_appel === 900 && r.d.minutes_par_appel === 15 && r.d.minutes_restantes_mois === undefined, r.texte);
  r = await appel(AVEC, 'POST', '/voix/jeton', {}, jeton);
  let dem232 = {};
  try { dem232 = JSON.parse(recues[recues.length - 1].corps); } catch (x) {}
  verifie('mission 232 : administrateur : un jeton de 15 minutes', r.code === 200 && r.d.secondes_max_appel === 900 && r.d.illimite === true && r.d.secondes_restantes_mois === null && Date.parse(dem232.expireTime) - Date.parse(dem232.newSessionExpireTime) === 900000, r.texte);
  r = await appel(AVEC, 'POST', '/voix/fin', { secondes: 5 }, jeton);
  verifie('mission 232 : administrateur : la fin d appel ne parle pas de ce qu il reste', r.code === 200 && r.d.illimite === true && r.d.minutes_restantes_mois === undefined, r.texte);
  sql(`UPDATE comptes SET admin = 0 WHERE id = ${id}`);
  sql(`UPDATE relais_compteurs SET n_jour = 60, n_minute = 0 WHERE compte_id = ${id} AND service = 'voix' AND jour = '${mois}'`);
  r = await appel(AVEC, 'GET', '/voix/etat', undefined, jeton);
  verifie('mission 232 : un compte ordinaire garde 30 minutes par mois et 5 par appel', r.code === 200 && r.d.illimite === undefined && r.d.secondes_max_appel === 300 && r.d.minutes_restantes_mois === 29, r.texte);

  sql(`UPDATE relais_compteurs SET n_jour = 1700 WHERE compte_id = ${id} AND service = 'voix' AND jour = '${mois}'`);
  r = await appel(AVEC, 'POST', '/voix/jeton', {}, jeton);
  verifie('fin de mois : l appel est raccourci à ce qu il reste', r.code === 200 && r.d.secondes_max_appel === 100 && r.d.secondes_restantes_mois === 0, r.texte);
  try { dem = JSON.parse(recues[recues.length - 1].corps); } catch (x) {}
  verifie('et le jeton aussi', Date.parse(dem.expireTime) - Date.parse(dem.newSessionExpireTime) === 100000);
  sql(`UPDATE relais_compteurs SET minute = NOW() - INTERVAL 90 SECOND WHERE compte_id = ${id} AND service = 'voix' AND jour = '${mois}'`);
  r = await appel(AVEC, 'POST', '/voix/fin', { secondes: 9999 }, jeton);
  const n = Number(ligne().split('/')[0]);
  verifie('une durée gonflée est bornée par l heure du serveur', r.code === 200 && n >= 1789 && n <= 1793, ligne());

  sql(`UPDATE relais_compteurs SET n_jour = 1750, n_minute = 0 WHERE compte_id = ${id} AND service = 'voix' AND jour = '${mois}'`);
  const avant = recues.length;
  r = await appel(AVEC, 'POST', '/voix/jeton', {}, jeton);
  verifie('mois épuisé : 429 et une phrase claire', r.code === 429 && r.d.erreur === 'limite_mois' && /30 minutes/.test(r.d.message) && /écrit reste illimité/.test(r.d.message), r.code + ' ' + r.texte);
  verifie('mois épuisé : rien ne part chez Google', recues.length === avant);
  verifie('mois épuisé : le refus est compté', ligne() === '1750/0/1', ligne());
  r = await appel(AVEC, 'GET', '/voix/etat', undefined, jeton);
  verifie('mois épuisé : l état le dit', r.d.active === true && r.d.appel_possible === false && r.d.raison === 'limite_mois' && r.d.secondes_max_appel === 0, r.texte);

  sql(`UPDATE relais_compteurs SET jour = '${mois}' - INTERVAL 1 MONTH WHERE compte_id = ${id} AND service = 'voix' AND jour = '${mois}'`);
  r = await appel(AVEC, 'GET', '/voix/etat', undefined, jeton);
  verifie('le mois suivant, les 30 minutes reviennent', r.d.secondes_restantes_mois === 1800, r.texte);

  reponse = { code: 500, corps: '{"error":{"message":"non"}}' };
  r = await appel(AVEC, 'POST', '/voix/jeton', {}, jeton);
  verifie('Google refuse : 502 et une phrase', r.code === 502 && r.d.erreur === 'voix_indisponible', r.code + ' ' + r.texte);
  verifie('Google refuse : la minute n est pas comptée', ligne() === '0/0/0', ligne());
  reponse = { code: 200, corps: '{"autre":1}' };
  r = await appel(AVEC, 'POST', '/voix/jeton', {}, jeton);
  verifie('réponse sans jeton : 502, rien compté', r.code === 502 && ligne() === '0/0/0', r.code + ' ' + ligne());

  sql(`UPDATE comptes SET bloque_le = NOW() WHERE id = ${id}`);
  r = await appel(AVEC, 'POST', '/voix/jeton', {}, jeton);
  verifie('compte bloqué : 403', r.code === 403, r.code);
  sql(`UPDATE comptes SET bloque_le = NULL WHERE id = ${id}`);

  verifie('le journal du serveur ne cite ni la clé ni le jeton', !journaux.includes('cle-voix-essai') && !journaux.includes('essai-voix'));
  faux.close();
  console.log(ko ? ko + ' anomalie(s).' : ok + ' vérifications, aucune anomalie.');
  process.exit(ko ? 1 : 0);
})().catch((x) => { console.log('  KO ' + x.stack); process.exit(1); });
