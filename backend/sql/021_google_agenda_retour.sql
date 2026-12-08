-- Mission 171a (chef, 08/12) : le retour de Google Agenda.
-- Le « jeton de synchronisation » de Google (on ne relit que ce qui a changé) et la date de la dernière relecture
-- (la relecture à l'ouverture de l'appli n'a lieu qu'au plus une fois toutes les 2 minutes).
-- Rejouable : chaque colonne n'est ajoutée que si elle manque.

SET NAMES utf8mb4;

SET @existe := (SELECT COUNT(*) FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'google_agenda' AND COLUMN_NAME = 'sync_token');
SET @sql := IF(@existe = 0, 'ALTER TABLE google_agenda ADD COLUMN sync_token VARCHAR(512) NULL AFTER depuis', 'DO 0');
PREPARE ordre FROM @sql; EXECUTE ordre; DEALLOCATE PREPARE ordre;

SET @existe := (SELECT COUNT(*) FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'google_agenda' AND COLUMN_NAME = 'relu_le');
SET @sql := IF(@existe = 0, 'ALTER TABLE google_agenda ADD COLUMN relu_le DATETIME NULL AFTER sync_token', 'DO 0');
PREPARE ordre FROM @sql; EXECUTE ordre; DEALLOCATE PREPARE ordre;

-- La page de Google où une relecture s'est arrêtée (plus de 2000 événements) : la suivante reprend là.
SET @existe := (SELECT COUNT(*) FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'google_agenda' AND COLUMN_NAME = 'page_token');
SET @sql := IF(@existe = 0, 'ALTER TABLE google_agenda ADD COLUMN page_token VARCHAR(512) NULL AFTER relu_le', 'DO 0');
PREPARE ordre FROM @sql; EXECUTE ordre; DEALLOCATE PREPARE ordre;
