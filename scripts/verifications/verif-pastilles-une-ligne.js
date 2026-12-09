// Mission 151 (Charles, 01/12 : « c'est un peu le fouillis, pas assez clair ») : page Charly IA, UNE seule ligne de pastilles,
// sans barre de défilement, quelle que soit la largeur. Les premières pastilles qui tiennent en entier, dans l'ordre d'avant,
// puis « ⋯ Plus » en bout de ligne, qui ouvre la liste de toutes les autres (panneau centré). Toucher une ligne du panneau fait
// exactement ce que fait la pastille, et ferme le panneau. La phrase d'aide reste ; libellés, ordre et gestes ne changent pas ;
// « Plus » suit les langues de l'appli. Le vrai parcours dans Chrome, sans réseau, compte d'essai, à 360, 768, 1280 et 1920.
// Usage : node verif-pastilles-une-ligne.js <index.html>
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

// Mission 158 (Charles, 06/12) : l'ordre des pastilles change, et seulement lui (libellés inchangés).
// Mission 184 (Charles, 09/12) : six libellés changent, cinq phrases s'ajoutent (sans clé : tcPhrasePlus184).
const ORDRE = ['rdv', 'libre', 'photo', 'agenda', '', 'retard', 'impprevu', 'malade', '', 'groupe', '', 'contact', '', ''];
const LIBELLES = ['➕ Créer un nouveau rdv', '🕐 Quand suis-je libre ?', '📸 Photo → rendez-vous', '📅 Aide-moi à créer mon agenda.', '🏢 Aide-moi à créer une réunion.',
  '⏰ Préviens que je vais être en retard.', '⚡ J\'ai un imprévu, aide-moi à m\'organiser.', '🤒 Je suis malade, décale ma journée de demain.', '✅ Confirme mes rendez-vous de demain.',
  '👥 Tu peux me trouver le créneau libre commun avec mes amis ?', '🤝 Trouve un créneau libre commun avec mon équipe.', '👤 Retrouve-moi un contact.',
  '🚗 Combien de temps pour aller à mon prochain rendez-vous ?', '🧭 Tu peux me guider ?'];
const NP = LIBELLES.length;

