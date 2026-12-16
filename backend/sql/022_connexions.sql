-- ═══════════════════════════════════════════════════════
-- 022 — Les 5 dernières connexions de chaque inscrit (mission 200 : page administrateur, onglet « Utilisateurs »)
--
-- Une connexion = un passage après au moins 30 minutes sans activité du compte (notée par l'API : connexionNoter).
-- Jamais une ligne par clic. On garde au plus les 5 plus récentes par compte ; elles partent avec le compte
-- (clé étrangère, ON DELETE CASCADE : « Supprimer mon compte » et la suppression par l'administrateur les effacent).
--
--   compte_id   le compte
--   le          date et heure de la connexion (UTC, comme le reste de la base)
--
-- Reprise de l'existant : chaque compte reçoit une ligne, son dernier passage connu (sessions.vu_le), s'il vient plus
-- de 30 minutes après l'inscription (sinon c'est l'inscription elle-même : la page dit « Jamais revenu »).
-- Rejouable sans dégât : la table n'est créée que si elle manque ; la reprise ne touche que les comptes sans ligne.
-- ═══════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS connexions (
  compte_id BIGINT UNSIGNED NOT NULL,
  le        DATETIME NOT NULL,
  PRIMARY KEY (compte_id, le),
  CONSTRAINT fk_connexions_compte FOREIGN KEY (compte_id) REFERENCES comptes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO connexions (compte_id, le)
SELECT s.compte_id, MAX(s.vu_le)
  FROM sessions s
  JOIN comptes c ON c.id = s.compte_id
 WHERE s.vu_le > c.cree_le + INTERVAL 30 MINUTE
   AND NOT EXISTS (SELECT 1 FROM connexions x WHERE x.compte_id = s.compte_id)
 GROUP BY s.compte_id;
