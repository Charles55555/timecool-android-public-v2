// Mission 199 (chef, 11/12) : un élément supprimé sur un appareil n'est plus ressuscité par un autre resté ouvert (cas réel : un
// rendez-vous retiré sur un compte d'essai, renvoyé 3 à 9 s après par un navigateur ouvert). Trois causes, reproduites ici avec
// deux navigateurs sans tête (A et B, profils séparés) et un deuxième onglet de B (B2), sur un compte de test jetable, contre
// l'API (TC_API : l'API locale du dépôt en vérification) :
// 1. son propre écho : A crée puis supprime avant son tour suivant : sa création lui revenait au tirage et était remise ;
// 2. un deuxième onglet : curseur et empreintes partagés, liste propre à l'onglet : B2 renvoyait l'objet comme neuf ;
// 3. B a vraiment modifié l'objet : il le gardait et le renvoyait sans rien dire ; désormais « Ce rendez-vous a été supprimé sur
//    un autre appareil. », « Le garder » / « Le supprimer ici aussi » (ni un clic à côté ni Échap ne décident).
// L'API : POST /sync porte « base » ; un objet supprimé après elle n'est pas recréé (refuses) ; « garder » le recrée ; sans base
// (vieille page) : comme avant, rien de refusé.
// Usage : node verif-sync-deux-appareils199.js <index.html> [api/index.php]   (TC_API, TC_CHROME)
require('./comptes-jetables');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const pagePath = process.argv[2] || path.join(__dirname, '../../app/src/main/assets/index.html');
const page = fs.readFileSync(pagePath, 'utf8');
const apiPath = process.argv[3] || path.join(__dirname, '../../backend/api/index.php');
const api = fs.existsSync(apiPath) ? fs.readFileSync(apiPath, 'utf8') : '';
const API = process.env.TC_API || '';
let ko = 0, ok = 0;
function verifie(l, c, d) { if (c) ok++; else ko++; console.log('  ' + (c ? 'OK ' : 'KO ') + l + (!c && d !== undefined ? '  - ' + String(d).replace(/\s*\n\s*/g, ' ').slice(0, 600) : '')); }
function titre(t) { console.log(''); console.log('-- ' + t + ' --'); }
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

titre('Dans le code');
verifie('la page envoie la base (la version que la mémoire de l’onglet a atteinte) et lit refuses', /async syncPousser\(elements, base\)/.test(page) && /refuses: Array\.isArray\(d\.refuses\)/.test(page) && /TC_BACKEND\.syncPousser\(aEnvoyer\.slice\(i, i \+ 200\), _tcSyncVersionIci\)/.test(page));
verifie('chaque onglet tire depuis sa version, jamais au-delà', /let version = Math\.min\(etat0\.version, _tcSyncVersionIci\);/.test(page));
verifie('l’API refuse de recréer un élément supprimé après la base, sauf « garder » ; sans base : comme avant', /\$baseSync = isset\(\$corpsSync\['base'\]\)/.test(api) && /\(int\) \$avant\['version'\] > \$baseSync/.test(api) && /empty\(\$e\['garder'\]\)/.test(api) && /'refuses' => \$refuses/.test(api), apiPath);
verifie('aucune table ni colonne ajoutée : la trace est la ligne gardée avec supprime = 1', !/ALTER TABLE|CREATE TABLE/.test((api.match(/case 'POST \/sync':[\s\S]*?case 'GET \/admin\/utilisateurs':/) || [''])[0]));
verifie('aucun regard en arrière dans les expressions (vieux Safari)', page.indexOf('(?<') < 0);

