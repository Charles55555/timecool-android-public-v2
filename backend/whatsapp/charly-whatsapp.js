#!/usr/bin/env node
// Mission 224 (Charles, 27/12) : Charly dans WhatsApp, étape 1. Le moteur de Charly côté serveur.
//
// Une seule source de vérité : ce script ne contient AUCUNE règle de Charly. Il charge la page de l'application (index.html)
// dans un bac à sable Node, avec un faux navigateur minimal, pose l'agenda du compte (lu dans `elements` par l'API) avec la
// synchro de la page elle-même (TC_SYNC_TYPES), tape la phrase dans charlyInput et lance la vraie charlySendMessage().
// Les réponses de Charly sont celles de l'application, mises en texte simple pour WhatsApp.
//
// Entrée (stdin, JSON) : { page, texte, prenom, nom, elements: [{type, uid, contenu}], etat }.
// Sortie (stdout, JSON) : { ok, reponses: [texte], changements: [{type, uid, contenu|null}], etat }.
// Étape 1 : texte seul, sans modèle. Une phrase que seul le modèle saurait traiter reçoit la phrase « hors étape 1 ».
'use strict';
const fs = require('fs');
const vm = require('vm');

const TYPES_LUS = ['rdv', 'contact', 'anniversaire', 'tache', 'reglage', 'groupe'];
const HORS_ETAPE = 'Ici, sur WhatsApp, je sais pour l’instant noter et lire ton agenda. Par exemple : « note dentiste demain à 10h », '
  + '« note vacances du 10 au 15 janvier » ou « qu’est-ce que j’ai demain ? ». Pour tout le reste, l’application le fait : https://timecool.fr/app';
const MAX_ATTENTE_MS = 15000;

/** Lit tout stdin. */
function lireEntree() {
  return new Promise((ok) => { let b = ''; process.stdin.setEncoding('utf8'); process.stdin.on('data', (c) => { b += c; }); process.stdin.on('end', () => ok(b)); });
}

/** Un objet qui accepte tout (propriétés, appels, new) : les éléments de la page qu'on n'affiche jamais. */
function partout(nom) {
  const f = function () { return partout(nom + '()'); };
  return new Proxy(f, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => '';
      if (k === 'then' || k === 'toJSON') return undefined;
      if (k === Symbol.iterator) return function* () {};
      if (k === 'length') return 0;
      if (['offsetParent', 'parentNode', 'parentElement', 'previousSibling', 'nextSibling', 'firstChild', 'lastChild', 'firstElementChild', 'lastElementChild',
        'nextElementSibling', 'previousElementSibling', 'ownerDocument', 'shadowRoot'].indexOf(k) > -1) return t[k] !== undefined ? t[k] : null;
      if (['offsetTop', 'offsetLeft', 'offsetHeight', 'offsetWidth', 'scrollTop', 'scrollLeft', 'scrollHeight', 'scrollWidth', 'clientHeight', 'clientWidth',
        'clientTop', 'clientLeft', 'childElementCount', 'selectionStart', 'selectionEnd'].indexOf(k) > -1) return t[k] !== undefined ? t[k] : 0;
      if (k === 'children' || k === 'childNodes') return [];
      if (['value', 'textContent', 'innerHTML', 'innerText', 'className', 'id', 'src', 'href'].indexOf(k) > -1) return t[k] !== undefined ? t[k] : '';
      if (k in t) return t[k];
      const p = partout(nom + '.' + String(k));
      t[k] = p;
      return p;
    },
    set(t, k, v) { t[k] = v; return true; },
    apply() { return partout(nom + '()'); },
    construct() { return partout('new ' + nom); }
  });
}

