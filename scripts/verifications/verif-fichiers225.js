// Missions 225 et 226 (Charles, 27/12) : « Fichiers de Charly », la même arborescence que Muse, en lecture seule.
// Paramètres, « Mon Charly », « Fichiers de Charly ». Mission 226 : l'arbre de Muse montré en entier par Charles (dossiers,
// dossiers techniques gardés, fichiers, dans son ordre, noms en français, vides compris), un encadré en haut de chaque
// élément, « Le carnet de Charly » et « Mes appareils et mes branchements » vides, « Les règles de Charly » (les règles de sa
// consigne et le niveau de confiance) ouvertes par un seul lien en haut, « Ce que Charly sait de moi » avec deux lignes vides,
// « Ce que Charly a retenu » en trois parties vides, les heures calmes en miroir avec leur écran. Rien n'est écrit, rien ne
// part à l'IA, aucune image de Muse. Le vrai parcours dans Chrome, sans réseau. Noms inventés seulement.
// Usage : node verif-fichiers225.js <index.html>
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
verifie('rien n’est écrit : ni localStorage, ni synchronisation, ni serveur', bloc && !/localStorage\.(setItem|removeItem)|tcSyncBientot|tcSyncPoser|tcAppel|fetch\(|elementsPoser/.test(bloc));
verifie('rien ne part à l’IA : ni relais, ni message à Charly', bloc && !/tcRelais|charlySendMessage|charlyIA/.test(bloc));
verifie('ni crayon ni effacer, aucune image', bloc && !/✏️|🗑|Effacer<|Modifier<|<img|\.webp|\.mp4|\.png/.test(bloc));
const hors = page.slice(0, d) + page.slice(f);
verifie('le reste de la page ne lit pas ces fichiers (Charly répond comme avant) : seul Paramètres appelle le bloc',
  (hors.match(/[A-Za-z]+22[56]\b/g) || []).every((x) => x === 'tcBlocMonCharly225') && (hors.match(/tcBlocMonCharly225/g) || []).length === 2, j(hors.match(/[A-Za-z]+22[56]\b/g)));
// Les règles montrées sont celles de la consigne de Charly (TC_DEFAULT_SYSTEM_PROMPT), sans en ajouter.
const cs = (page.match(/const TC_DEFAULT_SYSTEM_PROMPT = `[\s\S]*?`;/) || [''])[0];
verifie('les règles montrées viennent de la consigne de Charly',
  /Tu tutoies toujours/.test(cs) && /MAXIMUM 3 lignes/.test(cs) && /UNE seule question à la fois/.test(cs) && /CONSULTE L'AGENDA AVANT DE QUESTIONNER/.test(cs)
  && /Tu exécutes UNIQUEMENT si la demande est claire/.test(cs) && /NE DEVINES jamais/.test(cs) && /juridique, médical, financier/.test(cs) && /langue choisie par l'utilisateur/.test(cs)
  && /Tu ne supprimes JAMAIS un rendez-vous de l'agenda : c'est l'application qui le fait, après confirmation/.test(cs) && /Ne promets jamais ce que l'application ne fait pas/.test(cs)
  && /jamais aucun détail sur la configuration de ce contact/.test(cs));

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
    localStorage.setItem('tc_sync_version', JSON.stringify({ compte: tcSyncCompte(), version: 42 }));
    localStorage.setItem('tc_sync_empreintes', JSON.stringify({ rdv: { a: 'x', b: 'y' }, contacts: { c: 'z' } }));
    const photo = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return JSON.stringify(o); };
    navigate('settings'); await attendre(400);
    const mc = document.getElementById('tcMonCharly225');
    R.parametres = { bloc: net(mc), lignes: document.querySelectorAll('#settingsContent [onclick*="tcOuvrirFichiers225"]').length };
    const avant = photo();
    document.getElementById('tcFichiersLigne225').click(); await attendre(300);
    const ov = () => document.getElementById('tcFichiers225');
    const rangs = () => Array.from(ov().querySelectorAll('.tc-fichier225')).map((x) => ({ c: x.getAttribute('data-chemin'), t: net(x).replace(/^\S+ /, ''), bouton: x.getAttribute('role') === 'button' && !!x.onclick }));   // sans l’icône de tête
    const lien = document.getElementById('tcReglesLien226');
    R.arbre = { titre: net(ov().querySelector('.msg-sheet-h')), intro: net(ov().querySelector('.msg-sheet-h').nextElementSibling), lien: net(lien), lienApresIntro: !!(lien && lien.previousElementSibling === ov().querySelector('.msg-sheet-h').nextElementSibling),
      rangs: rangs(), boutons: Array.from(ov().querySelectorAll('button')).map(net), haut: ov().querySelector('.msg-sheet').scrollTop };
    const toucher = async (c) => { const x = Array.from(ov().querySelectorAll('.tc-fichier225')).filter((y) => y.getAttribute('data-chemin') === c)[0]; if (!x) return false; x.click(); await attendre(200); return true; };
    const encadre = (c) => net(Array.from(ov().querySelectorAll('.tc-dossier-encadre226')).filter((y) => y.getAttribute('data-dossier') === c)[0]);
    for (const c of ['agents', 'assets', 'channels', 'config', 'data', 'docs', 'dreams', 'dreams/alignment', 'hooks', 'memory', 'subscriptions', 'user', 'workspace', '.hatch-db-change-signals', '.stagged-uploads']) await toucher(c);
    R.ouvert = rangs();
    R.encadres = {};
    ['agents', 'assets', 'channels', 'config', 'data', 'docs', 'dreams', 'hooks', 'memory', 'subscriptions', 'user', 'workspace', '.hatch-db-change-signals', '.stagged-uploads'].forEach((c) => { R.encadres[c] = encadre(c); });
    // Le dossier « Les règles de Charly » de l'arbre n'est pas un bouton : toucher ne change rien.
    const seul = Array.from(ov().querySelectorAll('.tc-fichier225')).filter((y) => y.getAttribute('data-chemin') === 'workspace/system')[0];
    if (seul) { seul.click(); await attendre(150); }
    R.seulReste = !!document.getElementById('tcFichiersArbre225');
    R.nbRegles = Array.from(ov().querySelectorAll('[onclick*="workspace/system"]')).length;
    await toucher('dreams'); R.referme = rangs().filter((x) => /^dreams/.test(x.c)).map((x) => x.c);
    const fichier = async (c, parLien) => {
      if (parLien) { document.getElementById('tcReglesLien226').click(); await attendre(200); } else { await toucher(c); await attendre(100); }
      const o = ov();
      return { titre: net(o.querySelector('#tcFichierTitre225')), note: net(o.querySelector('#tcFichierNote225')), contenu: Array.from(o.querySelectorAll('#tcFichierContenu225 > div')).map(net),
        perso: Array.from(o.querySelectorAll('#tcFichierContenu225 [data-notranslate]')).map(net), boutons: Array.from(o.querySelectorAll('button')).map(net), haut: o.querySelector('.msg-sheet').scrollTop,
        noteEnTete: !!(o.querySelector('#tcFichierTitre225') && o.querySelector('#tcFichierTitre225').nextElementSibling === o.querySelector('#tcFichierNote225')) };
    };
    const retour = async () => { document.getElementById('tcFichierRetour225').click(); await attendre(200); };
    R.f = {};
    for (const c of ['AGENTS.md', 'HEARTBEAT.md', 'IDENTITY.md', 'MEMORY.md', 'PROACTIVE_PREFERENCES.md', 'SOUL.md', 'TOOLS.md', 'USER.md', 'config/feed-cold-start-subjects.json', 'config/filesystem_watch_hashes.initialized', 'config/filesystem_watch_hashes.json', 'config/onboarding-starter-cards.json', 'config/skills.yaml']) { R.f[c] = await fichier(c); await retour(); }
    R.regles = await fichier('workspace/system', true);
    R.profil2 = TC_CONFIANCE_PROFILS[1].texte;
    R.fuseau = Intl.DateTimeFormat().resolvedOptions().timeZone;
    R.nbAide = TC_AIDE.length;
    R.ecrit = photo() !== avant;
    // « Changer mon niveau de confiance » : la fenêtre se ferme, le bloc « Ma confiance en Charly » est en haut.
    document.getElementById('tcFichierSuite226').click(); await attendre(300);
    const cb = document.getElementById('tcConfianceBloc');
    R.versConfiance = { ferme: !ov(), haut: cb ? Math.round(cb.getBoundingClientRect().top) : null };
    // « Changer mes heures calmes » : l'écran des heures calmes (mission 217).
    tcOuvrirFichiers225(); await attendre(200);
    await fichier('PROACTIVE_PREFERENCES.md');
    document.getElementById('tcFichierSuite226').click(); await attendre(300);
    const fc = document.getElementById('tcCalmesFenetre217');
    R.versCalmes = { ferme: !ov(), calmes: fc ? net(fc.querySelector('.msg-sheet-h')) : null };
    if (fc) fc.remove();
    // Miroir, jamais copie : heures calmes retirées ailleurs, le fichier dit « aucune » ; « Fermer » ferme.
    tcDefinirCalmes217(null);
    tcOuvrirFichiers225(); await attendre(200);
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

