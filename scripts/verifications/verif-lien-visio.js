// Mission 149 (Charles, 30/11) : « Mon lien visio ». Dans les Paramètres, chacun colle une fois son lien visio habituel (facultatif,
// une adresse https seulement). Un rendez-vous en visio confirmé porte le lien du titulaire : la fiche (des deux côtés) et la
// confirmation de la messagerie ont « Rejoindre la visio » ; sans lien, rien ne change, et le titulaire se voit proposer une fois
// d'ajouter le sien. Charly répond à « c'est quoi le lien de la visio avec Hugo ? » et à « change mon lien visio ».
// Les rendez-vous par téléphone et en personne ne changent pas. Le vrai parcours dans Chrome, sans réseau, compte d'essai.
// Usage : node verif-lien-visio.js <index.html> [index.php]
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

const MEET = 'https://meet.google.com/abc-defg-hij';
const ZOOM = 'https://zoom.us/j/987654321?pwd=Xy12';

/** Dans la page. */
async function dansLaPage(D) {
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const fin = (res) => { const pre = document.createElement('pre'); pre.id = 'res'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre); };
  const R = {};
  const plat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const iso = (j) => { const d = new Date(); d.setDate(d.getDate() + j); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const rdv = (id, titre, type, plus) => Object.assign({ id: id, title: titre, date: iso(2), startH: 14, startM: 0, endH: 15, endM: 0, cat: 'travail', mode: 'user' }, type ? { type: type } : {}, plus || {});
  try {
    document.querySelectorAll('#onboardingScreen,[id^=ob],#permissionsScreen,#welcomeSplash').forEach((e) => { e.style.display = 'none'; });
    if (typeof hideAuthFlow === 'function') hideAuthFlow();
    tcCharlyPret = function () { return true; };
    tcRelais = async function () { window.__modele++; throw new Error('modele'); };
    // 1. La règle du lien.
    R.valides = D.valides.map((v) => tcLienVisioValide(v));
    R.refuses = D.refuses.map((v) => tcLienVisioValide(v));
    // 2. Les Paramètres.
    navigate('settings'); await attendre(300);
    const html = document.getElementById('settingsContent').innerHTML;
    R.ordre = ['Message d\'absence', 'Mon lien visio', 'Notifications'].map((t) => html.indexOf(t));
    const zone = () => document.getElementById('tcLienVisioZone');
    const etat = () => plat((document.getElementById('tcLienVisioEtat') || {}).textContent);
    const essayer = (v) => { document.getElementById('tcLienVisioChamp').value = v; Array.from(zone().querySelectorAll('button')).find((b) => /Enregistrer/.test(b.textContent)).click(); };
    R.reglage = { texte: plat(zone().textContent), champ: document.getElementById('tcLienVisioChamp').value, boutons: Array.from(zone().querySelectorAll('button')).map((b) => plat(b.textContent)) };
    essayer('http://meet.google.com/abc'); R.reglage.http = { etat: etat(), cle: localStorage.getItem('tc_lien_visio'), garde: document.getElementById('tcLienVisioChamp').value };
    essayer('javascript:alert(1)'); R.reglage.js = { etat: etat(), cle: localStorage.getItem('tc_lien_visio') };
    essayer(''); R.reglage.vide = { etat: etat() };
    essayer('  ' + MEET + '  '); await attendre(100);
    R.reglage.ok = { etat: etat(), cle: localStorage.getItem('tc_lien_visio'), champ: document.getElementById('tcLienVisioChamp').value, toast: plat(document.getElementById('toast').textContent),
      boutons: Array.from(zone().querySelectorAll('button')).map((b) => plat(b.textContent)), reglageSync: (TC_SYNC_TYPES && TC_SYNC_TYPES.reglage ? TC_SYNC_TYPES.reglage.lire() : []).filter((o) => o.id === 'tc_lien_visio') };
    Array.from(zone().querySelectorAll('button')).find((b) => /Retirer/.test(b.textContent)).click();
    R.reglage.retire = { cle: localStorage.getItem('tc_lien_visio'), etat: etat() };
    // 3. La fiche d'un rendez-vous.
    window.__ouverts.length = 0;
    const fiche = (e) => { openEventModal(e); const b = document.getElementById('emBody'); const v = document.getElementById('emVisio');
      return { visio: v ? plat(v.textContent) : null, boutons: Array.from(b.querySelectorAll('button')).map((x) => plat(x.textContent)) }; };
    const eVisio = rdv('tc_rdv_9001', 'RDV Hugo Martin', 'visio', { visio: MEET });
    events.push(eVisio);
    R.fiche = { avec: fiche(eVisio) };
    const bouton = document.querySelector('#emBody .tc-rejoindre-visio');
    if (bouton) bouton.click();
    R.fiche.ouverts = window.__ouverts.slice();
    closeEventModal();
    R.fiche.tel = fiche(rdv('tc_rdv_9002', 'RDV Paul', 'telephone', { visio: MEET }));
    R.fiche.perso = fiche(rdv('tc_rdv_9003', 'RDV Léa', 'physique', { visio: MEET, lieu: '12 rue de la Paix, Paris' }));
    R.fiche.mauvais = fiche(rdv('tc_rdv_9004', 'RDV Ivan', 'visio', { visio: 'javascript:alert(1)' }));
    R.fiche.autre = fiche(rdv('tc_rdv_9005', 'RDV Nina', 'visio'));   // l'autre personne, sans lien : comme avant
    localStorage.removeItem('tc_lien_visio_propose');
    const sans = rdv('tc_rdv_9006', 'RDV Omar', 'visio', { visioSansLien: true });
    R.fiche.propose1 = fiche(sans);
    R.fiche.propose1bis = fiche(sans);   // la même fiche redessinée garde la proposition
    R.fiche.cleProposee = localStorage.getItem('tc_lien_visio_propose');
    R.fiche.propose2 = fiche(rdv('tc_rdv_9007', 'RDV Zoé', 'visio', { visioSansLien: true }));   // une seule fois
    closeEventModal();
    // « Ajouter mon lien visio » mène aux Paramètres.
    _tcVisioProposeeIci = null; localStorage.removeItem('tc_lien_visio_propose');
    fiche(sans);
    Array.from(document.querySelectorAll('#emBody button')).find((b) => /Ajouter mon lien visio/.test(b.textContent)).click();
    await attendre(300);
    R.fiche.versReglage = { page: currentPage, ferme: !document.getElementById('eventModal').classList.contains('open'), zone: !!document.getElementById('tcLienVisioZone') };
    // 4. La confirmation dans la messagerie.
    tcPoserConversations([{ reference: 'REFHUGO000000001', with: 'Hugo Martin', maj: new Date().toISOString(), thread: [
      { from: 'them', texte: 'Rendez-vous confirmé en visio : jeudi 3 décembre à 14h00.', le: new Date().toISOString(), rdv: 9001, visio: MEET },
      { from: 'them', texte: 'Rendez-vous confirmé par téléphone : vendredi 4 décembre à 10h00.', le: new Date().toISOString(), rdv: 9002 },
      { from: 'them', texte: 'Rendez-vous confirmé en visio : lundi 7 décembre à 9h00.', le: new Date().toISOString(), rdv: 9008, visio: 'javascript:alert(1)' }] }]);
    openConversation('srv_REFHUGO000000001'); await attendre(200);
    const msgs = Array.from(document.querySelectorAll('#convBody .conv-msg'));
    R.message = msgs.map((m) => ({ texte: plat(m.textContent), boutons: Array.from(m.querySelectorAll('button')).map((b) => plat(b.textContent)) }));
    window.__ouverts.length = 0;
    const bm = document.querySelector('#convBody .tc-rejoindre-visio'); if (bm) bm.click();
    R.message.ouverts = window.__ouverts.slice();
    R.messageOuverts = window.__ouverts.slice();
    // 5. Charly.
    navigate('assistant'); await attendre(200);
    charlyIA.history = [];
    const dire = async (t) => { const n0 = charlyIA.history.length; document.getElementById('charlyInput').value = t; await charlySendMessage(); await attendre(400);
      const d = charlyIA.history.slice(n0).filter((m) => m.role === 'assistant').pop();
      return d ? { c: plat(d.content), v: d._visio149 || null, boutons: Array.from(document.querySelectorAll('#charlyChatBody button')).slice(-2).map((b) => plat(b.textContent)) } : null; };
    events.push(rdv('tc_rdv_9010', 'RDV Gaëlle Petit', 'telephone'), rdv('tc_rdv_9005', 'RDV Nina', 'visio'));
    R.charly = {};
    R.charly.hugo = await dire('C’est quoi le lien de la visio avec Hugo ?');
    window.__ouverts.length = 0;
    const bc = Array.from(document.querySelectorAll('#charlyChatBody .tc-rejoindre-visio')).pop(); if (bc) bc.click();
    R.charly.hugoOuverts = window.__ouverts.slice();
    R.charly.gaelle = await dire('Quel est le lien visio avec Gaëlle ?');
    R.charly.personne = await dire('C’est quoi le lien de la visio avec Bertrand ?');
    R.charly.nina = await dire('Donne-moi le lien de la visio avec Nina');
    R.charly.monSans = await dire('Quel est mon lien visio ?');
    R.charly.change = await dire('Change mon lien visio');
    R.charly.colle = await dire(ZOOM);
    R.charly.cleZoom = localStorage.getItem('tc_lien_visio');
    R.charly.mauvais = await dire('Change mon lien visio http://pas-bon.fr');
    R.charly.cleApresMauvais = localStorage.getItem('tc_lien_visio');
    R.charly.direct = await dire('Change mon lien visio ' + MEET);
    R.charly.cleMeet = localStorage.getItem('tc_lien_visio');
    R.charly.mon = await dire('Quel est mon lien visio ?');
    R.charly.mode = await dire('C’est en visio ou en vrai avec Hugo ?');
    // Examen : le lien de quelqu'un d'autre ne devient jamais MON lien.
    R.charly.autres = [];
    for (const t of D.autres) { const r = await dire(t); R.charly.autres.push({ t: t, c: r && r.c, cle: localStorage.getItem('tc_lien_visio') }); }
    // Examen : une demande (créer, prendre, supprimer) n'est pas prise pour une question sur le lien.
    R.charly.demandes = D.demandes.map((t) => { const n0 = charlyIA.history.length; const r = tcRepondreLienVisio149(t); const n = charlyIA.history.length - n0; return { t: t, r: r, n: n }; });
    R.charly.retire = await dire('Retire mon lien visio');
    R.charly.cleRetire = localStorage.getItem('tc_lien_visio');
    R.modele = window.__modele;
    R.erreurs = window.__erreurs;
    fin(R);
  } catch (e) { fin({ erreur: String(e && e.stack || e), R }); }
}

