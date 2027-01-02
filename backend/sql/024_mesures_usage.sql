-- ═══════════════════════════════════════════════════════
-- 024 — Mesure d'usage de l'appli, sans nom (mission 236 : quels écrans sont ouverts, où les gens s'arrêtent)
--
-- La page envoie par paquets le nom d'un écran ou d'un geste (POST /mesures). Une ligne ne garde que :
--   nom         l'écran ou le geste (liste fermée, MESURE_ECRANS et MESURE_GESTES dans l'API)
--   le          le jour et l'heure, à la minute (UTC, comme le reste de la base)
--   visite      un numéro tiré au hasard par la page à chaque ouverture de l'appli (16 chiffres hexadécimaux)
--   rang_jour   le rang du jour depuis l'inscription : 0 le jour de l'inscription, 1 le lendemain… (heure de Paris)
--   provenance  la provenance déclarée du compte (« Comment as-tu connu TimeCool ? »), NULL si non renseignée
--   appareil    web, android ou iphone
-- Rien d'autre : ni le compte, ni son nom, son téléphone, son e-mail, ni l'adresse IP, ni un texte saisi, un titre de
-- rendez-vous ou une phrase dite à Charly. Aucune clé vers comptes : une ligne ne se relie à personne.
-- Comptes de test et administrateurs : rien n'est écrit. Purge : les lignes de plus de 13 mois sont effacées par l'API.
-- Rejouable sans dégât : la table n'est créée que si elle manque. Pour revenir en arrière : DROP TABLE mesures_usage;
-- ═══════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS mesures_usage (
  id         BIGINT UNSIGNED   NOT NULL AUTO_INCREMENT,
  nom        VARCHAR(40)       NOT NULL,
  le         DATETIME          NOT NULL,
  visite     CHAR(16)          NOT NULL,
  rang_jour  SMALLINT UNSIGNED NOT NULL,
  provenance VARCHAR(40)       NULL,
  appareil   VARCHAR(10)       NOT NULL,
  PRIMARY KEY (id),
  KEY k_mesures_le (le),
  KEY k_mesures_nom_le (nom, le),
  KEY k_mesures_visite (visite)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