// L'ordre de Muse : dossiers, dossiers techniques gardés, fichiers (agendas et éléments purement techniques écartés).
const RACINE = ['agents', 'assets', 'channels', 'config', 'data', 'docs', 'dreams', 'hooks', 'memory', 'subscriptions', 'user', 'workspace',
  '.hatch-db-change-signals', '.stagged-uploads', 'AGENTS.md', 'HEARTBEAT.md', 'IDENTITY.md', 'MEMORY.md', 'PROACTIVE_PREFERENCES.md', 'SOUL.md', 'TOOLS.md', 'USER.md'];
const NOMS = ['Mes assistants', 'L’apparence de Charly', 'Où Charly me parle', 'Réglages', 'Mes données', 'Aide de Charly', 'Ce que Charly a appris cette nuit',
  'Quand ceci arrive, Charly fait cela', 'Mes notes du jour', 'Ce que Charly écoute', 'Ma voix', 'Ce que Charly prépare', 'Signaux de synchronisation', 'Fichiers en cours d’envoi',
  'Le carnet de Charly', 'Ce que Charly surveille pour moi', 'Qui est Charly', 'Ce que Charly a retenu', 'Quand Charly me parle', 'Comment Charly se comporte',
  'Mes appareils et mes branchements', 'Ce que Charly sait de moi'];