/** Dans la page. */
async function dansLaPage() {
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const fin = (res) => { const pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); };
  const plat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const R = {};
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach((e) => { e.style.display = 'none'; });
    if (typeof hideAuthFlow === 'function') hideAuthFlow();
    tcCharlyPret = function () { return true; };
    tcRelais = async function () { throw new Error('modele'); };
    navigate('assistant'); await attendre(600);
    const l1 = document.getElementById('charlyQuickActions');
    const l2 = document.getElementById('charlyQuickActions2');
    const plus = document.getElementById('charlyPlus151');
    const cle = (b) => (String(b.getAttribute('onclick') || '').match(/charlyQuickAction\('(\w+)'\)/) || [])[1] || '';   // mission 184 : '' pour une phrase
    const vu = (b) => getComputedStyle(b).display !== 'none' && b.getBoundingClientRect().width > 0;
    const pastilles = () => Array.prototype.filter.call(document.querySelectorAll('#charlyQuickActions button, #charlyQuickActions2 button'), (b) => b !== plus);
    const etat = () => {
      const r = l1.getBoundingClientRect();
      const cs = getComputedStyle(l1);
      const gauche = r.left + parseFloat(cs.paddingLeft), droite = r.right - parseFloat(cs.paddingRight);
      const ps = pastilles();
      const vues = ps.filter(vu);
      const boites = vues.concat(plus && vu(plus) ? [plus] : []).map((b) => b.getBoundingClientRect());
      let suivante = null;
      if (vues.length < ps.length) {   // la première pastille cachée tiendrait-elle avec « ⋯ Plus » ? (mesurée un instant)
        const b = ps[vues.length];
        b.style.display = '';
        const w = b.getBoundingClientRect().width;
        b.style.display = 'none';
        const der = vues.length ? vues[vues.length - 1].getBoundingClientRect().right : gauche;
        suivante = { cle: cle(b), tiendrait: der + (vues.length ? 6 : 0) + w + 6 + plus.getBoundingClientRect().width <= droite + 0.5 };
      }
      return {
        ordre: ps.map(cle), libelles: ps.map((b) => plat(b.textContent)), vues: vues.map(cle),
        prefixe: vues.every((b, i) => b === ps[i]),
        uneLigne: new Set(boites.map((x) => Math.round(x.top))).size === 1,
        entieres: boites.every((x) => x.left >= gauche - 0.5 && x.right <= droite + 0.5),
        defile: l1.scrollWidth > l1.clientWidth || getComputedStyle(l1).overflowX !== 'hidden',
        plusVu: !!plus && vu(plus), plusAuBout: !!plus && vu(plus) && Math.abs(plus.getBoundingClientRect().right - droite) < 1,
        suivante: suivante, deuxiemeLigne: !!l2 && (l2.querySelectorAll('button').length > 0 || getComputedStyle(l2).display !== 'none'),
        aide: plat((document.getElementById('charlyQuickIntro') || {}).textContent),
        mot: plat(plus ? plus.textContent : ''),
      };
    };
    R.ligne = etat();
    const panneau = () => document.getElementById('charlyPlusPanneau151');
    if (R.ligne.plusVu && R.ligne.vues.length < pastilles().length) {
      plus.click(); await attendre(300);
      const pn = panneau();
      const boite = pn && pn.querySelector('.tc-mod');
      const rb = boite ? boite.getBoundingClientRect() : null;
      R.panneau = {
        ouvert: !!pn, classe: pn ? pn.className : '',
        lignes: pn ? Array.prototype.map.call(pn.querySelectorAll('.tc-plus-ligne151'), (b) => plat(b.textContent)) : [],
        titre: pn ? plat((pn.querySelector('.tc-mod-tt') || {}).textContent) : '',
        centre: rb ? Math.abs((rb.left + rb.right) / 2 - innerWidth / 2) < 2 : false,
      };
      const cachees = pastilles().filter((b) => !vu(b));
      R.panneau.attendu = cachees.map((b) => plat(b.textContent));
      // Toucher la dernière ligne (« Retrouver un contact »), puis la même pastille directement : le même effet.
      const derniere = cachees[cachees.length - 1];
      const lignes = pn ? pn.querySelectorAll('.tc-plus-ligne151') : [];
      charlyIA.history = []; renderCharlyChat();
      if (lignes.length) lignes[lignes.length - 1].click();
      await attendre(700);
      R.viaPanneau = { ferme: !panneau(), histo: charlyIA.history.map((m) => m.role + ':' + plat(m.content).slice(0, 80)), cle: cle(derniere) };
      try { if (typeof _tcQuestionnaire !== 'undefined' && _tcQuestionnaire) tcQuestionnaireArreter(); } catch (e) {}
      charlyIA.history = []; renderCharlyChat();
      derniere.click(); await attendre(700);
      R.direct = charlyIA.history.map((m) => m.role + ':' + plat(m.content).slice(0, 80));
      try { if (typeof _tcQuestionnaire !== 'undefined' && _tcQuestionnaire) tcQuestionnaireArreter(); } catch (e) {}
      // La croix et le fond ferment sans rien lancer.
      charlyIA.history = []; renderCharlyChat();
      plus.click(); await attendre(250);
      const croix = Array.prototype.find.call(panneau().querySelectorAll('button'), (b) => b.textContent === '✕');
      croix.click(); await attendre(250);
      R.croix = { ferme: !panneau(), histo: charlyIA.history.length };
      plus.click(); await attendre(250);
      panneau().dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await attendre(250);
      R.fond = { ferme: !panneau(), histo: charlyIA.history.length };
      R.ligneApres = etat();
    }
    // « Plus » dans la langue de l'appli.
    const avant = currentLanguage;
    R.langues = {};
    ['en', 'de', 'es', 'ru', 'zz'].forEach((l) => { currentLanguage = l; R.langues[l] = tcMotPlus151(); });
    currentLanguage = 'de'; tcRangerPastilles151(); R.motDe = plat(document.getElementById('charlyPlusMot151').textContent);
    currentLanguage = avant; tcRangerPastilles151();
    R.cles151 = Object.keys(TC_PLUS_151).sort();
    R.clesAccueil = ['fr'].concat(Object.keys(TC_ACCUEIL_TEXTES)).sort();
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function jouer(largeur) {
  const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.plus@exemple-timecool.fr', reference: 'REFESSAIPLUS151' });
  const tete = '<script>(function () { window.__erreurs = [];'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); } catch (e) {}'
    + ' })();</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-plus-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=' + largeur + ',900', '--virtual-time-budget=30000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(largeur, JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

