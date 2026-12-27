// Mission 225 (Charles, 27/12) : « Fichiers de Charly », la même arborescence que Muse, en lecture seule. Paramètres,
// « Mon Charly », « Fichiers de Charly » : les dossiers, puis les dossiers techniques gardés, puis les fichiers, dans
// l'ordre de Muse, noms en français, vides compris. Chaque fichier s'ouvre avec sa note en tête (à quoi il sert, mis à
// jour quand, ce qu'on peut faire). Cinq miroirs calculés à l'affichage : heures calmes (217), « Ma confiance en
// Charly », compte, Charly et sa langue, règles de TimeCool. Rien n'est écrit, rien ne part à l'IA, ni crayon ni effacer.
// Le vrai parcours dans Chrome, sans réseau. Noms inventés seulement. Usage : node verif-fichiers225.js <index.html>
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
function verifie(l, c, d) { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).replace(/\s*\n\s*/g, ' ⏎ ').slice(0, 900) : '')); }
function titre(t) { console.log(''); console.log('-- ' + t + ' --'); }
const j = JSON.stringify;

titre('Dans le code');
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);
const d = page.indexOf('var _tcFichiersOuverts225'), f = page.indexOf('function renderSettingsInterne() {');
const bloc = d > -1 && f > d ? page.slice(d, f) : '';
verifie('le bloc existe, juste avant l’écran Paramètres', bloc.length > 1000, d + ' / ' + f);
verifie('rien n’est écrit : ni localStorage, ni synchronisation, ni serveur', bloc && !/localStorage\.(setItem|removeItem)|tcSyncBientot|tcAppel|fetch\(|elementsPoser/.test(bloc));
verifie('rien ne part à l’IA : ni relais, ni message à Charly', bloc && !/tcRelais|charlySendMessage|charlyIA/.test(bloc));
verifie('ni crayon ni effacer', bloc && !/✏️|🗑|Effacer<|Modifier</.test(bloc));
const hors = page.slice(0, d) + page.slice(f);
verifie('le reste de la page ne lit pas ces fichiers (Charly répond comme avant) : seul Paramètres appelle le bloc',
  (hors.match(/[A-Za-z]+225\b/g) || []).every((x) => x === 'tcBlocMonCharly225') && (hors.match(/tcBlocMonCharly225/g) || []).length === 2, j(hors.match(/[A-Za-z]+225\b/g)));

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) {
  console.log('NON JOUÉ : pas de Chrome sur ce poste (sur le serveur : bash scripts/verifications/installer-chrome-serveur.sh, puis TC_CHROME=~/outils-tc/chrome)');
  process.exit(1);
}

