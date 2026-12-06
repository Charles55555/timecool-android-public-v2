// Mission 165 (Charles, 06/12) : un rendez-vous à plusieurs réunit jusqu'à 30 personnes. L'API accepte 30 (au lieu de 12) ;
// « Avec qui ? » propose jusqu'à 30 contacts TimeCool, en montre 9 puis « Voir les N autres » ; pendant la recherche, une seule
// étape résumée (« … d'Alice, Bruno, Chloé et 17 autres… ») puis la comparaison, moins de 3 s quel que soit le nombre (la
// démonstration garde son rythme). Le vrai parcours dans Chrome, le serveur simulé, sans réseau, compte d'essai fictif.
// Usage : node verif-groupe165.js <index.html> [<index.php>]
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
const apiChemin = process.argv[3] || path.join(__dirname, '../../backend/api/index.php');
const api = fs.existsSync(apiChemin) ? fs.readFileSync(apiChemin, 'utf8') : '';
let ko = 0, ok = 0;
function verifie(l, c, d) { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).replace(/\s*\n\s*/g, ' ').slice(0, 700) : '')); }
function titre(t) { console.log(''); console.log('-- ' + t + ' --'); }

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
  const R = {};
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach((e) => { e.style.display = 'none'; });
    if (typeof hideAuthFlow === 'function') hideAuthFlow();
    navigate('assistant'); await attendre(300);
    tcCharlyPret = function () { return true; };
    tcRelais = async function () { throw new Error('modele'); };
    const PRENOMS = ['Alice', 'Bruno', 'Chloé', 'David', 'Emma', 'Fabien', 'Gaëlle', 'Hugo', 'Inès', 'Julien', 'Karim', 'Léa', 'Marc', 'Nina', 'Olivier', 'Pauline',
      'Quentin', 'Rose', 'Samuel', 'Tania', 'Ugo', 'Victor', 'Wendy', 'Xavier', 'Yasmine', 'Zoé', 'Adrien', 'Bérénice', 'Cyril', 'Diane', 'Étienne', 'Flora', 'Gilles', 'Hélène', 'Ivan'];
    PRENOMS.forEach((pr, i) => contactsList.push({ id: 'g165_' + i, name: pr + ' Exemple', referenceCompte: 'REF165-' + i, isTimeCool: true, categories: ['travail'] }));
    // Deux contacts sans TimeCool et un bloqué : jamais dans la liste.
    contactsList.push({ id: 'g165_x1', name: 'Sans Compte', categories: ['travail'] }, { id: 'g165_x2', name: 'Bloqué Exemple', referenceCompte: 'REF165-X', blocked: true });
    saveContacts();
    R.comptes = tcPlusieursComptes().length;
    // Examen : des numéros au-delà de 9 (« 12 », « 2 et 21 », « 10, 30 ») ; hors liste, rien ; avec 4 choix, « 12 » ne choisit ni 1 ni 2.
    const ch30 = tcPlusieursComptes().map(function (c) { return { cle: c.id, texte: c.name, mots: tcImprevuMotsDuTitre(c.name) }; });
    const ch4 = [{ cle: 'a', texte: 'Travail' }, { cle: 'b', texte: 'Famille' }, { cle: 'c', texte: 'Amis' }, { cle: 'd', texte: 'Autre' }];
    R.numeros = { douze: tcQuestionnaireChoixTapes(ch30, '12'), deux21: tcQuestionnaireChoixTapes(ch30, '2 et 21'), dix30: tcQuestionnaireChoixTapes(ch30, '10, 30'), trente1: tcQuestionnaireChoixTapes(ch30, '31'),
      quatre12: tcQuestionnaireChoixTapes(ch4, '12'), deuxTrois: tcQuestionnaireChoixTapes(ch4, '2 et 3'), unSeul12: tcQuestionnaireChoixTape(ch30, '12'), unSeul31: tcQuestionnaireChoixTape(ch30, '31'), unSeul3: tcQuestionnaireChoixTape(ch4, '3') };
    // Les textes d'attente.
    R.textes = {
      vingt: tcTexteAttente('consulteResume', PRENOMS.slice(0, 20)),
      deux: tcTexteAttente('consulteResume', ['Alice', 'Bruno']),
      trois: tcTexteAttente('consulteResume', ['Emma', 'Bruno', 'Chloé']),
      quatre: tcTexteAttente('consulteResume', ['Alice', 'Bruno', 'Chloé', 'David'])
    };
    // Les étapes et leur durée, à 30 personnes, en vrai puis en démonstration.
    const vu = []; const avant = tcEtapeAttente;
    tcEtapeAttente = function (t) { vu.push(t); return avant.apply(this, arguments); };
    let t0 = Date.now();
    await tcEtapesConsultation113(PRENOMS.slice(0, 30).map((p) => p + ' Exemple'));
    R.vrai = { etapes: vu.slice(), ms: Date.now() - t0 };
    vu.length = 0;
    const demoAvant = typeof tcDemoActive === 'function' ? tcDemoActive : null;
    tcDemoActive = function () { return true; };
    await tcEtapesConsultation113(['Alice Exemple', 'Bruno Exemple', 'Chloé Exemple']);
    R.demo = vu.slice();
    if (demoAvant) tcDemoActive = demoAvant;
    tcEtapeAttente = avant;
    // Les étapes jouées ici ne sont suivies d'aucune réponse : on les termine, comme le ferait la recherche.
    if (typeof tcFinEtapes === 'function') await tcFinEtapes();
    try { if (_tcEtape) { clearTimeout(_tcEtape.garde); _tcEtape = null; } } catch (e) {}
    // « Avec qui ? » : 9 boutons, « Voir les 26 autres », puis tout ; un prénom tapé plus loin déplie la liste.
    TC_BACKEND.estConnecte = function () { return true; };
    let refsRecues = null;
    TC_BACKEND.proposerRdvGroupe = async function (refs) { refsRecues = refs.slice(); return { creneaux: [{ date: '2026-12-15', heure: 10, minute: 0, duree: 1, manquants: [] }], sans_acces: [], invites: [] }; };
    charlyIA.history.length = 0; try { _tcQuestionnaire = null; } catch (e) {} renderCharlyChat();
    await tcDemarrerRdvAPlusieurs('Rendez-vous à plusieurs'); await attendre(1500);
    const btns = () => Array.from(document.querySelectorAll('#charlyChatBody button')).map((b) => b.textContent.trim());
    const avantDeplier = btns();
    R.liste = { personnes: avantDeplier.filter((t) => / Exemple$/.test(t)).length, voir: avantDeplier.filter((t) => /Voir les \d+ autres/.test(t)), tout: avantDeplier.some((t) => /C’est tout/.test(t)) };
    const n0 = charlyIA.history.length;
    const voir = Array.from(document.querySelectorAll('#charlyChatBody button')).find((b) => /Voir les \d+ autres/.test(b.textContent));
    if (voir) { voir.click(); await attendre(400); }
    R.deplie = { personnes: btns().filter((t) => / Exemple$/.test(t)).length, voir: btns().some((t) => /Voir les/.test(t)), bulle: charlyIA.history.slice(n0).some((m) => m && m.role === 'user') };
    // Une nouvelle liste : un prénom tapé loin (Diane, la 30e) la déplie d'office.
    charlyIA.history.length = 0; try { _tcQuestionnaire = null; } catch (e) {} renderCharlyChat();
    await tcDemarrerRdvAPlusieurs('Rendez-vous à plusieurs'); await attendre(1500);
    document.getElementById('charlyInput').value = 'Alice et Diane'; await charlySendMessage(); await attendre(1500);
    R.tapeLoin = { personnes: btns().filter((t) => / Exemple$/.test(t)).length, voir: btns().some((t) => /Voir les/.test(t)) };
    // 20 prénoms tapés, puis le parcours : les 20 références partent au serveur.
    charlyIA.history.length = 0; try { _tcQuestionnaire = null; } catch (e) {} renderCharlyChat();
    await tcDemarrerRdvAPlusieurs('Rendez-vous à plusieurs'); await attendre(1500);
    document.getElementById('charlyInput').value = PRENOMS.slice(0, 20).join(', '); await charlySendMessage(); await attendre(1500);
    const cTout = Array.from(document.querySelectorAll('#charlyChatBody button')).filter((b) => /C’est tout/.test(b.textContent)).pop(); if (cTout) { cTout.click(); await attendre(400); }
    for (const rep of ['Travail', 'Semaine prochaine', '1 h']) {
      const b = Array.from(document.querySelectorAll('#charlyChatBody button')).filter((x) => x.textContent.indexOf(rep) > -1 && !x.disabled).pop();
      if (b) { b.click(); await attendre(3500); }
    }
    R.vingt = { refs: refsRecues ? refsRecues.length : 0, fin: String((charlyIA.history[charlyIA.history.length - 1] || {}).content || '').replace(/<[^>]+>/g, ' ').slice(0, 160) };
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function jouer(largeur) {
  const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.groupe@exemple-timecool.fr', reference: 'REFESSAIGROUPE165' });
  const tete = '<script>(function () { window.__erreurs = [];'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' var Vrai = Date; var T = new Vrai(2026, 11, 7, 10, 0, 0).getTime(), t0 = Vrai.now();'
    + ' window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new Vrai(T + (Vrai.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(Vrai, [null].concat([].slice.call(arguments)))) : new Vrai(T + (Vrai.now() - t0)); };'
    + ' window.Date.prototype = Vrai.prototype; window.Date.now = function () { return T + (Vrai.now() - t0); }; window.Date.UTC = Vrai.UTC; window.Date.parse = Vrai.parse;'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); } catch (e) {}'
    + ' })();</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-groupe-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=' + largeur + ',900', '--virtual-time-budget=120000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

