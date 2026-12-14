-- Le journal d'audit ne peut qu'être complété : toute modification ou suppression
-- de ligne est refusée par la base, quelle que soit l'application qui se connecte.
CREATE FUNCTION audit_logs_ajout_seul() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs est en ajout seul : % refusé', TG_OP;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER audit_logs_sans_modification
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION audit_logs_ajout_seul();
