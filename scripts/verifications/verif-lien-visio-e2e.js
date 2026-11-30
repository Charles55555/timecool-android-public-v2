require('./comptes-jetables'); // Les comptes créés ici sont effacés en fin de passage.
// Mission 149 (Charles, 30/11) : « Mon lien visio », côté serveur. Quand un rendez-vous en visio est confirmé, le lien du
// titulaire (son réglage tc_lien_visio) est joint au rendez-vous des deux côtés (visio) et à la confirmation (champ visio, à part
// du texte, qui peut être traduit) ; sans lien, rien ne change, et seul le titulaire reçoit la marque visioSansLien. Le rappel
// par e-mail donne le lien. Seulement une adresse https ordinaire ; jamais à un autre compte ; téléphone et en personne inchangés.
// Usage : node verif-lien-visio-e2e.js <index.html> <API> ; TC_API=http://127.0.0.1:8099 (copie locale de l'API).
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');

const D = __dirname;
const api = fs.readFileSync(path.join(D, '../../backend/api/index.php'), 'utf8');
const API = process.env.TC_API || 'https://api.timecool.fr';
const PHP = '/opt/plesk/php/8.3/bin/php';
const CONF_LOCALE = path.join(os.homedir(), 'api-locale/private/config.php');
const LIB = process.env.TC_LIB || path.join(D, '../../backend/api/lib.php');
const MEET = 'https://meet.google.com/abc-defg-hij';
const ZOOM = 'https://zoom.us/j/987654321?pwd=Xy12';

let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).slice(0, 600) : '')); };
const titre = (t) => console.log('\n-- ' + t + ' --');

function fonctionPhp(nom) {
  const i = api.indexOf('\nfunction ' + nom + '(');
  if (i < 0) return '';
  let n = 0;
  for (let k = api.indexOf('{', api.indexOf(')', i)); k < api.length; k++) {
    if (api[k] === '{') n++;
    else if (api[k] === '}') { n--; if (n === 0) return api.slice(i + 1, k + 1); }
  }
  return '';
}

