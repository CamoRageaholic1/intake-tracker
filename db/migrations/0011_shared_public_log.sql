-- Migration 0011: collapse the per-account log into one shared, public log.
--
-- The Access login wall is being removed, so the app no longer has users.
-- Everything is keyed by the constant 'shared'. This also removes the two
-- account email addresses that were stored as user_key, since a public system
-- should not carry them.
--
-- Numbering starts at 0011 because 0001 through 0010 are recorded as applied
-- in d1_migrations on the production database and their files are lost.
-- Reusing those names would make wrangler try to apply them again.

UPDATE drink_logs SET user_key = 'shared';

DELETE FROM user_settings;

INSERT INTO user_settings (user_key, caffeine_target_mg, sugar_target_g)
VALUES ('shared', 1000, 50);
