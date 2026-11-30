require('./comptes-jetables'); // Les comptes créés ici sont effacés en fin de passage.
// Mission 150 (Charles, 30/11 : « pour m'en rappeler ») : dans la page administrateur seulement, un bloc « Petite IA de
// TimeCool (à venir) » avec trois choses : l'interrupteur allumée / éteinte, le niveau de doute à partir duquel la demande
// passe à Claude, et le compteur du mois. Rien n'est branché : le bloc le dit, les réglages sont notés sans effet, le
// compteur est à zéro. Aucune clé, aucune adresse, aucun champ pour en saisir. Le bloc n'est dessiné qu'après la réponse
// de GET /admin/petite-ia, réservée à l'administrateur : un autre compte ne voit rien. Rien d'autre ne change.
// Usage : node verif-petite-ia.js <index.html> [index.php] ; TC_API=http://127.0.0.1:8099 (copie locale de l'API).
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const racine = path.join(__dirname, '../..');
const page = fs.readFileSync(process.argv[2] || path.join(racine, 'app/src/main/assets/index.html'), 'utf8');
const api = fs.readFileSync(process.argv[3] || path.join(racine, 'backend/api/index.php'), 'utf8');
const API = process.env.TC_API || '';

let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).slice(0, 400) : '')); };
const titre = (t) => console.log('\n-- ' + t + ' --');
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
const debut = page.indexOf('// ═══ Mission 150 : « Petite IA de TimeCool (à venir) »');
const fin = page.indexOf('// ═══ fin mission 150 ═══');
const bloc = debut > 0 && fin > debut ? page.slice(debut, fin) : '';

// ─── 1. Le bloc, dessiné par le vrai code de la page ───
titre('1. Le bloc dans Configuration IA');
const ecrans = {};
const stock = {};
const toasts = [];
let syncs = 0, appelsServeur = 0, reponse = null;
const ctx = {
  console, JSON, Math, Number, Object, String, Date,
  window: { _adminAccess: true },
  localStorage: { getItem: (k) => (k in stock ? stock[k] : null), setItem: (k, v) => { stock[k] = String(v); }, removeItem: (k) => { delete stock[k]; } },
  document: { getElementById: (id) => (id in ecrans ? ecrans[id] : null) },
  setTimeout: () => 0,
  showToast: (t) => toasts.push(t),
  tcSyncTour: () => { syncs++; },
  TC_BACKEND: { petiteIA: async () => { appelsServeur++; if (reponse instanceof Error) throw reponse; return reponse; } },
};
vm.createContext(ctx);
try {
  vm.runInContext(bloc.replace(/^const /gm, 'var ').replace(/^let /gm, 'var '), ctx);
} catch (e) { verifie('le code du bloc se charge', false, e.message); }
const zone = () => (ecrans.tcPetiteIAZone ? ecrans.tcPetiteIAZone.innerHTML : '');
const charger = async () => { ecrans.tcPetiteIAZone = { innerHTML: '' }; try { await vm.runInContext('tcChargerPetiteIA()', ctx); } catch (e) { return 'erreur ' + e.message; } return zone(); };
const SERVEUR = { branchee: false, mois: '2026-11', petite_ia: 0, claude: 0, cout_centimes: 0 };

