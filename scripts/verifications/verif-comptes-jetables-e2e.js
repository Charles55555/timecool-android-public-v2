// Mission 70, contre l'API réelle : un compte de test s'efface lui-même, avec ses données, et son identité se libère.
require('./comptes-jetables');
const API = process.env.TC_API || 'https://api.timecool.fr';

let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else { ko++; console.log('  KO ' + l + ' ' + (d || '')); } };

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

(async () => {
  const stamp = Date.now();
  const identite = { email: 'sonde.jetable' + stamp + '@exemple-timecool.fr', telephone: '+3363998' + String(stamp).slice(-4), mot_de_passe: 'MotDePasseDeTest2026!', prenom: 'Jetable', nom: 'Verif', ville: 'Lyon', code_postal: '69001' };
  // Chef, 07/12 : « numero_deja_inscrit » au premier passage de verifier.sh. Le numéro tiré peut appartenir à un compte gardé
  // (vidéo, « Réunion ») ou à une autre suite au même moment : un autre numéro (cinq essais), et le journal dit chaque numéro tiré.
  let a = null;
  for (let essai = 1; essai <= 5; essai++) {
    if (essai > 1) identite.telephone = '+3363998' + String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    console.log('  numéro tiré : ' + identite.telephone + (essai > 1 ? ' (essai ' + essai + ', le précédent était pris)' : ''));
    a = await appel('POST', '/inscription', identite);
    if (!(a.d && a.d.erreur === 'numero_deja_inscrit')) break;
  }
  verifie('compte créé', a.code === 200 || a.code === 201, JSON.stringify(a.d));
  const jeton = a.d.session.jeton;

  const sans = await appel('POST', '/compte/effacer-test', {});
  verifie('sans session : refusé', sans.code === 401, 'HTTP ' + sans.code);

  const e = await appel('POST', '/compte/effacer-test', {}, jeton);
  verifie('le compte de test s efface', e.code === 200, 'HTTP ' + e.code);
  const apres = await appel('GET', '/compte', undefined, jeton);
  verifie('sa session est partie avec lui', apres.code === 401, 'HTTP ' + apres.code);
  const co = await appel('POST', '/connexion', { identifiant: identite.email, mot_de_passe: identite.mot_de_passe });
  verifie('plus de connexion possible', co.code !== 200, 'HTTP ' + co.code);
  const b = await appel('POST', '/inscription', identite);
  verifie('l e-mail et le téléphone sont libres', b.code === 200 || b.code === 201, JSON.stringify(b.d));

  console.log(ko ? ko + ' anomalie(s).' : ok + ' vérifications, aucune anomalie.');
  process.exit(ko ? 1 : 0);
})().catch((x) => { console.log('  KO ' + x.message); process.exit(1); });
