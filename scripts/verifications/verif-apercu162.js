// Mission 162 (Charles, 06/12) : l'aperçu du fichier importé dans Charly IA. La bulle de l'utilisateur montre une petite image
// (la photo réduite, ou la 1re page d'un PDF) avec le nom du fichier en dessous ; un toucher l'agrandit, un autre la referme.
// L'aperçu reste sur l'appareil (ni serveur, ni appairage, jamais au modèle) ; la réponse de Charly ne change pas.
// Le vrai parcours dans Chrome (handleCharlyFileSelected avec un vrai fichier), sans réseau ni modèle, compte d'essai.
// Usage : node verif-apercu162.js <index.html>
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
    navigate('assistant'); await attendre(300);
    let modele = 0, corpsModele = '';
    tcCharlyPret = function () { return true; };
    tcRelais = async function (f, corps) { modele++; corpsModele += JSON.stringify(corps); throw new Error('modele'); };
    charlyIA.history.length = 0; renderCharlyChat();
    // Une « photo » de 2000 x 1300 (comme une carte de visite photographiée), fabriquée ici.
    const c = document.createElement('canvas'); c.width = 2000; c.height = 1300;
    const g = c.getContext('2d'); g.fillStyle = '#0f5f7a'; g.fillRect(0, 0, 2000, 1300); g.fillStyle = '#fff'; g.fillRect(150, 0, 1850, 1300);
    g.fillStyle = '#123'; g.font = 'bold 120px sans-serif'; g.fillText('Julien Morel', 300, 600);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
    const photo = new File([blob], 'carte-fictive.jpg', { type: 'image/jpeg' });
    const t0 = performance.now();
    await handleCharlyFileSelected({ target: { files: [photo], value: '' } }, 'photo');
    R.msBulle = Math.round(performance.now() - t0);
    await attendre(1500);
    const u = charlyIA.history.filter((m) => m.role === 'user');
    R.contenu = u.length ? u[0].content : null;
    R.ap = u.length ? u[0]._apercu162 || null : null;
    const bulles = Array.from(document.querySelectorAll('.tc-apercu162'));
    const img = bulles.length ? bulles[0].querySelector('img') : null;
    R.bulle = { n: bulles.length, img: !!img, texte: bulles.length ? bulles[0].innerText.trim() : '', l: img ? img.naturalWidth : 0, h: img ? img.naturalHeight : 0,
      affiche: img ? Math.round(img.getBoundingClientRect().width) : 0 };
    const gard = JSON.parse(localStorage.getItem('timecool_apercus162') || '{}');
    const cles = Object.keys(gard);
    R.garde = { n: cles.length, octets: cles.length ? gard[cles[0]].d.length : 0, jpeg: cles.length ? gard[cles[0]].d.indexOf('data:image/jpeg;base64,') === 0 : false };
    R.reponse = (charlyIA.history.filter((m) => m.role !== 'user').pop() || {}).content || '';
    // Agrandir, puis refermer.
    if (img) { img.click(); await attendre(800); }
    const o = document.getElementById('tcApercuGrand162');
    R.grand = { ouvert: !!o, img: o ? !!o.querySelector('img') : false, net: o && o.querySelector('img') ? o.querySelector('img').naturalWidth : 0, plein: o ? Math.round(o.getBoundingClientRect().width) === innerWidth : false };
    if (o) { o.click(); await attendre(200); }
    R.ferme = !document.getElementById('tcApercuGrand162');
    // Un PDF : ici sans PDF.js (pas de réseau) → l'icône et le nom, jamais d'erreur.
    const pdf = new File([new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 10])], 'convocation.pdf', { type: 'application/pdf' });
    await handleCharlyFileSelected({ target: { files: [pdf], value: '' } }, 'file');
    await attendre(800);
    const bp = Array.from(document.querySelectorAll('.tc-apercu162')).pop();
    R.pdf = { texte: bp ? bp.innerText.trim() : '', img: bp ? !!bp.querySelector('img') : null, pdfjs: !!window.pdfjsLib };
    // Rien ne part : ni au modèle, ni à la synchronisation, ni à l'appairage.
    R.modele = modele; R.modeleImage = /data:image|_apercu162|ap162_/.test(corpsModele);
    R.pourIA = JSON.stringify(typeof tcHistoriquePourIA === 'function' ? tcHistoriquePourIA() : []).indexOf('data:image') > -1;
    R.sync = TC_SYNC_TYPES.reglage.lire().some((o2) => o2.id === 'timecool_apercus162');
    R.appairage = Object.prototype.hasOwnProperty.call(tcReglagesTransferables(), 'timecool_apercus162');
    // Au-delà de 20, les plus anciens partent.
    for (let i = 0; i < 25; i++) { if (typeof _tcFichiers162 !== 'undefined') _tcFichiers162['ap162_test' + i] = new Blob(['x']); tcGarderApercu162('ap162_test' + i, 'data:image/jpeg;base64,AAAA'); }
    R.max = Object.keys(JSON.parse(localStorage.getItem('timecool_apercus162') || '{}')).length;
    // Examen : le fichier en mémoire part quand son aperçu sort des 20.
    R.fichiers = typeof _tcFichiers162 !== 'undefined' ? Object.keys(_tcFichiers162).length : -1;
    // Examen : tout part avec le compte. (a) déconnexion, avec une plage d'exemple de la 159 posée à côté.
    localStorage.setItem('timecool_dispo_exemples159', JSON.stringify({ travail: [{ jours: [6], debut: '10:00', fin: '12:00' }] }));
    tcConfirm = async function () { return true; };
    try { TC_BACKEND.deconnecter = async function () {}; } catch (e) {}
    await logoutUser(); await attendre(400);
    R.deconnexion = { cle: localStorage.getItem('timecool_apercus162'), memoire: Object.keys(tcApercus162()).length, fichiers: typeof _tcFichiers162 !== 'undefined' ? Object.keys(_tcFichiers162).length : -1, exemples159: localStorage.getItem('timecool_dispo_exemples159') };
    // (b) suppression du compte (serveur remplacé par un faux), après un nouvel import.
    localStorage.setItem('timecool_user_account', JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.apercu@exemple-timecool.fr', reference: 'REFESSAIAPERCU162' })); localStorage.setItem('timecool_session_active', 'true');
    if (typeof hideAuthFlow === 'function') hideAuthFlow(); navigate('assistant'); await attendre(300);
    await handleCharlyFileSelected({ target: { files: [photo], value: '' } }, 'photo'); await attendre(1200);
    localStorage.setItem('timecool_dispo_exemples159', JSON.stringify({ travail: [{ jours: [6], debut: '10:00', fin: '12:00' }] }));
    R.avantSuppression = Object.keys(JSON.parse(localStorage.getItem('timecool_apercus162') || '{}')).length;
    tcPrompt = async function () { return 'supprimer'; };
    try { TC_BACKEND.supprimerMonCompte = async function () { return { ok: true }; }; TC_BACKEND.estConnecte = function () { return true; }; } catch (e) {}
    await tcSupprimerMonCompte(); await attendre(600);
    R.suppression = { cle: localStorage.getItem('timecool_apercus162'), memoire: Object.keys(tcApercus162()).length, fichiers: typeof _tcFichiers162 !== 'undefined' ? Object.keys(_tcFichiers162).length : -1, exemples159: localStorage.getItem('timecool_dispo_exemples159') };
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function jouer(largeur) {
  const compte = JSON.stringify({ firstname: 'Camille', lastname: 'Essai', email: 'camille.apercu@exemple-timecool.fr', reference: 'REFESSAIAPERCU162' });
  const tete = '<script>(function () { window.__erreurs = [];'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); } catch (e) {}'
    + ' })();</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-apercu-'));
  fs.writeFileSync(path.join(dossier, 'p.html'), page.replace('<head>', () => '<head>' + tete).replace('</body>', () => corpsJs + '</body>'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + path.join(dossier, 'pr'),
    '--hide-scrollbars', '--window-size=' + largeur + ',900', '--virtual-time-budget=60000', '--dump-dom', 'file:///' + path.join(dossier, 'p.html').replace(/\\/g, '/')];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { TZ: 'Europe/Paris' }) });
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  const m = (r.stdout || '').match(/<pre id="res">([\s\S]*?)<\/pre>/);
  let res = null;
  try { res = m ? JSON.parse(m[1].replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null; } catch (e) { res = null; }
  if (process.env.TC_VOIR) console.log(JSON.stringify(res, null, 1));
  return res || { erreur: 'Chrome n a rien rendu (code ' + r.status + ' ' + (r.signal || '') + ', ' + String(r.stdout || '').length + ' caractères)' };
}