const CONFIG = ['feed-cold-start-subjects.json', 'filesystem_watch_hashes.initialized', 'filesystem_watch_hashes.json', 'home.yaml', 'ideas-research-capabilities.json',
  'onboarding-starter-cards.json', 'skills.yaml', 'workspace-state.json'].map((x) => 'config/' + x);
const WORKSPACE = ['cron.d', 'goals', 'onboarding_tour', 'self_improvement', 'spaces', 'system', 'user'].map((x) => 'workspace/' + x);
const NOMS_WS = ['Les tâches à heure fixe', 'Mes objectifs', 'Ma visite de départ', 'Comment Charly s’améliore', 'Mes espaces', 'Les règles de Charly', 'Mes fichiers envoyés'];
const ENCADRES = {
  agents: 'Ici, tu verras les assistants qui aident Charly, chacun pour un sujet. Il n’y en a pas encore.',
  assets: 'Ici, on range le visage de Charly et ses petites images.',
  channels: 'Ici, tu verras où Charly peut te parler. Pour l’instant, c’est dans l’appli.',
  config: 'Ici, on range les réglages qui font marcher Charly pour toi.',
  data: 'Ici, tu verras tes rendez-vous, tes contacts et tes tâches, rangés pour Charly.',
  dreams: 'Ici, Charly écrira ce qu’il a compris en relisant vos échanges. Pour l’instant, il n’écrit rien.',
  hooks: 'Ici, tu pourras dire à Charly quoi faire quand quelque chose arrive. Par exemple : si un rendez-vous est annulé, propose-moi un autre jour.',
  memory: 'Ici, Charly notera ce qui s’est passé chaque jour. Pour l’instant, il ne note rien.',
  subscriptions: 'Ici, tu vois ce que Charly regarde tout seul pour te prévenir à temps.',
  user: 'Ici, tu choisiras la voix de Charly. Pour l’instant, il n’y a pas de choix.',
  workspace: 'Ici, tu verras ce que Charly prépare pour toi avant de te demander ton accord.',
  '.stagged-uploads': 'Ici passent tes documents pendant qu’ils partent vers TimeCool. Il sert à TimeCool, tu ne peux pas le modifier.'
};
const REGLAGE = 'Ce fichier sert à TimeCool pour faire marcher Charly. Tu ne peux pas le modifier ici.';

