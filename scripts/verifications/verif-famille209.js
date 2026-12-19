// Mission 209 (chef, 19/12 ; atelier vidéo « réunion de famille ») : sur un compte qui a gardé les exemples de la démonstration,
// « Charly, organise-moi une réunion de famille au domicile de mes parents, avec Camille, Hugo, Julien et Monique. … » prenait d'autres
// Camille, Hugo et Julien du carnet (vrais contacts TimeCool devant les fiches d'exemple, toutes les fiches sans TimeCool invitées), et
// laissait Monique Roux de côté. Maintenant : quand la phrase dit « famille », chaque prénom prend sa fiche de « Ma famille » ; si ce ne
// sont que des fiches d'exemple, hors démonstration, Charly le dit et ne cherche pas (la protection des faux comptes DEMO-V-… ne bouge
// pas) ; seul Hugo Roux, sans TimeCool, reçoit une invitation, et son bouton « Envoyer à … » n'ouvre jamais l'appli SMS ni l'e-mail.
// Sans « famille », rien ne change. Le vrai parcours dans Chrome, sans réseau, samedi 19/12/2026 à 10h. Noms inventés seulement.
// Usage : node verif-famille209.js <index.html>
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
function verifie(l, c, d) { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).replace(/\s*\n\s*/g, ' ').slice(0, 900) : '')); }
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
    let modele = 0;
    tcRelais = async function () { modele++; throw new Error('modele'); };
    TC_BACKEND.estConnecte = function () { return true; };
    tcSyncTour = function () {};
    // Ce qui sortirait : les liens SMS et e-mail, les appels au serveur.
    const sms = [], courriels = [], appels = [];
    tcLienSms = function (n) { sms.push(String(n)); return '#sms209'; };
    TC_BACKEND.proposerRdvGroupe = async function (refs) {
      appels.push(refs.slice());
      return { creneaux: [{ date: '2026-12-21', heure: 19, minute: 0, duree: 1, libelle: 'lundi 21 décembre', manquants: [] }], invites: refs.map(() => 'X'), sans_acces: [], sans_acces_refs: [], duree: 1, type: 'physique' };
    };
    const toasts = [];
    const _toast = showToast; showToast = function (t) { toasts.push(String(t)); try { _toast.apply(this, arguments); } catch (e) {} };
    // Le carnet de l'atelier (inventé) : de vrais contacts du même prénom, avec ou sans TimeCool, puis les exemples gardés.
    const vrais = [
      { id: 'r209_j', name: 'Julien Perrin', referenceCompte: 'REF209-J', isTimeCool: true, categories: ['travail'], phone: '0600000101' },
      { id: 'r209_c', name: 'Camille Martin', referenceCompte: 'REF209-C', isTimeCool: true, categories: ['amis'], phone: '0600000102' },
      { id: 'r209_cg', name: 'Camille Guitare', categories: ['amis'], phone: '0600000103' },
      { id: 'r209_hp', name: 'Hugo Petit', phone: '0600000104', email: 'hugo.petit209@exemple-timecool.fr' },
      { id: 'r209_hc', name: 'Hugo Coach', categories: ['sport'], phone: '0600000105' },
      { id: 'r209_cr', name: 'Camille Roux', phone: '0600000106', origine: 'exemple' }
    ];
    const demo = tcDemoDonneesValerie();
    const base = vrais.concat(demo.contacts);
    const texte = (m) => String((m && m.content) || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const raz = (contacts) => {
      contactsList = contacts.map((c) => Object.assign({}, c)); saveContacts();
      charlyIA.history.length = 0; try { _tcQuestionnaire = null; } catch (e) {} try { _tcJourEnAttente154 = null; } catch (e) {} try { _tcChoixPrenoms195 = null; } catch (e) {}
      appels.length = 0; sms.length = 0; toasts.length = 0; renderCharlyChat();
    };
    const dire = async (t) => { document.getElementById('charlyInput').value = t; await charlySendMessage(); await attendre(2500); };
    const dernierAvec = (cle) => charlyIA.history.slice().reverse().find((m) => m && m[cle]);
    const suite = () => charlyIA.history.filter((m) => m && m.role !== 'user').map(texte);
    const envois = () => { const m = dernierAvec('_envois'); return m ? m._envois.map((e) => e.nom) : []; };
    const mode = async (type) => {
      const q = dernierAvec('_questionType');
      if (!q || q._questionType.etat !== 'choix') return false;
      await tcRepondreTypeGroupe(q._questionType.id, type); await attendre(3500);
      return true;
    };
    const PHRASE = 'Charly, organise-moi une réunion de famille au domicile de mes parents, avec Camille, Hugo, Julien et Monique. Tu trouveras leurs coordonnées dans mes contacts.';

    // 1) Le cas exact de l'atelier.
    raz(base);
    await dire(PHRASE);
    const corps = document.getElementById('charlyChatBody');
    R.atelier = { bulles: suite(), envois: envois(), question: !!dernierAvec('_questionType'), appels: appels.length, modele: modele,
      cites: tcComptesCitesDansTexte(PHRASE).map((c) => c.name), dernier: corps ? (corps.lastElementChild ? corps.lastElementChild.textContent.replace(/\s+/g, ' ').trim() : '') : '' };
    // 2) Le bouton « Envoyer à Hugo Roux » : rien ne s'ouvre.
    const b = Array.from(document.querySelectorAll('#charlyChatBody button')).filter((x) => /Hugo Roux/.test(x.textContent)).pop();
    if (b) { b.click(); await attendre(800); }
    const b2 = Array.from(document.querySelectorAll('#charlyChatBody button')).filter((x) => /Hugo Roux/.test(x.textContent)).pop();
    R.bouton = { trouve: !!b, sms: sms.slice(), toasts: toasts.slice(), libelle: b2 ? b2.textContent.replace(/\s+/g, ' ').trim() : '', inactif: !!(b2 && b2.disabled),
      fait: (dernierAvec('_envois') || { _envois: [{}] })._envois[0].fait || null };
    // 2b) Un vrai contact sans TimeCool : son bouton ouvre toujours l'appli SMS (comme avant).
    raz(base);
    const mv = tcMessageInvitationSansCompte([contactsList.find((c) => c.name === 'Hugo Petit')], false);
    charlyIA.history.push(mv); renderCharlyChat();
    const bv = Array.from(document.querySelectorAll('#charlyChatBody button')).filter((x) => /Hugo Petit/.test(x.textContent)).pop();
    if (bv) { bv.click(); await attendre(800); }
    R.vrai = { trouve: !!bv, sms: sms.slice(), fait: mv._envois[0].fait || null };
    // 2c) Les autres listes « Envoyer à … » (sans marque) : une fiche d'exemple est reconnue par son nom et son numéro.
    const mo = contactsList.find((c) => c.name === 'Monique Roux');
    const vers = typeof tcEnvoiVersExemple209 === 'function' ? tcEnvoiVersExemple209 : () => null;
    R.reconnus = [vers({ nom: mo.name, phone: mo.phone, email: '' }), vers({ nom: mo.name, phone: '', email: mo.email }),
      vers({ nom: 'Hugo Petit', phone: '0600000104', email: '' }), vers({ nom: 'Monique Roux', phone: '0600000999', email: '' })];
    raz(base);
    charlyIA.history.push({ role: 'system_info', content: 'Message prêt.', _envois: [{ nom: mo.name, phone: mo.phone, email: mo.email, titre: '', texte: 'Bonjour' }], _envoisId: 'env209-x' });
    renderCharlyChat();
    await tcQuestionnaireEnvoyer('env209-x', 0); await attendre(500);
    R.autreListe = { sms: sms.slice(), fait: charlyIA.history[charlyIA.history.length - 1]._envois[0].fait };
    // 3) Sans « famille » : comme avant (la fiche d'exemple laissée de côté, les vrais contacts retenus, cinq invitations).
    raz(base);
    await dire('Charly, organise-moi une réunion au domicile de mes parents, avec Camille, Hugo, Julien et Monique.');
    R.sansFamille = { bulles: suite(), envois: envois(), cites: tcComptesCitesDansTexte('organise une réunion avec Camille, Hugo, Julien et Monique').map((c) => c.name) };
    // 4) « famille » avec un vrai membre de la famille qui a TimeCool : il passe devant l'exemple ; Camille Roux (exemple) laissée de côté.
    const avecVrai = base.concat([{ id: 'r209_jf', name: 'Julien Garnier', referenceCompte: 'REF209-JF', isTimeCool: true, categories: ['famille'] }]);
    raz(avecVrai);
    await dire('Organise une réunion de famille avec Julien et Camille.');
    R.vraiFamille = { bulles: suite(), question: !!dernierAvec('_questionType'), mode: await mode('physique'), refs: appels.length ? appels[0] : null };
    // 5) Deux vrais Julien, un seul dans « Ma famille » : pas de question avec « famille » ; la question sans « famille » (comme avant).
    const deux = vrais.concat([{ id: 'r209_jf', name: 'Julien Garnier', referenceCompte: 'REF209-JF', isTimeCool: true, categories: ['famille'] },
      { id: 'r209_c2', name: 'Camille Faure', referenceCompte: 'REF209-C2', isTimeCool: true, categories: ['famille'] }]);
    raz(deux);
    R.deuxFamille = { amb: tcPrenomsAmbigus195('Organise une réunion de famille avec Julien et Camille.').length, cites: tcComptesCitesDansTexte('Organise une réunion de famille avec Julien et Camille.').map((c) => c.name) };
    R.deuxSans = { amb: tcPrenomsAmbigus195('Organise une réunion avec Julien et Camille.').map((a) => a.prenom) };
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function jouer(largeur) {
  const compte = JSON.stringify({ firstname: 'Lucas', lastname: 'Essai', email: 'lucas.famille209@exemple-timecool.fr', reference: 'REFESSAIFAMILLE209' });
  const tete = '<script>(function () { window.__erreurs = [];'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' var Vrai = Date; var T = new Vrai(2026, 11, 19, 10, 0, 0).getTime(), t0 = Vrai.now();'
    + ' window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new Vrai(T + (Vrai.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(Vrai, [null].concat([].slice.call(arguments)))) : new Vrai(T + (Vrai.now() - t0)); };'
    + ' window.Date.prototype = Vrai.prototype; window.Date.now = function () { return T + (Vrai.now() - t0); }; window.Date.UTC = Vrai.UTC; window.Date.parse = Vrai.parse;'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); } catch (e) {}'
    + ' })();</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-famille209-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=' + largeur + ',900', '--virtual-time-budget=400000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 400000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