const j = JSON.stringify;
titre('L’API');
verifie('jusqu’à 30 personnes (proposer comme confirmer passent par invitesRdvGroupe), message « Indiquez de 1 a 30 personnes. »', /count\(\$references\) > 30\) \{\n\s+Rep::erreur\(400, 'participants_invalides', 'Indiquez de 1 a 30 personnes\.'\);/.test(api) && !/count\(\$references\) > 12/.test(api));
verifie('les règles d’accès ne changent pas (les invités sans accès restent à part)', /function invitesRdvGroupe\(array \$moi, mixed \$references, array &\$sansAcces/.test(api));

titre('La page, dans Chrome (lundi 7/12/2026)');
const T = jouer(500);
if (T.erreur || T.exception || !T.textes) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 700));
else {
  verifie('« Avec qui ? » propose jusqu’à 30 contacts TimeCool (ni sans compte, ni bloqué)', T.comptes === 30, T.comptes);
  verifie('l’attente en une ligne : « Charly consulte les préférences et les disponibilités d’Alice, Bruno, Chloé et 17 autres… » ; deux ou trois prénoms en entier', T.textes.vingt === 'Charly consulte les préférences et les disponibilités d’Alice, Bruno, Chloé et 17 autres…' && T.textes.deux === 'Charly consulte les préférences et les disponibilités d’Alice et Bruno…'
    && T.textes.trois === 'Charly consulte les préférences et les disponibilités d’Emma, Bruno et Chloé…' && T.textes.quatre === 'Charly consulte les préférences et les disponibilités d’Alice, Bruno, Chloé et 1 autre…', j(T.textes));
  verifie('à 30 personnes : deux étapes (le résumé, puis la comparaison), moins de 3 s', j(T.vrai.etapes) === j(['Charly consulte les préférences et les disponibilités d’Alice, Bruno, Chloé et 27 autres…', 'Charly compare les agendas…']) && T.vrai.ms < 3000, j(T.vrai));
  verifie('la démonstration garde son rythme : une personne à la fois, puis la comparaison', T.demo.length === 4 && /d’Alice…$/.test(T.demo[0]) && T.demo[3] === 'Charly compare les agendas…', j(T.demo));
  verifie('la liste montre 9 personnes, puis « Voir les 21 autres » et « C’est tout »', T.liste.personnes === 9 && j(T.liste.voir) === j(['➕ Voir les 21 autres']) && T.liste.tout, j(T.liste));
  verifie('examen : « 12 » → le 12e, « 2 et 21 » → les 2e et 21e, « 10, 30 » → les 10e et 30e, « 31 » → rien ; avec 4 choix, « 12 » → rien, « 2 et 3 » → 2e et 3e', j(T.numeros) === j({ douze: [11], deux21: [1, 20], dix30: [9, 29], trente1: [], quatre12: [], deuxTrois: [1, 2], unSeul12: 11, unSeul31: null, unSeul3: 2 }), j(T.numeros));
  verifie('« Voir les N autres » déplie les 30, sans bulle de choix', T.deplie.personnes === 30 && !T.deplie.voir && !T.deplie.bulle, j(T.deplie));
  verifie('un prénom tapé plus loin dans la liste (Diane, la 30e) la déplie d’office', T.tapeLoin.personnes === 30 && !T.tapeLoin.voir, j(T.tapeLoin));
  verifie('20 prénoms tapés : les 20 références partent au serveur, les créneaux reviennent', T.vingt.refs === 20 && /Voici (les|des) créneaux/.test(T.vingt.fin), j(T.vingt));
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
