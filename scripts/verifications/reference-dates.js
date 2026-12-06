// Mission 155 : la table de référence des dates de Charles (02/12/2026, son « 1 » ; ligne « le jour d’aujourd’hui nommé » : son
// choix A), écrite À PART du code de la page. Partagée par la batterie (verif-batterie-dates154bis) et par le contrôle de nuit
// (scripts/controle-dates-nuit) : une erreur de la page ne peut pas se recopier dans l’attendu.
// attendu(expression, maintenant, heure?) → { date: 'AAAA-MM-JJ' } | { demande: true } (Charly doit demander) | null (hors table)
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const NOMBRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, vingt: 20, trente: 30 };
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const jour = (a, m, j) => new Date(a, m, j, 12, 0, 0);
const plusJours = (d, n) => jour(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dernierDuMois = (a, m) => new Date(a, m + 1, 0, 12).getDate();
const plusMois = (d, n) => { const ma = new Date(d.getFullYear(), d.getMonth() + n, 1, 12); return jour(ma.getFullYear(), ma.getMonth(), Math.min(d.getDate(), dernierDuMois(ma.getFullYear(), ma.getMonth()))); };
const sansAccents = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
const nombre = (x) => (/^\d+$/.test(x) ? Number(x) : NOMBRES[x]);
function attendu(expr, maintenant, heure) {
  const t = sansAccents(expr);
  const auj = jour(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  let m;
  if (/^(aujourd hui|ce matin|ce soir)$/.test(t)) return { date: iso(auj) };
  if (t === 'demain') return { date: iso(plusJours(auj, 1)) };
  if (t === 'apres demain') return { date: iso(plusJours(auj, 2)) };
  if ((m = /^dans (\w+) jours?$/.exec(t)) && nombre(m[1])) { const n = nombre(m[1]); return { date: iso(plusJours(auj, n === 8 ? 7 : n === 15 ? 14 : n)) }; }
  if ((m = /^dans (\w+) semaines?$/.exec(t)) && nombre(m[1])) return { date: iso(plusJours(auj, 7 * nombre(m[1]))) };
  if ((m = /^dans (\w+) mois$/.exec(t)) && nombre(m[1])) return { date: iso(plusMois(auj, nombre(m[1]))) };
  if ((m = /^dans (\w+) ans?$/.exec(t)) && nombre(m[1])) return { date: iso(plusMois(auj, 12 * nombre(m[1]))) };
  if ((m = /^(ce |le )?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: (prochain|en huit|en quinze))?$/.exec(t))) {
    let n = (JOURS.indexOf(m[2]) - auj.getDay() + 7) % 7;
    // Le jour d'aujourd'hui nommé (choix A de Charles, 02/12) : « prochain » = +7 ; « ce mercredi » = aujourd'hui ; seul, avec une heure
    // déjà passée (ou l'heure même) = +7, sinon aujourd'hui.
    if (n === 0 && m[3]) n = 7;
    else if (n === 0 && m[1] !== 'ce ' && heure !== undefined && heure * 60 <= maintenant.getHours() * 60 + maintenant.getMinutes()) n = 7;
    if (m[3] === 'en huit') n += 7; if (m[3] === 'en quinze') n += 14;
    return { date: iso(plusJours(auj, n)) };
  }
  if (t === 'ce week end') return { date: iso(plusJours(auj, auj.getDay() === 6 || auj.getDay() === 0 ? 0 : 6 - auj.getDay())) };
  if (/^(la semaine prochaine|le mois prochain|bientot)$/.test(t)) return { demande: true };
  m = /^(?:le )?(?:(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) )?(?:le )?(\d{1,2})(?:er)?(?:(?:\/| )(\d{1,2}|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?:(?:\/| )(\d{4}))?)?$/.exec(t);
  if (m) {
    const num = Number(m[2]);
    const moisDit = m[3] === undefined ? null : (/^\d+$/.test(m[3]) ? Number(m[3]) - 1 : MOIS.indexOf(m[3]));
    const an = m[4] ? Number(m[4]) : null;
    let d = null;
    if (moisDit === null) {
      if (num === auj.getDate()) return { demande: true };       // « le 2 » dit le 2
      for (let k = 0; k < 14 && !d; k++) { const ma = new Date(auj.getFullYear(), auj.getMonth() + k, 1, 12); if (num <= dernierDuMois(ma.getFullYear(), ma.getMonth())) { const c = jour(ma.getFullYear(), ma.getMonth(), num); if (c > auj) d = c; } }
    } else {
      if (an) { if (num > dernierDuMois(an, moisDit)) return { demande: true }; d = jour(an, moisDit, num); if (d < auj) return { demande: true }; }
      else {
        let y = auj.getFullYear();
        if (num > dernierDuMois(y, moisDit) && num > dernierDuMois(y + 1, moisDit)) return { demande: true };
        let c = num <= dernierDuMois(y, moisDit) ? jour(y, moisDit, num) : null;
        if (c && iso(c) === iso(auj)) return { demande: true };   // « le 2 décembre » dit le 2 décembre
        if (!c || c < auj) { y++; c = num <= dernierDuMois(y, moisDit) ? jour(y, moisDit, num) : null; }
        if (!c) return { demande: true };
        d = c;
      }
    }
    if (!d) return null;
    if (m[1] && JOURS.indexOf(m[1]) !== d.getDay()) return { demande: true };
    return { date: iso(d) };
  }
  return null;
}
// Mission 159 (Charles, 06/12) : « quand suis-je libre cette semaine ? ». Le dimanche, et le samedi à partir de 18h, Charly demande
// « Tu parles de la semaine à venir ou de cette fin de semaine ? » ; les autres jours, jamais. La réponse donne :
//   'a venir' : du lundi qui vient au dimanche d'après ; 'fin' : d'aujourd'hui au dimanche (aujourd'hui, le dimanche) ;
//   'soir' et 'aujourd hui' : aujourd'hui seulement.
// semaine159(maintenant, choix?) → { question: bool } sans choix ; { debut: 'AAAA-MM-JJ', fin: 'AAAA-MM-JJ' } avec un choix.
function semaine159(maintenant, choix) {
  const auj = jour(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  const j = auj.getDay();
  if (!choix) return { question: j === 0 || (j === 6 && maintenant.getHours() >= 18) };
  if (choix === 'a venir') { const lundi = plusJours(auj, j === 0 ? 1 : 8 - j); return { debut: iso(lundi), fin: iso(plusJours(lundi, 6)) }; }
  if (choix === 'fin') return { debut: iso(auj), fin: iso(plusJours(auj, j === 0 ? 0 : 7 - j)) };
  return { debut: iso(auj), fin: iso(auj) };
}
module.exports = { attendu, iso, jour, plusJours, dernierDuMois, plusMois, sansAccents, JOURS, MOIS, MOIS_FR, semaine159 };
