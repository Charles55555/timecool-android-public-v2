// Mission 197 (chef, 11/12 ; vidéo « retard ») : « Préviens mon prochain rendez-vous que j'aurai 15 minutes de retard. »
// Cas de l'atelier : compte d'essai, exemples de la démonstration gardés, vendredi 11/12/2026 vers 3h30. La démonstration place
// toujours un « Café avec Emma, Chez Marguerite » 25 à 40 minutes après son ouverture (ici 4h00) ; il était pris, et le restaurant
// était prévenu. Maintenant, hors de la démonstration en cours : le prochain d'aujourd'hui qui a une vraie personne à prévenir ;
// un lieu n'est jamais prévenu ; seulement des exemples : « C’est un exemple : rien n’est envoyé. » ; la carte redit le jour ;
// après « Oui, envoie » : une ligne par personne, et comment corriger. Dans la démonstration, la vidéo 2 validée ne change pas.
// Le vrai parcours dans Chrome, serveur simulé, sans réseau. Noms inventés seulement. Usage : node verif-retard197.js <index.html>
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const page = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html'), 'utf8');
let ko = 0, ok = 0;
function verifie(l, c, d) { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).replace(/\s*\n\s*/g, ' ⏎ ').slice(0, 900) : '')); }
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
    const envoyes = [];
    TC_BACKEND.envoyerMessage = async function (ref, texte) { envoyes.push({ ref: ref, texte: texte }); return { ok: true }; };
    const BUREAU = '35 av. Kléber, 75116 Paris';
    const vrais = [
      { id: 'r197_c', name: 'Claire Morel', referenceCompte: 'REF197-C', isTimeCool: true, categories: ['travail'], address: BUREAU, metier: 'Directrice commerciale' },
      { id: 'r197_a', name: 'Antoine Girard', referenceCompte: 'REF197-A', isTimeCool: true, categories: ['travail'], address: BUREAU, metier: 'Directeur technique' }
    ];
    const point = { id: 'tc_grp_197_essai', mode: 'user', date: '2026-12-11', startH: 9, startM: 30, endH: 10, endM: 30, title: 'Point commercial de la semaine', cat: 'travail', lieu: BUREAU,
      type: 'physique', invites: [{ reference: 'REF197-C', prenom: 'Claire' }, { reference: 'REF197-A', prenom: 'Antoine' }] };
    const demo = tcDemoDonneesValerie();   // à 3h30 : le café d'exemple à 4h00, comme sur le PC de l'atelier
    const texte = (m) => String((m && m.content) || '').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/[\u00a0\u202f]/g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim();
    const poser = (contacts, evs) => {
      try { if (typeof _tcDemo !== 'undefined' && _tcDemo) tcQuitterDemo({ sansRetour: true }); } catch (e) {}
      contactsList = contacts.map((c) => Object.assign({}, c)); saveContacts();
      events = evs.map((e) => JSON.parse(JSON.stringify(e)));
      charlyIA.history.length = 0; try { _tcQuestionnaire = null; } catch (e) {} envoyes.length = 0; renderCharlyChat();
    };
    const dire = async (t) => { document.getElementById('charlyInput').value = t; await charlySendMessage(); await attendre(2500); };
    const PHRASE = 'Préviens mon prochain rendez-vous que j’aurai 15 minutes de retard.';
    const jouerRetard = async (contacts, evs, envoyer) => {
      poser(contacts, evs);
      charlyQuickAction('retard'); await attendre(1500);
      const n0 = charlyIA.history.length;
      await dire(PHRASE);
      const o = { bulles: charlyIA.history.slice(n0).map(texte), boutons: Array.from(document.querySelectorAll('#charlyChatBody button')).filter((b) => !b.disabled).map((b) => b.textContent.trim()), modele: modele };
      if (envoyer) {
        const b = Array.from(document.querySelectorAll('#charlyChatBody button')).filter((x) => /Oui, envoie/.test(x.textContent) && !x.disabled).pop();
        if (b) { b.click(); for (let k = 0; k < 40 && !/C’est fait/.test(charlyIA.history.slice(n0).map(texte).join(' ')); k++) await attendre(500); await attendre(500); }
        o.apres = charlyIA.history.slice(n0).map(texte);
        o.envoyes = envoyes.slice();
      }
      return o;
    };
    // 1) Le cas exact de l'atelier : vrais contacts + exemples gardés, le vrai « Point commercial » à 9h30, le café d'exemple à 4h00.
    R.cafe = (demo.events.find((e) => /^Café avec Emma/.test(e.title)) || {});
    R.atelier = await jouerRetard(vrais.concat(demo.contacts), demo.events.concat([point]), true);
    // 2) Seulement des exemples : rien n'est proposé.
    R.exemples = await jouerRetard(vrais.concat(demo.contacts), demo.events.slice(), false);
    // 3) Un lieu n'est jamais prévenu ; un collègue au même bureau reste une personne.
    const lieux = vrais.concat([{ id: 'r197_l1', name: 'Chez Paulette', referenceCompte: 'REF197-L1', isTimeCool: true, address: '3 rue des Lilas, 75011 Paris' },
      { id: 'r197_l2', name: 'Le Comptoir Doré', referenceCompte: 'REF197-L2', isTimeCool: true, address: BUREAU }]);
    const avecLieux = Object.assign({}, point, { invites: point.invites.concat([{ reference: 'REF197-L1', prenom: 'Chez Paulette' }, { reference: 'REF197-L2', prenom: 'Le Comptoir Doré' }]) });
    R.lieux = await jouerRetard(lieux, [avecLieux], false);
    // 4) Un vrai rendez-vous sans personne (le dentiste à 9h) passe son tour : le prochain avec quelqu'un à prévenir.
    const dentiste = { id: 'r197_dent', mode: 'user', date: '2026-12-11', startH: 9, startM: 0, endH: 9, endM: 30, title: 'Dentiste', cat: 'sante' };
    R.sansPersonne = await jouerRetard(vrais, [dentiste, point], false);
    // 5) La démonstration ouverte : la vidéo 2 validée ne change pas (le restaurant est prévenu, l'heure sans le jour).
    poser([], []);
    await tcOuvrirDemo(); await attendre(800);
    const n0 = charlyIA.history.length;
    await dire('Je suis en retard de 15 minutes, préviens mon prochain rendez-vous');
    R.demo = charlyIA.history.slice(n0).map(texte);
    try { tcQuitterDemo({ sansRetour: true }); } catch (e) {}
    R.erreurs = window.__erreurs;
  } catch (e) { R.exception = String(e && e.stack || e); }
  fin(R);
}