// ─── 1. La règle du lien et le rappel, par le vrai code (php) ───
titre('1. La règle du lien et l’e-mail de rappel (le vrai code php)');
const VALIDES = [MEET, ZOOM, 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_abc%40thread.v2/0?context=%7b%7d', 'https://call.whatsapp.com/video/AbCdEf123', 'https://visio.exemple.fr:8443/salle-12', '  https://whereby.com/charles  '];
const REFUSES = ['http://meet.google.com/abc', 'javascript:alert(1)', 'data:text/html,<b>x</b>', 'https://exa mple.com/x', 'https://user:mdp@meet.google.com/x', 'https://meet.google.com/"onmouseover="x', 'https://localhost/x',
  'meet.google.com/abc', 'https://<script>.com', 'https://', '', 'https://x.com/' + 'a'.repeat(500), 'ftp://x.com/y', 'https://-x.com/', 'https://x..com/',
  // Examen : espace insécable, séparateur de ligne, port vide, NUL final (refusés des deux côtés).
  'https://meet.google.com/a b', 'https://meet.google.com/a b', 'https://meet.google.com:/abc', 'https://meet.google.com/abc\u0000'];
function php(script) {
  const f = path.join(os.tmpdir(), 'tc-m149-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.php');
  fs.writeFileSync(f, script);
  try { return cp.spawnSync(PHP, [f], { encoding: 'utf8' }); } finally { try { fs.unlinkSync(f); } catch (e) {} }
}
const phpPret = fs.existsSync(PHP) && fs.existsSync(CONF_LOCALE) && fs.existsSync(LIB);
if (!phpPret) verifie('php et la configuration locale sont là', false, PHP + ' / ' + CONF_LOCALE);
else {
  const entete = '<?php\nrequire ' + JSON.stringify(LIB) + ';\nConf::charger(' + JSON.stringify(CONF_LOCALE) + ');\n'
    + ['emailHabille', 'rappelStopJeton', 'rappelStopLien', 'rappelMessage', 'lienVisioValide', 'visioDuRdv'].map(fonctionPhp).join('\n') + '\n';
  const r = php(entete
    + '$v = json_decode(' + JSON.stringify(JSON.stringify(VALIDES)) + ', true); $x = json_decode(' + JSON.stringify(JSON.stringify(REFUSES)) + ', true);\n'
    + "$c = ['reference' => 'REF0123456789ABC', 'prenom' => 'Léa', 'email' => 'lea@exemple-timecool.fr'];\n"
    + "$d = new DateTime('2026-12-03 14:00', new DateTimeZone('Europe/Paris'));\n"
    + "echo json_encode([\n"
    + "  'valides' => array_map('lienVisioValide', $v), 'refuses' => array_map('lienVisioValide', $x),\n"
    + "  'avec' => rappelMessage($c, ['title' => 'RDV Hugo Martin', 'type' => 'visio', 'visio' => '" + MEET + "'], $d, 60),\n"
    + "  'mauvais' => rappelMessage($c, ['title' => 'RDV Hugo Martin', 'type' => 'visio', 'visio' => 'javascript:alert(1)'], $d, 60),\n"
    + "  'tel' => rappelMessage($c, ['title' => 'RDV Paul', 'type' => 'telephone', 'visio' => '" + MEET + "'], $d, 60),\n"
    + "  'sans' => rappelMessage($c, ['title' => 'RDV Paul'], $d, 60),\n"
    + "  'd' => [visioDuRdv('visio', 'L', true), visioDuRdv('visio', 'L', false), visioDuRdv('visio', null, true), visioDuRdv('visio', null, false), visioDuRdv('telephone', 'L', true), visioDuRdv(null, 'L', true)],\n"
    + "], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);\n");
  let R = null;
  try { R = JSON.parse(r.stdout); } catch (e) { verifie('le code php se lit', false, (r.stdout || '') + (r.stderr || '')); }
  if (R) {
    verifie('Meet, Zoom, Teams, WhatsApp, un port, des espaces autour : acceptés (nettoyés) — comme la page', JSON.stringify(R.valides) === JSON.stringify(VALIDES.map((v) => v.trim())), JSON.stringify(R.valides));
    verifie('http, javascript:, data:, espace, identifiant, guillemet, localhost, chevrons, trop long, ftp… : refusés — comme la page', R.refuses.every((v) => v === null), JSON.stringify(R.refuses));
    verifie('le lien chez les deux ; sans lien, la marque chez le titulaire seulement ; rien hors visio',
      JSON.stringify(R.d) === JSON.stringify([{ visio: 'L' }, { visio: 'L' }, { visioSansLien: true }, [], [], []]), JSON.stringify(R.d));
    verifie('le rappel d’une visio : le bouton « 🎥 Rejoindre la visio » vers le lien',
      R.avec.html.includes('<a href="' + MEET + '" ') && R.avec.html.includes('>🎥 Rejoindre la visio</a>'), R.avec.html.slice(0, 600));
    verifie('et la version texte le donne', R.avec.texte.includes('\n\nRejoindre la visio : ' + MEET), R.avec.texte);
    verifie('un lien non https, un rendez-vous par téléphone, un rendez-vous sans type : le rappel d’avant, sans visio',
      [R.mauvais, R.tel, R.sans].every((m) => !/visio/i.test(m.html) && !/visio/i.test(m.texte)) && R.tel.sujet === 'TIMECOOL - RAPPEL : RDV PAUL');
    if (process.env.TC_VISIO_CAPTURES) fs.writeFileSync(path.join(process.env.TC_VISIO_CAPTURES, 'rappel.html'), R.avec.html);
  }
}

// ─── 2. Joué contre l'API ─────────────────────────────────────
async function appel(methode, chemin, corps, jeton) {
  const r = await fetch(API + chemin, {
    method: methode,
    headers: Object.assign({ 'Content-Type': 'application/json' }, jeton ? { Authorization: 'Bearer ' + jeton } : {}),
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
  let d = null;
  try { d = await r.json(); } catch (e) {}
  return { code: r.status, d };
}
let n = 0;
async function inscrire(prenom) {
  n++;
  const tel = '+3363998' + String(Date.now() + n * 149).slice(-4);
  const r = await appel('POST', '/inscription', {
    email: 'sonde.visio' + Date.now() + n + '@exemple-timecool.fr',
    telephone: tel, mot_de_passe: 'MotDePasseDeTest2026!',
    prenom, nom: 'Visio', ville: 'Lyon', code_postal: '69001',
  });
  if (r.code !== 200 && r.code !== 201) throw new Error(prenom + ' : ' + JSON.stringify(r.d));
  return { ref: r.d.compte.reference, jeton: r.d.session.jeton, tel, prenom };
}
const elements = async (jeton) => (await appel('GET', '/sync?depuis=0', undefined, jeton)).d.elements;
const poser = (jeton, els) => appel('POST', '/sync', { elements: els }, jeton);
const reglage = (cle, v) => ({ type: 'reglage', uid: cle, contenu: { id: cle, v } });
const conversation = async (jeton, ref) => (await elements(jeton)).find((e) => e.type === 'conversation' && e.uid === ref);
const jourOuvre = (plus) => { const d = new Date(Date.now() + plus * 86400000); while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };
const rdvDe = (els, id) => { const e = els.find((x) => x.type === 'rdv' && x.uid === 'tc_rdv_' + id); return e ? e.contenu : null; };
const confirmation = async (jeton, ref) => ((await conversation(jeton, ref)) || { contenu: { thread: [] } }).contenu.thread.filter((m) => /^Rendez-vous confirmé/.test(m.texte)).pop() || null;
const visioDe = (o) => (o ? { visio: o.visio, sans: o.visioSansLien } : null);

(async () => {
  const t = await inscrire('Tania');   // titulaire avec lien (Meet)
  const a = await inscrire('Alice');
  const b = await inscrire('Bruno');
  const c = await inscrire('Carla');   // titulaire sans lien
  const d = await inscrire('Dora');    // contact classé de Tania ; organise à plusieurs
  const i = await inscrire('Ivan');    // un « lien » qui n'en est pas un
  titre('2. Le lien de Tania joint à un rendez-vous en visio confirmé');
  await poser(t.jeton, [reglage('tc_lien_visio', MEET)]);
  await poser(i.jeton, [reglage('tc_lien_visio', 'javascript:alert(1)')]);
  const da = await appel('POST', '/rdv/demander', { reference: t.ref, type: 'visio' }, a.jeton);
  dire0(da);
  const pa = await appel('POST', '/rdv/proposer-creneau', { rdv: da.d.rdv, date: jourOuvre(3), debut: '15:00', duree: 60 }, t.jeton);
  verifie('Tania propose un créneau à la demande en visio d’Alice', pa.code === 200 && pa.d.type === 'visio', 'HTTP ' + pa.code);
  const rT = rdvDe(await elements(t.jeton), da.d.rdv), rA = rdvDe(await elements(a.jeton), da.d.rdv);
  verifie('le rendez-vous porte le lien de Tania chez Alice ET chez Tania (pas de marque « sans lien »)',
    rT && rA && rT.visio === MEET && rA.visio === MEET && !('visioSansLien' in rT) && !('visioSansLien' in rA) && rT.type === 'visio', JSON.stringify([visioDe(rT), visioDe(rA)]));
  const cA = await confirmation(a.jeton, t.ref), cT = await confirmation(t.jeton, a.ref);
  verifie('la confirmation chez Alice : le texte d’avant, le lien à part (champ visio)',
    cA && /^Rendez-vous confirmé en visio : \S+ \d+ \S+ à 15h00\.$/.test(cA.texte) && cA.visio === MEET && cA.texte.indexOf('http') < 0, JSON.stringify(cA));
  verifie('et chez Tania aussi', cT && cT.visio === MEET, JSON.stringify(cT));

  titre('3. Sans lien, rien ne casse');
  const dc = await appel('POST', '/rdv/demander', { reference: c.ref, type: 'visio' }, a.jeton);
  const pc = await appel('POST', '/rdv/proposer-creneau', { rdv: dc.d.rdv, date: jourOuvre(4), debut: '10:00', duree: 60 }, c.jeton);
  const rC = rdvDe(await elements(c.jeton), dc.d.rdv), rAc = rdvDe(await elements(a.jeton), dc.d.rdv);
  verifie('Carla (sans lien) confirme : « en visio » comme aujourd’hui, sans lien', pc.code === 200 && rC && rC.type === 'visio' && !('visio' in rC) && rAc && !('visio' in rAc), JSON.stringify([rC, rAc]));
  verifie('la marque visioSansLien chez Carla seulement (la page lui propose une fois d’ajouter son lien)', rC && rC.visioSansLien === true && rAc && !('visioSansLien' in rAc), JSON.stringify([visioDe(rC), visioDe(rAc)]));
  const cAc = await confirmation(a.jeton, c.ref);
  verifie('la confirmation est celle d’avant, sans champ visio', cAc && /^Rendez-vous confirmé en visio : /.test(cAc.texte) && !('visio' in cAc), JSON.stringify(cAc));
  const di = await appel('POST', '/rdv/demander', { reference: i.ref, type: 'visio' }, a.jeton);
  await appel('POST', '/rdv/proposer-creneau', { rdv: di.d.rdv, date: jourOuvre(4), debut: '16:00', duree: 60 }, i.jeton);
  const rI = rdvDe(await elements(i.jeton), di.d.rdv), rAi = rdvDe(await elements(a.jeton), di.d.rdv);
  verifie('un réglage « javascript:… » n’est jamais joint (comme sans lien)', rI && !('visio' in rI) && rI.visioSansLien === true && rAi && !('visio' in rAi)
    && !JSON.stringify(await conversation(a.jeton, i.ref)).includes('javascript'), JSON.stringify([rI, rAi]));

  titre('4. Téléphone et en personne ne changent pas');
  const dt = await appel('POST', '/rdv/demander', { reference: t.ref, type: 'telephone' }, b.jeton);
  await appel('POST', '/rdv/proposer-creneau', { rdv: dt.d.rdv, date: jourOuvre(5), debut: '11:00', duree: 60 }, t.jeton);
  const dp = await appel('POST', '/rdv/demander', { reference: t.ref }, c.jeton);
  await appel('POST', '/rdv/proposer-creneau', { rdv: dp.d.rdv, date: jourOuvre(5), debut: '14:00', duree: 60 }, t.jeton);
  const elB = await elements(b.jeton), elC = await elements(c.jeton);
  const rB = rdvDe(elB, dt.d.rdv), rP = rdvDe(elC, dp.d.rdv);
  verifie('par téléphone, en personne : ni lien ni marque, des deux côtés',
    rB && rP && [rB, rP, rdvDe(await elements(t.jeton), dt.d.rdv), rdvDe(await elements(t.jeton), dp.d.rdv)].every((r) => r && !('visio' in r) && !('visioSansLien' in r)), JSON.stringify([rB, rP]));
  verifie('et leur confirmation n’a pas de champ visio', [await confirmation(b.jeton, t.ref), await confirmation(c.jeton, t.ref)].every((m) => m && !('visio' in m)));

  titre('5. Rendez-vous pris directement (/rdv/choisir) : le lien du titulaire');
  const dispo = { travail: [{ jours: [1, 2, 3, 4, 5], debut: '09:00', fin: '18:00' }] };
  await poser(t.jeton, [reglage('tc_rdv_validation', '0'), reglage('timecool_disponibilites', JSON.stringify(dispo)),
    { type: 'contact', uid: 'ct_dora', contenu: { id: 'ct_dora', name: 'Dora Visio', phone: d.tel, email: '', categories: ['travail'], isTimeCool: true } }]);
  await poser(d.jeton, [reglage('tc_lien_visio', ZOOM)]);   // celui de Dora ne compte pas ici : c'est Tania qui reçoit
  const dd = await appel('POST', '/rdv/demander', { reference: t.ref, type: 'visio' }, d.jeton);
  verifie('Dora (classée) obtient des créneaux', dd.d && dd.d.mode === 'creneaux', dd.d && dd.d.mode);
  const ch = await appel('POST', '/rdv/choisir', { rdv: dd.d.rdv, rang: 1 }, d.jeton);
  const rD = rdvDe(await elements(d.jeton), dd.d.rdv), rTd = rdvDe(await elements(t.jeton), dd.d.rdv);
  verifie('le lien de Tania (la titulaire), pas celui de Dora, chez les deux', ch.code === 200 && rD && rTd && rD.visio === MEET && rTd.visio === MEET, JSON.stringify([visioDe(rD), visioDe(rTd)]));
  const cTd = await confirmation(t.jeton, d.ref);
  verifie('et dans la confirmation', cTd && cTd.visio === MEET && /^Rendez-vous confirmé en visio : /.test(cTd.texte), JSON.stringify(cTd));

  titre('6. À plusieurs : le lien de celui qui organise');
  await poser(d.jeton, [{ type: 'reglage', uid: 'tc_lien_visio', contenu: null }]);
  const gp = await appel('POST', '/rdv/groupe/proposer', { references: [t.ref], duree: 1, type: 'visio' }, d.jeton);
  const crs = (gp.d && gp.d.creneaux) || [];
  if (crs.length < 2) verifie('deux créneaux communs attendus', false, JSON.stringify(gp.d));
  else {
    const sansLien = await appel('POST', '/rdv/groupe/confirmer', { references: [t.ref], date: crs[0].date, heure: crs[0].heure, duree: 1, type: 'visio' }, d.jeton);
    const gD = (await elements(d.jeton)).filter((e) => e.type === 'rdv' && e.uid.startsWith('tc_grp_')).map((e) => e.contenu);
    const gT = (await elements(t.jeton)).filter((e) => e.type === 'rdv' && e.uid.startsWith('tc_grp_')).map((e) => e.contenu);
    verifie('Dora sans lien (retiré) : en visio sans lien ; la marque chez Dora seulement',
      sansLien.code === 200 && gD.length === 1 && gT.length === 1 && !('visio' in gD[0]) && gD[0].visioSansLien === true && !('visio' in gT[0]) && !('visioSansLien' in gT[0]), JSON.stringify([gD, gT].map((l) => l.map(visioDe))));
    await poser(d.jeton, [reglage('tc_lien_visio', ZOOM)]);
    const avec = await appel('POST', '/rdv/groupe/confirmer', { references: [t.ref], date: crs[1].date, heure: crs[1].heure, duree: 1, type: 'visio' }, d.jeton);
    const g2D = (await elements(d.jeton)).filter((e) => e.type === 'rdv' && e.uid.startsWith('tc_grp_')).map((e) => e.contenu).filter((x) => x.startH === crs[1].heure);
    const g2T = (await elements(t.jeton)).filter((e) => e.type === 'rdv' && e.uid.startsWith('tc_grp_')).map((e) => e.contenu).filter((x) => x.startH === crs[1].heure);
    verifie('avec son lien (Zoom) : chez tout le monde', avec.code === 200 && g2D.length === 1 && g2T.length === 1 && g2D[0].visio === ZOOM && g2T[0].visio === ZOOM, JSON.stringify([g2D, g2T].map((l) => l.map(visioDe))));
    const thr = ((await conversation(t.jeton, d.ref)) || { contenu: { thread: [] } }).contenu.thread.filter((m) => /^Rendez-vous confirmé en visio : .*, avec /.test(m.texte));
    verifie('les confirmations à plusieurs : la première sans lien, la seconde avec', thr.length === 2 && !('visio' in thr[0]) && thr[1].visio === ZOOM, JSON.stringify(thr));
  }

  titre('7. Jamais à un autre compte');
  const elBruno = JSON.stringify(await elements(b.jeton));
  verifie('Bruno (aucun rendez-vous en visio) ne voit ni le lien de Tania ni celui de Dora', elBruno.indexOf(MEET) < 0 && elBruno.indexOf(ZOOM) < 0);
  const elAlice = await elements(a.jeton);
  verifie('Alice ne reçoit pas le réglage de Tania (seulement le rendez-vous et la confirmation)', !elAlice.some((e) => e.type === 'reglage' && e.uid === 'tc_lien_visio'));
  verifie('chez Alice, le lien de Tania n’est que dans ce rendez-vous et sa confirmation',
    elAlice.filter((e) => JSON.stringify(e).indexOf(MEET) > -1).map((e) => e.type + ':' + e.uid).sort().join(',') === ['conversation:' + t.ref, 'rdv:tc_rdv_' + da.d.rdv].sort().join(','),
    elAlice.filter((e) => JSON.stringify(e).indexOf(MEET) > -1).map((e) => e.type + ':' + e.uid).join(','));

  console.log('\nÀ supprimer : ' + [t, a, b, c, d, i].map((x) => x.ref).join(', '));
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})().catch((e) => { console.log('  KO  ' + (e && e.stack || e)); process.exit(1); });

function dire0(r) { verifie('Alice demande un rendez-vous en visio à Tania (messagerie)', r.code === 200 && r.d && r.d.mode === 'messagerie', JSON.stringify(r.d)); }