/** Dans la page. */
async function dansLaPage() {
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const fin = (res) => { const pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); };
  // Les morceaux de texte, séparés par une espace (textContent les collerait).
  const net = (x) => { if (!x) return null; const w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT, null); const t = []; let n; while ((n = w.nextNode())) { if (n.nodeValue.trim()) t.push(n.nodeValue.trim()); } return t.join(' ').replace(/\s+/g, ' '); };
  const R = {};
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach((e) => { e.style.display = 'none'; });
    if (typeof hideAuthFlow === 'function') hideAuthFlow();
    let modele = 0;
    tcRelais = async function () { modele++; throw new Error('modele'); };
    tcSyncTour = function () {};
    userAccount = { firstname: 'Lucie', lastname: 'Essai', email: 'lucie.fichiers225@exemple-timecool.fr', city: 'Lyon', zip: '69001', reference: 'REFLUCIE' };
    localStorage.setItem('tc_heures_calmes', '22:00-07:15');
    localStorage.setItem('tc_confiance_charly', '2');
    const photo = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return JSON.stringify(o); };
    navigate('settings'); await attendre(400);
    const conf = document.getElementById('tcConfianceBloc');
    const mc = document.getElementById('tcMonCharly225');
    R.parametres = { bloc: net(mc), place: !!(conf && mc && conf.nextElementSibling && conf.nextElementSibling.nextElementSibling === mc && /Messages d'annulation/.test(conf.nextElementSibling.textContent) && /Message d'absence/.test(mc.nextElementSibling.textContent)), lignes: document.querySelectorAll('#settingsContent [onclick*="tcOuvrirFichiers225"]').length };
    const avant = photo();
    document.getElementById('tcFichiersLigne225').click(); await attendre(300);
    const ov = () => document.getElementById('tcFichiers225');
    const rangs = () => Array.from(ov().querySelectorAll('.tc-fichier225')).map((x) => ({ c: x.getAttribute('data-chemin'), t: net(x).replace(/^\S+ /, '') }));   // sans l’icône de tête
    R.arbre = { titre: net(ov().querySelector('.msg-sheet-h')), intro: net(ov().querySelector('.msg-sheet-h').nextElementSibling), rangs: rangs(), boutons: Array.from(ov().querySelectorAll('button')).map(net), haut: ov().querySelector('.msg-sheet').scrollTop };
    const toucher = async (c) => { const x = Array.from(ov().querySelectorAll('.tc-fichier225')).filter((y) => y.getAttribute('data-chemin') === c)[0]; if (!x) return false; x.click(); await attendre(200); return true; };
    await toucher('assets'); await toucher('assets/avatar'); await toucher('assets/avatar/reference'); await toucher('assets/avatar/looks'); await toucher('assets/avatar/looks/halloween');
    await toucher('config'); await toucher('dreams'); await toucher('dreams/alignment'); await toucher('dreams/alignment/derived');
    R.ouvert = rangs();
    await toucher('dreams'); R.referme = rangs().filter((x) => /^dreams/.test(x.c)).map((x) => x.c);
    const fichier = async (c) => {
      await toucher(c); await attendre(100);
      const o = ov();
      return { titre: net(o.querySelector('#tcFichierTitre225')), note: Array.from(o.querySelectorAll('#tcFichierNote225 > div')).map(net), contenu: Array.from(o.querySelectorAll('#tcFichierContenu225 > div')).map(net),
        perso: Array.from(o.querySelectorAll('#tcFichierContenu225 [data-notranslate]')).map(net), boutons: Array.from(o.querySelectorAll('button')).map(net), haut: o.querySelector('.msg-sheet').scrollTop };
    };
    const retour = async () => { document.getElementById('tcFichierRetour225').click(); await attendre(200); };
    R.f = {};
    for (const c of ['PROACTIVE_PREFERENCES.md', 'TOOLS.md', 'USER.md', 'IDENTITY.md', 'AGENTS.md', 'HEARTBEAT.md', 'config/skills.yaml', 'config/home.yaml']) { R.f[c] = await fichier(c); await retour(); }
    R.apresRetour = rangs().filter((x) => /^(assets|config)\//.test(x.c)).length;
    R.taille = rangs().filter((x) => x.c === 'PROACTIVE_PREFERENCES.md' || x.c === 'HEARTBEAT.md').map((x) => x.t);
    R.attenduCalmes = tcCalmesTexte217();
    R.profil2 = TC_CONFIANCE_PROFILS[1].texte;
    R.fuseau = Intl.DateTimeFormat().resolvedOptions().timeZone;
    R.ecrit = photo() !== avant;
    // Miroir, jamais copie : les heures calmes changées ailleurs se voient à la réouverture.
    tcDefinirCalmes217(null);
    document.getElementById('tcFichiersFermer225').click(); await attendre(100);
    R.ferme = !ov();
    tcOuvrirFichiers225(); await attendre(200);
    R.calmesApres = (await fichier('PROACTIVE_PREFERENCES.md')).contenu;
    R.modele = modele;
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function lancer(largeur) {
  const compte = JSON.stringify({ firstname: 'Lucie', lastname: 'Essai', email: 'lucie.fichiers225@exemple-timecool.fr', city: 'Lyon', zip: '69001', reference: 'REFLUCIE' });
  const tete = '<script>(function () { window.__erreurs = [];'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); } catch (e) {}'
    + ' })();</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-fichiers225-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=' + largeur + ',900', '--virtual-time-budget=900000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/') + '?installer=0'];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

// L'ordre de Muse : dossiers, dossiers techniques gardés, fichiers (agendas, .bun, .cache, .local, .pki, .ssh et verrous écartés).
const RACINE = ['agents', 'assets', 'channels', 'config', 'data', 'docs', 'dreams', 'hooks', 'memory', 'subscriptions', 'user', 'workspace',
  '.hatch-db-change-signals', '.stagged-uploads', 'AGENTS.md', 'HEARTBEAT.md', 'IDENTITY.md', 'MEMORY.md', 'PROACTIVE_PREFERENCES.md', 'SOUL.md', 'TOOLS.md', 'USER.md'];