(async () => {
  reponse = Object.assign({}, SERVEUR);
  const h = await charger();
  verifie('administrateur : le bloc est dessiné, avec son titre', h.includes('🌱 Petite IA de TimeCool (à venir)'), h.slice(0, 200));
  verifie('il dit clairement que rien n’est branché', h.includes('Pas encore branchée')
    && h.includes('Elle n’existe pas encore. Ces réglages ne changent rien, pour personne. Ils sont là pour ne pas oublier le projet.'));
  verifie('il dit ce qu’elle fera plus tard, sans promettre de date', h.includes('Plus tard, une petite IA à nous, sur notre serveur, répondra aux demandes simples faites à Charly. Les demandes difficiles, elle les passera à Claude.') && !/\b20\d\d\b/.test(h.replace('novembre 2026', '')));
  verifie('1. l’interrupteur, éteint au départ', /role="switch" aria-checked="false"[^>]*>⚪ Éteinte</.test(h) && h.includes('Même allumée, rien ne change tant qu’elle n’existe pas.'));
  verifie('2. le niveau de doute : 30 % au départ, de 10 à 90 par pas de 10', h.includes('À partir de <b id="tcPetiteIASeuilTexte">30 %</b> de doute.')
    && /<input id="tcPetiteIASeuil" type="range" min="10" max="90" step="10" value="30"/.test(h) && h.includes('Plus le chiffre est bas, plus de demandes vont à Claude.'));
  verifie('3. le compteur du mois : 0, 0, 0,00 €, et il le dit', h.includes('3. Compteur de novembre 2026')
    && (h.match(/color:#00695c;">0<\/div>/g) || []).length === 2 && h.includes('>0,00 €</div>')
    && h.includes('demandes traitées par la petite IA') && h.includes('demandes passées à Claude') && h.includes('coût du mois')
    && h.includes('Le compteur reste à zéro tant que la petite IA n’est pas branchée.'));
  verifie('aucune clé, aucune adresse, aucun champ pour en saisir (seulement le curseur)', (h.match(/<input/g) || []).length === 1 && !/type="(password|text|url|email)"|<textarea|https?:|api\.|clé|cle_|key|sk-/i.test(h));
  verifie('le serveur a été consulté une fois', appelsServeur === 1, appelsServeur);

  reponse = Object.assign(new Error('Accès réservé à l administrateur.'), { status: 403 });
  verifie('un compte qui n’est pas administrateur (403) : rien n’est dessiné', (await charger()) === '');
  reponse = new Error('reseau');
  verifie('serveur injoignable : rien n’est dessiné', (await charger()) === '');
  ctx.window._adminAccess = false; reponse = Object.assign({}, SERVEUR); appelsServeur = 0;
  verifie('hors du mode administrateur : rien n’est dessiné, le serveur n’est pas appelé', (await charger()) === '' && appelsServeur === 0);
  ctx.window._adminAccess = true;

  reponse = { branchee: false, mois: '<img src=x onerror=alert(1)>', petite_ia: '<b>9</b>', claude: -4, cout_centimes: 'x' };
  const p = await charger();
  verifie('une réponse étrange ne passe pas dans l’écran (mois, nombres)', !p.includes('<img') && !p.includes('<b>9') && p.includes('3. Compteur de ce mois-ci') && p.includes('>0,00 €</div>'));
  reponse = Object.assign({}, SERVEUR, { petite_ia: 12, claude: 3, cout_centimes: 1234, mois: '2027-01' });
  const q = await charger();
  verifie('les nombres du serveur sont repris tels quels (plus tard)', q.includes('color:#00695c;">12</div>') && q.includes('color:#00695c;">3</div>') && q.includes('>12,34 €</div>') && q.includes('Compteur de janvier 2027'));

  titre('2. Les deux réglages : notés, sans effet');
  reponse = Object.assign({}, SERVEUR); await charger(); toasts.length = 0; syncs = 0;
  vm.runInContext('tcPetiteIABasculer()', ctx);
  verifie('allumer : noté (tc_petite_ia), envoyé à ses autres appareils, l’écran suit', stock.tc_petite_ia === '{"allumee":true,"seuil":30}' && syncs === 1 && /aria-checked="true"[^>]*>🟢 Allumée</.test(zone()), stock.tc_petite_ia);
  verifie('le message dit que cela ne change rien', toasts[0] === 'Réglage noté. Il ne change rien tant que la petite IA n’existe pas.', toasts[0]);
  vm.runInContext("tcPetiteIASeuil('70')", ctx);
  verifie('le doute à 70 % : noté, l’écran suit', stock.tc_petite_ia === '{"allumee":true,"seuil":70}' && zone().includes('70 %</b> de doute') && zone().includes('value="70"'), stock.tc_petite_ia);
  vm.runInContext("tcPetiteIASeuil('500'); tcPetiteIASeuil('abc'); tcPetiteIASeuil('0')", ctx);
  verifie('une valeur hors de 10 à 90 est ignorée', stock.tc_petite_ia === '{"allumee":true,"seuil":70}', stock.tc_petite_ia);
  vm.runInContext('tcPetiteIABasculer()', ctx);
  verifie('éteindre : noté, le doute reste', stock.tc_petite_ia === '{"allumee":false,"seuil":70}' && zone().includes('⚪ Éteinte'));
  stock.tc_petite_ia = '{pas du json'; const r1 = vm.runInContext('tcPetiteIAReglages()', ctx);
  stock.tc_petite_ia = '{"allumee":"oui","seuil":35}'; const r2 = vm.runInContext('tcPetiteIAReglages()', ctx);
  verifie('un réglage abîmé revient aux valeurs de départ (éteinte, 30 %)', JSON.stringify(r1) === '{"allumee":false,"seuil":30}' && JSON.stringify(r2) === '{"allumee":false,"seuil":30}');
  const transfert = fonction('tcCleTransferable');
  const liste = page.slice(page.indexOf('const TC_JAMAIS_TRANSFERE = ['), page.indexOf('];', page.indexOf('const TC_JAMAIS_TRANSFERE = [')) + 2);
  const t = vm.createContext({});
  try { vm.runInContext(liste.replace('const ', 'var ') + '\n' + transfert, t); } catch (e) { /* vu plus bas */ }
  verifie('le réglage suit l’administrateur sur ses appareils (comme ses autres réglages)', typeof t.tcCleTransferable === 'function' && t.tcCleTransferable('tc_petite_ia') === true);
  verifie('aucun autre code ne lit ce réglage (sans effet)', page.split("'tc_petite_ia'").length - 1 === 1 && (page.match(/TC_PETITE_IA_CLE/g) || []).length === (bloc.match(/TC_PETITE_IA_CLE/g) || []).length);

  titre('3. Seulement dans la page administrateur, rien d’autre ne change');
  const rendu = fonction('renderAIConfig');
  verifie('Configuration IA : la place du bloc, sous le numéro de version, en mode administrateur seulement',
    rendu.includes('margin:-10px 2px 14px;">${tcFormaterVersion()}</div>\n\n    ${window._adminAccess ? tcPetiteIAZone() : \'\'}\n\n    ${sectionsHTML}'));
  const hors = page.slice(0, debut) + page.slice(fin);
  const mentions = (hors.match(/petite.?ia/gi) || []).length;
  verifie('les mots « Petite IA » n’apparaissent nulle part ailleurs (hors la place du bloc et l’appel au serveur)', mentions === 4, mentions);
  verifie('TC_BACKEND.petiteIA appelle GET /admin/petite-ia', /async petiteIA\(\) \{\s*return await tcAppel\('GET', '\/admin\/petite-ia'\);\s*\},/.test(page));
  verifie('Charly ne connaît pas ce bloc', !/petite.?ia/i.test(fonction('charlySendMessage')) && !/petite.?ia/i.test(fonction('renderChatMessage')));

  titre('4. L’API');
  const n = api.indexOf("case 'GET /admin/petite-ia':");
  const route = n > 0 ? api.slice(n, api.indexOf(']);', n) + 3) : '';
  verifie('la route GET /admin/petite-ia existe', !!route);
  verifie('réservée à l’administrateur (403 sinon), avant toute réponse', /\$moi = Auth::compte\(\);\s*if \(\(int\) \(\$moi\['admin'\] \?\? 0\) !== 1\) \{\s*Rep::erreur\(403, 'acces_refuse'/.test(route) && route.indexOf('403') < route.indexOf('Rep::ok'));
  verifie('elle dit « pas branchée » et rend un compteur à zéro', /'branchee' => false,/.test(route) && /'petite_ia' => 0,/.test(route) && /'claude' => 0,/.test(route) && /'cout_centimes' => 0,/.test(route) && route.includes("->format('Y-m')"));
  verifie('ni base, ni clé, ni adresse, ni écriture', !/Db::|cle|key|http|Conf::|INSERT|UPDATE|DELETE/i.test(route.replace(/Accès réservé à l administrateur\./, '')));

  if (!API) {
    console.log('\n(TC_API absent : les appels réels ne jouent pas)');
  } else {
    titre('5. Joué contre l’API');
    const appel = async (methode, chemin, corps, jeton) => {
      const r = await fetch(API + chemin, {
        method: methode,
        headers: Object.assign({ 'Content-Type': 'application/json' }, jeton ? { Authorization: 'Bearer ' + jeton } : {}),
        body: corps === undefined ? undefined : JSON.stringify(corps),
      });
      let d = null;
      try { d = await r.json(); } catch (e) {}
      return { code: r.status, d };
    };
    const anonyme = await appel('GET', '/admin/petite-ia');
    verifie('sans session : refusée (401)', anonyme.code === 401, 'HTTP ' + anonyme.code);
    const ins = await appel('POST', '/inscription', {
      email: 'sonde.petiteia' + Date.now() + '@exemple-timecool.fr', telephone: '+3363998' + String(Date.now() + 150).slice(-4),
      mot_de_passe: 'MotDePasseDeTest2026!', prenom: 'Simple', nom: 'PetiteIA', ville: 'Lyon', code_postal: '69001',
    });
    verifie('un compte ordinaire s’inscrit', (ins.code === 200 || ins.code === 201) && ins.d && ins.d.session, JSON.stringify(ins.d));
    if (ins.d && ins.d.session) {
      const refus = await appel('GET', '/admin/petite-ia', undefined, ins.d.session.jeton);
      verifie('un compte qui n’est pas administrateur : refusée (403), rien de la petite IA dans la réponse', refus.code === 403 && !/branchee|petite_ia|cout/.test(JSON.stringify(refus.d)), 'HTTP ' + refus.code + ' ' + JSON.stringify(refus.d));
      console.log('\nÀ supprimer : ' + ins.d.compte.reference);
    }
  }

  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
})().catch((e) => { console.log('  KO  ' + (e && e.stack || e)); process.exit(1); });
