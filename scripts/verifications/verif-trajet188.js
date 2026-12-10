// Mission 188 (chef, 10/12) : le temps de trajet identique à Google Maps.
// La fiche disait « 34 à 56 min de trajet · 21.4 km » quand « Y aller » ouvrait Google Maps sur « 52 min (21 km) ».
// Maintenant : un seul chiffre, la durée avec la circulation au moment où on appuie (routes.duration, départ immédiat),
// « 52 min de trajet · 21 km » ; au-delà d'une heure « 1 h 14 de trajet » ; les kilomètres à l'entier à partir de 10 km,
// une décimale avec virgule en dessous. Même règle pour Charly et pour l'exemple de la démonstration.
// Sans réseau, sans navigateur : les fonctions de la page, jouées avec une réponse Google d'essai.
const fs = require('fs');
const vm = require('vm');
const page = fs.readFileSync(process.argv[2], 'utf8');

let ok = 0, ko = 0;
function verifie(libelle, condition, detail) {
  if (condition) ok++; else ko++;
  console.log('  ' + (condition ? 'OK ' : 'KO ') + libelle + (!condition && detail !== undefined ? '  - ' + detail : ''));
}
function extraire(nom) {
  const asy = page.indexOf('async function ' + nom + '(');
  const debut = asy > -1 ? asy : page.indexOf('function ' + nom + '(');
  if (debut < 0) return '';
  let n = 0;
  for (let j = page.indexOf('{', debut); j < page.length; j++) {
    if (page[j] === '{') n++;
    else if (page[j] === '}') { n--; if (n === 0) return page.slice(debut, j + 1); }
  }
  return '';
}
const texte = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