function jouer(largeur) {
  const compte = JSON.stringify({ firstname: 'Lucie', lastname: 'Essai', email: 'lucie.retard197@exemple-timecool.fr', reference: 'REFESSAIRETARD197' });
  const tete = '<script>(function () { window.__erreurs = [];'
    + ' window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });'
    + ' window.fetch = function () { return Promise.reject(new Error("hors ligne")); };'
    + ' var Vrai = Date; var T = new Vrai(2026, 11, 11, 3, 30, 0).getTime(), t0 = Vrai.now();'
    + ' window.Date = function (a, b, c, d, e, f, g) { if (!(this instanceof window.Date)) return new Vrai(T + (Vrai.now() - t0)).toString(); return arguments.length ? new (Function.prototype.bind.apply(Vrai, [null].concat([].slice.call(arguments)))) : new Vrai(T + (Vrai.now() - t0)); };'
    + ' window.Date.prototype = Vrai.prototype; window.Date.now = function () { return T + (Vrai.now() - t0); }; window.Date.UTC = Vrai.UTC; window.Date.parse = Vrai.parse;'
    + ' try { localStorage.clear(); localStorage.setItem("timecool_user_account", ' + JSON.stringify(compte) + '); localStorage.setItem("timecool_session_active", "true");'
    + ' localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); } catch (e) {}'
    + ' })();</script>';
  const corpsJs = '<script>window.addEventListener("load", function () { setTimeout(function () { (' + dansLaPage.toString() + ')(); }, 1500); });</script>';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-retard197-'));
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
const tout = (l) => (l || []).join('\n').replace(/[\u00a0\u202f]/g, ' ');
titre('La page, dans Chrome, exemples de la démonstration gardés (vendredi 11/12/2026, 3h30)');
const T = jouer(500);
if (T.erreur || T.exception || !T.atelier) verifie('Chrome a joué le parcours', false, T.erreur || T.exception || j(T).slice(0, 900));
else {
  verifie('la cause : la démonstration place son café 25 à 40 minutes après son ouverture (ici 4h00, la nuit), et le garde', T.cafe.startH === 4 && T.cafe.startM === 0 && T.cafe.exemple === true, j(T.cafe));
  const a = T.atelier;
  verifie('le cas de l’atelier : « Ok, tu es en retard de 15 minutes : je préviens Claire et Antoine, pour « Point commercial de la semaine », aujourd’hui vendredi 11 décembre à 9h30. Voici le message : »',
    /Ok, tu es en retard de 15 minutes : je préviens Claire et Antoine, pour « Point commercial de la semaine », aujourd’hui vendredi 11 décembre à 9h30\. Voici le message :/.test(tout(a.bulles)), tout(a.bulles));
  verifie('le cas de l’atelier : ni le café d’exemple, ni Emma, ni le restaurant ; « Je leur envoie ? » et ses deux boutons', !/Marguerite|Emma|4h00/.test(tout(a.bulles)) && /Je leur envoie \?/.test(tout(a.bulles))
    && a.boutons.some((b) => /Oui, envoie/.test(b)) && a.boutons.some((b) => /Non/.test(b)) && a.modele === 0, j(a.boutons));
  verifie('« Oui, envoie » : le message part dans la messagerie de Claire et d’Antoine, jamais à un exemple', j((a.envoyes || []).map((e) => e.ref)) === j(['REF197-C', 'REF197-A'])
    && /^Bonjour Claire, .*15 minutes de retard.*9h45\.$/.test((a.envoyes[0] || {}).texte || ''), j(a.envoyes));
  verifie('puis, nom par nom, et comment corriger : « • Claire Morel : ton message est dans sa messagerie TimeCool. », « • Antoine Girard : … », « Pour corriger, écris-leur dans la messagerie TimeCool : un message envoyé ne se retire pas. »',
    /• Claire Morel : ton message est dans sa messagerie TimeCool\.\s+• Antoine Girard : ton message est dans sa messagerie TimeCool\.\s+Pour corriger, écris-leur dans la messagerie TimeCool : un message envoyé ne se retire pas\./.test(tout(a.apres))
    && /• Retard d’environ 15 minutes pour « Point commercial de la semaine »/.test(tout(a.apres)), tout(a.apres));
  const e = T.exemples;
  verifie('seulement des exemples : « Ton prochain rendez-vous est « Café avec Emma, Chez Marguerite », aujourd’hui vendredi 11 décembre à 4h00. » puis « C’est un exemple : rien n’est envoyé. », sans envoi proposé',
    /Ton prochain rendez-vous est « Café avec Emma, Chez Marguerite », aujourd’hui vendredi 11 décembre à 4h00\.\s+C’est un exemple : rien n’est envoyé\./.test(tout(e.bulles))
    && !e.boutons.some((b) => /Oui, envoie/.test(b)) && !/Je leur envoie|Je lui envoie/.test(tout(e.bulles)), tout(e.bulles));
  verifie('un lieu n’est jamais prévenu (« Chez Paulette », « Le Comptoir Doré » au lieu du rendez-vous) ; Claire et Antoine, au même bureau, le sont',
    /je préviens Claire et Antoine, pour « Point commercial de la semaine »/.test(tout(T.lieux.bulles)) && !/Paulette|Comptoir/.test(tout(T.lieux.bulles)), tout(T.lieux.bulles));
  verifie('un vrai rendez-vous sans personne à prévenir (le dentiste à 9h) passe son tour : le « Point commercial » de 9h30', /je préviens Claire et Antoine, pour « Point commercial de la semaine », aujourd’hui vendredi 11 décembre à 9h30/.test(tout(T.sansPersonne.bulles)), tout(T.sansPersonne.bulles));
  verifie('la démonstration ouverte ne change pas : « Ok, tu es en retard de 15 minutes : je préviens Paul, pour « Café avec Paul Virtuel » à 9h00. », l’heure sans le jour (la démonstration de Valérie : verif-demo175 et verif-demo-videos)',
    /Ok, tu es en retard de 15 minutes : je préviens [^,]+, pour « [^»]+ » à \d+h\d\d\. Voici le message :/.test(tout(T.demo)) && !/aujourd’hui/.test(tout(T.demo)), tout(T.demo));
  verifie('aucune erreur dans la page', !T.erreurs || T.erreurs.length === 0, j(T.erreurs));
}

console.log('');
console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
process.exit(ko ? 1 : 0);
