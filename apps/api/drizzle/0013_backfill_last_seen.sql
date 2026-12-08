-- Avvio della policy di inattività: gli account già esistenti non devono
-- risultare immediatamente cancellabili perché non hanno ancora last_seen_at.
-- Impostiamo una baseline al momento della migrazione; da qui parte il conteggio
-- dei 90 giorni / 18 mesi / 24 mesi. La retention resta disabilitata via
-- INACTIVE_ACCOUNT_RETENTION_ENABLED finché privacy/termini non sono approvati.
UPDATE "users"
SET "last_seen_at" = now()
WHERE "last_seen_at" IS NULL;
