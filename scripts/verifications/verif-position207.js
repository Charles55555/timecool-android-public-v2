// Mission 207 : l'appli Android ne demande plus que la position approximative (ACCESS_COARSE_LOCATION).
// Google Play fait justifier ACCESS_FINE_LOCATION ; elle n'est pas indispensable : la recherche de professionnels
// (rayon de 20 km) marche avec la position approximative, et « Mon adresse de départ » donne le point exact du trajet.
// Les trois usages (page Pros, « près de moi » dans Charly, temps de trajet) continuent, avec ou sans position.
// Usage : node verif-position207.js <page>
const fs = require('fs'), path = require('path'), vm = require('vm');
const racine = path.join(__dirname, '../..');
const page = fs.readFileSync(process.argv[2] || path.join(racine, 'app/src/main/assets/index.html'), 'utf8');
const lire = (f) => { try { return fs.readFileSync(path.join(racine, f), 'utf8'); } catch (e) { return ''; } };
let ko = 0, ok = 0;
const verifie = (l, c, d) => { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? ' : ' + String(d).slice(0, 300) : '')); };
const titre = (t) => console.log('-- ' + t + ' --');
const sansCommentairesXml = (t) => t.replace(/<!--[\s\S]*?-->/g, '');
const sansCommentairesJava = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');

function extraire(nom) {
  const asy = page.indexOf('async function ' + nom + '(');
  const debut = asy > -1 ? asy : page.indexOf('function ' + nom + '(');
  if (debut < 0) return null;
  let n = 0;
  for (let j = page.indexOf('{', debut); j < page.length; j++) {
    if (page[j] === '{') n++;
    else if (page[j] === '}') { n--; if (n === 0) return page.slice(debut, j + 1); }
  }
  return null;
}

titre('A. Le manifeste Android');
const man = sansCommentairesXml(lire('app/src/main/AndroidManifest.xml'));
const site = sansCommentairesXml(lire('app/src/site/AndroidManifest.xml'));
verifie('le manifeste se lit', man.includes('<manifest'));
verifie('ACCESS_FINE_LOCATION n est plus déclarée', !/ACCESS_FINE_LOCATION/.test(man));
verifie('ACCESS_COARSE_LOCATION est déclarée une fois', (man.match(/<uses-permission android:name="android\.permission\.ACCESS_COARSE_LOCATION"\/>/g) || []).length === 1);
verifie('aucune position en arrière-plan', !/ACCESS_BACKGROUND_LOCATION/.test(man + site));
verifie('la version « site » n ajoute aucune position', !/LOCATION/.test(site));
verifie('les autres autorisations ne bougent pas', ['INTERNET', 'ACCESS_NETWORK_STATE', 'READ_CONTACTS', 'CAMERA', 'RECORD_AUDIO', 'POST_NOTIFICATIONS', 'SCHEDULE_EXACT_ALARM']
  .every((p) => (man.match(new RegExp('<uses-permission android:name="android\\.permission\\.' + p + '"\\/>', 'g')) || []).length === 1)
  && /<uses-permission android:name="android\.permission\.WRITE_EXTERNAL_STORAGE"\s+android:maxSdkVersion="28"\/>/.test(man));
verifie('allowBackup reste tel quel', /android:allowBackup="true"/.test(man));

