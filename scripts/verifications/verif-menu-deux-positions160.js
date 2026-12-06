// Mission 160 (Charles, 06/12) : le menu de gauche en deux positions sur PC et tablette, sur le modèle de YouTube Studio.
// À partir de 768 px : fermé, une colonne de 60 px avec les seules icônes des pages (le nom en bulle au survol) ; développé,
// le menu d'avant posé à gauche (280 px). Les trois traits passent de l'un à l'autre ; le choix est gardé sur l'appareil.
// Sous 768 px (téléphone) : le menu d'avant, qui glisse par-dessus la page. Ordre, noms et icônes des entrées : inchangés.
// Toutes les pages restent lisibles : rien sous le menu, aucun défilement de côté. Le vrai parcours dans Chrome, sans réseau,
// compte d'essai, à 500 (la plus petite fenêtre de Chrome sans tête), 700, 768 et 1280 px.
// Usage : node verif-menu-deux-positions160.js <index.html>
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
function verifie(l, c, d) { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).replace(/\s*\n\s*/g, ' ').slice(0, 700) : '')); }
function titre(t) { console.log(''); console.log('-- ' + t + ' --'); }

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });
if (!exe) {
  console.log('NON JOUÉ : pas de Chrome sur ce poste (sur le serveur : bash scripts/verifications/installer-chrome-serveur.sh, puis TC_CHROME=~/outils-tc/chrome)');
  process.exit(1);
}

// Les entrées du menu, telles qu'avant la mission (ordre, noms, icônes) : la mission ne les touche pas.
const ENTREES_USER = [['calendar', '🗓️', 'Mon agenda'], ['importagenda', '📥', 'Importer mon ancien agenda'], ['google', '📅', 'Synchroniser avec mon ancien agenda'],
  ['assistant', '⚡', 'Charly IA'], ['assistantpro', '⚡', 'Charly Pro IA'], ['configpro', '🩺', 'Configuration professionnelle'], ['contacts', '👥', 'Mes contacts'],
  ['pros', '🌐', 'Mes professionnels'], ['messages', '💬', 'Ma messagerie sécurisée'], ['profile', '👤', 'Mon profil'], ['dispo', '📅', 'Mes disponibilités'],
  ['demarches', '📋', 'Journal d’activité'], ['dashboard', '📊', 'Analyse de mon temps'], ['documents', '📎', 'Mes documents'], ['settings', '⚙️', 'Paramètres'],
  ['birthdays', '🎂', 'Anniversaires'], ['holidays', '🇫🇷', 'Jours fériés'], ['help', '❓', 'Aide et commentaires']];
const PAGES = ['calendar', 'assistant', 'contacts', 'pros', 'messages', 'profile', 'dispo', 'demarches', 'dashboard', 'documents', 'settings', 'birthdays', 'holidays', 'help', 'google', 'importagenda', 'calendars'];

