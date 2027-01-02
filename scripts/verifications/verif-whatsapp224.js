// Mission 224 (Charles, 27/12) : Charly dans WhatsApp, étape 1, avec un faux Meta. Rien n'est branché chez Meta.
// Partie A : la route et le moteur, lus dans le code. Partie B : deux API locales (php -S), l'une sans configuration (la route
// n'existe pas, rien ne part chez Meta), l'autre avec une configuration d'essai (prise en compte seulement avec le faux service),
// un compte de test @exemple-timecool.fr, et les phrases de Charles des missions 222 et 223 envoyées par WhatsApp.
// Usage : node verif-whatsapp224.js <index.html> <backend/api/index.php>
require('./comptes-jetables');
const fs = require('fs');
const http = require('http');
const net = require('net');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const crypto = require('crypto');
const RACINE = path.resolve(__dirname, '../..');
const PAGE = path.resolve(process.argv[2] || path.join(RACINE, 'app/src/main/assets/index.html'));
const API_FICHIER = process.argv[3] || 'backend/api/index.php';
const PHP = '/opt/plesk/php/8.3/bin/php';
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).slice(0, 400) : '')); };
const sql = (q) => cp.execFileSync('mysql', ['-N', '-e', q, 'timecool_prod']).toString().trim();

console.log('-- A. La route et le moteur, dans le code --');
const api = fs.readFileSync(path.join(RACINE, API_FICHIER), 'utf8');
const moteurChemin = path.join(RACINE, 'backend/whatsapp/charly-whatsapp.js');
const moteur = fs.existsSync(moteurChemin) ? fs.readFileSync(moteurChemin, 'utf8') : '';
verifie('les deux routes du webhook existent', /case 'GET \/whatsapp\/webhook':/.test(api) && /case 'POST \/whatsapp\/webhook':/.test(api));
verifie('sans configuration complète, la route n existe pas (404 comme une route inconnue)', /function whatsappConf\(\): \?array[\s\S]{0,1500}foreach \(\['jeton', 'secret_app', 'jeton_verification', 'numero_id'\]/.test(api));
verifie('la configuration d essai ne vaut qu avec le faux service', /getenv\('TC_RELAIS_FAUX'\)[\s\S]{0,120}getenv\('TC_WHATSAPP_ESSAI'\)/.test(api));
verifie('la signature de Meta est vérifiée (HMAC SHA-256 du corps, comparaison à temps constant)', /hash_equals\('sha256=' \. hash_hmac\('sha256', \$brut, \$conf\['secret_app'\]\), \$signature\)/.test(api));
verifie('le journal du serveur ne reçoit ni numéro ni texte (des codes seulement)', !/error_log\([^)]*\$(waId|texte|t|m)\b/.test(api.slice(api.indexOf('MISSION 224'), api.indexOf('MISSION 224') + 20000)));
verifie('le moteur ne contient aucune règle de Charly : il charge index.html et lance la vraie charlySendMessage()', moteur.length > 0 && /await run\('charlySendMessage\(\)'\)/.test(moteur) && /TC_SYNC_TYPES\[__t\]\.poser/.test(moteur) && !/tcDetecter|tcPeriodeDuAu|tcCreationLocale/.test(moteur));
verifie('les réglages ne sont jamais réécrits depuis WhatsApp (la conversation ne se mêle pas à celle de l application)', /if \(t === 'reglage'\) continue;/.test(moteur) && /const WHATSAPP_ECRITS = \['rdv', 'contact', 'anniversaire', 'tache', 'groupe'\];/.test(api));
const pageTexte = fs.readFileSync(PAGE, 'utf8');
verifie('la page est inchangée par la mission (aucune mention de WhatsApp étape 1 dedans)', !/charly-whatsapp|Mission 224|mission 224/.test(pageTexte));

function portLibre() { return new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); }); }
const enfants = [];
process.on('exit', () => { for (const e of enfants) { try { e.kill(); } catch (x) {} } });
let journaux = '';
async function apiLocale(fauxPort, essai) {
  const port = await portLibre();
  const env = Object.assign({}, process.env, { TC_RELAIS_FAUX: 'http://127.0.0.1:' + fauxPort, TC_WHATSAPP_ESSAI: essai ? JSON.stringify(essai) : '' });
  const e = cp.spawn(PHP, ['-S', '127.0.0.1:' + port, API_FICHIER], { cwd: RACINE, env });
  e.stdout.on('data', (b) => { journaux += b; });
  e.stderr.on('data', (b) => { journaux += b; });
  enfants.push(e);
  const base = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 50; i++) { try { await fetch(base + '/voix/etat'); return base; } catch (x) { await new Promise((r) => setTimeout(r, 100)); } }
  throw new Error('API locale muette sur ' + base);
}
const SECRET = 'secret-essai-224', NUMERO_ID = '1234567890';
function corpsWebhook(waId, id, texte, type) {
  const m = { from: waId, id: id, timestamp: String(Math.floor(Date.now() / 1000)), type: type || 'text' };
  if (!type || type === 'text') m.text = { body: texte };
  else m[type] = { id: 'media-1', mime_type: 'audio/ogg' };
  return JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'WABA', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '33100000000', phone_number_id: NUMERO_ID }, contacts: [{ wa_id: waId, profile: { name: 'Essai' } }], messages: [m] } }] }] });
}
async function poster(base, corps, secret) {
  const sig = 'sha256=' + crypto.createHmac('sha256', secret === undefined ? SECRET : secret).update(corps).digest('hex');
  const r = await fetch(base + '/whatsapp/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sig }, body: corps });
  return { code: r.status, texte: await r.text() };
}

(async () => {
  if (!fs.existsSync(path.join(RACINE, 'backend/private/config.php'))) {
    console.log('  KO configuration locale absente (backend/private) : lancer api-locale.sh demarrer');
    process.exit(1);
  }
  const envois = [];
  const faux = http.createServer((req, res) => {
    let b = '';
    req.on('data', (c) => { b += c; });
    req.on('end', () => { let d = {}; try { d = JSON.parse(b); } catch (x) {} envois.push({ url: req.url, h: req.headers, d }); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"messages":[{"id":"wamid.essai"}]}'); });
  });
  await new Promise((r) => faux.listen(0, '127.0.0.1', r));
  const fauxPort = faux.address().port;
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-whatsapp-'));
  const essai = { jeton: 'jeton-essai-224', secret_app: SECRET, jeton_verification: 'verif-essai-224', numero_id: NUMERO_ID, node: process.execPath, moteur: moteurChemin, page: PAGE, dossier: dossier };
  const SANS = await apiLocale(fauxPort, null);
  const AVEC = await apiLocale(fauxPort, essai);

  console.log('-- B1. Sans configuration : rien ne répond, rien ne part chez Meta --');
  let r = await fetch(SANS + '/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=verif-essai-224&hub.challenge=123');
  verifie('GET sans configuration : 404 (route inconnue)', r.status === 404, r.status);
  let p = await poster(SANS, corpsWebhook('33639980000', 'wamid.sans', 'bonjour'));
  verifie('POST sans configuration : 404, et rien n est envoyé', p.code === 404 && envois.length === 0, p.code + ' ' + envois.length);

  console.log('-- B2. La vérification de Meta et la signature --');
  r = await fetch(AVEC + '/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=verif-essai-224&hub.challenge=987654');
  verifie('abonnement : le bon jeton de vérification renvoie le défi', r.status === 200 && (await r.text()) === '987654');
  r = await fetch(AVEC + '/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=mauvais&hub.challenge=987654');
  verifie('un mauvais jeton de vérification est refusé (403)', r.status === 403, r.status);
  p = await poster(AVEC, corpsWebhook('33639980000', 'wamid.sig', 'bonjour'), 'mauvais-secret');
  verifie('une signature fausse est refusée (401), rien n est envoyé', p.code === 401 && envois.length === 0, p.code + ' ' + envois.length);

  // Le compte de test (numéro fictif 06 39 98 xx xx, confirmé par le code de test du serveur).
  let identite, a, essaisNum = 0;
  do {
    const num = String(crypto.randomInt(0, 10000)).padStart(4, '0');
    identite = { prenom: 'Sonde', nom: 'Whatsapp', ville: 'Lyon', code_postal: '69001', email: 'sonde.whatsapp' + Date.now() + num + '@exemple-timecool.fr', telephone: '+3363998' + num, mot_de_passe: 'Motdepasse-whatsapp-1' };
    const rr = await fetch(AVEC + '/inscription', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(identite) });
    a = { code: rr.status, d: await rr.json().catch(() => ({})) };
  } while (a.d && a.d.erreur === 'numero_deja_inscrit' && ++essaisNum < 6);
  verifie('compte de test créé', (a.code === 200 || a.code === 201) && a.d && a.d.session, a.code + ' ' + JSON.stringify(a.d).slice(0, 150));
  const jeton = a.d.session.jeton;
  const id = Number(sql(`SELECT id FROM comptes WHERE email = '${identite.email}'`));
  const waId = identite.telephone.slice(1);
  let n = 0;
  const dire = async (texte, type) => {
    const avant = envois.length;
    const q = await poster(AVEC, corpsWebhook(waId, 'wamid.' + Date.now() + '.' + (++n), texte, type));
    const recus = envois.slice(avant).filter((e) => e.d && e.d.to === waId).map((e) => e.d.text && e.d.text.body);
    return { code: q.code, recus, dernier: recus[recus.length - 1] || '', tout: recus.join(' || ') };
  };
  const rdvs = () => cp.execFileSync('mysql', ['-N', '-r', '-e', 'SELECT contenu FROM elements WHERE compte_id = ' + id + " AND type = 'rdv' AND supprime = 0", 'timecool_prod']).toString().split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));

  console.log('-- B3. Numéro inconnu : rien n est montré, l accueil et le lien d installation --');
  const inconnu = '33639989' + String(crypto.randomInt(100, 999));
  if (sql(`SELECT COUNT(*) FROM comptes WHERE telephone = '+${inconnu}'`) === '0') {
    const avant = envois.length;
    await poster(AVEC, corpsWebhook(inconnu, 'wamid.inconnu.1', 'qu’est-ce que j’ai demain ?'));
    const e = envois.slice(avant);
    verifie('un seul message : l accueil avec https://timecool.fr/installer/, rien de l agenda', e.length === 1 && e[0].d.to === inconnu && /^Bonjour, je suis Charly, l’assistant de TimeCool\. Je ne trouve pas de compte TimeCool avec ce numéro\./.test(e[0].d.text.body) && e[0].d.text.body.indexOf('https://timecool.fr/installer/') > -1, JSON.stringify(e.map((x) => x.d)));
    verifie('vers l API de Meta, avec le jeton dans l en-tête (jamais dans l adresse), en texte', e.length === 1 && e[0].url === '/graph.facebook.com/v23.0/' + NUMERO_ID + '/messages' && e[0].h.authorization === 'Bearer jeton-essai-224' && e[0].d.messaging_product === 'whatsapp' && e[0].d.type === 'text' && e[0].url.indexOf('jeton') < 0, e[0] && e[0].url);
    const avant2 = envois.length;
    await poster(AVEC, corpsWebhook(inconnu, 'wamid.inconnu.2', 'allo ?'));
    verifie('l accueil n est pas répété dans l heure', envois.length === avant2, envois.length - avant2);
  }

  console.log('-- B4. Le compte reconnu : les phrases de Charles (222, 223) par WhatsApp, mêmes réponses que dans l application --');
  // L'année s'écrit seulement si ce n'est pas l'année en cours (comme la page : tcQuandDit198, tcPeriodeAvecAnnee222).
  const an2027 = new Date().getFullYear() === 2027 ? '' : ' 2027';
  let x = await dire('tu peux me saisir le ramadan 2027 du dimanche 7 février au 7 mars 2027');
  verifie('« tu peux me saisir le ramadan 2027 du dimanche 7 février au 7 mars 2027 » → la réponse de l application', x.code === 200 && new RegExp('^C’est noté : « Ramadan 2027 », du dimanche 7 février au dimanche 7 mars' + an2027 + ', toute la journée\\.').test(x.dernier) && /^C’est noté : « Ramadan 2027 », du dimanche 7 février au dimanche 7 mars( 2027)?, toute la journée\. C’est écrit en haut de chaque jour de ton agenda, comme les jours fériés\. Pour l’enlever : touche-le dans ton agenda, puis 🗑️ Supprimer\.$/.test(x.dernier), x.tout);
  let ev = rdvs();
  verifie('… écrit dans l agenda du compte (elements) : une période du 7 février au 7 mars 2027, journée entière', ev.length === 1 && ev[0].title === 'Ramadan 2027' && ev[0].date === '2027-02-07' && ev[0].dateFin === '2027-03-07' && ev[0].allDay === true, JSON.stringify(ev));
  const s = await fetch(AVEC + '/sync?depuis=0', { headers: { Authorization: 'Bearer ' + jeton } }).then((q) => q.json());
  verifie('… et le téléphone le reçoit à la synchro (GET /sync)', (s.elements || []).some((e) => e.type === 'rdv' && e.contenu && e.contenu.title === 'Ramadan 2027'), JSON.stringify(s).slice(0, 200));
  x = await dire('C est fait ou pas encore ?');
  verifie('« C est fait ou pas encore ? » → Charly regarde l agenda', new RegExp('^Oui, c’est dans ton agenda : « Ramadan 2027 », du dimanche 7 février au dimanche 7 mars' + an2027 + '(,|\\.| en)').test(x.dernier), x.tout);
  x = await dire('Je vois toujours rien ?');
  verifie('« Je vois toujours rien ? » → jamais un nouveau rendez-vous', /^Oui, c’est dans ton agenda/.test(x.dernier) && !/Quel jour/.test(x.tout), x.tout);
  x = await dire('Tu peux me noter en fait que là je vais partir en voyage donc mon voyage Agadir on peut du 20 janvier au 27 janvier 2027');
  verifie('la phrase dictée de Charles → « Voyage Agadir », du mercredi 20 au mercredi 27 janvier 2027', new RegExp('^C’est noté : « Voyage Agadir », du mercredi 20 au mercredi 27 janvier' + an2027 + ', toute la journée\\.').test(x.dernier), x.tout);
  x = await dire('Tu m\'as noté en fait l\'ensemble de la phrase fallait juste retenir en fait mon voyage Agadir de telle date à telle date');
  verifie('« Tu m’as noté … l’ensemble de la phrase … » → une correction, rien de créé', /^« Voyage Agadir » a déjà ce titre/.test(x.dernier) && rdvs().length === 2, x.tout);
  x = await dire('ajoute vacances Agadir du 20 au 22 janvier 2027');
  x = await dire('Je ne comprends pas pourquoi tu l\'as noté en double il fallait supprimer en fait l\'ancien');
  verifie('le doublon : ce qui part, ce qui reste, un seul « oui » (l état passe d un message à l autre)', new RegExp('^J’enlève l’ancienne note « Voyage Agadir » .* je garde une seule note : « Vacances Agadir », du mercredi 20 au mercredi 27 janvier' + an2027 + ', toute la journée\\. Je le fais \\? Réponds « oui » ou « non »\\.$').test(x.dernier), x.tout);
  x = await dire('oui');
  ev = rdvs().filter((e) => /Agadir/.test(e.title));
  verifie('« oui » : une seule note reste, du 20 au 27 janvier ; l ancienne est supprimée dans elements', /^C’est fait : j’ai enlevé « Voyage Agadir »\./.test(x.dernier) && ev.length === 1 && ev[0].title === 'Vacances Agadir' && ev[0].dateFin === '2027-01-27', x.tout + ' ' + JSON.stringify(ev));

  console.log('-- B5. Un rendez-vous avec une heure : la carte en texte, « oui » l ajoute ; lire l agenda --');
  x = await dire('note dentiste demain à 10h');
  verifie('la carte devient du texte lisible, avec « Réponds « oui » »', /^Dentiste, .* à 10h : je te propose ceci\./.test(x.dernier) && /📅 .*, 10h-11h : Dentiste/.test(x.dernier) && /Réponds « oui » pour l’ajouter à ton agenda, ou « non »\.$/.test(x.dernier) && !/\[AGENDA\]/.test(x.dernier), x.tout);
  verifie('… rien n est ajouté avant le « oui »', !rdvs().some((e) => e.title === 'Dentiste'));
  x = await dire('oui');
  verifie('« oui » : ajouté (la réponse de l application), écrit dans elements', /^✅ C'est noté : rendez-vous ajouté à ton agenda\./.test(x.dernier) && rdvs().some((e) => e.title === 'Dentiste' && e.startH === 10), x.tout);
  x = await dire('qu\'est-ce que j\'ai demain ?');
  verifie('« qu’est-ce que j’ai demain ? » : la liste de l agenda', /Dentiste/.test(x.tout) && /10h/.test(x.tout), x.tout);

  console.log('-- B6. Hors de l étape 1, vocal, doublon de Meta, STOP --');
  x = await dire('explique moi la photosynthèse');
  verifie('une demande que seul le modèle saurait traiter : ce que Charly sait faire ici, et l application pour le reste', /^Ici, sur WhatsApp, je sais pour l’instant noter et lire ton agenda\./.test(x.tout) || /pas très doué|rendez-vous/.test(x.tout), x.tout);
  x = await dire('', 'audio');
  verifie('un vocal : « je ne lis que les messages écrits » (étape 3 plus tard)', /^Pour l’instant, je ne lis que les messages écrits\./.test(x.dernier), x.tout);
  const corpsDouble = corpsWebhook(waId, 'wamid.double.1', 'qu\'est-ce que j\'ai demain ?');
  let avant = envois.length;
  await poster(AVEC, corpsDouble);
  const une = envois.length - avant;
  avant = envois.length;
  await poster(AVEC, corpsDouble);
  verifie('le même message renvoyé par Meta n est traité qu une fois', une >= 1 && envois.length === avant, une + ' puis ' + (envois.length - avant));
  x = await dire('STOP');
  verifie('« STOP » : une seule confirmation, et comment reprendre', x.recus.length === 1 && x.dernier === 'C’est noté : je ne t’écris plus ici. Pour reprendre, écris « REPRENDRE ».', x.tout);
  const stop = JSON.parse(fs.readFileSync(path.join(dossier, 'stop.json'), 'utf8'));
  verifie('… c est noté (le numéro haché, jamais en clair)', Object.keys(stop).length === 1 && !JSON.stringify(stop).includes(waId));
  const nbAvant = rdvs().length;
  x = await dire('note dentiste demain à 15h');
  verifie('après STOP : plus aucun message vers ce numéro, rien n est fait', x.recus.length === 0 && rdvs().length === nbAvant, x.tout);
  x = await dire('REPRENDRE');
  verifie('« REPRENDRE » : Charly répond de nouveau', x.dernier === 'C’est reparti : je te réponds de nouveau ici. Pour arrêter, écris « STOP ».', x.tout);
  verifie('aucun envoi ne contient le jeton, aucune trace de numéro dans le journal du serveur', !envois.some((e) => JSON.stringify(e.d).includes('jeton-essai')) && !journaux.includes(waId));
  console.log('');
  console.log(ko ? ko + ' anomalie(s) sur ' + (ok + ko) + '.' : 'Tout est bon (' + ok + ' vérifications).');
  process.exit(ko ? 1 : 0);
})().catch((e) => { console.log('  KO ' + e.message); process.exit(1); });