const j = JSON.stringify;
for (const largeur of [360, 768, 1280, 1920]) {
  titre(largeur + ' px');
  const T = jouer(largeur);
  if (T.erreur || T.exception || !T.ligne) { verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 700)); continue; }
  const L = T.ligne;
  verifie('les ' + NP + ' pastilles, dans l’ordre de Charles (mission 184)', j(L.ordre) === j(ORDRE) && j(L.libelles) === j(LIBELLES), j(L.libelles));
  verifie('une seule ligne, sans barre de défilement, aucune pastille coupée', L.uneLigne && !L.defile && L.entieres, j(L));
  verifie('ce qui est montré : les premières, dans l’ordre, au moins une', L.prefixe && L.vues.length >= 1, j(L.vues));
  verifie('la pastille suivante ne tiendrait pas (on montre toutes celles qui tiennent)', L.suivante === null || L.suivante.tiendrait === false, j(L.suivante));
  verifie('« ⋯ Plus » en bout de ligne seulement s’il en reste', L.plusVu === (L.vues.length < NP) && (!L.plusVu || L.plusAuBout), j([L.plusVu, L.plusAuBout, L.vues.length]));
  verifie('la 2e ligne d’avant n’existe plus à l’écran', L.deuxiemeLigne === false);
  verifie('la phrase d’aide reste', L.aide === 'Touche l\'option qui correspond à ton besoin : Charly te guide.', L.aide);
  // Mission 184 : 14 pastilles, des phrases longues : même un grand écran garde « ⋯ Plus » ; il montre au moins les 4 premières.
  if (largeur === 1920) verifie('sur un grand écran, au moins les 4 premières sur la ligne', L.vues.length >= 4, j(L.vues));
  if (largeur === 360) verifie('téléphone : « ⋯ Plus » est là', L.plusVu && L.mot === '⋯ Plus', L.mot);
  if (T.panneau) {
    verifie('« ⋯ Plus » ouvre un panneau centré, comme les autres panneaux, titré « Plus »', T.panneau.ouvert && /tc-mod-ov/.test(T.panneau.classe) && T.panneau.centre && T.panneau.titre === 'Plus', j(T.panneau));
    verifie('il liste toutes les autres pastilles, dans l’ordre, avec leur icône et leur libellé', T.panneau.lignes.length > 0 && j(T.panneau.lignes) === j(T.panneau.attendu) && j(T.panneau.lignes) === j(LIBELLES.slice(NP - T.panneau.lignes.length)), j(T.panneau.lignes));
    verifie('toucher une ligne ferme le panneau et fait exactement ce que fait la pastille', T.viaPanneau.ferme && T.viaPanneau.histo.length > 0 && j(T.viaPanneau.histo) === j(T.direct), j([T.viaPanneau, T.direct]));
    verifie('la croix et le fond ferment le panneau sans rien lancer', T.croix.ferme && T.croix.histo === 0 && T.fond.ferme && T.fond.histo === 0, j([T.croix, T.fond]));
    verifie('après le panneau, la ligne est la même', j(T.ligneApres.vues) === j(L.vues) && T.ligneApres.uneLigne && !T.ligneApres.defile, j(T.ligneApres));
  }
  if (largeur === 360) {
    titre('« Plus » dans les langues de l’appli');
    verifie('le mot existe dans toutes les langues du sélecteur', j(T.cles151) === j(T.clesAccueil), j([T.cles151, T.clesAccueil]));
    verifie('anglais More, allemand Mehr, espagnol Más, russe Ещё ; une langue inconnue garde « Plus »', j(T.langues) === j({ en: 'More', de: 'Mehr', es: 'Más', ru: 'Ещё', zz: 'Plus' }), j(T.langues));
    verifie('la pastille suit la langue', T.motDe === 'Mehr', T.motDe);
  }
  verifie('aucune erreur dans la page', !(T.erreurs || []).length, j(T.erreurs));
}

titre('Le code');
verifie('la pastille « Plus » n’est pas traduite par la machine (mot figé par langue)', /<span id="charlyPlusMot151" data-notranslate>Plus<\/span>/.test(page));
verifie('aucune pastille ne change dans le code (2e ligne d’avant gardée telle quelle, cachée)', /<div id="charlyQuickActions2" style="display:none;">/.test(page) && (page.match(/charlyQuickAction\('(agenda|rdv|impprevu|retard|groupe|malade|libre|photo|contact)'\)" style="flex-shrink:0;/g) || []).length === 9);

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