const D = {
  valides: [MEET, ZOOM, 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_abc%40thread.v2/0?context=%7b%7d', 'https://call.whatsapp.com/video/AbCdEf123', 'https://visio.exemple.fr:8443/salle-12', '  https://whereby.com/charles  '],
  refuses: ['http://meet.google.com/abc', 'javascript:alert(1)', 'data:text/html,<b>x</b>', 'https://exa mple.com/x', 'https://user:mdp@meet.google.com/x', 'https://meet.google.com/"onmouseover="x', 'https://localhost/x',
    'meet.google.com/abc', 'https://<script>.com', 'https://', '', 'https://x.com/' + 'a'.repeat(500), 'ftp://x.com/y', 'https://-x.com/', 'https://x..com/',
    // Examen : espace insécable, séparateur de ligne, port vide, NUL final (refusés des deux côtés).
    'https://meet.google.com/a b', 'https://meet.google.com/a b', 'https://meet.google.com:/abc', 'https://meet.google.com/abc\u0000'],
  autres: ['Note le lien visio de Hugo : https://zoom.us/j/123456', 'Voici le lien zoom de Hugo https://zoom.us/j/777',
    'Hugo m’a envoyé son lien visio, enregistre-le : https://zoom.us/j/555', 'Ajoute ce lien visio au rendez-vous avec Hugo https://zoom.us/j/444'],
  demandes: ['Prends rendez-vous avec Hugo en visio, je mettrai le lien', 'Supprime le rendez-vous en visio avec Hugo et le lien',
    'Crée une visio avec Hugo demain et envoie-lui mon lien'],
};

function jouer(largeur) {
  const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.visio@exemple-timecool.fr', reference: 'REFESSAIVISIO149' });
  const tete = '<script>(function () { window.__erreurs = []; window.__ouverts = []; window.__modele = 0;'
    + ' window.open = function (u) { window.__ouverts.push(String(u)); return {}; };'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); } catch (e) {}'
    + ' })();</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(' + JSON.stringify(D) + '); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-visio-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>')
    .replace('</body>', () => '<script>var MEET = ' + JSON.stringify(MEET) + ', ZOOM = ' + JSON.stringify(ZOOM) + ';</script></body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=' + largeur + ',900', '--virtual-time-budget=60000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(largeur, JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

const T = jouer(390);
if (T.erreur || !T.charly) {
  verifie('Chrome a joué le parcours', false, T.erreur || JSON.stringify(T.R || T).slice(0, 700));
} else {
  const j = JSON.stringify;
  titre('1. Seulement une adresse https ordinaire (la même règle que le serveur)');
  verifie('Meet, Zoom, Teams, WhatsApp, un site avec port, des espaces autour : acceptés (nettoyés)',
    j(T.valides) === j(D.valides.map((v) => v.trim())), j(T.valides));
  verifie('http, javascript:, data:, espace, identifiant, guillemet, localhost, sans https, chevrons, trop long, ftp… : refusés', T.refuses.every((v) => v === ''), j(T.refuses));

  titre('2. Paramètres : « Mon lien visio »');
  verifie('la rubrique est entre « Message d’absence » et « Notifications »', T.ordre[0] > -1 && T.ordre[1] > T.ordre[0] && T.ordre[2] > T.ordre[1], j(T.ordre));
  verifie('elle explique, en mots simples : facultatif, Meet, Zoom, Teams, WhatsApp, donné seulement à l’autre personne',
    /Colle ici le lien de ta visio habituelle \(Meet, Zoom, Teams, WhatsApp ou autre\)\. C’est facultatif\./.test(T.reglage.texte) && /à l’autre personne, et à elle seulement\./.test(T.reglage.texte), T.reglage.texte);
  verifie('au départ : champ vide, « Pas de lien pour l’instant », un seul bouton « Enregistrer »',
    T.reglage.champ === '' && /Pas de lien pour l’instant : tes rendez-vous en visio restent « En visio », sans lien\./.test(T.reglage.texte) && j(T.reglage.boutons) === j(['Enregistrer']), j(T.reglage));
  verifie('« http:// » refusé, rien d’enregistré, le texte tapé reste là pour être corrigé',
    /^Ce lien ne marche pas\. Il doit commencer par https:\/\//.test(T.reglage.http.etat) && T.reglage.http.cle === null && T.reglage.http.garde === 'http://meet.google.com/abc', j(T.reglage.http));
  verifie('« javascript: » refusé', /^Ce lien ne marche pas/.test(T.reglage.js.etat) && T.reglage.js.cle === null, j(T.reglage.js));
  verifie('vide : « Colle d’abord ton lien »', /^Colle d’abord ton lien/.test(T.reglage.vide.etat), j(T.reglage.vide));
  verifie('un lien Meet : enregistré (sans les espaces), « ✓ Ton lien est enregistré. », « Enregistrer » et « Retirer »',
    T.reglage.ok.cle === MEET && T.reglage.ok.champ === MEET && T.reglage.ok.etat === '✓ Ton lien est enregistré.' && /Lien visio enregistré/.test(T.reglage.ok.toast) && j(T.reglage.ok.boutons) === j(['Enregistrer', 'Retirer']), j(T.reglage.ok));
  verifie('il part au compte comme les autres réglages (tc_lien_visio)', j(T.reglage.ok.reglageSync) === j([{ id: 'tc_lien_visio', v: MEET }]), j(T.reglage.ok.reglageSync));
  verifie('« Retirer » : plus de lien', T.reglage.retire.cle === null && /Pas de lien pour l’instant/.test(T.reglage.retire.etat), j(T.reglage.retire));

  titre('3. La fiche du rendez-vous');
  verifie('en visio avec lien : la ligne « Visio », le lien, « 🎥 Rejoindre la visio »',
    /^Visio\s*https:\/\/meet\.google\.com\/abc-defg-hij\s*🎥 Rejoindre la visio$/.test(T.fiche.avec.visio || '') && T.fiche.avec.boutons.indexOf('🎥 Rejoindre la visio') > -1, j(T.fiche.avec));
  verifie('le bouton ouvre le lien, et lui seul', j(T.fiche.ouverts) === j([MEET]), j(T.fiche.ouverts));
  verifie('par téléphone, en personne : rien ne change (pas de ligne Visio ; « Y aller » reste en personne)',
    T.fiche.tel.visio === null && T.fiche.tel.boutons.every((b) => !/visio/i.test(b)) && T.fiche.perso.visio === null && T.fiche.perso.boutons.some((b) => /Y aller/.test(b)) && T.fiche.perso.boutons.every((b) => !/visio/i.test(b)), j([T.fiche.tel, T.fiche.perso]));
  verifie('un lien qui n’est pas https n’est jamais un bouton', T.fiche.mauvais.visio === null && T.fiche.mauvais.boutons.every((b) => !/visio/i.test(b)), j(T.fiche.mauvais));
  verifie('en visio sans lien, chez l’autre personne : comme aujourd’hui (rien)', T.fiche.autre.visio === null, j(T.fiche.autre));
  verifie('chez le titulaire sans lien : une fois, « Tu n’as pas encore de lien visio » et « ➕ Ajouter mon lien visio »',
    /^Visio\s*Tu n’as pas encore de lien visio\. Ajoute-le une fois : TimeCool le donnera tout seul à l’autre personne, pour tes prochains rendez-vous en visio\.\s*➕ Ajouter mon lien visio$/.test(T.fiche.propose1.visio || '')
    && T.fiche.cleProposee === '1', j(T.fiche.propose1));
  verifie('la même fiche redessinée la garde ; une autre fiche ensuite ne la montre plus', T.fiche.propose1bis.visio === T.fiche.propose1.visio && T.fiche.propose2.visio === null, j([T.fiche.propose1bis, T.fiche.propose2]));
  verifie('« Ajouter mon lien visio » ferme la fiche et ouvre les Paramètres', T.fiche.versReglage.page === 'settings' && T.fiche.versReglage.ferme && T.fiche.versReglage.zone, j(T.fiche.versReglage));

  titre('4. La confirmation dans la messagerie');
  verifie('la confirmation en visio : son texte, puis « 🎥 Rejoindre la visio »',
    /^Rendez-vous confirmé en visio : jeudi 3 décembre à 14h00\./.test(T.message[0] && T.message[0].texte) && j(T.message[0].boutons) === j(['🎥 Rejoindre la visio']), j(T.message[0]));
  verifie('le bouton ouvre le lien', j(T.messageOuverts) === j([MEET]), j(T.messageOuverts));
  verifie('par téléphone : comme avant, sans bouton ; un lien non https : aucun bouton', T.message[1] && T.message[1].boutons.length === 0 && T.message[2] && T.message[2].boutons.length === 0, j(T.message));

  titre('5. Charly');
  const C = T.charly;
  verifie('« C’est quoi le lien de la visio avec Hugo ? » : le rendez-vous, « Rejoindre la visio », le lien',
    C.hugo && /^Le lien de ta visio avec Hugo, « RDV Hugo Martin », .+ \(14h à 15h\) : touche « Rejoindre la visio »\.$/.test(C.hugo.c) && C.hugo.v && C.hugo.v.lien === MEET && C.hugo.boutons.indexOf('🎥 Rejoindre la visio') > -1, j(C.hugo));
  verifie('et le bouton ouvre le lien', j(C.hugoOuverts) === j([MEET]), j(C.hugoOuverts));
  verifie('avec Gaëlle (par téléphone) : « n’est pas en visio : il n’a pas de lien »', C.gaelle && /^Ton prochain rendez-vous avec Gaëlle, « RDV Gaëlle Petit », .+, n’est pas en visio : il n’a pas de lien\.$/.test(C.gaelle.c), j(C.gaelle));
  verifie('avec quelqu’un sans rendez-vous : « Je ne vois pas de rendez-vous en visio à venir avec Bertrand. »', C.personne && C.personne.c === 'Je ne vois pas de rendez-vous en visio à venir avec Bertrand.', j(C.personne));
  verifie('une visio sans lien (Nina) : « Nina n’en a pas donné »', C.nina && /n’a pas de lien : Nina n’en a pas donné\. Tu peux le lui demander dans la messagerie\.$/.test(C.nina.c), j(C.nina));
  verifie('« Quel est mon lien visio ? » sans lien : où l’ajouter, et le bouton « Ouvrir « Mon lien visio » »',
    C.monSans && /^Tu n’as pas encore de lien visio\./.test(C.monSans.c) && C.monSans.boutons.indexOf('⚙️ Ouvrir « Mon lien visio »') > -1, j(C.monSans));
  verifie('« Change mon lien visio » : « Colle ton nouveau lien ici »', C.change && /^D’accord\. Colle ton nouveau lien ici \(il commence par https:\/\/\)/.test(C.change.c), j(C.change));
  verifie('le lien collé juste après est enregistré', C.colle && /^C’est fait : ton lien visio est enregistré\./.test(C.colle.c) && C.cleZoom === ZOOM, j([C.colle, C.cleZoom]));
  verifie('« change mon lien visio http://… » : refusé, l’ancien lien reste', C.mauvais && /^Ce lien ne marche pas : il doit commencer par https:\/\//.test(C.mauvais.c) && C.cleApresMauvais === ZOOM, j([C.mauvais, C.cleApresMauvais]));
  verifie('« change mon lien visio https://… » en une phrase : enregistré', C.direct && /^C’est fait/.test(C.direct.c) && C.cleMeet === MEET, j([C.direct, C.cleMeet]));
  verifie('« Quel est mon lien visio ? » : le lien, montré', C.mon && /^Ton lien visio est enregistré\./.test(C.mon.c) && C.mon.v && C.mon.v.lien === MEET, j(C.mon));
  verifie('« C’est en visio ou en vrai avec Hugo ? » : la réponse d’avant (le mode), pas celle du lien', C.mode && !C.mode.v && /en visio/.test(C.mode.c), j(C.mode));
  verifie('examen : le lien de quelqu’un d’autre (« de Hugo », « son lien », « au rendez-vous avec Hugo ») ne devient jamais le mien, et Charly le dit',
    C.autres.length === 4 && C.autres.every((x) => x.cle === MEET && /^Je ne garde qu’un seul lien : le tien/.test(x.c || '')), j(C.autres));
  verifie('examen : « Prends rendez-vous avec Hugo en visio… », « Supprime le rendez-vous en visio avec Hugo… », « Crée une visio avec Hugo… » suivent leur chemin',
    C.demandes.length === 3 && C.demandes.every((x) => x.r === false && x.n === 0), j(C.demandes));
  verifie('« Retire mon lien visio » : retiré', C.retire && /^C’est fait : tu n’as plus de lien visio\./.test(C.retire.c) && C.cleRetire === null, j([C.retire, C.cleRetire]));
  verifie('aucune de ces phrases n’est partie au modèle', T.modele === 0, T.modele);

  titre('Fin');
  verifie('aucune erreur dans la page', !(T.erreurs || []).length, j(T.erreurs));
}

titre('Le code');
const api = fs.readFileSync(process.argv[3] || path.join(__dirname, '../../backend/api/index.php'), 'utf8');
verifie('la notification de rappel d’un rendez-vous en visio avec lien le dit', page.includes("' \\u00b7 \\ud83c\\udfa5 Rejoindre la visio : ouvre le rendez-vous.'"));
verifie('le lien n’est jamais dans le texte traduit de la confirmation (champ à part, visio)', (api.match(/\$lienVisio !== null \? \['visio' => \$lienVisio\] : null/g) || []).length === 3);

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
