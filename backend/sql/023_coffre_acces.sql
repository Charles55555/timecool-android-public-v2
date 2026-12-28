-- ═══════════════════════════════════════════════════════
-- 023 — Le coffre-fort des accès (mission 231, règles de Muse validées par Charles le 28/12)
--
-- Un accès = un site, un identifiant, un mot de passe chiffré, et le choix de l'utilisateur pour s'en servir.
--   compte_id    le compte (effacé avec lui : clé étrangère, ON DELETE CASCADE)
--   site         le site, sans « https:// » ni « www. » (ex. ameli.fr)
--   identifiant  l'identifiant sur ce site (en clair : l'utilisateur le voit dans ses réglages)
--   secret       le mot de passe, chiffré par l'API (classe Coffre : AES-256-GCM, clé du fichier de configuration).
--                Jamais renvoyé au téléphone, ni au modèle d'IA, ni écrit dans un journal.
--   mode         'demander' (Charly demande à chaque fois, par défaut) ou 'seul' (Charly s'en sert seul)
--   cree_le, modifie_le   dates (UTC, comme le reste de la base)
-- Un seul accès par compte, site et identifiant : le ranger de nouveau remplace le mot de passe.
--
-- Rejouable sans dégât : la table n'est créée que si elle manque. Rien d'autre n'est touché.
-- Retour arrière (efface tous les accès rangés) :
--   DROP TABLE IF EXISTS coffre_acces;
-- ═══════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS coffre_acces (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  compte_id   BIGINT UNSIGNED NOT NULL,
  site        VARCHAR(190) NOT NULL,
  identifiant VARCHAR(190) NOT NULL,
  secret      TEXT NOT NULL,
  mode        ENUM('demander','seul') NOT NULL DEFAULT 'demander',
  cree_le     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  modifie_le  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_coffre_acces (compte_id, site, identifiant),
  CONSTRAINT fk_coffre_acces_compte FOREIGN KEY (compte_id) REFERENCES comptes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