titre('B. MainActivity.java');
const java = sansCommentairesJava(lire('app/src/main/java/com/timecool/app/MainActivity.java'));
verifie('le fichier se lit', java.includes('onGeolocationPermissionsShowPrompt'));
verifie('plus aucune référence à ACCESS_FINE_LOCATION', !/ACCESS_FINE_LOCATION/.test(java));
const invite = java.slice(java.indexOf('onGeolocationPermissionsShowPrompt'), java.indexOf('REQ_LOCALISATION', java.indexOf('onGeolocationPermissionsShowPrompt')) + 80);
verifie('déjà accordée : la position approximative suffit pour répondre oui à la page',
  /if \(checkSelfPermission\(android\.Manifest\.permission\.ACCESS_COARSE_LOCATION\)\s*== PackageManager\.PERMISSION_GRANTED\) \{\s*callback\.invoke\(origine, true, false\);/.test(invite), invite.slice(0, 300));
verifie('la demande ne porte que sur la position approximative',
  /requestPermissions\(\s*new String\[\] \{\s*android\.Manifest\.permission\.ACCESS_COARSE_LOCATION\s*\},\s*REQ_LOCALISATION\s*\)/.test(invite));
const resultat = java.slice(java.indexOf('if (requete == REQ_LOCALISATION)'), java.indexOf('if (requete == REQ_EXPORT_FICHIER)'));
verifie('la réponse d Android est toujours rendue à la page, oui ou non (un refus laisse continuer)',
  /callbackLocalisationEnAttente\.invoke\(\s*origineLocalisationEnAttente, accorde, false\);/.test(resultat) && /accorde = true;/.test(resultat));
verifie('MIXED_CONTENT_ALWAYS_ALLOW reste tel quel', java.includes('settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);'));

titre('C. tcObtenirPosition');
const srcPos = extraire('tcObtenirPosition');
verifie('la fonction existe', !!srcPos);
function contexte(geo) {
  const ctx = { console, Promise, setTimeout, clearTimeout, Math, JSON, String, parseFloat, RegExp, navigator: geo === undefined ? {} : { geolocation: geo } };
  vm.createContext(ctx);
  vm.runInContext(srcPos, ctx);
  return ctx;
}
let optionsVues = null, appels = 0;
const geoApprox = { getCurrentPosition: (ok, ko, o) => { appels++; optionsVues = o; setTimeout(() => ok({ coords: { latitude: 48.85, longitude: 2.35, accuracy: 3000 } }), 5); } };
const geoRefus = { getCurrentPosition: (ok, ko) => { appels++; setTimeout(() => ko({ code: 1 }), 5); } };
const geoMuette = { getCurrentPosition: () => { appels++; } };

async function principal() {
  const p = await contexte(geoApprox).tcObtenirPosition();
  verifie('basse précision demandée (enableHighAccuracy à false)', optionsVues && optionsVues.enableHighAccuracy === false, JSON.stringify(optionsVues));
  verifie('délai et âge maximal inchangés (8 s, 60 s)', optionsVues && optionsVues.timeout === 8000 && optionsVues.maximumAge === 60000, JSON.stringify(optionsVues));
  verifie('une position approximative est rendue avec sa précision', p && p.lat === 48.85 && p.lng === 2.35 && p.precision === 3000, JSON.stringify(p));
  verifie('refus de l autorisation : null, sans erreur', (await contexte(geoRefus).tcObtenirPosition()) === null);
  verifie('pas de géolocalisation : null', (await contexte(undefined).tcObtenirPosition()) === null);
  verifie('aucune réponse : null au bout du délai', (await contexte(geoMuette).tcObtenirPosition(30)) === null);
  verifie('jamais de suivi continu (watchPosition)', !/geolocation\.watchPosition/.test(page));

  titre('D1. Recherche de professionnels (page Pros et Charly)');
  let demande = null;
  const ctxP = { console, JSON, Array, tcGooglePret: () => true,
    tcRelais: async (f, corps) => { demande = { f, corps }; return { ok: true, json: async () => ({ places: [{ displayName: { text: 'Cabinet Essai' }, formattedAddress: '1 rue Essai' }] }) }; } };
  vm.createContext(ctxP);
  vm.runInContext(extraire('tcRecherchePlaces'), ctxP);
  const avec = await ctxP.tcRecherchePlaces('dentiste', { position: p, limite: 3 });
  verifie('avec la position approximative : biais de 20 km autour d elle, tri par distance',
    demande.f === 'google/lieux' && demande.corps.locationBias && demande.corps.locationBias.circle.center.latitude === 48.85
    && demande.corps.locationBias.circle.radius === 20000 && demande.corps.rankPreference === 'DISTANCE', JSON.stringify(demande.corps));
  verifie('et des résultats rendus', avec.length === 1 && avec[0].nom === 'Cabinet Essai');
  const sans = await ctxP.tcRecherchePlaces('dentiste', { position: null, limite: 3 });
  verifie('sans position (refus) : la recherche part quand même, sans biais', sans.length === 1 && !demande.corps.locationBias && !demande.corps.rankPreference, JSON.stringify(demande.corps));
  const doSearch = extraire('doSearch') || '';
  verifie('page Pros : la position est demandée puis passée à la recherche', /const position = await tcObtenirPosition\(\);\s*resultats = await tcRecherchePlaces\(q, \{ position, limite: 3 \}\);/.test(doSearch));
  const charly = extraire('tcGererRechercheProfessionnel') || '';
  verifie('Charly « près de moi » : position seulement sans ville dite, passée à la recherche',
    /const position = lieu \? null : await tcObtenirPosition\(\);\s*const resultats = await tcRecherchePlaces\(requete, \{ position, limite: 3 \}\);/.test(charly));
  verifie('Charly sans position : il le dit et trie par pertinence', charly.includes('(position non disponible, tri par pertinence)'));

  titre('D2. Temps de trajet');
  let appelRelais = null, depart = '';
  const ctxT = { console, Math, JSON, String, parseFloat, RegExp, Promise, setTimeout,
    navigator: { geolocation: geoApprox },
    tcGooglePret: () => true,
    tcAdresseDepart: () => depart,
    tcRelais: async (f, corps) => { appelRelais = { f, corps }; return { ok: true, json: async () => ({ routes: [{ duration: '1500s', distanceMeters: 9800 }] }) }; } };
  vm.createContext(ctxT);
  vm.runInContext(srcPos, ctxT);
  vm.runInContext(extraire('tcEstimerTrajet'), ctxT);
  const r1 = await ctxT.tcEstimerTrajet('2 rue Essai, Paris');
  verifie('sans adresse de départ, avec la position approximative : une durée est rendue',
    r1 && r1.minutes === 25 && r1.precisionDepart === 3000 && appelRelais.corps.origin.location.latLng.latitude === 48.85, JSON.stringify(r1));
  ctxT.navigator.geolocation = geoRefus; appelRelais = null;
  const r2 = await ctxT.tcEstimerTrajet('2 rue Essai, Paris');
  verifie('refus de l autorisation : null, aucun appel à Google', r2 === null && appelRelais === null, JSON.stringify(r2));
  depart = '5 avenue Essai, Paris'; appels = 0; appelRelais = null;
  const r3 = await ctxT.tcEstimerTrajet('2 rue Essai, Paris');
  verifie('avec « Mon adresse de départ » : la position n est pas demandée, départ de l adresse',
    r3 && r3.depuisAdresse === true && appels === 0 && appelRelais.corps.origin.address === '5 avenue Essai, Paris', JSON.stringify(r3));

  // L'affichage de la fiche : un résultat s'affiche toujours avec une position approximative.
  const zone = { innerHTML: '' };
  let rendu = null;
  const ctxA = { console, Math, String, document: { getElementById: (id) => id === 'emTrajet' ? zone : null },
    escapeHTMLSafe: (s) => String(s), tcMessageErreurTrajet: (e) => String(e && e.message),
    tcEstimerTrajet: async () => rendu };
  vm.createContext(ctxA);
  vm.runInContext(extraire('tcDureeTrajet188') + '\n' + extraire('tcKmTrajet188') + '\n' + extraire('tcTempsDeTrajet'), ctxA);
  rendu = { minutes: 25, distanceKm: 9.8, precisionDepart: 1500 };
  await ctxA.tcTempsDeTrajet('2 rue Essai');
  verifie('fiche : précision de 1,5 km, la durée s affiche sans mention', zone.innerHTML.includes('de trajet') && !zone.innerHTML.includes('approximative'), zone.innerHTML);
  rendu = { minutes: 25, distanceKm: 9.8, precisionDepart: 3000 };
  await ctxA.tcTempsDeTrajet('2 rue Essai');
  verifie('fiche : précision de 3 km, la durée s affiche aussi (avec sa mention de départ approximatif)', zone.innerHTML.includes('de trajet') && zone.innerHTML.includes('Position de départ approximative (3 km'), zone.innerHTML);
  verifie('la mention dit de remplir « Mon adresse de départ » dans Paramètres, plus la localisation précise',
    zone.innerHTML.includes('approximative (3 km près). Pour un calcul exact, écris ton adresse dans Paramètres &gt; Mon adresse de départ.</div>')
    && !/localisation pr/.test(zone.innerHTML), zone.innerHTML);
  verifie('le chemin montré est vrai : la page « Paramètres » et sa rubrique « Mon adresse de départ » existent',
    page.includes('<div class="page-title" id="settingsTitle">Paramètres</div>') && page.includes('>🏠 Mon adresse de départ</div>')
    && /\{id:'settings', icon:'⚙️', label:'Paramètres'\}/.test(page));
  verifie('plus aucun texte de la page ne parle de localisation ou de position précise',
    !/(localisation|position) pr(é|\\u00e9)cise/i.test(page));
  rendu = null;
  await ctxA.tcTempsDeTrajet('2 rue Essai');
  verifie('fiche : position refusée, une phrase plutôt que « Calcul en cours… » sans fin', zone.innerHTML.includes('Position indisponible'), zone.innerHTML);

  console.log('');
  console.log(ko === 0 ? 'verif-position207 : ' + ok + ' vérifications, toutes bonnes' : 'verif-position207 : ' + ko + ' en échec sur ' + (ok + ko));
  process.exit(ko === 0 ? 0 : 1);
}
principal().catch((e) => { console.log('  KO exception : ' + (e && e.stack)); process.exit(1); });