/** Dans la page. */
async function dansLaPage(PAGES) {
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const fin = (res) => { const pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); };
  const R = {};
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach((e) => { e.style.display = 'none'; });
    if (typeof hideAuthFlow === 'function') hideAuthFlow();
    tcCharlyPret = function () { return true; };
    tcRelais = async function () { throw new Error('modele'); };
    navigate('calendar'); await attendre(500);
    const menu = document.getElementById('sideMenu'), voile = document.getElementById('menuOverlay');
    const boite = (el) => { const r = el.getBoundingClientRect(); return { g: Math.round(r.left), d: Math.round(r.right), h: Math.round(r.top), l: Math.round(r.width) }; };
    const vu = (el) => !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
    const etat = () => {
      const items = Array.prototype.slice.call(menu.querySelectorAll('.menu-item'));
      const hors = Array.prototype.slice.call(document.querySelectorAll('#menuItems > :not(.menu-item)'));
      const nom = (i) => i.children[1] ? i.children[1].textContent.trim() : '';
      const nomVu = (i) => !!i.children[1] && i.children[1].getBoundingClientRect().width > 2 && getComputedStyle(i.children[1]).display !== 'none';
      return {
        menu: boite(menu), haut: Math.round(document.querySelector('.header').getBoundingClientRect().bottom),
        voile: getComputedStyle(voile).display !== 'none' && getComputedStyle(voile).opacity !== '0',
        large: document.body.classList.contains('tc-menu-large160'),
        noms: items.map(nom),
        textes: items.map((i) => (i.textContent || '').replace(/\s+/g, ' ').trim()),
        nomsVus: items.filter(nomVu).length,
        iconesVues: items.filter((i) => vu(i.firstElementChild)).length,
        itemsDansMenu: items.every((i) => { const b = i.getBoundingClientRect(); return b.left >= menu.getBoundingClientRect().left - 1 && b.right <= menu.getBoundingClientRect().right + 1; }),
        horsVus: hors.filter(vu).length, hors: hors.length,
        entete: vu(menu.querySelector('.menu-header')),
        logo: vu(menu.querySelector('.menu-logo')), nomUtilisateur: vu(document.getElementById('menuSubtitle')) ? document.getElementById('menuSubtitle').textContent.trim() : '',
        memoire: (function () { try { return localStorage.getItem('tc_menu_developpe160'); } catch (e) { return 'x'; } })()
      };
    };
    // Pour chaque page : son bord gauche par rapport au menu, et ce qui dépasserait à droite (hors rangées faites pour défiler).
    const pages = async () => {
      const out = {};
      for (const pg of PAGES) {
        navigate(pg); await attendre(250);
        const el = document.getElementById('page-' + pg);
        const dehors = [];
        el.querySelectorAll('*').forEach((x) => {
          const b = x.getBoundingClientRect();
          if (!b.width || x.offsetParent === null || b.right <= innerWidth + 1) return;
          for (let a = x.parentElement; a && a !== el; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return; }
          dehors.push((x.id || x.tagName) + ' ' + String(x.textContent || '').trim().slice(0, 30));
        });
        out[pg] = { actif: el.classList.contains('active'), gauche: Math.round(el.getBoundingClientRect().left), droite: Math.round(el.getBoundingClientRect().right),
          dehors: dehors.slice(0, 3), large: document.documentElement.scrollWidth <= document.documentElement.clientWidth };
      }
      navigate('calendar'); await attendre(300);
      return out;
    };
    const survol = () => {
      const it = menu.querySelectorAll('.menu-item')[3];
      if (!it) return null;
      it.querySelector('span').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      const b = document.getElementById('tcBulle160');
      const res = { vue: vu(b), texte: b ? b.textContent : '', gauche: b ? Math.round(b.getBoundingClientRect().left) : 0, nom: it.children[1] ? it.children[1].textContent.trim() : '' };
      document.body.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      res.cachee = !vu(document.getElementById('tcBulle160'));
      return res;
    };
    const colonnes = () => { const b = document.getElementById('weekBody') || document.querySelector('#page-calendar .main'); return b ? { sw: b.scrollWidth, cw: b.clientWidth } : null; };

    R.largeur = innerWidth;
    R.depart = etat();
    R.survol = survol();
    R.pagesDepart = await pages();
    R.colonnesDepart = colonnes();
    // Les trois traits.
    document.querySelector('.menu-btn').click(); await attendre(400);
    R.apres1 = etat();
    R.survolApres1 = survol();
    R.pagesApres1 = await pages();
    R.colonnesApres1 = colonnes();
    // Un agenda secondaire choisi dans le menu ne change pas la position du menu.
    const avantIso = document.body.classList.contains('tc-menu-large160');
    try { if (typeof isolateCalendarView === 'function' && customCalendars && customCalendars[0]) isolateCalendarView(customCalendars[0].id); } catch (e) { R.isoErreur = String(e); }
    await attendre(200);
    R.isolation = { avant: avantIso, apres: document.body.classList.contains('tc-menu-large160'), menu: boite(menu) };
    try { if (typeof tcOuvrirMonAgenda === 'function') tcOuvrirMonAgenda(); } catch (e) {}
    await attendre(200);
    document.querySelector('.menu-btn').click(); await attendre(400);
    R.apres2 = etat();
    // La pastille des messages non lus reste après un changement de page.
    try { messages[mode] = [{ unread: 2 }]; updateBadges(); } catch (e) {}
    navigate('contacts'); await attendre(300);
    const mb = document.getElementById('menuBadge');
    R.pastille = { vue: vu(mb), texte: mb ? mb.textContent : '' };
    try { messages[mode] = []; updateBadges(); } catch (e) {}
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