titre('Dans Chrome : Paramètres, « Mon Charly », « Fichiers de Charly »');
const T = lancer(390);
if (T.erreur || T.exception || !T.arbre) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 900));
else {
  verifie('Paramètres : « 🤖 Mon Charly », une seule ligne « 📁 Fichiers de Charly »',
    T.parametres.lignes === 1 && T.parametres.bloc === '🤖 Mon Charly 📁 Fichiers de Charly Ses dossiers et ses fichiers, en lecture. Ouvrir ›', j(T.parametres));
  verifie('la fenêtre redit « 📁 Fichiers de Charly » et dit quoi faire ; un seul bouton « Fermer » ; le haut en vue',
    T.arbre.titre === '📁 Fichiers de Charly' && /Touche un dossier pour l’ouvrir, un fichier pour le lire\./.test(T.arbre.intro) && j(T.arbre.boutons) === j(['Fermer']) && T.arbre.haut === 0, j(T.arbre));
  verifie('en haut, sous la phrase : le lien « 📜 Les règles de Charly »', T.arbre.lienApresIntro && T.arbre.lien === '📜 Les règles de Charly Ce qu’il suit toujours, et ce que tu lui permets. ›', j(T.arbre.lien));
  verifie('la racine : les 22 éléments de Muse, dans son ordre (dossiers, dossiers techniques, fichiers)', j(T.arbre.rangs.map((x) => x.c)) === j(RACINE), j(T.arbre.rangs.map((x) => x.c)));
  verifie('à l’écran, seulement les noms en français', T.arbre.rangs.every((x, i) => x.t.indexOf(NOMS[i]) === 0) && !T.arbre.rangs.some((x) => /\.md|\.json|agents|assets/.test(x.t)), j(T.arbre.rangs.map((x) => x.t)));
  const r = (c) => (T.ouvert.filter((x) => x.c === c)[0] || {}).t || '';
  const c = T.ouvert.map((x) => x.c);
  const sous = (p) => c.filter((x) => x.indexOf(p + '/') === 0 && x.slice(p.length + 1).indexOf('/') < 0);
  verifie('chaque dossier dit son nombre d’éléments : « 0 élément », « 4 éléments », « 7 éléments »',
    /^Mes assistants 0 élément ▾$/.test(r('agents')) && /4 éléments ▾/.test(r('assets')) && /Réglages 8 éléments/.test(r('config')) && /Ce que Charly prépare 7 éléments/.test(r('workspace')) && /Ce que Charly a appris cette nuit 1 élément/.test(r('dreams')), j([r('agents'), r('assets'), r('config'), r('workspace'), r('dreams')]));
  verifie('« L’apparence de Charly » : 4 sous-dossiers vides (Mes créations, Le visage de Charly, Les icônes, La visite de départ)',
    j(sous('assets')) === j(['assets/artifacts', 'assets/avatar', 'assets/ideas', 'assets/onboarding_tour']) && j(sous('assets').map(r)) === j(['Mes créations 0 élément ›', 'Le visage de Charly 0 élément ›', 'Les icônes 0 élément ›', 'La visite de départ 0 élément ›']), j(sous('assets').map(r)));
  verifie('« Réglages » : les 8 fichiers de config de Muse, dans l’ordre', j(sous('config')) === j(CONFIG), j(sous('config')));
  verifie('« Ce que Charly a appris cette nuit » : « Ce que Charly a compris de moi », avec « La synthèse » et « Par sujet », vides',
    j(sous('dreams')) === j(['dreams/alignment']) && j(sous('dreams/alignment').map(r)) === j(['La synthèse 0 élément ›', 'Par sujet 0 élément ›']), j(sous('dreams/alignment').map(r)));
  verifie('« Ce que Charly prépare » : 7 sous-dossiers, dans l’ordre de Muse', j(sous('workspace')) === j(WORKSPACE) && sous('workspace').every((x, i) => r(x).indexOf(NOMS_WS[i]) === 0), j(sous('workspace').map(r)));
  const seul = T.ouvert.filter((x) => x.c === 'workspace/system')[0] || {};
  verifie('règle d’or 3 : dans l’arbre, « Les règles de Charly » se montre sans être un bouton ; le seul accès est le lien du haut',
    seul.bouton === false && seul.t === 'Les règles de Charly Ouvre-la avec « Les règles de Charly », en haut.' && T.seulReste && T.nbRegles === 1, j([seul, T.seulReste, T.nbRegles]));
  verifie('un encadré en haut de chaque dossier ouvert, le texte du cahier', Object.keys(ENCADRES).every((k) => T.encadres[k] === ENCADRES[k]), j(T.encadres));
  verifie('« Aide de Charly » : son encadré et le nombre de questions de l’aide (le même pour chaque personne)',
    T.encadres.docs === 'C’est le mode d’emploi de Charly. C’est le même pour chaque personne. ' + T.nbAide + ' questions, avec leurs réponses.' && T.nbAide > 20, j(T.encadres.docs));
  verifie('« Signaux de synchronisation » : la version de synchronisation de l’appareil (42)',
    T.encadres['.hatch-db-change-signals'] === 'Ce fichier aide ton téléphone et ton ordinateur à rester pareils. Il sert à TimeCool, tu ne peux pas le modifier. Version de synchronisation : 42', j(T.encadres['.hatch-db-change-signals']));
  verifie('« Ce que Charly écoute » : vide (le serveur n’est pas interrogé)', r('subscriptions') === 'Ce que Charly écoute 0 élément ▾', r('subscriptions'));
  verifie('un dossier se referme', j(T.referme) === j(['dreams']), j(T.referme));
  const F = T.f;
  const vide = (x) => j(x.contenu) === j(['Ce fichier est vide.']);
  verifie('chaque fichier : l’encadré juste sous son titre, le haut en vue, « ‹ Retour aux dossiers »',
    Object.keys(F).every((k) => F[k].noteEnTete && F[k].note && F[k].haut === 0 && F[k].boutons[F[k].boutons.length - 1] === '‹ Retour aux dossiers'), j(Object.keys(F).map((k) => [k, F[k].noteEnTete, F[k].haut, F[k].boutons])));
  verifie('« Le carnet de Charly » : vide, son encadré', F['AGENTS.md'].titre === '📄 Le carnet de Charly' && vide(F['AGENTS.md']) && F['AGENTS.md'].note === 'C’est le carnet où Charly notera ce qu’il apprend pour mieux travailler, comme les pièges à éviter. Ce n’est pas sur toi : c’est sur sa façon de faire.', j(F['AGENTS.md']));
  verifie('« Mes appareils et mes branchements » : vide, son encadré', F['TOOLS.md'].titre === '📄 Mes appareils et mes branchements' && vide(F['TOOLS.md']) && /« Mon compte Google est celui du travail »\.$/.test(F['TOOLS.md'].note), j(F['TOOLS.md']));
  verifie('« Ce que Charly surveille pour moi » et « Comment Charly se comporte » : vides', vide(F['HEARTBEAT.md']) && vide(F['SOUL.md']) && /il ne surveille rien\.$/.test(F['HEARTBEAT.md'].note) && /ce qu’il ne fait jamais\.$/.test(F['SOUL.md'].note));
  verifie('« Qui est Charly » : Charly, et sa langue', j(F['IDENTITY.md'].contenu) === j(['Nom : Charly', 'Langue : Français']) && /carte d’identité de Charly/.test(F['IDENTITY.md'].note), j(F['IDENTITY.md']));
  verifie('« Ce que Charly a retenu » : Faits, Préférences, Engagements, chacun « Rien n’est encore gardé. »',
    j(F['MEMORY.md'].contenu) === j(['Faits', 'Rien n’est encore gardé.', 'Préférences', 'Rien n’est encore gardé.', 'Engagements', 'Rien n’est encore gardé.']), j(F['MEMORY.md'].contenu));
  const P = F['PROACTIVE_PREFERENCES.md'];
  verifie('« Quand Charly me parle » : les vraies heures calmes du compte (22h à 7h15), son encadré, « 🌙 Changer mes heures calmes »',
    j(P.contenu) === j(['Heures calmes : de 22h à 7h15']) && P.note === 'Ce sont les heures où Charly peut t’écrire tout seul. Tu les changes dans le réglage des heures calmes.' && j(P.boutons) === j(['🌙 Changer mes heures calmes', '‹ Retour aux dossiers']), j(P));
  const U = F['USER.md'];
  verifie('« Ce que Charly sait de moi » : prénom, « Comment t’appeler » vide, ville, langue, fuseau, « Contexte » vide ; ses données jamais traduites',
    j(U.contenu) === j(['Prénom : Lucie', 'Comment t’appeler : pas encore indiqué', 'Ville : 69001 Lyon', 'Langue : Français', 'Fuseau horaire : ' + T.fuseau, 'Contexte : pas encore indiqué'])
    && j(U.perso) === j(['Lucie', '69001 Lyon', 'Français', T.fuseau]) && /Tu le changes dans ton compte\.$/.test(U.note), j(U));
  verifie('« Réglages » : chaque fichier a l’encadré commun', ['config/feed-cold-start-subjects.json', 'config/filesystem_watch_hashes.initialized', 'config/filesystem_watch_hashes.json', 'config/onboarding-starter-cards.json', 'config/skills.yaml'].every((k) => F[k].note === REGLAGE));
  verifie('« Synchronisation prête » : « Prête » ; « Empreintes » : 3 objets suivis ; « Mes premiers pas » : « Fait » ; « Sujets proposés » et « Mes services branchés » : vides',
    j(F['config/filesystem_watch_hashes.initialized'].contenu) === j(['Prête']) && j(F['config/filesystem_watch_hashes.json'].contenu) === j(['Objets suivis : 3'])
    && j(F['config/onboarding-starter-cards.json'].contenu) === j(['Premiers pas : Fait']) && vide(F['config/feed-cold-start-subjects.json']) && vide(F['config/skills.yaml']),
    j([F['config/filesystem_watch_hashes.initialized'].contenu, F['config/filesystem_watch_hashes.json'].contenu, F['config/onboarding-starter-cards.json'].contenu]));
  const G = T.regles;
  verifie('« 📜 Les règles de Charly » : son encadré, les 9 règles de sa consigne, puis le vrai niveau (Profil 2) et son texte',
    G.titre === '📜 Les règles de Charly' && G.note === 'Ce sont les règles que Charly suit toujours, et ce que tu lui permets de faire.' && G.contenu[0] === 'Ce que Charly suit toujours'
    && G.contenu.slice(1, 10).every((x, i) => x.indexOf((i + 1) + '. Charly ') === 0) && j(G.contenu.slice(10)) === j(['Ce que tu lui permets', 'Niveau choisi : Profil 2', T.profil2]), j(G));
  verifie('… deux boutons, deux actions : « Changer mon niveau de confiance », « ‹ Retour aux dossiers »', j(G.boutons) === j(['Changer mon niveau de confiance', '‹ Retour aux dossiers']), j(G.boutons));
  verifie('« Changer mon niveau de confiance » : la fenêtre se ferme, « Ma confiance en Charly » est en haut de l’écran, sous l’en-tête', T.versConfiance.ferme && T.versConfiance.haut !== null && T.versConfiance.haut >= 0 && T.versConfiance.haut < 200, j(T.versConfiance));
  verifie('« Changer mes heures calmes » : la fenêtre se ferme, l’écran « 🌙 Heures calmes » s’ouvre', T.versCalmes.ferme && T.versCalmes.calmes === '🌙 Heures calmes', j(T.versCalmes));
  verifie('rien n’est écrit dans l’appareil pendant la visite', T.ecrit === false);
  verifie('miroir, jamais copie : heures calmes retirées ailleurs, le fichier dit « aucune » ; « Fermer » ferme', T.ferme && T.calmesApres[0] === 'Heures calmes : aucune', j(T.calmesApres));
  verifie('rien ne part à l’IA', T.modele === 0, T.modele);
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