/** Le bac à sable : un faux navigateur minimal, puis les scripts de la page, dans l'ordre. */
function chargerPage(chemin) {
  const page = fs.readFileSync(chemin, 'utf8');
  const scripts = [];
  const re = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = re.exec(page))) { if (!/application\/(ld\+)?json/.test(m[1])) scripts.push(m[2]); }
  const stock = new Map();
  const stockage = { getItem: (k) => (stock.has(k) ? stock.get(k) : null), setItem: (k, v) => { stock.set(k, String(v)); }, removeItem: (k) => { stock.delete(k); },
    clear: () => stock.clear(), key: (i) => [...stock.keys()][i] || null, get length() { return stock.size; } };
  const elements = new Map();
  const document = partout('document');
  document.getElementById = (id) => { if (!elements.has(id)) elements.set(id, partout('#' + id)); return elements.get(id); };
  document.querySelector = (s) => partout('qs(' + s + ')');
  document.querySelectorAll = () => [];
  document.getElementsByClassName = () => [];
  document.getElementsByTagName = () => [];
  document.createElement = (t) => partout('<' + t + '>');
  document.addEventListener = () => {};
  document.readyState = 'loading';
  // Les minuteurs de la page tournent vite et ne retiennent pas le processus : il s'arrête quand la réponse est écrite.
  const minuteur = (f, ms) => { const t = setTimeout(() => { try { if (typeof f === 'function') f(); } catch (e) {} }, Math.min(Number(ms) || 0, 30)); t.unref(); return t; };
  const ctx = {
    console: { log() {}, info() {}, warn() {}, error() {}, debug() {} }, document, localStorage: stockage, sessionStorage: stockage,
    navigator: { userAgent: 'TimeCool-WhatsApp', language: 'fr-FR', languages: ['fr-FR'], onLine: true, clipboard: partout('clipboard'), mediaDevices: partout('md') },
    location: { href: 'https://timecool.fr/app/', origin: 'https://timecool.fr', pathname: '/app/', search: '', hash: '', hostname: 'timecool.fr', protocol: 'https:', reload() {}, replace() {}, assign() {} },
    history: { pushState() {}, replaceState() {}, back() {} },
    setTimeout: minuteur, clearTimeout: (t) => { try { clearTimeout(t); } catch (e) {} }, setInterval: () => 0, clearInterval() {},
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    fetch: async () => { throw new Error('hors ligne'); },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {} }),
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    getComputedStyle: () => partout('style'), scrollTo() {}, alert() {}, confirm: () => false, prompt: () => null,
    atob: (s) => Buffer.from(s, 'base64').toString('binary'), btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    TextEncoder, TextDecoder, URL, URLSearchParams, crypto: require('crypto').webcrypto, performance, Intl, structuredClone, queueMicrotask, AbortController,
    Blob: function () {}, FileReader: function () {}, Image: function () {}, Audio: function () {},
    IntersectionObserver: function () { return { observe() {}, disconnect() {}, unobserve() {} }; },
    MutationObserver: function () { return { observe() {}, disconnect() {} }; },
    ResizeObserver: function () { return { observe() {}, disconnect() {} }; },
    Notification: { permission: 'denied', requestPermission: async () => 'denied' },
    innerWidth: 390, innerHeight: 844, devicePixelRatio: 2, screen: { width: 390, height: 844 }
  };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; ctx.top = ctx; ctx.parent = ctx;
  vm.createContext(ctx);
  scripts.forEach((s, i) => vm.runInContext(s, ctx, { filename: 'page-' + (i + 1) + '.js' }));
  return { ctx, page };
}

/** Les variables d'état de la page (« let _tcXxx » au premier niveau) : ce qui doit survivre d'un message à l'autre. */
function nomsDEtat(page) {
  const noms = [];
  const re = /^(?:let|var) (_tc[^\n]*)$/gm;
  let m;
  while ((m = re.exec(page))) {
    const r2 = /(?:^|,)\s*(_tc[A-Za-z0-9_]+)\s*(?==|;|,|$)/g;
    let n2;
    while ((n2 = r2.exec(m[1]))) if (noms.indexOf(n2[1]) < 0) noms.push(n2[1]);
  }
  return noms;
}

/** En JSON, sans fonctions ni éléments de page ; un rendez-vous de l'agenda devient { __tcEvt: id } (il est relié de nouveau au retour). */
function serialiser(v, agenda, profondeur) {
  if (profondeur > 8) return undefined;
  if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return v;
  if (typeof v !== 'object') return undefined;
  if (agenda.has(v)) return { __tcEvt: String(v.id) };
  if (Array.isArray(v)) return v.map((x) => { const s = serialiser(x, agenda, profondeur + 1); return s === undefined ? null : s; });
  const proto = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null && !(proto && proto.constructor && proto.constructor.name === 'Object')) return undefined;
  const o = {};
  for (const k of Object.keys(v)) { const s = serialiser(v[k], agenda, profondeur + 1); if (s !== undefined) o[k] = s; }
  return o;
}
function relier(v, parId) {
  if (Array.isArray(v)) return v.map((x) => relier(x, parId));
  if (v && typeof v === 'object') {
    if (Object.keys(v).length === 1 && typeof v.__tcEvt === 'string') return parId.get(v.__tcEvt) || null;
    const o = {};
    for (const k of Object.keys(v)) o[k] = relier(v[k], parId);
    return o;
  }
  return v;
}