const candidats = [process.env.TC_CHROME, 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidats.find((x) => { try { return fs.existsSync(x); } catch (e) { return false; } });

async function navigateur(nom) {
  const port = 21000 + Math.floor(Math.random() * 8000);
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tc199-' + nom + '-'));
  const proc = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--disable-web-security',
    '--disable-features=BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessSendPreflights,LocalNetworkAccessChecks', '--remote-debugging-port=' + port,
    '--user-data-dir=' + profil, '--window-size=390,844', 'about:blank'], { stdio: 'ignore' });
  let pret = false;
  for (let i = 0; i < 80 && !pret; i++) { await attendre(250); try { await (await fetch('http://127.0.0.1:' + port + '/json/version')).json(); pret = true; } catch (e) {} }
  if (!pret) throw new Error('Chrome ne démarre pas (' + nom + ')');
  return {
    async onglet(url, avant) {
      const t = await (await fetch('http://127.0.0.1:' + port + '/json/new?about:blank', { method: 'PUT' })).json();
      const ws = new WebSocket(t.webSocketDebuggerUrl);
      await new Promise((r) => ws.addEventListener('open', r));
      let seq = 0; const att = new Map();
      ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && att.has(m.id)) { const p = att.get(m.id); att.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } });
      const envoyer = (method, params) => new Promise((res, rej) => { const id = ++seq; att.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params: params || {} })); });
      await envoyer('Page.enable'); await envoyer('Runtime.enable');
      await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: avant });
      await envoyer('Page.navigate', { url });
      const o = {
        async evaluer(expr) {
          const r = await envoyer('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
          if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 500));
          return r.result.value;
        }
      };
      for (let i = 0; i < 120; i++) { await attendre(250); try { if (await o.evaluer('typeof tcSyncTour === "function" && typeof events !== "undefined" && document.readyState === "complete"')) break; } catch (e) {} }
      await attendre(1500);
      return o;
    },
    fermer() { try { proc.kill(); } catch (e) {} try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {} }
  };
}

async function appel(m, c, corps, jeton) {
  const r = await fetch(API + c, { method: m, headers: Object.assign({ 'Content-Type': 'application/json' }, jeton ? { Authorization: 'Bearer ' + jeton } : {}), body: corps === undefined ? undefined : JSON.stringify(corps) });
  let d = null; try { d = await r.json(); } catch (e) {}
  return { code: r.status, d: d && (d.data || d) };
}