const NOMS = ['Mes assistants', 'L’apparence de Charly', 'Où Charly me parle', 'Réglages', 'Mes données', 'Aide de Charly', 'Ce que Charly a appris cette nuit',
  'Quand ceci arrive, Charly fait cela', 'Mes notes du jour', 'Les sujets que je suis', 'Moi', 'Ce que Charly prépare', 'Signaux de synchronisation', 'Fichiers en cours d’envoi',
  'Règles de travail de Charly', 'Ce que Charly surveille pour moi', 'Qui est Charly', 'Ce que Charly a retenu', 'Quand Charly me parle', 'Comment Charly se comporte',
  'Ce que Charly a le droit de faire', 'Ce que Charly sait de moi'];
const CONFIG = ['feed-cold-start-subjects.json', 'filesystem_watch_hashes.initialized', 'filesystem_watch_hashes.json', 'home.yaml', 'ideas-research-capabilities.json',
  'onboarding-starter-cards.json', 'skills.yaml', 'workspace-state.json'].map((x) => 'config/' + x);
const REF = ['aod', 'hatch_green', 'hatch_rgba', 'on_request', 'advanced-avatar-motion-specs.json', 'avatar-states.json', 'call-portrait-defaults.json', 'call-portrait-specs.json',
  'coop-avatar-image-variants.json', 'coop-avatar-states.json', 'custom-wakeword-avatar-states.json', 'mango-loop-status-briefs.json', 'on-request-images.json', 'status-video-specs.json']
  .map((x) => 'assets/avatar/reference/' + x);