/** Une bulle de Charly en texte WhatsApp : sans balises, la carte proposée en lignes lisibles, et comment la valider. */
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function jourLisible(iso) {
  const p = String(iso).split('-').map(Number);
  const d = new Date(p[0], p[1] - 1, p[2]);
  const t = JOURS[d.getDay()] + ' ' + (d.getDate() === 1 ? '1er' : d.getDate()) + ' ' + MOIS[d.getMonth()] + ' ' + d.getFullYear();
  return t;
}
function heure(h, m) { return Number(h) + 'h' + (Number(m) ? String(m).padStart(2, '0') : ''); }
function texteWhatsApp(contenu) {
  let t = String(contenu || '');
  t = t.replace(/\[AGENDA\]([\s\S]*?)\[\/AGENDA\]/g, (tout, bloc) => {
    const lignes = bloc.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const m = l.match(/^(\d{4}-\d{2}-\d{2})(?:\s*>\s*(\d{4}-\d{2}-\d{2}))?\s*\|\s*(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})\s*\|\s*([^|]+?)\s*(?:\|.*)?$/);
      if (!m) return '';
      const quand = m[2] ? 'du ' + jourLisible(m[1]) + ' au ' + jourLisible(m[2]) : jourLisible(m[1]);
      const entiere = Number(m[3]) === 0 && Number(m[4]) === 0 && Number(m[5]) === 23 && Number(m[6]) === 59;
      return '📅 ' + quand.charAt(0).toUpperCase() + quand.slice(1) + ', ' + (entiere ? 'toute la journée' : heure(m[3], m[4]) + '-' + heure(m[5], m[6])) + ' : ' + m[7];
    }).filter(Boolean);
    return lignes.length ? '\n' + lignes.join('\n') + '\nRéponds « oui » pour l’ajouter à ton agenda, ou « non ».' : '';
  });
  t = t.replace(/\[EVENT\][\s\S]*?\[\/EVENT\]/g, '');
  t = t.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li)>/gi, '\n').replace(/<[^>]+>/g, '');
  t = t.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&');
  t = t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (/^❌\s*Erreur/.test(t)) t = HORS_ETAPE;
  return t.length > 4000 ? t.slice(0, 3990) + '…' : t;
}

