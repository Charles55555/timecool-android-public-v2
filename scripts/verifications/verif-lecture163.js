// Mission 163 (Charles, 06/12, revue le 07/12) : Charly lit la photo ou le document importé.
// Carte de visite : « J'ai lu cette carte de visite : » + une ligne par champ lu (libellés en gras), « Je l'ajoute à tes contacts ? ».
// Oui : la fiche, puis « C'est fait : X est dans tes contacts. Pour l'enlever : … (règle d'or 5). Veux-tu que je te cale un rendez-vous avec … ? Quel jour, et à quelle heure ? » ; un jour et une
// heure : la proposition habituelle, reliée à la fiche, l'adresse comme lieu, jamais « qui est-ce ? ». Non : pas de fiche, le
// rendez-vous quand même. « non » au rendez-vous : Charly s'arrête poliment. « ce monsieur », « avec elle » : la personne lue. Déjà
// dans les contacts (même téléphone ou même e-mail) : pas de doublon, la fiche se complète (champs vides). « 💼 Fonction · Société »
// sous le nom dans la fiche. Convocation : la date lue est revérifiée ; au moindre doute, Charly demande. Lecture par Claude
// Haiku 4.5, image réduite à 1024 px. Le vrai parcours dans Chrome (handleCharlyFileSelected avec un vrai fichier), le relais
// remplacé par des réponses enregistrées (aucun réseau), le lundi 7/12/2026 à 10h, compte d'essai fictif.
// Usage : node verif-lecture163.js <index.html>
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