/** Dans la page, avant la connexion (examen 160) : aucun menu tant qu'un écran d'accueil, d'inscription ou de connexion est ouvert. */
async function dansLaPageAuth(connecte) {
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const fin = (res) => { const pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); };
  const R = {};
  const mesure = () => {
    const menu = document.getElementById('sideMenu'), b = menu.getBoundingClientRect(), cs = getComputedStyle(menu);
    const auPoint = document.elementsFromPoint(30, 300).filter((x) => menu.contains(x)).map((x) => x.id || x.className || x.tagName);
    const ecran = document.querySelector('.auth-page.active');
    return { ecran: ecran ? ecran.id : null, auPoint: auPoint, display: cs.display, droite: Math.round(b.right), largeur: Math.round(b.width), gauche: Math.round(b.left),
      cache: cs.display === 'none' || b.right <= 0 || b.width === 0 };
  };
  try {
    R.largeur = innerWidth;
    if (!connecte) { R.accueil = mesure(); }
    else {
      document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach((e) => { e.style.display = 'none'; });
      if (typeof hideAuthFlow === 'function') hideAuthFlow(); await attendre(400);
      R.connecte = mesure();
      showAuthFlow('auth-signup'); await attendre(400);
      R.inscription = mesure();
      hideAuthFlow(); await attendre(400);
      R.retour = mesure();
    }
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function jouer(largeur, developpe, auth) {
  const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.menu@exemple-timecool.fr', reference: 'REFESSAIMENU160' });
  const tete = '<script>(function () { window.__erreurs = [];'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' try { localStorage.clear();' + (auth === 'sans-compte' ? '' : ' localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");')
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1");'
    + (developpe === null ? '' : ' localStorage.setItem("tc_menu_developpe160", "' + (developpe ? '1' : '0') + '");')
    + ' } catch (e) {}'
    + ' })();</script><style>*, *::before, *::after { transition:none !important; animation-duration:0s !important; }</style>';
  const appel = auth ? '(' + dansLaPageAuth.toString() + ')(' + (auth === 'connecte') + ')' : '(' + dansLaPage.toString() + ')(' + JSON.stringify(PAGES) + ')';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { ' + appel + '; }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-menu-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=' + (largeur + MARGE) + ',900', '--virtual-time-budget=60000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(largeur, JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

const j = JSON.stringify;
// Chrome sans tête retire parfois une marge à la fenêtre : on la mesure une fois, pour jouer les vraies largeurs.
let MARGE = 0;
{ const m = jouer(1000, null); MARGE = m && m.largeur ? 1000 - m.largeur : 0; }
titre('Les entrées du menu ne changent pas (ordre, noms, icônes)');
const bloc = (page.match(/const menuItems = \{\n  user: \[\n([\s\S]*?)\n  \],/) || [])[1] || '';
const lues = Array.from(bloc.matchAll(/\{id:'([a-z]+)', icon:'([^']+)', label:'([^']+)'/g)).map((m) => [m[1], m[2], m[3]]);
verifie('les 18 entrées du mode particulier, dans l’ordre, avec leur icône et leur nom', j(lues) === j(ENTREES_USER), j(lues));

const pagesOk = (P, gaucheMin) => PAGES.filter((pg) => !(P && P[pg] && P[pg].actif && P[pg].gauche >= gaucheMin - 1 && P[pg].dehors.length === 0 && P[pg].large));
for (const largeur of [500, 700]) {
  titre(largeur + ' px (téléphone) : le menu d’avant');
  const T = jouer(largeur, null);
  if (T.erreur || T.exception || !T.depart) { verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 700)); continue; }
  verifie('la page fait bien ' + largeur + ' px de large', T.largeur === largeur, T.largeur);
  verifie('menu caché à gauche, la page prend toute la largeur', T.depart.menu.d <= 0 && T.pagesDepart.calendar.gauche === 0, j([T.depart.menu, T.pagesDepart.calendar]));
  verifie('les trois traits l’ouvrent par-dessus la page, avec le voile, noms en entier', T.apres1.menu.g === 0 && T.apres1.voile && T.apres1.nomsVus === T.apres1.noms.length && T.apres1.horsVus === T.apres1.hors && T.pagesApres1.calendar.gauche === 0, j([T.apres1.menu, T.apres1.voile, T.apres1.nomsVus]));
  verifie('pas de bulle au survol', T.survol && !T.survol.vue, j(T.survol));
  verifie('rien n’est retenu', T.apres1.memoire === null, T.apres1.memoire);
  verifie('le menu garde son logo TIMECOOL et le nom', T.apres1.logo && T.apres1.nomUtilisateur === 'Camille Essai', j([T.apres1.logo, T.apres1.nomUtilisateur]));
}
for (const largeur of [768, 1280]) {
  titre(largeur + ' px : menu fermé (au premier lancement), puis développé, puis fermé');
  const T = jouer(largeur, null);
  if (T.erreur || T.exception || !T.depart) { verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 700)); continue; }
  verifie('la page fait bien ' + largeur + ' px de large', T.largeur === largeur, T.largeur);
  const D = T.depart, A = T.apres1, B = T.apres2;
  verifie('fermé au départ : une colonne de 60 px à gauche, sous l’en-tête, sans voile', D.menu.g === 0 && D.menu.l === 60 && Math.abs(D.menu.h - D.haut) <= 1 && !D.voile && !D.large, j(D));
  verifie('la colonne montre les icônes des pages, sans leurs noms', D.noms.length >= 10 && D.iconesVues === D.noms.length && D.nomsVus === 0 && D.itemsDansMenu, j([D.noms.length, D.iconesVues, D.nomsVus, D.itemsDansMenu]));
  verifie('les entrées sont celles d’avant, dans le même ordre', D.noms.every((n) => ENTREES_USER.some((e) => e[2] === n)) && j(D.noms) === j(ENTREES_USER.map((e) => e[2]).filter((n) => D.noms.indexOf(n) > -1)), j(D.noms));
  verifie('le reste du menu (en-tête, agendas, se déconnecter, créer un agenda) n’est pas dans la colonne', D.horsVus === 0 && D.hors >= 1 && !D.entete, j([D.horsVus, D.hors, D.entete]));
  verifie('au survol, le nom en bulle à droite de l’icône ; la bulle part ensuite', T.survol && T.survol.vue && T.survol.texte === T.survol.nom && T.survol.texte === 'Charly IA' && T.survol.gauche >= 60 && T.survol.cachee, j(T.survol));
  verifie('chaque page commence après la colonne, rien ne dépasse, aucun défilement de côté', pagesOk(T.pagesDepart, 60).length === 0, j(pagesOk(T.pagesDepart, 60).map((pg) => [pg, T.pagesDepart[pg]])));
  verifie('les trois traits : menu développé (280 px), noms et tout le menu d’avant, sans voile', A.large && A.menu.g === 0 && A.menu.l === 280 && A.nomsVus === A.noms.length && A.horsVus === A.hors && A.entete && !A.voile, j(A));
  verifie('développé : sans le logo TIMECOOL (déjà dans l’en-tête), avec le nom de l’utilisateur (Charles, 06/12)', !A.logo && A.nomUtilisateur === 'Camille Essai', j([A.logo, A.nomUtilisateur]));
  verifie('développé : pas de bulle au survol', T.survolApres1 && !T.survolApres1.vue, j(T.survolApres1));
  verifie('développé : chaque page commence après le menu, rien ne dépasse, aucun défilement de côté', pagesOk(T.pagesApres1, 280).length === 0, j(pagesOk(T.pagesApres1, 280).map((pg) => [pg, T.pagesApres1[pg]])));
  verifie('l’agenda (semaine) tient dans sa largeur, dans les deux positions', T.colonnesDepart && T.colonnesApres1 && T.colonnesDepart.sw <= T.colonnesDepart.cw + 1 && T.colonnesApres1.sw <= T.colonnesApres1.cw + 1, j([T.colonnesDepart, T.colonnesApres1]));
  verifie('le choix est retenu sur l’appareil', A.memoire === '1' && B.memoire === '0', j([A.memoire, B.memoire]));
  verifie('choisir un agenda dans le menu ne change pas sa position', T.isolation && T.isolation.avant === T.isolation.apres && T.isolation.menu.g === 0, j(T.isolation));
  verifie('les trois traits encore : de nouveau la colonne de 60 px', !B.large && B.menu.l === 60 && B.nomsVus === 0, j(B));
  verifie('la pastille des messages non lus reste sur l’icône après un changement de page', T.pastille.vue && T.pastille.texte === '2', j(T.pastille));
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}
// Examen 160 : avant la connexion, aucun menu (ni colonne, ni menu développé) : l'écran d'accueil ne fait que 480 px de large.
for (const largeur of [800, 1280]) {
  for (const dev of [false, true]) {
    titre(largeur + ' px, menu ' + (dev ? 'développé' : 'fermé') + ' retenu : avant la connexion, aucun menu');
    const S = jouer(largeur, dev, 'sans-compte');
    if (S.erreur || S.exception || !S.accueil) { verifie('Chrome a joué le parcours', false, S.erreur || S.exception || j(S).slice(0, 700)); continue; }
    verifie('visiteur sans compte, écran « Bienvenue » : rien du menu à gauche (ni au point 30, 300, ni ailleurs à l’écran)', S.accueil.ecran === 'page-auth-welcome' && S.accueil.auPoint.length === 0 && S.accueil.cache, j(S.accueil));
    const C = jouer(largeur, dev, 'connecte');
    if (C.erreur || C.exception || !C.inscription) { verifie('Chrome a joué le parcours', false, C.erreur || C.exception || j(C).slice(0, 700)); continue; }
    verifie('connecté : le menu est là ; « Inscription » ouverte (showAuthFlow) : plus de menu ; refermée : le menu revient', !C.connecte.cache && C.connecte.gauche === 0 && C.connecte.largeur === (dev ? 280 : 60)
      && C.inscription.ecran === 'page-auth-signup' && C.inscription.auPoint.length === 0 && C.inscription.cache && !C.retour.cache && C.retour.largeur === (dev ? 280 : 60), j([C.connecte, C.inscription, C.retour]));
  }
}
titre('1280 px : le choix « développé » retrouvé au lancement');
{
  const T = jouer(1280, true);
  if (T.erreur || T.exception || !T.depart) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 700));
  else verifie('le menu s’ouvre développé, comme laissé', T.depart.large && T.depart.menu.l === 280 && T.depart.nomsVus === T.depart.noms.length && T.pagesDepart.calendar.gauche === 280, j([T.depart, T.pagesDepart.calendar]));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