const j = JSON.stringify;
titre('Dans le code');
verifie('la clé des aperçus est dans TC_JAMAIS_TRANSFERE (ni serveur, ni appairage)', /const TC_JAMAIS_TRANSFERE = \[\n  'timecool_apercus162',/.test(page));
verifie('la réponse de Charly à une photo ne change pas (« Dis-moi ce que montre la photo… »)', page.indexOf("content: '📷 Bien reçu. Dis-moi ce que montre la photo (la date, l’heure et le lieu du rendez-vous) : je le crée tout de suite.'") > -1);
verifie('aucune nouvelle bibliothèque (PDF.js était déjà là)', (page.match(/<script src=/g) || []).length === 2);   // PDF.js et son voisin d'avant, rien de plus

for (const largeur of [500, 1280]) {
  titre(largeur + ' px');
  const T = jouer(largeur);
  if (T.erreur || T.exception || !T.bulle) { verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 700)); continue; }
  verifie('le texte du message ne change pas (« 📎 J’ai importé : carte-fictive.jpg »)', T.contenu === '📎 J\'ai importé : carte-fictive.jpg', T.contenu);
  verifie('la bulle montre la photo en petit, et le nom du fichier en dessous', T.bulle.n >= 1 && T.bulle.img && /📎 carte-fictive\.jpg$/.test(T.bulle.texte) && T.bulle.affiche > 0 && T.bulle.affiche <= 200, j(T.bulle));
  verifie('l’aperçu est réduit avant d’être affiché (360 px au plus, JPEG, moins de 60 Ko)', T.bulle.l === 360 && T.bulle.h <= 360 && T.garde.jpeg && T.garde.octets < 60000, j([T.bulle, T.garde]));
  verifie('la bulle apparaît sans attendre l’aperçu (moins de 300 ms)', T.msBulle < 300, T.msBulle);
  verifie('un toucher l’agrandit en plein écran, net (le fichier, pas l’aperçu) ; un autre toucher le referme', T.grand.ouvert && T.grand.img && T.grand.plein && T.grand.net > 360 && T.ferme, j([T.grand, T.ferme]));
  verifie('un PDF sans PDF.js : l’icône et le nom, sans erreur', /📎 convocation\.pdf$/.test(T.pdf.texte) && T.pdf.img === false, j(T.pdf));
  verifie('rien ne part : ni au modèle, ni à la synchronisation, ni à l’appairage', T.modeleImage === false && T.pourIA === false && T.sync === false && T.appairage === false, j([T.modele, T.modeleImage, T.pourIA, T.sync, T.appairage]));
  verifie('les 20 derniers aperçus sont gardés, pas plus', T.max === 20, T.max);
  verifie('examen : les fichiers gardés en mémoire suivent les 20 aperçus (pas un de plus)', T.fichiers >= 0 && T.fichiers <= 20, T.fichiers);
  verifie('examen : à la déconnexion, les aperçus partent (stockage, mémoire, fichiers), et les plages d’exemple de la 159 aussi', T.deconnexion && T.deconnexion.cle === null && T.deconnexion.memoire === 0 && T.deconnexion.fichiers === 0 && T.deconnexion.exemples159 === null, j(T.deconnexion));
  verifie('examen : à la suppression du compte, pareil', T.avantSuppression >= 1 && T.suppression && T.suppression.cle === null && T.suppression.memoire === 0 && T.suppression.fichiers === 0 && T.suppression.exemples159 === null, j([T.avantSuppression, T.suppression]));
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
