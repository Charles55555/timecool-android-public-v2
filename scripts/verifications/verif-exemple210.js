// Mission 210 (chef, 19/12 ; choix A validé par Charles) : sur un compte qui a gardé les exemples de la démonstration, hors démonstration,
// une réunion faite seulement de fiches d'exemple est calculée sur l'appareil, comme dans la démonstration : les créneaux, puis la
// réunion confirmée, marquée « Exemple », dans l'agenda de l'utilisateur seulement. Rien ne part vers le serveur (ni recherche, ni
// confirmation, ni synchronisation) ni vers un téléphone. Une réunion qui mêle vrais contacts et fiches d'exemple ne change pas
// (mission 195). Le vrai parcours dans Chrome, sans réseau, samedi 19/12/2026 à 10h. Noms inventés seulement.
// Usage : node verif-exemple210.js <index.html>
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
    tcRelais = async function () { throw new Error('modele'); };
    TC_BACKEND.estConnecte = function () { return true; };
    // Ce qui sortirait : le réseau, le vrai serveur (recherche, confirmation), la synchronisation, les liens SMS.
    const sortis = [];
    window.fetch = function (u) { if (/groupe|DEMO-V|proposition\/creer|message/i.test(String(u))) sortis.push('fetch ' + String(u)); return Promise.reject(new Error('hors ligne')); };
    let syncs = 0;
    tcSyncTour = function () { syncs++; };
    const sms = [];
    tcLienSms = function (n) { sms.push(String(n)); return '#sms210'; };
    const appels = [];
    const _prop = TC_BACKEND.proposerRdvGroupe, _conf = TC_BACKEND.confirmerRdvGroupe;
    // Le vrai serveur garde sa protection (DEMO-V refusé) ; une vraie référence reçoit une réponse d'essai.
    TC_BACKEND.proposerRdvGroupe = function (refs) {
      appels.push('proposer ' + JSON.stringify(refs));
      if (refs.some((r) => /^DEMO-V-/.test(r))) return _prop.apply(this, arguments);
      return Promise.resolve({ creneaux: [{ date: '2026-12-21', heure: 19, minute: 0, duree: 1, libelle: 'lundi 21 décembre', manquants: [] }], invites: refs.map(() => 'X'), sans_acces: [], duree: 1, type: 'physique' });
    };
    TC_BACKEND.confirmerRdvGroupe = function () { appels.push('confirmer'); return _conf.apply(this, arguments); };
    const toasts = [];
    const _toast = showToast; showToast = function (t) { toasts.push(String(t)); try { _toast.apply(this, arguments); } catch (e) {} };
    const demo = tcDemoDonneesValerie();
    const vrais = [
      { id: 'r210_j', name: 'Julien Perrin', referenceCompte: 'REF210-J', isTimeCool: true, categories: ['travail'], phone: '0600000201' },
      { id: 'r210_jf', name: 'Julien Garnier', referenceCompte: 'REF210-JF', isTimeCool: true, categories: ['famille'], phone: '0600000202' }
    ];
    const texte = (m) => String((m && m.content) || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const raz = (contacts) => {
      contactsList = contacts.map((c) => Object.assign({}, c)); saveContacts();
      events = demo.events.map((e) => Object.assign({}, e)); saveEventsToStorage();
      charlyIA.history.length = 0; try { _tcQuestionnaire = null; } catch (e) {} try { _tcJourEnAttente154 = null; } catch (e) {} try { _tcChoixPrenoms195 = null; } catch (e) {}
      appels.length = 0; sms.length = 0; toasts.length = 0; sortis.length = 0; syncs = 0; renderCharlyChat();
    };
    const dire = async (t) => { document.getElementById('charlyInput').value = t; await charlySendMessage(); await attendre(4000); };
    const dernierAvec = (cle) => charlyIA.history.slice().reverse().find((m) => m && m[cle]);
    const suite = () => charlyIA.history.filter((m) => m && m.role !== 'user').map(texte);
    const mode = async (type) => {
      const q = dernierAvec('_questionType');
      if (!q || q._questionType.etat !== 'choix') return false;
      await tcRepondreTypeGroupe(q._questionType.id, type); await attendre(5000);
      return true;
    };
    const dernierBloc = () => { const c = document.getElementById('charlyChatBody'); return c && c.lastElementChild ? c.lastElementChild.textContent.replace(/\s+/g, ' ').trim() : ''; };
    const PHRASE = 'Charly, organise-moi une réunion de famille au domicile de mes parents, avec Camille, Hugo, Julien et Monique. Tu trouveras leurs coordonnées dans mes contacts.';

    // 1) Le cas de l'atelier : les créneaux, calculés sur l'appareil.
    raz(demo.contacts);
    await dire(PHRASE);
    R.question = !!dernierAvec('_questionType');
    R.mode = await mode('physique');
    const g = dernierAvec('_groupe');
    // Les agendas d'exemple : chaque créneau sans « Pas libre » est libre chez chacun (rendez-vous d'exemple où il est), et chez moi.
    const refsDe = (e) => (e.invites || []).map((i) => i.reference).concat(e.contact ? [((contactsList.find((c) => c.id === e.contact) || {}).referenceCompte)] : []);
    const pris = (ref, s) => events.some((e) => e.date === s.date && refsDe(e).indexOf(ref) > -1 && e.startH * 60 + e.startM < (s.heure + s.duree) * 60 && e.endH * 60 + e.endM > s.heure * 60);
    const moiPris = (s) => events.some((e) => e.mode === 'user' && e.date === s.date && e.startH * 60 + e.startM < (s.heure + s.duree) * 60 && e.endH * 60 + e.endM > s.heure * 60);
    R.recherche = { bulles: suite(), carte: !!g, refs: g ? g._groupe.references : null, creneaux: g ? g._groupe.creneaux.map((s) => s.libelle + ' ' + s.heure + 'h') : [],
      justes: g ? g._groupe.creneaux.every((s) => !moiPris(s) && g._groupe.references.every((r) => (s.manquants.indexOf((contactsList.find((c) => c.referenceCompte === r) || {}).firstname) > -1) === pris(r, s))) : false,
      appels: appels.slice(), sortis: sortis.slice(), dernier: dernierBloc() };
    // 2) La réunion confirmée : dans mon agenda seulement, marquée « Exemple ».
    const avant = events.length;
    if (g) { await tcConfirmerRdvGroupe(g._groupe.id, 0); await attendre(2500); }
    const ev = events.length > avant ? events[events.length - 1] : null;
    R.confirme = { ev: ev ? { id: ev.id, exemple: ev.exemple, title: ev.title, cat: ev.cat, date: ev.date, h: ev.startH, invites: (ev.invites || []).map((i) => i.reference), lieu: ev.lieu || '' } : null,
      marque: ev ? tcMarqueExemple(ev).replace(/<[^>]+>/g, '') : '', synchro: ev ? TC_SYNC_TYPES.rdv.lire().some((x) => x.id === ev.id) : null,
      dernier: texte(charlyIA.history[charlyIA.history.length - 1]), dernierEcran: (document.getElementById('charlyChatBody') || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim(), appels: appels.slice(), sortis: sortis.slice(), syncs: syncs, sms: sms.slice(), toasts: toasts.slice(),
      premier: g ? g._groupe.creneaux[0] : null, etat: g ? g._groupe.etat : '' };
    // L'agenda, après la page « Agenda » ouverte : la réunion d'exemple y est.
    navigate('calendar'); await attendre(500);
    // Mission 211 : la fiche de la réunion d'exemple a son lieu, comme dans la démonstration : « Combien de temps » et « Y aller ».
    if (ev) { openEventModal(ev); await attendre(500); }
    const zt = document.getElementById('emTrajet');
    const boutonsLieu = zt && zt.parentNode ? Array.from(zt.parentNode.querySelectorAll('button')).map((x) => x.textContent.replace(/\s+/g, ' ').trim()) : [];
    R.fiche = { lieu: ev ? ev.lieu || '' : '', boutons: boutonsLieu, visible: !!(zt && zt.parentNode && zt.parentNode.style.display !== 'none'),
      attendu: tcLieuDemo118('physique', ''), visio: '' };
    try { if (typeof closeEventModal === 'function') closeEventModal(); } catch (e) {}
    try { const v = await tcServeurExemple210().confirmerRdvGroupe(['DEMO-V-MONIQUE', 'DEMO-V-JULIEN'], '2026-12-23', 11, 1, 'visio'); R.fiche.visio = v.lieu; events.pop(); } catch (e) { R.fiche.visio = 'erreur ' + e.message; }
    navigate('assistant'); await attendre(300);
    // 3) Le bouton « Envoyer à Hugo Roux » de la même conversation : toujours rien.
    const b = Array.from(document.querySelectorAll('#charlyChatBody button')).filter((x) => /Hugo Roux/.test(x.textContent)).pop();
    if (b) { b.click(); await attendre(800); }
    R.hugo = { trouve: !!b, sms: sms.slice(), toasts: toasts.slice() };
    // 4) Une heure dite : la recherche autour de cette heure, sur l'appareil aussi.
    raz(demo.contacts);
    await dire('Organise une réunion de famille en visio avec Monique, Julien et Camille lundi 21 décembre à 15h.');
    const g4 = dernierAvec('_groupe');
    R.heure = { carte: !!g4, creneaux: g4 ? g4._groupe.creneaux.map((s) => s.date + ' ' + s.heure + 'h') : [], appels: appels.slice(), sortis: sortis.slice(), bulles: suite() };
    // 5) Sans « famille », seulement des fiches d'exemple : sur l'appareil aussi (avant : « C’est un exemple : rien n’est envoyé. » en erreur).
    raz(demo.contacts);
    await dire('Organise une réunion en personne avec Emma et Léa.');
    const g5 = dernierAvec('_groupe');
    R.sansFamille = { carte: !!g5, n: g5 ? g5._groupe.creneaux.length : 0, appels: appels.slice(), bulles: suite() };
    // 6) Vrais contacts et fiches d'exemple mêlés : comme avant (mission 195), la recherche part au vrai serveur avec le vrai contact seul.
    raz(vrais.concat(demo.contacts));
    await dire('Organise une réunion de famille en personne avec Julien et Camille.');
    R.mele = { bulles: suite(), appels: appels.slice() };
    // 7) La protection : le calcul sur l'appareil refuse toute vraie référence ; en démonstration, il ne sert jamais.
    const refus = async (refs) => { try { await tcServeurExemple210().proposerRdvGroupe(refs, 1, 'physique'); return 'parti'; } catch (e) { return e.code || 'erreur'; } };
    R.protection = { vrai: await refus(['REF210-J']), mele: await refus(['DEMO-V-MONIQUE', 'REF210-J']), vide: await refus([]),
      confirmer: await (async () => { try { await tcServeurExemple210().confirmerRdvGroupe(['REF210-J'], '2026-12-21', 10, 1, 'physique'); return 'parti'; } catch (e) { return e.code || 'erreur'; } })(),
      vraiServeur: await (async () => { try { await TC_BACKEND.proposerRdvGroupe(['DEMO-V-MONIQUE'], 1, 'physique'); return 'parti'; } catch (e) { return e.code || 'erreur'; } })() };
    const _d = _tcDemo; _tcDemo = { valerie: true };
    R.enDemo = tcReunionExemple210(demo.contacts.filter((c) => c.referenceCompte).slice(0, 2));
    _tcDemo = _d;
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function jouer(largeur) {
  const compte = JSON.stringify({ firstname: 'Lucas', lastname: 'Essai', email: 'lucas.exemple210@exemple-timecool.fr', reference: 'REFESSAIEXEMPLE210' });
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
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-exemple210-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=' + largeur + ',900', '--virtual-time-budget=600000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 400000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

const j = JSON.stringify;
const DIT = 'Monique Roux, Julien Roux et Camille Roux sont des fiches d’exemple : rien ne leur est envoyé. Je calcule la réunion sur ton téléphone, comme dans la démonstration.';
const RIEN_SORTI = (l) => l.every((x) => !/^confirmer/.test(x) && !/^fetch/.test(x)) && !l.some((x) => /^proposer /.test(x));
titre('La page, dans Chrome, avec les exemples de la démonstration gardés, hors démonstration (samedi 19/12/2026, 10h)');
const T = jouer(1280);
if (T.erreur || T.exception || !T.recherche) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 900));
else {
  const a = T.recherche;
  verifie('l’atelier : Charly dit que ce sont des fiches d’exemple et que rien ne leur est envoyé ; « Je ne cherche donc pas de créneau » a disparu',
    a.bulles.indexOf(DIT) > -1 && !a.bulles.some((x) => /Je ne cherche donc pas/.test(x)) && a.bulles.indexOf('Hugo n’a pas encore TimeCool. Je lui prépare une invitation par SMS ou par e-mail.') > -1, j(a.bulles));
  verifie('les trois créneaux, pour Monique, Julien et Camille Roux, calculés sur le téléphone (la carte des créneaux en dernier)',
    a.carte && j(a.refs) === j(['DEMO-V-MONIQUE', 'DEMO-V-JULIEN', 'DEMO-V-CAMILLE']) && a.creneaux.length === 3 && /Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche/.test(a.dernier), j(a));
  verifie('les créneaux sont justes : jamais sur un de mes rendez-vous ; « Pas libre » exactement pour qui a un rendez-vous d’exemple à ce moment-là', a.justes, j(a.creneaux));
  verifie('rien n’est parti pendant la recherche : ni le vrai serveur, ni le réseau', RIEN_SORTI(a.appels) && a.sortis.length === 0, j([a.appels, a.sortis]));
  const c = T.confirme;
  verifie('la réunion confirmée entre dans mon agenda seulement, marquée « Exemple », avec les trois Roux, en catégorie famille',
    c.ev && /^demo_grp210_/.test(c.ev.id) && c.ev.exemple === true && c.marque === 'Exemple' && c.ev.cat === 'famille' && j(c.ev.invites) === j(['DEMO-V-MONIQUE', 'DEMO-V-JULIEN', 'DEMO-V-CAMILLE'])
    && c.premier && c.ev.date === c.premier.date && c.ev.h === c.premier.heure && c.etat === 'fait', j(c));
  verifie('rien ne part à la confirmation : ni le vrai serveur, ni la synchronisation (la réunion n’est jamais dans ce qui se synchronise), ni SMS',
    RIEN_SORTI(c.appels) && c.sortis.length === 0 && c.synchro === false && c.sms.length === 0, j(c));
  verifie('Charly le dit, en dernier : où c’est noté, que c’est un exemple, comment l’enlever, comment faire une vraie réunion',
    /^✅ C’est noté dans ton agenda seulement, marqué « Exemple » : .+ à \d+h00, avec Monique, Julien et Camille\./.test(c.dernier)
    && /C’est un exemple : rien n’est envoyé\. Pour l’enlever : touche-le dans ton agenda, puis 🗑️ Supprimer\. Pour une vraie réunion, cite des contacts qui ont TimeCool\.$/.test(c.dernier)
    && /Pour une vraie réunion, cite des contacts qui ont TimeCool\.\s*(📅 Voir dans mon agenda)?$/.test(c.dernierEcran) && c.toasts.indexOf('🎬 Exemple noté dans ton agenda') > -1 && !c.toasts.some((x) => /Rendez-vous confirmé/.test(x)), j(c));
  const fi = T.fiche || {};
  verifie('mission 211 : le lieu comme dans la démonstration (l’adresse d’exemple « 25 avenue de Wagram, 75017 Paris ») ; la fiche montre « Combien de temps » et « Y aller » ; en visio, « En visio »',
    fi.lieu === '25 avenue de Wagram, 75017 Paris' && fi.lieu === fi.attendu && fi.visible && fi.boutons.some((x) => /Y aller/.test(x)) && fi.boutons.some((x) => /Combien de temps/i.test(x))
    && fi.visio === 'En visio' && /📍 25 avenue de Wagram, 75017 Paris C’est un exemple/.test(String(T.confirme.dernier)), j([fi, T.confirme.dernier]));
  verifie('« Envoyer à Hugo Roux » (fiche d’exemple, sans TimeCool) : toujours ni SMS ni e-mail, « C’est un exemple : rien n’est envoyé. »',
    T.hugo.trouve && T.hugo.sms.length === 0 && T.hugo.toasts.some((x) => /C’est un exemple\s*:\s*rien n’est envoyé\./.test(x)), j(T.hugo));
  verifie('une heure dite : la recherche autour de cette heure se fait aussi sur le téléphone, rien ne part',
    T.heure.carte && T.heure.creneaux.length > 0 && RIEN_SORTI(T.heure.appels) && T.heure.sortis.length === 0, j(T.heure));
  verifie('sans « famille », une réunion faite seulement de fiches d’exemple : sur le téléphone aussi', T.sansFamille.carte && T.sansFamille.n === 3 && RIEN_SORTI(T.sansFamille.appels), j(T.sansFamille));
  verifie('vrais contacts et fiches d’exemple mêlés : comme avant (« … est une fiche d’exemple … Je cherche avec les autres. », le vrai serveur avec le vrai contact seul)',
    T.mele.bulles.indexOf('Camille Roux est une fiche d’exemple : rien ne lui est envoyé. Je cherche avec les autres.') > -1 && j(T.mele.appels) === j(['proposer ["REF210-JF"]'])
    && !T.mele.bulles.some((x) => /Je calcule la réunion sur ton téléphone/.test(x)), j(T.mele));
  verifie('la protection : le calcul sur le téléphone refuse toute vraie référence ; le vrai serveur refuse toujours DEMO-V ; en démonstration, rien ne change',
    j(T.protection) === j({ vrai: 'exemple', mele: 'exemple', vide: 'exemple', confirmer: 'exemple', vraiServeur: 'exemple' }) && T.enDemo === false, j([T.protection, T.enDemo]));
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