async function principal() {
  const entree = JSON.parse(await lireEntree() || '{}');
  const { ctx, page } = chargerPage(entree.page);
  const run = (c) => vm.runInContext(c, ctx);
  const garde = setInterval(() => {}, 1000);   // le processus vit tant que Charly répond

  // Charly prêt, sans modèle à l'étape 1 ; le compte (prénom) ; une conversation de l'application, pas la démonstration.
  run('charlyIA.config.enabled = true; charlyIA.config.demoMode = false; mode = "user"; tcCharlyPret = function () { return true; };');
  ctx.__horsEtape = HORS_ETAPE;
  run('callOpenAI = async function () { return __horsEtape; };');
  ctx.__compte = { prenom: String(entree.prenom || ''), nom: String(entree.nom || '') };
  run('userAccount = { prenom: __compte.prenom, firstname: __compte.prenom, nom: __compte.nom, lastname: __compte.nom };');

  // L'agenda du compte, posé par la synchro de la page (mêmes règles que sur le téléphone).
  const parType = {};
  (Array.isArray(entree.elements) ? entree.elements : []).forEach((e) => {
    if (e && TYPES_LUS.indexOf(e.type) > -1 && e.contenu && typeof e.contenu === 'object') (parType[e.type] = parType[e.type] || []).push(e.contenu);
  });
  const types = run('Object.keys(TC_SYNC_TYPES)').filter((t) => TYPES_LUS.indexOf(t) > -1);
  ctx.__parType = parType;
  run('events.length = 0;');
  for (const t of types) { ctx.__t = t; await run('Promise.resolve(TC_SYNC_TYPES[__t].poser((__parType[__t] || []).slice()))'); }
  const avant = {};
  for (const t of types) {
    ctx.__t = t;
    const liste = run('(TC_SYNC_TYPES[__t].lire() || []).map(function (o) { return [String(TC_SYNC_TYPES[__t].id(o)), JSON.stringify(o)]; })');
    avant[t] = new Map(liste);
  }

  // La conversation et l'état d'avant (questions en attente, carte proposée...), reliés au nouvel agenda.
  const parId = new Map(run('events').map((e) => [String(e.id), e]));
  const etat = entree.etat && typeof entree.etat === 'object' ? entree.etat : {};
  ctx.__hist = relier(Array.isArray(etat.history) ? etat.history : [], parId);
  run('charlyIA.history = __hist; charlyIA._historiqueCharge = true;');
  const noms = nomsDEtat(page);
  const depart = {};
  for (const n of noms) { try { depart[n] = JSON.stringify(serialiser(run(n), new Set(run('events')), 0)); } catch (e) {} }
  for (const n of Object.keys(etat.globales || {})) {
    if (noms.indexOf(n) < 0) continue;
    ctx.__v = relier(etat.globales[n], parId);
    try { run(n + ' = __v;'); } catch (e) {}
  }

  // La phrase, tapée comme dans l'application.
  const debut = run('charlyIA.history.length');
  ctx.__texte = String(entree.texte || '').slice(0, 2000);
  run('document.getElementById("charlyInput").value = __texte;');
  await run('charlySendMessage()');
  // Charly a fini quand il n'attend plus rien et que la conversation ne bouge plus.
  let stable = 0, dernier = -1;
  const t0 = Date.now();
  while (Date.now() - t0 < MAX_ATTENTE_MS) {
    await new Promise((r) => setTimeout(r, 50));
    const n = run('charlyIA.history.length'), occupe = run('!!charlyIA.isLoading');
    if (!occupe && n === dernier) { stable += 50; if (stable >= 300) break; } else stable = 0;
    dernier = n;
  }

  const nouveaux = run('charlyIA.history').slice(debut);
  const reponses = nouveaux.filter((m) => m && (m.role === 'assistant' || m.role === 'system_info'))
    .map((m) => texteWhatsApp(m.content)).filter((t) => t);

  // Ce qui a changé dans l'agenda : à écrire dans `elements` (le téléphone le reçoit à la synchro suivante).
  const changements = [];
  for (const t of types) {
    // Les réglages sont lus (Charly s'en sert) mais jamais réécrits d'ici : la conversation WhatsApp ne se mêle pas à celle de
    // l'application, et un réglage ne change pas à l'étape 1.
    if (t === 'reglage') continue;
    ctx.__t = t;
    const apres = new Map(run('(TC_SYNC_TYPES[__t].lire() || []).map(function (o) { return [String(TC_SYNC_TYPES[__t].id(o)), JSON.stringify(o)]; })'));
    apres.forEach((json, id) => { if (avant[t].get(id) !== json) changements.push({ type: t, uid: id, contenu: JSON.parse(json) }); });
    avant[t].forEach((json, id) => { if (!apres.has(id)) changements.push({ type: t, uid: id, contenu: null }); });
  }

  // L'état gardé pour le message suivant : les 40 derniers messages, et les variables qui ont changé.
  const agenda = new Set(run('events'));
  const history = serialiser(run('charlyIA.history').slice(-40), agenda, 0) || [];
  const globales = {};
  for (const n of noms) {
    let s;
    try { s = JSON.stringify(serialiser(run(n), agenda, 0)); } catch (e) { continue; }
    if (s !== undefined && s !== depart[n]) globales[n] = s === undefined ? null : JSON.parse(s);
  }
  clearInterval(garde);
  process.stdout.write(JSON.stringify({ ok: true, reponses, changements, etat: { history, globales } }));
}

if (require.main === module) {
  principal().then(() => process.exit(0)).catch((e) => {
    process.stdout.write(JSON.stringify({ ok: false, erreur: String(e && e.message || e).slice(0, 200) }));
    process.exit(1);
  });
}
module.exports = { texteWhatsApp, HORS_ETAPE };