(async () => {
  if (!API) { titre('Contre l’API'); verifie('TC_API donnée (l’API locale en vérification)', false, 'NON JOUÉ : TC_API absent'); return fin(); }
  if (!exe) { titre('Dans Chrome'); verifie('Chrome présent', false, 'NON JOUÉ : pas de Chrome (TC_CHROME)'); return fin(); }
  const t = Date.now();
  const insc = await appel('POST', '/inscription', { email: 'e2e199.' + t + '@exemple-timecool.fr', telephone: '+3363998' + String(t).slice(-4), mot_de_passe: 'MotDePasseDeTest2026!', prenom: 'Lou', nom: 'Essai', ville: 'Lyon', code_postal: '69001' });
  const jeton = insc.d && insc.d.session && insc.d.session.jeton;
  const compte = (insc.d && insc.d.compte) || {};
  titre('Contre l’API (' + API + ')');
  if (!jeton) { verifie('compte de test créé', false, JSON.stringify(insc).slice(0, 300)); return fin(); }
  // L'API seule : base, refuses, garder, vieille page.
  const p1 = await appel('POST', '/sync', { elements: [{ type: 'rdv', uid: 'charly_ai_api1', contenu: { id: 'charly_ai_api1', title: 'Essai API', date: '2026-12-20', startH: 9, startM: 0, endH: 10, endM: 0, mode: 'user' } }] }, jeton);
  const vCree = p1.d && p1.d.version;
  const p2 = await appel('POST', '/sync', { elements: [{ type: 'rdv', uid: 'charly_ai_api1', contenu: null }] }, jeton);
  const p3 = await appel('POST', '/sync', { base: vCree, elements: [{ type: 'rdv', uid: 'charly_ai_api1', contenu: { id: 'charly_ai_api1', title: 'Essai API', date: '2026-12-20', startH: 9, startM: 0, endH: 10, endM: 0, mode: 'user' } }] }, jeton);
  const lire = async (uid) => { const r = await appel('GET', '/sync?depuis=0', undefined, jeton); const e = ((r.d && r.d.elements) || []).filter((x) => x.uid === uid).pop(); return e ? (e.supprime ? 'supprimé' : 'présent') : 'absent'; };
  verifie('supprimé après la base : pas recréé, « refuses » le dit (type, uid, version)', p3.code === 200 && Array.isArray(p3.d.refuses) && (p3.d.refuses || []).length === 1 && p3.d.refuses[0].uid === 'charly_ai_api1' && p3.d.refuses[0].version === p2.d.version && (await lire('charly_ai_api1')) === 'supprimé', JSON.stringify(p3));
  const p4 = await appel('POST', '/sync', { base: p2.d.version, elements: [{ type: 'rdv', uid: 'charly_ai_api1', contenu: { id: 'charly_ai_api1', title: 'Essai API recréé', date: '2026-12-20', startH: 9, startM: 0, endH: 10, endM: 0, mode: 'user' } }] }, jeton);
  verifie('une base qui connaît la suppression : recréé (l’utilisateur l’a refait après)', p4.code === 200 && (p4.d.refuses || []).length === 0 && (await lire('charly_ai_api1')) === 'présent', JSON.stringify(p4));
  await appel('POST', '/sync', { elements: [{ type: 'rdv', uid: 'charly_ai_api1', contenu: null }] }, jeton);
  const p5 = await appel('POST', '/sync', { base: vCree, elements: [{ type: 'rdv', uid: 'charly_ai_api1', garder: true, contenu: { id: 'charly_ai_api1', title: 'Gardé', date: '2026-12-20', startH: 9, startM: 0, endH: 10, endM: 0, mode: 'user' } }] }, jeton);
  verifie('« Le garder » (garder) : recréé même avec une vieille base', p5.code === 200 && (p5.d.refuses || []).length === 0 && (await lire('charly_ai_api1')) === 'présent', JSON.stringify(p5));
  await appel('POST', '/sync', { elements: [{ type: 'rdv', uid: 'charly_ai_api1', contenu: null }] }, jeton);
  const p6 = await appel('POST', '/sync', { elements: [{ type: 'rdv', uid: 'charly_ai_api1', contenu: { id: 'charly_ai_api1', title: 'Vieille page', date: '2026-12-20', startH: 9, startM: 0, endH: 10, endM: 0, mode: 'user' } }] }, jeton);
  verifie('une vieille page (sans base) : acceptée comme avant, aucune erreur (le défaut reste pour elle jusqu’à son rechargement)', p6.code === 200 && (p6.d.refuses || []).length === 0 && (await lire('charly_ai_api1')) === 'présent', JSON.stringify(p6));
  const p7 = await appel('POST', '/sync', { base: 0, elements: [{ type: 'rdv', uid: 'charly_ai_neuf', contenu: { id: 'charly_ai_neuf', title: 'Neuf', date: '2026-12-21', startH: 9, startM: 0, endH: 10, endM: 0, mode: 'user' } }, { type: 'rdv', uid: 'charly_ai_neuf', contenu: null }] }, jeton);
  verifie('un objet neuf et une suppression avec base : acceptés (seule la recréation d’un supprimé est refusée)', p7.code === 200 && (p7.d.refuses || []).length === 0 && (await lire('charly_ai_neuf')) === 'supprimé', JSON.stringify(p7));

  // Chrome : A, B (profils séparés), B2 (2e onglet de B).
  titre('Deux appareils et un deuxième onglet (Chrome sans tête)');
  const avant = 'if (!localStorage.getItem("tc_session_jeton")) { localStorage.setItem("tc_session_jeton", ' + JSON.stringify(jeton) + ');'
    + ' localStorage.setItem("timecool_user_account", ' + JSON.stringify(JSON.stringify({ reference: compte.reference, firstname: 'Lou', lastname: 'Essai', email: compte.email, verified: true })) + ');'
    + ' localStorage.setItem("timecool_session_active", "true"); localStorage.setItem("tc_onboarding_done", "1"); localStorage.setItem("tc_permissions_shown", "1"); }'
    + ' window.__erreurs = []; window.addEventListener("error", function (e) { window.__erreurs.push(String(e && e.message)); });';
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tc199-pages-'));
  const f = path.join(dossier, 'p.html');
  fs.writeFileSync(f, page.replace("const TC_API = 'https://api.timecool.fr';", () => 'const TC_API = ' + JSON.stringify(API) + ';'));
  const url = 'file://' + f;
  let nA = null, nB = null;
  try {
    nA = await navigateur('A'); nB = await navigateur('B');
    const A = await nA.onglet(url, avant), B1 = await nB.onglet(url, avant);
    const tour = (o) => o.evaluer('(async () => { const libre = async () => { for (let i = 0; i < 200 && _tcSyncEnCours; i++) await new Promise(r => setTimeout(r, 50)); }; await libre(); await tcSyncTour(); await libre(); return true; })()');
    const a = (o, uid) => o.evaluer('events.some(e => e.id === ' + JSON.stringify(uid) + ')');
    const creer = (o, uid, ti) => o.evaluer('(async () => { events.push({ date: "2026-12-20", startH: 10, startM: 0, endH: 11, endM: 0, title: ' + JSON.stringify(ti) + ', cat: "perso", mode: "user", id: ' + JSON.stringify(uid) + ' }); await saveEventsToStorage(); return true; })()');
    const supprimer = (o, uid) => o.evaluer('(async () => { events = events.filter(e => e.id !== ' + JSON.stringify(uid) + '); await saveEventsToStorage(); return true; })()');
    const modifier = (o, uid, ti) => o.evaluer('(async () => { const e = events.find(x => x.id === ' + JSON.stringify(uid) + '); e.title = ' + JSON.stringify(ti) + '; await saveEventsToStorage(); return true; })()');
    const dialogue = (o) => o.evaluer('(() => { const m = document.querySelector(".tc-mod"); if (!m) return null; return { titre: (m.querySelector(".tc-mod-tt") || {}).textContent, texte: (m.querySelector(".tc-mod-tx") || {}).textContent, boutons: Array.from(m.querySelectorAll("button")).map(b => b.textContent) }; })()');
    const toucher = (o, libelle) => o.evaluer('(async () => { const b = Array.from(document.querySelectorAll(".tc-mod button")).find(x => x.textContent === ' + JSON.stringify(libelle) + '); if (!b) return false; b.click(); await new Promise(r => setTimeout(r, 700)); return true; })()');
    const toast = (o) => o.evaluer('(() => { const t = document.getElementById("toast") || document.querySelector(".toast"); return t ? t.textContent : ""; })()');

    // 1. Son propre écho : A crée, B reçoit ; A supprime avant son tour suivant.
    await creer(A, 'charly_ai_s1', 'Essai un'); await tour(A); await tour(B1);
    const recu = await a(B1, 'charly_ai_s1');
    await supprimer(A, 'charly_ai_s1'); await tour(A); await tour(B1); await tour(A);
    verifie('A crée puis supprime avant son tour suivant : son propre écho ne le remet pas ; B le retire ; le serveur le garde supprimé',
      recu && !(await a(A, 'charly_ai_s1')) && !(await a(B1, 'charly_ai_s1')) && (await lire('charly_ai_s1')) === 'supprimé');
    // 2. Un deuxième onglet resté en retard (B2) : il ne le renvoie pas.
    await creer(A, 'charly_ai_s2', 'Essai deux'); await tour(A); await tour(B1);
    const B2 = await nB.onglet(url, avant); await tour(B2);
    const deux = (await a(B1, 'charly_ai_s2')) && (await a(B2, 'charly_ai_s2'));
    await supprimer(A, 'charly_ai_s2'); await tour(A); await tour(B1); await tour(B2);
    const apresB2 = await lire('charly_ai_s2');
    await tour(B1); await tour(A);
    verifie('A supprime ; B1 fait son tour, puis le 2e onglet B2 resté en retard : rien n’est renvoyé, plus aucun appareil ne l’a',
      deux && apresB2 === 'supprimé' && !(await a(B2, 'charly_ai_s2')) && !(await a(B1, 'charly_ai_s2')) && !(await a(A, 'charly_ai_s2')) && (await lire('charly_ai_s2')) === 'supprimé', apresB2);
    // 3. B a vraiment modifié l'objet, A le supprime : la question, rien ne part avant la réponse.
    await creer(A, 'charly_ai_s3', 'Essai trois'); await tour(A); await tour(B1); await tour(B2);
    await modifier(B1, 'charly_ai_s3', 'Essai trois modifié');
    await supprimer(A, 'charly_ai_s3'); await tour(A); await tour(B1);
    await attendre(500);
    const d3 = await dialogue(B1);
    verifie('B l’avait vraiment modifié : « Ce rendez-vous a été supprimé sur un autre appareil. », son nom et sa date, « Le garder » / « Le supprimer ici aussi »',
      !!d3 && d3.titre === 'Ce rendez-vous a été supprimé sur un autre appareil.' && d3.texte === '« Essai trois modifié », dimanche 20 décembre' + (new Date().getFullYear() === 2026 ? '' : ' 2026') + ' à 10h. Tu l’avais modifié ici.' && JSON.stringify(d3.boutons) === JSON.stringify(['Le garder', 'Le supprimer ici aussi']), JSON.stringify(d3));
    await tour(B1);
    const hors = await B1.evaluer('(async () => { const ov = document.querySelector(".tc-mod-ov"); if (ov) ov.click(); document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await new Promise(r => setTimeout(r, 400)); return !!document.querySelector(".tc-mod"); })()');
    verifie('sans réponse, rien ne se décide : le serveur le garde supprimé, B le garde ; un clic à côté ou Échap ne ferment pas la question',
      (await lire('charly_ai_s3')) === 'supprimé' && (await a(B1, 'charly_ai_s3')) && hors);
    await toucher(B1, 'Le garder'); await attendre(300);
    const t3 = await toast(B1);
    await tour(B1); await tour(A);
    const s3 = { serveur: await lire('charly_ai_s3'), chezA: await A.evaluer('(events.find(e => e.id === "charly_ai_s3") || {}).title || null'), chezB: await a(B1, 'charly_ai_s3') };
    verifie('« Le garder » : il revient sur le serveur et chez A, avec la modification ; Charly dit ce qu’il a fait et comment l’enlever',
      s3.serveur === 'présent' && s3.chezA === 'Essai trois modifié' && /Gardé : « Essai trois modifié »/.test(t3) && /Pour l’enlever/.test(t3), JSON.stringify(s3) + ' ' + t3);
    // 3 bis. « Le supprimer ici aussi ».
    await creer(A, 'charly_ai_s4', 'Essai quatre'); await tour(A); await tour(B1); await tour(B2);
    await modifier(B1, 'charly_ai_s4', 'Essai quatre modifié');
    await supprimer(A, 'charly_ai_s4'); await tour(A); await tour(B1); await attendre(500);
    await toucher(B1, 'Le supprimer ici aussi'); await attendre(300);
    const t4 = await toast(B1);
    await tour(B1); await tour(B2); await tour(A);
    verifie('« Le supprimer ici aussi » : retiré chez B, toujours supprimé sur le serveur ; Charly le dit',
      !(await a(B1, 'charly_ai_s4')) && (await lire('charly_ai_s4')) === 'supprimé' && /Supprimé ici aussi : « Essai quatre modifié »/.test(t4), t4);
    // 4. Une copie inchangée renvoyée par un onglet qui ne sait rien de la suppression : le serveur refuse, la page la retire.
    await creer(A, 'charly_ai_s5', 'Essai cinq'); await tour(A); await tour(B1);
    const base5 = await B1.evaluer('_tcSyncVersionIci');
    await supprimer(A, 'charly_ai_s5'); await tour(A);
    const r5 = await B1.evaluer('(async () => { const e = events.find(x => x.id === "charly_ai_s5"); const r = await TC_BACKEND.syncPousser([{ type: "rdv", uid: "charly_ai_s5", contenu: e }], ' + Number(base5) + '); return r.refuses.map(x => x.uid); })()');
    verifie('un renvoi avec une base d’avant la suppression : refusé (refuses), le serveur le garde supprimé', JSON.stringify(r5) === '["charly_ai_s5"]' && (await lire('charly_ai_s5')) === 'supprimé', JSON.stringify(r5));
    const err = (await A.evaluer('window.__erreurs')).concat(await B1.evaluer('window.__erreurs'), await B2.evaluer('window.__erreurs'));
    verifie('aucune erreur dans les pages', err.length === 0, JSON.stringify(err));
  } catch (e) { verifie('les navigateurs ont joué le parcours', false, String(e && e.stack || e)); }
  if (nA) nA.fermer(); if (nB) nB.fermer();
  try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) {}
  fin();
})();

function fin() {
  console.log('');
  console.log(ko ? 'ÉCHEC : ' + ko + ' vérification(s) sur ' + (ok + ko) + '.' : 'OK : ' + ok + ' vérifications.');
  process.exit(ko ? 1 : 0);
}