/** Dans la page. */
async function dansLaPage() {
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const fin = (res) => { const pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); };
  const R = {};
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach((e) => { e.style.display = 'none'; });
    if (typeof hideAuthFlow === 'function') hideAuthFlow();
    try { tcSyncTour = async function () {}; tcSyncPlanifier = function () {}; tcSyncSonde = function () {}; } catch (e) {}
    navigate('assistant'); await attendre(300);
    tcCharlyPret = function () { return true; };
    tcJeton = function () { return 'jeton-essai'; };
    // Le relais : une réponse enregistrée par scénario (comme Haiku la rend, avec l'habillage ```json) ; le modèle de Charly : jamais appelé ici.
    let reponse = null; const appels = []; let modeleCharly = 0;
    tcRelais = async function (fonction, corps) {
      if (fonction !== 'anthropic') { modeleCharly++; throw new Error('modele'); }
      appels.push({ fonction: fonction, corps: corps });
      if (reponse === 'panne') throw new Error('hors ligne');
      const texte = '```json\n' + JSON.stringify(reponse) + '\n```';
      return { ok: true, status: 200, json: async function () { return { content: [{ type: 'text', text: texte }], usage: { input_tokens: 1067, output_tokens: 158 } }; }, clone: function () { return this; } };
    };
    const photo = async (nom) => {
      const c = document.createElement('canvas'); c.width = 2600; c.height = 1680;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#123'; g.font = 'bold 140px sans-serif'; g.fillText('Carte', 300, 700);
      const blob = await new Promise((ok2) => c.toBlob(ok2, 'image/jpeg', 0.9));
      return new File([blob], nom, { type: 'image/jpeg' });
    };
    const importer = async (fichier) => { await handleCharlyFileSelected({ target: { files: [fichier], value: '' } }, 'photo'); await attendre(600); };
    const dernier = () => charlyIA.history[charlyIA.history.length - 1] || {};
    const boutons = () => Array.from(document.querySelectorAll('#charlyChatBody button')).map((b) => b.textContent.trim());
    const ecrire = async (t) => { document.getElementById('charlyInput').value = t; await charlySendMessage(); await attendre(700); };
    const valider = async () => { const v = Array.from(document.querySelectorAll('#charlyChatBody button')).filter((b) => /Valider mon agenda/.test(b.textContent)).pop(); if (v) { v.click(); await attendre(500); } return !!v; };
    const nouveaux = (avant) => events.slice(avant).map((e) => ({ date: e.date, h: e.startH, m: e.startM, titre: e.title, lieu: e.lieu || null, contact: e.contact || null }));
    const quiEstCe = () => charlyIA.history.some((m) => /qui est-ce/i.test(String(m.content || ''))) || /qui est-ce/i.test(document.getElementById('charlyChatBody').innerText);
    const CARTE = { type: 'carte', prenom: 'Julien', nom: 'Morel', fonction: 'Conseiller clientèle', societe: 'Banque Riveclaire', telephone: '06 39 98 10 30',
      email: 'julien.morel@exemple-timecool.fr', adresse: '12 rue de la Roquette, 75011 Paris', designation: 'banquier', titre: '', resume: 'Carte de visite', rdv: { date: '', jour_ecrit: '', annee_ecrite: false, heure: '', lieu: '' } };

    // 1. La carte de visite : les lignes lues, en gras ; puis le bouton « Oui, ajoute-le ».
    charlyIA.history.length = 0; renderCharlyChat();
    reponse = CARTE;
    await importer(await photo('carte-julien.jpg'));
    const a1 = appels[appels.length - 1] || { corps: {} };
    const img = ((a1.corps.messages || [])[0] || { content: [] }).content.find((b) => b.type === 'image');
    R.appel = { n: appels.length, modele: a1.corps.model, systeme: !!a1.corps.system, image: !!img, media: img ? img.source.media_type : '', taille: img ? img.source.data.length : 0, jetons: a1.corps.max_tokens };
    if (img) { const im = new Image(); await new Promise((ok3) => { im.onload = ok3; im.src = 'data:image/jpeg;base64,' + img.source.data; }); R.appel.cote = Math.max(im.naturalWidth, im.naturalHeight); }
    const bulles = document.querySelectorAll('#charlyChatBody b');
    R.carte = { texte: dernier().content, boutons: boutons().slice(-2), gras: Array.from(bulles).map((b) => b.textContent) };
    const oui = Array.from(document.querySelectorAll('#charlyChatBody button')).find((b) => /Oui, ajoute-le/.test(b.textContent));
    if (oui) { oui.click(); await attendre(400); }
    const julien = contactsList.find((c) => c.name === 'Julien Morel');
    R.cree = julien ? { tel: julien.phone, email: julien.email, adresse: julien.address, metier: julien.metier, entreprise: julien.entreprise } : null;
    R.apresOui = dernier().content;
    R.bulleOui = charlyIA.history.some((m) => m.role === 'user' && /Oui, ajoute-le/.test(m.content));
    // 2. « jeudi à 15h » : la proposition, reliée à la fiche, avec son adresse ; jamais « qui est-ce ? ».
    let n0 = events.length;
    await ecrire('jeudi à 15h');
    R.prop = { texte: dernier().content, modele: modeleCharly };
    R.prop.valide = await valider();
    R.prop.ev = nouveaux(n0); R.prop.julien = julien ? julien.id : null; R.prop.quiEstCe = quiEstCe();
    // 3. La fiche du contact : « 💼 Conseiller clientèle · Banque Riveclaire » sous le nom.
    navigate('contacts'); await attendre(500);
    const fiche = julien ? document.getElementById('ctFiche_' + julien.id) : null;
    R.fiche = fiche ? fiche.innerText : null;
    contactsList.push({ id: 'c_sans163', name: 'Zoé Sansmetier', phone: '+33639987711' }); if (typeof renderContacts === 'function') renderContacts(); await attendre(300);
    const f2 = document.getElementById('ctFiche_c_sans163'); R.ficheSans = f2 ? f2.innerText : null;
    contactsList = contactsList.filter((c) => c.id !== 'c_sans163');
    navigate('assistant'); await attendre(300);
    // 4. « mon banquier » (retenu à la lecture) : « Banquier », avec Julien Morel, Lieu : son adresse ; « fixe-moi » n'est pas le titre.
    charlyIA.history.length = 0; n0 = events.length;
    await ecrire('fixe-moi un rendez-vous avec mon banquier vendredi à 15h');
    await valider();
    R.banquier = nouveaux(n0);
    // 5. Une autre carte : « oui » écrit ; puis « non merci » au rendez-vous : Charly s'arrête poliment.
    charlyIA.history.length = 0;
    reponse = Object.assign({}, CARTE, { prenom: 'Claire', nom: 'Dumas', telephone: '06 39 98 22 41', email: 'claire.dumas@exemple-timecool.fr', designation: 'notaire', societe: 'Étude Dumas', fonction: 'Notaire', adresse: '' });
    await importer(await photo('carte-claire.jpg'));
    await ecrire('oui');
    R.ouiEcrit = { cree: !!contactsList.find((c) => c.name === 'Claire Dumas'), texte: dernier().content };
    await ecrire('non merci');
    R.stop = { texte: dernier().content, attente: !!_tcLecture163 };
    // 6. Une carte : « non » ; le rendez-vous quand même : « samedi 10h » → la proposition, l'adresse de la carte comme lieu, sans fiche.
    charlyIA.history.length = 0;
    const nC = contactsList.length;
    reponse = Object.assign({}, CARTE, { prenom: 'Marc', nom: 'Petit', telephone: '06 39 98 33 52', email: 'marc.petit@exemple-timecool.fr', designation: 'plombier', societe: '', fonction: 'Plombier', adresse: '5 rue Oberkampf, 75011 Paris' });
    await importer(await photo('carte-marc.jpg'));
    R.carteSansSociete = dernier().content;
    await ecrire('non');
    R.non = { texte: dernier().content };
    n0 = events.length;
    await ecrire('samedi 10h');
    R.non.prop = dernier().content; await valider(); R.non.ev = nouveaux(n0); R.non.contacts = contactsList.length - nC; R.non.quiEstCe = quiEstCe();
    // 7. « oui » au rendez-vous, sans jour : Charly redemande le jour et l'heure ; « demain à 9h » → la proposition.
    charlyIA.history.length = 0;
    reponse = Object.assign({}, CARTE, { prenom: 'Paul', nom: 'Essai', telephone: '06 39 98 55 66', email: 'paul.essai@exemple-timecool.fr', designation: '', adresse: '' });
    await importer(await photo('carte-paul.jpg'));
    await ecrire('non'); await ecrire('oui');
    R.relance = dernier().content;
    await ecrire('demain à 9h');
    R.relanceProp = dernier().content;
    // 8. Déjà dans les contacts, la carte n'apporte rien : pas de doublon, pas de question, le rendez-vous proposé.
    charlyIA.history.length = 0;
    let avant = contactsList.length;
    reponse = CARTE;
    await importer(await photo('carte-julien-2.jpg'));
    R.deja = { texte: dernier().content, avant: (charlyIA.history[charlyIA.history.length - 2] || {}).content, meme: contactsList.length === avant, boutons: boutons().filter((b) => /complète|ajoute-le/.test(b)) };
    // 9. Déjà dans les contacts par l'e-mail, fiche incomplète : « Je complète sa fiche… ? » ; « Oui, complète » : les champs vides seulement.
    charlyIA.history.length = 0;
    contactsList.push({ id: 'c_lea163', name: 'Léa Roux', email: 'lea.roux@exemple-timecool.fr', phone: '', address: '', categories: [] });
    avant = contactsList.length;
    reponse = Object.assign({}, CARTE, { prenom: 'Léa', nom: 'Roux', telephone: '06 39 98 44 63', email: 'LEA.ROUX@exemple-timecool.fr', fonction: 'Avocate', societe: 'Cabinet Roux', adresse: '9 rue de Rivoli, 75004 Paris', designation: 'avocate' });
    await importer(await photo('carte-lea.jpg'));
    R.completer = { texte: dernier().content, boutons: boutons().slice(-2) };
    const bc = Array.from(document.querySelectorAll('#charlyChatBody button')).find((b) => /Oui, complète/.test(b.textContent));
    if (bc) { bc.click(); await attendre(400); }
    const lea = contactsList.find((c) => c.id === 'c_lea163');
    R.completer.apres = dernier().content; R.completer.meme = contactsList.length === avant;
    R.completer.fiche = lea ? { tel: lea.phone, email: lea.email, adresse: lea.address, metier: lea.metier, entreprise: lea.entreprise, nom: lea.name } : null;
    // Examen : un contact importé du téléphone, numéro brut (« 06 12 34 56 78 ») : « déjà dans tes contacts », et jamais de 2e fiche.
    {
      const hist = charlyIA.history.slice(); const att = _tcLecture163; const pers = _tcPersonne163;
      charlyIA.history.length = 0;
      contactsList.push({ id: 'c_jean163', name: 'Jean Dupont', phone: '06 12 34 56 78', email: '', address: '', categories: [] });
      const nJ = contactsList.length;
      reponse = Object.assign({}, CARTE, { prenom: 'Jean', nom: 'Dupont', telephone: '06 12 34 56 78', email: '', adresse: '', fonction: '', societe: '', designation: '' });
      await importer(await photo('carte-jean.jpg'));
      const txt = charlyIA.history.map((m) => String(m.content || '')).join('\n');
      await ecrire('oui');
      R.brut = { deja: /Jean Dupont est déjà dans tes contacts/.test(txt), ajoute: /Je l’ajoute à tes contacts/.test(txt), n: contactsList.length - nJ };
      await ecrire('non');
      charlyIA.history.length = 0; hist.forEach((m) => charlyIA.history.push(m)); _tcLecture163 = att; _tcPersonne163 = pers;
    }
    // 10. « ce monsieur » / « avec elle » : la personne lue (Léa Roux) ; reliée à sa fiche, avec son adresse.
    await ecrire('plus tard');
    n0 = events.length;
    await ecrire('cale-moi un rendez-vous avec elle mardi à 11h');
    R.pronom = { texte: dernier().content }; await valider(); R.pronom.ev = nouveaux(n0); R.pronom.quiEstCe = quiEstCe();
    charlyIA.history.length = 0; n0 = events.length;
    await ecrire('prends un rendez-vous avec cette personne mercredi à 16h');
    await valider(); R.pronom2 = nouveaux(n0);
    // 11. Une question de carte en attente, puis une autre demande : la question tombe, rien n'est créé.
    charlyIA.history.length = 0;
    reponse = Object.assign({}, CARTE, { prenom: 'Hugo', nom: 'Vidal', telephone: '06 39 98 66 77', email: 'hugo.vidal@exemple-timecool.fr', designation: '' });
    await importer(await photo('carte-hugo.jpg'));
    await ecrire('ajoute un rendez-vous demain à 10h avec Marie');
    R.autreDemande = { hugoCree: !!contactsList.find((c) => c.name === 'Hugo Vidal'), attente: !!_tcLecture163 };
    // 12. Une convocation sans doute : la proposition habituelle ; validée, le rendez-vous avec son lieu.
    charlyIA.history.length = 0;
    reponse = { type: 'rendez-vous', prenom: 'Sophie', nom: 'Lemaire', titre: 'Dentiste Dr Lemaire', adresse: '', rdv: { date: '2026-12-10', jour_ecrit: 'jeudi', annee_ecrite: true, heure: '11:00', lieu: '8 rue Oberkampf, 75011 Paris' } };
    await importer(await photo('convocation.jpg'));
    R.convoc = { texte: dernier().content, question: dernier().nature === 'question' };
    n0 = events.length; await valider(); R.convocEv = nouveaux(n0);
    // 13. Le jour écrit ne tombe pas à cette date : Charly demande ; « oui » → la proposition.
    charlyIA.history.length = 0;
    reponse = { type: 'rendez-vous', titre: 'Kiné', rdv: { date: '2026-12-11', jour_ecrit: 'jeudi', annee_ecrite: true, heure: '09:30', lieu: '' } };
    await importer(await photo('convoc-kine.jpg'));
    R.piegeJour = { texte: dernier().content, carte: /\[AGENDA\]/.test(dernier().content), boutons: boutons().slice(-2) };
    await ecrire('oui');
    R.piegeJourOui = /\[AGENDA\]\n2026-12-11 \| 09:30-10:30 \| Kiné \| rdv/.test(dernier().content);
    // 14. Date passée ; sans heure ; illisible ; année non écrite.
    charlyIA.history.length = 0; reponse = { type: 'rendez-vous', titre: 'Ophtalmo', rdv: { date: '2026-11-20', jour_ecrit: 'vendredi', annee_ecrite: true, heure: '10:00', lieu: '' } };
    await importer(await photo('convoc-ophtalmo.jpg'));
    R.passe = { texte: dernier().content, carte: /\[AGENDA\]/.test(dernier().content), boutons: boutons().slice(-2) };
    charlyIA.history.length = 0; reponse = { type: 'rendez-vous', titre: 'Radio', rdv: { date: '2026-12-15', jour_ecrit: 'mardi', annee_ecrite: true, heure: '', lieu: '' } };
    await importer(await photo('convoc-radio.jpg'));
    R.sansHeure = { texte: dernier().content };
    await ecrire('oui');
    R.sansHeureOui = { texte: dernier().content, carte: /\[AGENDA\]/.test(dernier().content) };
    charlyIA.history.length = 0; reponse = { type: 'rendez-vous', titre: 'Mairie', rdv: { date: '2026-13-45', jour_ecrit: '', annee_ecrite: true, heure: '10:00', lieu: '' } };
    await importer(await photo('convoc-mairie.jpg'));
    R.illisible = dernier().content;
    charlyIA.history.length = 0; reponse = { type: 'rendez-vous', titre: 'Dentiste', rdv: { date: '2026-01-05', jour_ecrit: '', annee_ecrite: false, heure: '09:30', lieu: '' } };
    await importer(await photo('convoc-annee.jpg'));
    R.annee = dernier().content;
    // Examen du 06/12 : seule une réponse courte répond.
    const QUESTION = { type: 'rendez-vous', titre: 'Kiné', rdv: { date: '2026-12-17', jour_ecrit: 'mercredi', annee_ecrite: true, heure: '15:00', lieu: '' } };
    charlyIA.history.length = 0; reponse = QUESTION; await importer(await photo('convoc-a.jpg'));
    await ecrire('oui mais à 16h');
    R.ouiMais = { carte15: charlyIA.history.some((m) => String(m.content || '').indexOf('2026-12-17 | 15:00') > -1), attente: !!_tcLecture163 };
    // 15. Le relais ne répond pas : la question d'avant, sans erreur.
    charlyIA.history.length = 0; reponse = 'panne';
    await importer(await photo('photo-panne.jpg'));
    R.panne = dernier().content;
    // 16. Un PDF avec du texte : la même lecture, par le texte (pas d'image envoyée).
    charlyIA.history.length = 0;
    reponse = Object.assign({}, CARTE, { prenom: 'Inès', nom: 'Faure', telephone: '06 39 98 88 99', email: 'ines.faure@exemple-timecool.fr', designation: 'architecte', societe: 'Atelier Faure', fonction: 'Architecte' });
    const n16 = appels.length;
    const lu = await tcLireFichier163(new File(['%PDF'], 'carte.pdf', { type: 'application/pdf' }), 'Inès Faure Architecte Atelier Faure 06 39 98 88 99 ines.faure@exemple-timecool.fr');
    const a16 = appels[n16] || { corps: {} };
    R.pdf = { lu: lu, image: JSON.stringify(a16.corps).indexOf('"image"') > -1, texte: /Inès Faure/.test(JSON.stringify(a16.corps)), question: /Je l’ajoute à tes contacts/.test(dernier().content) };
    R.modeleCharly = modeleCharly;
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function jouer(largeur) {
  const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.lecture@exemple-timecool.fr', reference: 'REFESSAILECTURE163' });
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
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-lecture-'));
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
const NB = '\u00A0';
const RDV = (nom) => 'Veux-tu que je te cale un rendez-vous avec ' + nom + NB + '? Quel jour, et à quelle heure' + NB + '?';
titre('Dans le code');
verifie('lecture par Claude Haiku 4.5 (le modèle choisi le 06/12, déjà autorisé par le relais)', /const TC_MODELE163 = 'claude-haiku-4-5';/.test(page));
verifie('aucun avertissement de confidentialité ajouté (décision de Charles)', !/confidentialit|donn[ée]es personnelles/i.test((page.match(/\/\* ═══ Mission 163[\s\S]*?async function handleCharlyFileSelected/) || [''])[0].replace(/\/\*[\s\S]*?\*\//g, '')));
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);

titre('Dans Chrome (relais remplacé, lundi 7/12/2026 à 10h)');
const T = jouer(500);
if (T.erreur || T.exception || !T.appel) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 700));
else {
  const ev1 = (x) => (Array.isArray(x) && x.length === 1 ? x[0] : {});
  verifie('un seul appel court : Haiku 4.5, l’image seule (JPEG réduite à 1024 px), sans le contexte de Charly', T.appel.n === 1 && T.appel.modele === 'claude-haiku-4-5' && !T.appel.systeme && T.appel.image && T.appel.media === 'image/jpeg' && T.appel.cote === 1024 && T.appel.taille < 190000 && T.appel.jetons === 600, j(T.appel));
  verifie('« J’ai lu cette carte de visite : », une ligne par champ (Prénom et nom, Fonction, Société, Téléphone, E-mail, Adresse), puis « Je l’ajoute à tes contacts ? »',
    T.carte.texte === ['J’ai lu cette carte de visite' + NB + ':', 'Prénom et nom' + NB + ': Julien Morel', 'Fonction' + NB + ': Conseiller clientèle', 'Société' + NB + ': Banque Riveclaire',
      'Téléphone' + NB + ': 06 39 98 10 30', 'E-mail' + NB + ': julien.morel@exemple-timecool.fr', 'Adresse' + NB + ': 12 rue de la Roquette, 75011 Paris', 'Je l’ajoute à tes contacts' + NB + '?'].join('\n'), j(T.carte.texte));
  verifie('les libellés sont en gras ; boutons « Oui, ajoute-le » et « Non »', j(T.carte.gras) === j(['Prénom et nom', 'Fonction', 'Société', 'Téléphone', 'E-mail', 'Adresse']) && j(T.carte.boutons) === j(['Oui, ajoute-le', 'Non']), j(T.carte));
  verifie('un champ absent n’est pas montré (carte sans société : pas de ligne « Société »)', /Fonction\u00A0: Plombier/.test(T.carteSansSociete || '') && !/Société/.test(T.carteSansSociete || ''), T.carteSansSociete);
  verifie('« Oui, ajoute-le » : la fiche est créée (mobile, e-mail, adresse, fonction, société), la bulle du choix est là', T.cree && T.cree.tel === '+33639981030' && T.cree.email === 'julien.morel@exemple-timecool.fr' && T.cree.adresse === '12 rue de la Roquette, 75011 Paris' && T.cree.metier === 'Conseiller clientèle' && T.cree.entreprise === 'Banque Riveclaire' && T.bulleOui, j([T.cree, T.bulleOui]));
  verifie('puis « C’est fait : Julien Morel est dans tes contacts. Pour l’enlever : … » et « Veux-tu que je te cale un rendez-vous avec Julien Morel ? Quel jour, et à quelle heure ? »', T.apresOui === 'C’est fait' + NB + ': Julien Morel est dans tes contacts. Pour l’enlever' + NB + ': dans Contacts, ouvre le menu de sa fiche, puis «' + NB + 'Supprimer le contact' + NB + '». ' + RDV('Julien Morel'), T.apresOui);
  const p = ev1(T.prop.ev);
  verifie('« jeudi à 15h » : la proposition habituelle (jeudi 10 décembre, 15h-16h, « Julien Morel », 📍 son adresse), sans le modèle', /^Julien Morel, jeudi 10 décembre 2026 à 15h : je te propose ceci\.\n📍 12 rue de la Roquette, 75011 Paris\n\[AGENDA\]\n2026-12-10 \| 15:00-16:00 \| Julien Morel \| rdv \| 12 rue de la Roquette, 75011 Paris\n\[\/AGENDA\]$/.test(T.prop.texte || '') && T.prop.modele === 0, j(T.prop.texte));
  verifie('validée : le rendez-vous est relié à la fiche de Julien Morel, Lieu : son adresse ; jamais « qui est-ce ? »', T.prop.valide && p.date === '2026-12-10' && p.h === 15 && p.contact === T.prop.julien && p.lieu === '12 rue de la Roquette, 75011 Paris' && !T.prop.quiEstCe, j(T.prop));
  verifie('la fiche du contact : « 💼 Conseiller clientèle · Banque Riveclaire » sous le nom', /Julien Morel[\s\S]*💼 Conseiller clientèle · Banque Riveclaire/.test(T.fiche || ''), T.fiche);
  verifie('une fiche sans fonction ni société : pas de ligne 💼', T.ficheSans && T.ficheSans.split('Ce contact fait partie')[0].indexOf('💼') < 0, T.ficheSans);
  const b = ev1(T.banquier);
  verifie('« fixe-moi un rendez-vous avec mon banquier vendredi à 15h » → « Banquier », vendredi 11/12 15h, avec Julien Morel, Lieu : son adresse', b.date === '2026-12-11' && b.h === 15 && b.titre === 'Banquier' && b.contact === T.prop.julien && b.lieu === '12 rue de la Roquette, 75011 Paris', j(T.banquier));
  verifie('« oui » écrit crée aussi la fiche, et Charly propose le rendez-vous', T.ouiEcrit.cree && T.ouiEcrit.texte === 'C’est fait' + NB + ': Claire Dumas est dans tes contacts. Pour l’enlever' + NB + ': dans Contacts, ouvre le menu de sa fiche, puis «' + NB + 'Supprimer le contact' + NB + '». ' + RDV('Claire Dumas'), j(T.ouiEcrit));
  verifie('« non merci » au rendez-vous : « D’accord. Si tu veux un rendez-vous avec Claire Dumas plus tard, dis-le-moi. », plus rien en attente', T.stop.texte === 'D’accord. Si tu veux un rendez-vous avec Claire Dumas plus tard, dis-le-moi.' && !T.stop.attente, j(T.stop));
  verifie('« non » à la carte : pas de fiche, et le rendez-vous quand même (« D’accord, je ne l’ajoute pas. Veux-tu… ? »)', T.non.texte === 'D’accord, je ne l’ajoute pas. ' + RDV('Marc Petit') && T.non.contacts === 0, j(T.non));
  const n = ev1(T.non.ev);
  verifie('« samedi 10h » : la proposition avec Marc Petit, l’adresse de la carte comme lieu, sans contact ni « qui est-ce ? »', /^Marc Petit, samedi 12 décembre 2026 à 10h : je te propose ceci\.\n📍 5 rue Oberkampf, 75011 Paris\n/.test(T.non.prop || '') && n.date === '2026-12-12' && n.h === 10 && n.lieu === '5 rue Oberkampf, 75011 Paris' && !n.contact && !T.non.quiEstCe, j(T.non));
  verifie('« oui » au rendez-vous, sans jour : « Quel jour, et à quelle heure ? » ; puis « demain à 9h » : la proposition avec Paul Essai', T.relance === 'Quel jour, et à quelle heure' + NB + '?' && /^Paul Essai, mardi 8 décembre 2026 à 9h : je te propose ceci\.\n\[AGENDA\]\n2026-12-08 \| 09:00-10:00 \| Paul Essai \| rdv/.test(T.relanceProp || ''), j([T.relance, T.relanceProp]));
  verifie('déjà dans les contacts (même téléphone), rien de nouveau : pas de doublon, pas de question de fiche, « Julien Morel est déjà dans tes contacts. » puis le rendez-vous', T.deja.meme && T.deja.boutons.length === 0 && /\nJulien Morel est déjà dans tes contacts\.$/.test(T.deja.avant || '') && T.deja.texte === RDV('Julien Morel'), j(T.deja));
  verifie('déjà dans les contacts (même e-mail, majuscules comprises), fiche incomplète : « Léa Roux est déjà dans tes contacts. Je complète sa fiche avec ce que j’ai lu ? », « Oui, complète » / « Non »',
    /\nLéa Roux est déjà dans tes contacts\. Je complète sa fiche avec ce que j’ai lu\u00A0\?$/.test(T.completer.texte || '') && j(T.completer.boutons) === j(['Oui, complète', 'Non']), j(T.completer));
  const f = T.completer.fiche || {};
  verifie('« Oui, complète » : les champs vides seulement (téléphone, adresse, fonction, société ; l’e-mail et le nom restent), pas de doublon, puis le rendez-vous',
    T.completer.meme && f.tel === '+33639984463' && f.adresse === '9 rue de Rivoli, 75004 Paris' && f.metier === 'Avocate' && f.entreprise === 'Cabinet Roux' && f.email === 'lea.roux@exemple-timecool.fr' && f.nom === 'Léa Roux'
    && T.completer.apres === 'C’est fait' + NB + ': sa fiche est complétée. Pour la changer' + NB + ': dans Contacts, ouvre le menu de sa fiche, puis «' + NB + 'Modifier le contact' + NB + '». ' + RDV('Léa Roux'), j(T.completer));
  verifie('examen : un contact importé du téléphone (« 06 12 34 56 78 », numéro brut), même numéro sur la carte : « Jean Dupont est déjà dans tes contacts », jamais de 2e fiche',
    T.brut && T.brut.deja && !T.brut.ajoute && T.brut.n === 0, j(T.brut));
  const pr = ev1(T.pronom.ev);
  verifie('« cale-moi un rendez-vous avec elle mardi à 11h » : avec Léa Roux (la personne lue), reliée à sa fiche, Lieu : son adresse, sans « qui est-ce ? »', pr.date === '2026-12-08' && pr.h === 11 && pr.contact === 'c_lea163' && pr.lieu === '9 rue de Rivoli, 75004 Paris' && /Léa Roux/.test(pr.titre || '') && !T.pronom.quiEstCe, j(T.pronom));
  const pr2 = ev1(T.pronom2);
  verifie('« prends un rendez-vous avec cette personne mercredi à 16h » : avec Léa Roux, reliée à sa fiche', pr2.date === '2026-12-09' && pr2.h === 16 && pr2.contact === 'c_lea163', j(T.pronom2));
  verifie('une question de carte en attente, puis une autre demande : la question tombe, la fiche n’est pas créée', T.autreDemande && !T.autreDemande.hugoCree && !T.autreDemande.attente, j(T.autreDemande));
  const c = ev1(T.convocEv);
  verifie('une convocation sans doute : la proposition habituelle (jeudi 10 décembre à 11h, le lieu) ; validée, le rendez-vous avec son lieu', !T.convoc.question && /^Dentiste Dr Lemaire, jeudi 10 décembre à 11h : je te propose ceci\.\n📍 8 rue Oberkampf, 75011 Paris\n\[AGENDA\]\n2026-12-10 \| 11:00-12:00 \| Dentiste Dr Lemaire \| rdv \| 8 rue Oberkampf, 75011 Paris\n\[\/AGENDA\]$/.test(T.convoc.texte || '')
    && c.date === '2026-12-10' && c.h === 11 && c.lieu === '8 rue Oberkampf, 75011 Paris', j([T.convoc, T.convocEv]));
  verifie('date piégée (« jeudi » écrit, le 11/12 est un vendredi) : Charly demande, sans proposer ; « oui » → la proposition du vendredi 11', /^Je lis vendredi 11 décembre 2026 à 9h30 \(il est écrit « jeudi », mais ce jour-là est un vendredi\) : c’est bien ça \?$/.test(T.piegeJour.texte) && !T.piegeJour.carte && j(T.piegeJour.boutons) === j(['Oui, c’est ça', 'Non']) && T.piegeJourOui, j([T.piegeJour, T.piegeJourOui]));
  // Mission 198 : une date passée n'est plus une question de lecture : Charly dit qu'elle est passée, et propose de la garder ou de la changer.
  verifie('date passée : « Vendredi 20 novembre à 10h, c’est déjà passé. », « Le garder quand même, comme souvenir » / « Changer la date », sans carte', /^Vendredi 20 novembre à 10h, c’est déjà passé\.$/.test(String(T.passe.texte).replace(/\u00A0/g, ' ')) && !T.passe.carte && JSON.stringify(T.passe.boutons) === JSON.stringify(['Le garder quand même, comme souvenir', 'Changer la date']), j(T.passe));
  verifie('sans heure lisible : Charly demande ; « oui » ne crée rien, il demande le jour et l’heure', /^Je lis mardi 15 décembre 2026, sans heure lisible : c’est bien ça \?$/.test(T.sansHeure.texte) && !T.sansHeureOui.carte && /dis-moi le bon jour et l’heure/.test(T.sansHeureOui.texte), j([T.sansHeure, T.sansHeureOui]));
  verifie('une date illisible : Charly ne devine pas, il demande', /je ne lis pas la date avec certitude/.test(T.illisible), T.illisible);
  verifie('année non écrite et date passée (5 janvier) → « Je lis mardi 5 janvier 2027… », pas 2026', /^Je lis mardi 5 janvier 2027 à 9h30/.test(T.annee || '') && !/2026/.test(T.annee || ''), T.annee);
  verifie('« oui mais à 16h » n’est pas un oui (pas de carte à 15h), la question tombe', T.ouiMais && !T.ouiMais.carte15 && !T.ouiMais.attente, j(T.ouiMais));
  verifie('le relais ne répond pas : la question d’avant, sans erreur', /Dis-moi ce que montre la photo/.test(T.panne), T.panne);
  verifie('un PDF avec du texte : lu par son texte (pas d’image envoyée), même question', T.pdf.lu === true && !T.pdf.image && T.pdf.texte && T.pdf.question, j(T.pdf));
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