const j = JSON.stringify;
// Mission 210 (choix A) : la réunion d'exemple se calcule sur le téléphone (verif-exemple210) ; « Je ne cherche donc pas de créneau » a disparu.
const EXEMPLES = 'Monique Roux, Julien Roux et Camille Roux sont des fiches d’exemple : rien ne leur est envoyé. Je calcule la réunion sur ton téléphone, comme dans la démonstration.';
titre('La page, dans Chrome, avec les exemples de la démonstration gardés (samedi 19/12/2026, 10h)');
const T = jouer(1280);
if (T.erreur || T.exception || !T.atelier) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 900));
else {
  const a = T.atelier;
  verifie('défaut 2 : la phrase de l’atelier retient les trois Roux de « Ma famille » qui ont un compte (Monique, Julien, Camille), aucun autre Camille ni Julien',
    j(a.cites) === j(['Monique Roux', 'Julien Roux', 'Camille Roux']), j(a.cites));
  verifie('défaut 3 : une seule invitation, pour Hugo Roux (« Hugo n’a pas encore TimeCool. Je lui prépare une invitation par SMS ou par e-mail. »)',
    j(a.envois) === j(['Hugo Roux']) && a.bulles.indexOf('Hugo n’a pas encore TimeCool. Je lui prépare une invitation par SMS ou par e-mail.') > -1, j(a));
  verifie('défaut 1 : Monique Roux n’est plus mise à part (« Monique Roux est une fiche d’exemple … Je cherche avec les autres. » a disparu)',
    !a.bulles.some((x) => /Je cherche avec les autres/.test(x)), j(a.bulles));
  verifie('que des fiches d’exemple, hors démonstration : Charly le dit, puis demande le mode ; aucun appel au serveur (protection DEMO-V intacte)',
    j(a.bulles) === j(['Ok, je m’en occupe tout de suite. Tu peux bosser tranquille !', 'Hugo n’a pas encore TimeCool. Je lui prépare une invitation par SMS ou par e-mail.', EXEMPLES, 'Par téléphone, en personne ou en visio ?'])
    && a.question && a.appels === 0 && a.modele === 0 && a.dernier.indexOf('Par téléphone, en personne ou en visio ?') > -1, j(a));
  const b = T.bouton;
  verifie('« Envoyer à Hugo Roux » (fiche d’exemple) : ni SMS ni e-mail, « C’est un exemple : rien n’est envoyé. », le bouton dit « 🎬 Rien n’est envoyé à Hugo Roux »',
    b.trouve && b.sms.length === 0 && b.fait === 'exemple' && b.toasts.some((x) => /C’est un exemple\s*:\s*rien n’est envoyé\./.test(x)) && /^🎬 Rien n’est envoyé à Hugo Roux/.test(b.libelle) && b.inactif, j(b));
  verifie('un vrai contact sans TimeCool (Hugo Petit) : son bouton ouvre toujours l’appli SMS, comme avant', T.vrai.trouve && j(T.vrai.sms) === j(['0600000104']) && T.vrai.fait === 'sms', j(T.vrai));
  verifie('les autres listes « Envoyer à … » : une fiche d’exemple reconnue par son nom et son numéro ou son e-mail, jamais un vrai contact ni un autre numéro',
    j(T.reconnus) === j([true, true, false, false]) && T.autreListe.sms.length === 0 && T.autreListe.fait === 'exemple', j([T.reconnus, T.autreListe]));
  const s = T.sansFamille;
  verifie('sans « famille », rien ne change : vrais Julien et Camille retenus, Monique Roux dite et laissée de côté, cinq invitations',
    j(s.cites) === j(['Julien Perrin', 'Camille Martin', 'Monique Roux']) && s.bulles.indexOf('Monique Roux est une fiche d’exemple : rien ne lui est envoyé. Je cherche avec les autres.') > -1
    && j(s.envois) === j(['Camille Guitare', 'Camille Roux', 'Hugo Petit', 'Hugo Coach', 'Hugo Roux']), j(s));
  const v = T.vraiFamille;
  verifie('« famille » avec un vrai membre de la famille sur TimeCool : il passe devant l’exemple, Camille Roux (exemple) laissée de côté, la recherche se fait avec lui seul',
    v.bulles.indexOf('Camille Roux est une fiche d’exemple : rien ne lui est envoyé. Je cherche avec les autres.') > -1 && v.mode && j(v.refs) === j(['REF209-JF']), j(v));
  verifie('deux vrais Julien, un seul dans « Ma famille » : avec « famille », pas de question et c’est lui ; sans « famille », « Quel contact « Julien » ? » comme avant',
    T.deuxFamille.amb === 0 && j(T.deuxFamille.cites) === j(['Julien Garnier', 'Camille Faure']) && j(T.deuxSans.amb) === j(['Julien', 'Camille']), j([T.deuxFamille, T.deuxSans]));
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
