// Mission 218 (Charles, 26/12), contre l'API (locale pendant verifier.sh) : « 🎁 Inviter un ami ».
// Le code d'invitation (ni e-mail ni numéro), toujours le même pour un compte ; l'ami qui s'inscrit avec ce code : les deux
// deviennent contacts (nom et référence seulement, champ ami218) ; un code inconnu ou mal formé : inscription normale.
// Comptes jetables @exemple-timecool.fr, effacés en fin de passage.
require('./comptes-jetables');
const API = process.env.TC_API || '';
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).slice(0, 600) : '')); };
if (!API) { console.log('NON JOUÉ : TC_API absent'); process.exit(1); }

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
const stamp = Date.now();
async function inscrire(nom, extra) {
  const id = { email: 'sonde.ami218' + nom.toLowerCase() + stamp + '@exemple-timecool.fr', telephone: '', mot_de_passe: 'MotDePasseDeTest2026!', prenom: nom, nom: 'Essai', ville: 'Lyon', code_postal: '69001', pays: 'FR', langue: 'fr' };
  let r = null;
  for (let essai = 1; essai <= 5; essai++) {
    id.telephone = '+3363997' + String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    r = await appel('POST', '/inscription', Object.assign({}, id, extra || {}));
    if (!(r.d && r.d.erreur === 'numero_deja_inscrit')) break;
  }
  return Object.assign({ id: id }, r);
}
const contacts = async (jeton) => {
  const s = await appel('GET', '/sync?depuis=0', undefined, jeton);
  return ((s.d && s.d.elements) || []).filter((e) => e.type === 'contact' && e.contenu).map((e) => e.contenu);
};

(async () => {
  const a = await inscrire('Camille');
  verifie('le compte de Camille est créé', a.code === 201 && a.d.session && a.d.session.jeton, JSON.stringify(a.d));
  if (a.code !== 201) { console.log(ko + ' anomalie(s)'); process.exit(1); }
  const ja = a.d.session.jeton, refA = a.d.compte.reference;
  const sans = await appel('GET', '/invitation/code');
  verifie('sans session, pas de code', sans.code === 401, 'HTTP ' + sans.code);
  const c1 = await appel('GET', '/invitation/code', undefined, ja);
  const c2 = await appel('GET', '/invitation/code', undefined, ja);
  const code = c1.d && c1.d.code;
  verifie('mon code : 10 caractères tirés au sort, toujours le même', c1.code === 200 && /^[a-z0-9]{10}$/.test(code || '') && c2.d && c2.d.code === code, JSON.stringify([c1, c2]));
  verifie('le code ne dit ni l’e-mail, ni le numéro, ni la référence du compte', code && code.indexOf('camille') < 0 && code.indexOf(a.id.telephone.slice(-4)) < 0 && String(refA).toLowerCase().indexOf(code) < 0, code);

  const b = await inscrire('Paul', { invitation: code });
  verifie('Paul s’inscrit avec le lien de Camille', b.code === 201, JSON.stringify(b.d));
  const jb = b.d.session.jeton, refB = b.d.compte.reference;
  const chezA = await contacts(ja), chezB = await contacts(jb);
  const pa = chezA.find((c) => c.referenceCompte === refB), pb = chezB.find((c) => c.referenceCompte === refA);
  verifie('chez Camille : la fiche « Paul Essai », marquée « invitant », sans numéro ni e-mail', pa && pa.name === 'Paul Essai' && pa.ami218 && pa.ami218.role === 'invitant' && pa.phone === '' && pa.email === '' && pa.isTimeCool === true, JSON.stringify(chezA));
  verifie('chez Paul : la fiche « Camille Essai », marquée « invite »', pb && pb.name === 'Camille Essai' && pb.ami218 && pb.ami218.role === 'invite' && pb.phone === '' && pb.email === '', JSON.stringify(chezB));

  const c = await inscrire('Zoe', { invitation: 'zzzzzzzzzz' });
  verifie('un code inconnu : l’inscription se passe normalement, aucun contact ajouté', c.code === 201 && (await contacts(c.d.session.jeton)).length === 0, JSON.stringify(c.d));
  const d = await inscrire('Hugo', { invitation: '<script>' + 'x'.repeat(80) });
  verifie('un code mal formé ou trop long : inscription normale', d.code === 201 && (await contacts(d.d.session.jeton)).length === 0, JSON.stringify(d.d));
  const e = await inscrire('Lina', { invitation: 12345 });
  verifie('un code qui n’est pas un texte : inscription normale', e.code === 201, JSON.stringify(e.d));
  verifie('Camille n’a reçu que Paul (les autres inscriptions n’ont rien ajouté)', (await contacts(ja)).length === 1, JSON.stringify(await contacts(ja)));

  console.log('');
  console.log(ko ? ko + ' anomalie(s), ' + ok + ' vérifications.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})().catch((e) => { console.log('  KO exception : ' + (e && e.stack || e)); process.exit(1); });