(async function () {
  let demande = null, reponse = null;
  const zone = { innerHTML: '' };
  const ctx = {
    console: { error: function () {}, log: function () {} }, Math, JSON, String, Number, parseFloat, RegExp, Promise, setTimeout,
    document: { getElementById: (id) => (id === 'emTrajet' ? zone : null) },
    escapeHTMLSafe: (s) => String(s),
    tcGooglePret: () => true,
    tcDemoActive: () => false,
    tcAdresseDepart: () => '',
    tcObtenirPosition: async () => ({ lat: 48.88, lng: 2.27, precision: 20 }),
    tcRelais: async (f, corps) => { demande = { f: f, corps: corps }; return { ok: true, json: async () => reponse }; }
  };
  vm.createContext(ctx);
  ['tcDureeTrajet188', 'tcKmTrajet188', 'tcEstimerTrajet', 'tcTempsDeTrajet', 'tcMessageErreurTrajet'].forEach((n) => { const c = extraire(n); if (c) vm.runInContext(c, ctx); });
  const fiche = async (route) => { reponse = { routes: [route] }; zone.innerHTML = ''; await ctx.tcTempsDeTrajet('2 rue d’Essai, 78000 Versailles'); return texte(zone.innerHTML); };
  const R = {};
  try {
    // Le cas relevé : 34 min sans circulation, 52 min avec, 21,4 km.
    R.fiche = await fiche({ duration: '3120s', staticDuration: '2040s', distanceMeters: 21400 });
    R.estime = await ctx.tcEstimerTrajet('2 rue d’Essai, 78000 Versailles');
    R.corps = demande && demande.corps;
    R.heure = await fiche({ duration: '4440s', staticDuration: '3000s', distanceMeters: 96300 });
    R.heurePile = await fiche({ duration: '3600s', staticDuration: '3600s', distanceMeters: 60000 });
    R.heureCinq = await fiche({ duration: '3900s', staticDuration: '3000s', distanceMeters: 10000 });
    R.court = await fiche({ duration: '540s', staticDuration: '500s', distanceMeters: 6840 });
    R.tresCourt = await fiche({ duration: '20s', staticDuration: '20s', distanceMeters: 300 });
    R.limite = await fiche({ duration: '900s', staticDuration: '900s', distanceMeters: 9960 });
    R.sansStatique = await fiche({ duration: '1500s', distanceMeters: 12000 });
    // Moins de circulation que d'habitude : c'est toujours la durée du moment, jamais la plus longue des deux.
    R.fluide = await fiche({ duration: '1200s', staticDuration: '1500s', distanceMeters: 12000 });
    reponse = {}; zone.innerHTML = ''; await ctx.tcTempsDeTrajet('Nulle part'); R.aucun = texte(zone.innerHTML);
    R.ecrit = [[1, false], [52, false], [59, false], [60, false], [61, false], [74, false], [125, false], [1, true], [52, true], [74, true]].map((x) => ctx.tcDureeTrajet188(x[0], x[1]));
    R.km = [0.3, 2, 6.84, 9.94, 9.96, 10, 21.4, 21.5, 96.3].map((k) => ctx.tcKmTrajet188(k));
    // La démonstration : la même fiche, avec l'exemple de l'avenue de Wagram.
    const demo = { Promise, setTimeout: (f) => f(), String, RegExp };
    vm.createContext(demo);
    const table = /const TC_DEMO_TRAJETS_118 = \[[\s\S]*?\];/.exec(page);
    vm.runInContext((table ? table[0] : '') + "\nconst TC_DEMO_DEPART_118 = '12 rue du Commerce, 75015 Paris';\n" + extraire('tcTrajetDemo118') + '\nthis.t = tcTrajetDemo118;', demo);
    R.demo = await demo.t('25 avenue de Wagram, Paris');
    ctx.tcEstimerTrajet = async () => R.demo;
    zone.innerHTML = ''; await ctx.tcTempsDeTrajet('25 avenue de Wagram, Paris'); R.ficheDemo = texte(zone.innerHTML);
  } catch (e) { R.erreur = String(e && e.message || e); }

  const j = JSON.stringify;
  verifie('aucune erreur pendant le jeu', !R.erreur, R.erreur);
  verifie('la fiche : « ⏱️ 52 min de trajet · 21 km », mot pour mot (cas relevé : 52 min avec circulation, 21,4 km)', R.fiche === '⏱️ 52 min de trajet · 21 km', R.fiche);
  verifie('plus de fourchette : ni « à », ni le temps sans circulation (34), ni la majoration (57)', !!R.fiche && !/ à |34|57/.test(R.fiche), R.fiche);
  verifie('le calcul rend un seul chiffre : minutes = 52 ; plus de basseMin ni de hauteMin', R.estime && R.estime.minutes === 52 && !('basseMin' in R.estime) && !('hauteMin' in R.estime), j(R.estime));
  verifie('la demande à Google ne change pas : circulation au mieux (TRAFFIC_AWARE_OPTIMAL), aucune heure de départ : c’est maintenant', R.corps && R.corps.routingPreference === 'TRAFFIC_AWARE_OPTIMAL' && !('departureTime' in R.corps) && R.corps.travelMode === 'DRIVE', j(R.corps));
  verifie('au-delà d’une heure : « ⏱️ 1 h 14 de trajet · 96 km »', R.heure === '⏱️ 1 h 14 de trajet · 96 km', R.heure);
  verifie('une heure pile : « 1 h de trajet » ; une heure cinq : « 1 h 05 de trajet »', /^⏱️ 1 h de trajet · 60 km$/.test(R.heurePile || '') && /^⏱️ 1 h 05 de trajet · 10 km$/.test(R.heureCinq || ''), j([R.heurePile, R.heureCinq]));
  verifie('sous 10 km : une décimale, avec une virgule (« 9 min de trajet · 6,8 km »)', R.court === '⏱️ 9 min de trajet · 6,8 km', R.court);
  verifie('jamais « 0 min » : « 1 min de trajet · 0,3 km »', R.tresCourt === '⏱️ 1 min de trajet · 0,3 km', R.tresCourt);
  verifie('9,96 km s’écrit « 10 km », jamais « 10,0 km »', R.limite === '⏱️ 15 min de trajet · 10 km', R.limite);
  verifie('Google sans durée « sans circulation » : la durée du moment quand même', R.sansStatique === '⏱️ 25 min de trajet · 12 km', R.sansStatique);
  verifie('route plus fluide que d’habitude : la durée du moment (20 min), pas la plus longue (25)', R.fluide === '⏱️ 20 min de trajet · 12 km', R.fluide);
  verifie('le reste de la fiche ne bouge pas : « Aucun itinéraire trouvé pour cette adresse. »', R.aucun === 'Aucun itinéraire trouvé pour cette adresse.', R.aucun);
  verifie('les durées, une à une', j(R.ecrit) === j(['1 min', '52 min', '59 min', '1 h', '1 h 01', '1 h 14', '2 h 05', '1 minute', '52 minutes', '1 h 14']), j(R.ecrit));
  verifie('les kilomètres, un à un', j(R.km) === j(['0,3', '2,0', '6,8', '9,9', '10', '10', '21', '22', '96']), j(R.km));
  verifie('démonstration (règle d’or 6) : un seul chiffre aussi, « ⏱️ 26 min de trajet · 6,8 km », et d’où il part', R.demo && R.demo.minutes === 26 && !('basseMin' in R.demo) && /^⏱️ 26 min de trajet · 6,8 km ?Depuis 12 rue du Commerce, 75015 Paris \(exemple de la démonstration\)$/.test(R.ficheDemo || ''), j([R.demo, R.ficheDemo]));

  // Charly : la même règle, lue dans la page (la réponse jouée est dans verif-depart174).
  verifie('Charly, « temps de trajet vers … » : « compte 52 minutes avec le trafic actuel. », plus de « entre … et … »',
    page.indexOf(': compte ${tcDureeTrajet188(estimation.minutes, true)} avec le trafic actuel.${_retour174}`') > -1);
  verifie('Charly, « Calculer trajet » : « … : 52 minutes avec le trafic actuel. », et l’heure de départ calculée avec cette durée',
    page.indexOf('${dist} : ${tcDureeTrajet188(estimation.minutes, true)} avec le trafic actuel.\\n\\nPour ton rendez-vous de ${heureRdvStr}, pars vers ${heureDepartStr} au plus tard.`') > -1
    && page.indexOf('const dateDepart = new Date(dateRdv.getTime() - estimation.minutes * 60000);') > -1);
  verifie('Charly écrit les kilomètres comme la fiche (deux réponses)', page.split('` (${tcKmTrajet188(estimation.distanceKm)} km)`').length - 1 === 2);
  verifie('nulle part dans la page : ni basseMin, ni hauteMin, ni « entre … et … minutes avec le trafic »', !/basseMin|hauteMin/.test(page) && !/[Ee]ntre \$\{[^}]*\} et \$\{[^}]*\} min/.test(page));
  verifie('« Comment je vais chez le dentiste mardi ? » (démonstration) : des durées seules, « 8 minutes en métro … ou 15 minutes à pied »',
    /8 minutes en métro \(ligne 4, de Châtelet à Étienne Marcel\), ou 15 minutes à pied\./.test(extraire('tcDemoTexteTrajetV')));

  console.log('');
  if (ko) { console.log('ÉCHEC : ' + ko + ' vérification(s) KO sur ' + (ok + ko) + '.'); process.exit(1); }
  console.log('OK : ' + ok + ' vérifications.');
})();