titre('Dans Chrome : Paramètres, « Mon Charly », « Fichiers de Charly »');
const T = lancer(390);
if (T.erreur || T.exception || !T.arbre) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 900));
else {
  verifie('Paramètres : « 🤖 Mon Charly », entre « Messages d’annulation & retards » et « Message d’absence » (le haut validé ne bouge pas), une seule ligne « 📁 Fichiers de Charly »',
    T.parametres.place && T.parametres.lignes === 1 && T.parametres.bloc === '🤖 Mon Charly 📁 Fichiers de Charly Ses dossiers et ses fichiers, en lecture. Ouvrir ›', j(T.parametres));
  verifie('la fenêtre redit « 📁 Fichiers de Charly » et dit quoi faire ; un seul bouton « Fermer » ; le haut en vue',
    T.arbre.titre === '📁 Fichiers de Charly' && /Touche un dossier pour l’ouvrir, un fichier pour le lire\./.test(T.arbre.intro) && j(T.arbre.boutons) === j(['Fermer']) && T.arbre.haut === 0, j(T.arbre));
  verifie('la racine : les 22 éléments de Muse, dans son ordre (dossiers, dossiers techniques, fichiers)', j(T.arbre.rangs.map((x) => x.c)) === j(RACINE), j(T.arbre.rangs.map((x) => x.c)));
  verifie('à l’écran, seulement les noms en français', T.arbre.rangs.every((x, i) => x.t.indexOf(NOMS[i]) === 0) && !T.arbre.rangs.some((x) => /\.md|\.json|agents|assets/.test(x.t)), j(T.arbre.rangs.map((x) => x.t)));
  const r = (c) => (T.ouvert.filter((x) => x.c === c)[0] || {}).t || '';
  verifie('chaque dossier dit son nombre d’éléments : « 0 élément », « 1 élément », « 4 éléments »',
    /^Mes assistants 0 élément ›$/.test(r('agents')) && /4 éléments ›|4 éléments ▾/.test(r('assets')) && /La synthèse 1 élément/.test(r('dreams/alignment/derived')) && /Réglages 8 éléments/.test(r('config')), j([r('agents'), r('assets'), r('dreams/alignment/derived'), r('config')]));
  const c = T.ouvert.map((x) => x.c);
  const sous = (p) => c.filter((x) => x.indexOf(p + '/') === 0 && x.slice(p.length + 1).indexOf('/') < 0);
  verifie('« L’apparence de Charly » : artifacts, avatar, ideas, onboarding_tour ; avatar : default_dances, looks, reference',
    j(sous('assets')) === j(['assets/artifacts', 'assets/avatar', 'assets/ideas', 'assets/onboarding_tour']) && j(sous('assets/avatar')) === j(['assets/avatar/default_dances', 'assets/avatar/looks', 'assets/avatar/reference']), j(c));
  verifie('« Réglages et animations du visage » : 4 dossiers puis 10 réglages, sans aucune vidéo ni image de Muse', j(sous('assets/avatar/reference')) === j(REF) && !c.some((x) => /\.(mp4|webm|webp)$/.test(x)), j(sous('assets/avatar/reference')));
  verifie('« Réglages » : les 8 fichiers de config de Muse, dans l’ordre (le verrou écarté)', j(sous('config')) === j(CONFIG), j(sous('config')));
  verifie('« Ce que Charly a appris cette nuit » : alignment, derived (ALIGNMENT_SYNTHESIS.md), topics', j(sous('dreams/alignment')) === j(['dreams/alignment/derived', 'dreams/alignment/topics']) && j(sous('dreams/alignment/derived')) === j(['dreams/alignment/derived/ALIGNMENT_SYNTHESIS.md']), j(c));
  verifie('un dossier se referme', j(T.referme) === j(['dreams']), j(T.referme));
  const P = T.f['PROACTIVE_PREFERENCES.md'];
  verifie('« Quand Charly me parle » : la note en tête (à quoi il sert, mis à jour, où le modifier)',
    P.titre === '📄 Quand Charly me parle' && j(P.note) === j(['À quoi sert ce fichier : les heures où Charly ne t’envoie aucune notification.', 'Mis à jour : dès que tu changes tes heures calmes.', 'Tu peux le modifier dans « Paramètres », puis « Heures calmes ».']), j(P));
  verifie('… et les vraies heures calmes du compte (22h à 7h15), les deux listes vides', T.attenduCalmes === 'de 22h à 7h15' && j(P.contenu) === j(['Heures calmes : de 22h à 7h15', 'Parle-moi de : rien pour l’instant', 'Ne me parle jamais de : rien pour l’instant']), j(P.contenu));
  verifie('un fichier ouvert : le haut en vue, un seul bouton « ‹ Retour aux dossiers », ni crayon ni effacer', P.haut === 0 && j(P.boutons) === j(['‹ Retour aux dossiers']), j(P.boutons));
  const O = T.f['TOOLS.md'];
  verifie('« Ce que Charly a le droit de faire » : le vrai niveau (Profil 2) et son texte', O.contenu[0] === 'Niveau choisi : Profil 2' && O.contenu[1] === T.profil2 && /Ma confiance en Charly/.test(O.note[2]), j(O));
  const U = T.f['USER.md'];
  verifie('« Ce que Charly sait de moi » : prénom, ville, langue, fuseau du compte ; les données de la personne jamais traduites',
    j(U.contenu) === j(['Prénom : Lucie', 'Ville : 69001 Lyon', 'Langue : Français', 'Fuseau horaire : ' + T.fuseau]) && j(U.perso) === j(['Lucie', '69001 Lyon', 'Français', T.fuseau]) && /« Mon profil »/.test(U.note[2]), j(U));
  const I = T.f['IDENTITY.md'];
  verifie('« Qui est Charly » : Charly, et sa langue', j(I.contenu) === j(['Nom : Charly', 'Langue : Français']) && /Langue de l’application/.test(I.note[2]), j(I));
  const A = T.f['AGENTS.md'];
  verifie('« Règles de travail de Charly » : quatre règles, en lecture (« tu ne peux pas le modifier »)', A.contenu.length === 4 && /^1\. Charly suit le niveau choisi/.test(A.contenu[0]) && A.note[2] === 'Ce fichier sert à TimeCool, tu ne peux pas le modifier.', j(A));
  const H = T.f['HEARTBEAT.md'];
  verifie('un fichier encore vide le dit, sans promettre de bouton', j(H.contenu) === j(['Ce fichier est vide.']) && H.note[2] === 'Il est vide pour l’instant. Tu pourras le modifier ou l’effacer quand Charly s’en servira.', j(H));
  verifie('« Mes services branchés » : vide, aucun service branché', j(T.f['config/skills.yaml'].contenu) === j(['Ce fichier est vide.']) && /Aucun n’est branché/.test(T.f['config/skills.yaml'].note[0]), j(T.f['config/skills.yaml']));
  verifie('taille et date pour un fichier rempli, « Vide » sinon', /^Quand Charly me parle \d+ octets · à jour le \d\d\/\d\d\/\d{4}$/.test(T.taille[1] || T.taille[0]) && T.taille.some((x) => x === 'Ce que Charly surveille pour moi Vide'), j(T.taille));
  verifie('le retour garde les dossiers ouverts', T.apresRetour > 20, T.apresRetour);
  verifie('rien n’est écrit dans l’appareil pendant la visite', T.ecrit === false);
  verifie('miroir, jamais copie : heures calmes retirées ailleurs, le fichier dit « aucune » ; « Fermer » ferme', T.ferme && T.calmesApres[0] === 'Heures calmes : aucune', j(T.calmesApres));
  verifie('rien ne part à l’IA', T.modele === 0, T.modele);
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
