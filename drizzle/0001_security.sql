-- Kontrol yang ditegakkan database: isolasi baris per izin, pemisahan tugas, persetujuan, dan jejak yang tidak dapat diubah.
CREATE FUNCTION app_scope() RETURNS text LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('app.scope', true), ''), 'none') $$;
CREATE FUNCTION app_user() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;
CREATE FUNCTION app_trainer() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT CASE WHEN app_scope() = 'trainer' THEN nullif(current_setting('app.trainer_id', true), '')::uuid END $$;
CREATE FUNCTION app_signed_in() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT app_scope() IN ('staff','trainer','system') $$;
CREATE FUNCTION app_can(VARIADIC wanted text[]) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT app_scope() = 'system' OR (app_scope() = 'staff' AND string_to_array(coalesce(current_setting('app.perms', true), ''), ',') && wanted) $$;
-- Hanya berlaku di dalam execute_deletion yang berjalan sebagai pemilik skema; akun aplikasi tidak dapat menyalakannya sendiri.
CREATE FUNCTION app_erasing() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT coalesce(current_setting('app.erasure', true), '') = 'on' AND current_user = (SELECT pg_get_userbyid(c.relowner) FROM pg_class c WHERE c.oid = 'audit_logs'::regclass) $$;

-- Pemeriksa lintas tabel berjalan sebagai pemilik skema supaya kebijakan tidak saling memanggil tanpa akhir.
CREATE FUNCTION app_owns_assignment(a uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$ SELECT EXISTS (SELECT 1 FROM trainer_assignments x WHERE x.id = a AND x.trainer_id = app_trainer()) $$;
CREATE FUNCTION app_shared_file(f uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$ SELECT EXISTS (SELECT 1 FROM knowledge_assets k WHERE k.file_id = f AND k.shared_with_trainers AND k.status = 'approved' AND k.deleted_at IS NULL AND (k.expires_on IS NULL OR k.expires_on >= current_date)) $$;
CREATE FUNCTION app_file_class(c text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT CASE c WHEN 'professional' THEN app_can('documents.professional') WHEN 'photo' THEN app_can('trainers.read') WHEN 'cv' THEN app_can('cv.read') WHEN 'confidential' THEN app_can('admin_data.read')
    WHEN 'proposal' THEN app_can('proposals.read') WHEN 'contract' THEN app_can('contracts.read') WHEN 'invoice' THEN app_can('invoices.read') WHEN 'knowledge' THEN app_can('knowledge.read') ELSE app_scope() = 'system' END $$;

DO $$
DECLARE t text; r text[];
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'schema_migrations' LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY system_all ON %I USING (app_scope() = ''system'') WITH CHECK (app_scope() = ''system'')', t);
  END LOOP;
  -- tabel | izin baca | izin tulis | akses trainer atas datanya sendiri (- tidak ada, r baca, ri baca dan tambah, ru baca dan ubah, rw penuh)
  FOREACH r SLICE 1 IN ARRAY ARRAY[
    ['users','users.write,audit.read','users.write','-'], ['user_roles','users.write,audit.read','users.write','-'],
    ['security_events','audit.read,incidents.read','-','-'],
    ['trainer_invitations','invitations.read','invitations.write','-'], ['invitation_events','invitations.read','invitations.write','-'],
    ['trainer_contacts','trainers.contact','trainers.write','rw'],
    ['trainer_education','trainers.read','trainers.verify','rw'], ['trainer_employment','trainers.read','trainers.verify','rw'], ['trainer_experiences','trainers.read','trainers.verify','rw'], ['trainer_certifications','trainers.read','trainers.verify','rw'], ['trainer_publications','trainers.read','trainers.verify','rw'], ['trainer_competencies','trainers.read','trainers.verify','rw'],
    ['competency_assessments','trainers.read','trainers.verify','r'], ['document_verifications','trainers.read','trainers.verify','r'], ['profile_reviews','trainers.read','trainers.verify,trainers.write','r'],
    ['trainer_administrative','admin_data.read','admin_data.write','rw'],
    ['trainer_cv_versions','cv.read','cv.write','rw'], ['trainer_cv_approvals','cv.read','-','ri'],
    ['consent_records','consents.read','-','ri'], ['consent_withdrawals','consents.read','privacy.write','ri'],
    ['client_requirements','requirements.read','requirements.write','-'], ['requirement_competencies','requirements.read','requirements.write','-'], ['requirement_certifications','requirements.read','requirements.write','-'],
    ['trainer_matching_results','requirements.read','matching.run','-'], ['trainer_matching_evidence','requirements.read','matching.run','-'],
    ['proposal_records','proposals.read','proposals.write,proposals.approve,proposals.finalize','-'], ['proposal_trainer_candidates','proposals.read','proposals.write','ru'], ['proposal_cv_approvals','proposals.read,consents.read','proposals.write','ru'],
    ['data_disclosures','consents.read,proposals.read','proposals.finalize','r'],
    ['trainer_availability','assignments.read,requirements.read','assignments.write','rw'], ['trainer_assignments','assignments.read','assignments.write','ru'], ['assignment_confirmations','assignments.read','-','ri'],
    ['trainer_evaluations','evaluations.read','evaluations.write,evaluations.verify','rw'], ['trainer_development_plans','trainers.read','development.write','rw'],
    ['trainer_contracts','contracts.read','contracts.write','ru'], ['trainer_nda','contracts.read','contracts.write','ru'], ['conflict_of_interest','trainers.read','trainers.verify,contracts.write','rw'],
    ['trainer_fee_rates','fees.read','fees.write,fees.approve','ri'], ['trainer_invoices','invoices.read','invoices.verify,invoices.approve,payments.record','ri'], ['trainer_payments','invoices.read','payments.record','r'],
    ['knowledge_assets','knowledge.read','knowledge.write','rw'], ['notification_logs','notifications.read','notifications.write','r'],
    ['integration_events','integrations.write,audit.read','-','-'],
    ['ai_prompt_versions','ai.use,ai.configure,audit.read','ai.configure','-'], ['ai_processing_jobs','ai.use,ai.configure,privacy.read','ai.use','ru'], ['ai_usage_logs','ai.configure,reports.read,privacy.read','-','-'],
    ['data_subject_requests','privacy.read','privacy.write','ri'], ['data_retention_policies','privacy.read','privacy.write','-'], ['data_deletion_requests','privacy.read','privacy.write,privacy.approve','-'], ['legal_holds','privacy.read','privacy.write','-'],
    ['privacy_registers','privacy.read','privacy.write,privacy.approve','-'], ['security_incidents','incidents.read','incidents.write','-'], ['incident_events','incidents.read','incidents.write','-'], ['audit_logs','audit.read','-','-']
  ] LOOP
    EXECUTE format('CREATE POLICY staff_read ON %I FOR SELECT USING (app_can(VARIADIC %L::text[]))', r[1], string_to_array(r[2], ','));
    IF r[3] <> '-' THEN
      EXECUTE format('CREATE POLICY staff_insert ON %I FOR INSERT WITH CHECK (app_can(VARIADIC %L::text[]))', r[1], string_to_array(r[3], ','));
      EXECUTE format('CREATE POLICY staff_update ON %I FOR UPDATE USING (app_can(VARIADIC %L::text[])) WITH CHECK (app_can(VARIADIC %L::text[]))', r[1], string_to_array(r[3], ','), string_to_array(r[3], ','));
      EXECUTE format('CREATE POLICY staff_delete ON %I FOR DELETE USING (app_can(VARIADIC %L::text[]))', r[1], string_to_array(r[3], ','));
    END IF;
    IF r[4] <> '-' THEN EXECUTE format('CREATE POLICY own_read ON %I FOR SELECT USING (trainer_id = app_trainer())', r[1]); END IF;
    IF r[4] IN ('ri','rw') THEN EXECUTE format('CREATE POLICY own_insert ON %I FOR INSERT WITH CHECK (trainer_id = app_trainer())', r[1]); END IF;
    IF r[4] IN ('ru','rw') THEN EXECUTE format('CREATE POLICY own_update ON %I FOR UPDATE USING (trainer_id = app_trainer()) WITH CHECK (trainer_id = app_trainer())', r[1]); END IF;
    IF r[4] = 'rw' THEN EXECUTE format('CREATE POLICY own_delete ON %I FOR DELETE USING (trainer_id = app_trainer())', r[1]); END IF;
  END LOOP;
  FOREACH t IN ARRAY ARRAY['roles','permissions','role_permissions','competency_taxonomy','consent_texts','notification_templates','integration_configs','system_settings'] LOOP
    EXECUTE format('CREATE POLICY signed_in_read ON %I FOR SELECT USING (app_signed_in())', t);
  END LOOP;
END $$;
DROP POLICY own_read ON trainer_contracts;
CREATE POLICY own_read ON trainer_contracts FOR SELECT USING (trainer_id = app_trainer() AND status <> 'draft');
CREATE POLICY shared_read ON knowledge_assets FOR SELECT USING (app_scope() = 'trainer' AND shared_with_trainers AND status = 'approved' AND deleted_at IS NULL AND (expires_on IS NULL OR expires_on >= current_date));

CREATE POLICY self_read ON users FOR SELECT USING (app_signed_in() AND id = app_user());
CREATE POLICY staff_read ON trainer_profiles FOR SELECT USING (app_can('trainers.read'));
CREATE POLICY staff_update ON trainer_profiles FOR UPDATE USING (app_can('trainers.write','trainers.verify')) WITH CHECK (app_can('trainers.write','trainers.verify'));
CREATE POLICY own_read ON trainer_profiles FOR SELECT USING (id = app_trainer());
CREATE POLICY own_update ON trainer_profiles FOR UPDATE USING (id = app_trainer()) WITH CHECK (id = app_trainer());
-- Dokumen identitas, pajak, dan rekening hanya terbuka bagi pemegang admin_data.read.
CREATE POLICY staff_read ON trainer_documents FOR SELECT USING (CASE classification WHEN 'confidential' THEN app_can('admin_data.read') ELSE app_can('documents.professional') END);
CREATE POLICY staff_update ON trainer_documents FOR UPDATE USING (CASE classification WHEN 'confidential' THEN app_can('admin_data.write') ELSE app_can('trainers.verify') END);
CREATE POLICY own_all ON trainer_documents USING (trainer_id = app_trainer()) WITH CHECK (trainer_id = app_trainer());
CREATE POLICY staff_read ON files FOR SELECT USING (app_file_class(classification));
CREATE POLICY staff_insert ON files FOR INSERT WITH CHECK (app_file_class(classification));
CREATE POLICY own_read ON files FOR SELECT USING (trainer_id = app_trainer() OR (app_scope() = 'trainer' AND app_shared_file(id)));
CREATE POLICY own_insert ON files FOR INSERT WITH CHECK (trainer_id = app_trainer() AND classification IN ('professional','photo','confidential','invoice','knowledge','cv'));
CREATE POLICY notice_read ON privacy_notices FOR SELECT USING (status = 'published' OR app_can('privacy.read'));
CREATE POLICY notice_insert ON privacy_notices FOR INSERT WITH CHECK (app_can('privacy.write'));
CREATE POLICY notice_update ON privacy_notices FOR UPDATE USING (app_can('privacy.write'));
CREATE POLICY consent_text_write ON consent_texts FOR INSERT WITH CHECK (app_can('privacy.write'));
CREATE POLICY consent_text_retire ON consent_texts FOR UPDATE USING (app_can('privacy.write'));
CREATE POLICY taxonomy_insert ON competency_taxonomy FOR INSERT WITH CHECK (app_can('taxonomy.write'));
CREATE POLICY taxonomy_update ON competency_taxonomy FOR UPDATE USING (app_can('taxonomy.write'));
CREATE POLICY template_update ON notification_templates FOR UPDATE USING (app_can('notifications.write'));
CREATE POLICY integration_update ON integration_configs FOR UPDATE USING (app_can('integrations.write'));
CREATE POLICY settings_insert ON system_settings FOR INSERT WITH CHECK (app_can('settings.write') OR (key LIKE 'ai.%' AND app_can('ai.configure')));
CREATE POLICY settings_update ON system_settings FOR UPDATE USING (app_can('settings.write') OR (key LIKE 'ai.%' AND app_can('ai.configure')));
CREATE POLICY staff_read ON training_events FOR SELECT USING (app_can('assignments.read'));
CREATE POLICY staff_insert ON training_events FOR INSERT WITH CHECK (app_can('assignments.write'));
CREATE POLICY staff_delete ON training_events FOR DELETE USING (app_can('assignments.write'));
CREATE POLICY own_read ON training_events FOR SELECT USING (app_scope() = 'trainer' AND app_owns_assignment(assignment_id));
CREATE POLICY staff_read ON intellectual_property_rights FOR SELECT USING (app_can('knowledge.read'));
CREATE POLICY staff_insert ON intellectual_property_rights FOR INSERT WITH CHECK (app_can('knowledge.write'));
CREATE POLICY staff_update ON intellectual_property_rights FOR UPDATE USING (app_can('knowledge.write'));
CREATE POLICY own_read ON intellectual_property_rights FOR SELECT USING (app_scope() = 'trainer' AND EXISTS (SELECT 1 FROM knowledge_assets k WHERE k.id = asset_id AND k.trainer_id = app_trainer()));
-- Tabel pendukung yang ditulis sebagai akibat tindakan sah lain.
CREATE POLICY signed_in_write ON number_sequences USING (app_signed_in()) WITH CHECK (app_signed_in());
CREATE POLICY signed_in_insert ON jobs FOR INSERT WITH CHECK (app_signed_in());
CREATE POLICY signed_in_insert ON notification_logs FOR INSERT WITH CHECK (app_signed_in());
CREATE POLICY signed_in_insert ON security_events FOR INSERT WITH CHECK (app_signed_in());

CREATE FUNCTION user_label(u uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$ SELECT name FROM users WHERE id = u AND app_signed_in() $$;
CREATE FUNCTION trainer_email(t uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$ SELECT email FROM trainer_contacts WHERE trainer_id = t AND app_signed_in() $$;
-- Keadaan tata kelola tanpa membuka isi registernya kepada peran yang tidak berwenang membacanya.
CREATE FUNCTION governance_state() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN app_signed_in() THEN jsonb_build_object('approved', (SELECT coalesce(jsonb_agg(code), '[]') FROM privacy_registers WHERE status = 'approved' AND deleted_at IS NULL AND (review_on IS NULL OR review_on >= current_date)), 'notice', EXISTS (SELECT 1 FROM privacy_notices WHERE status = 'published'),
    'roles', (SELECT count(DISTINCT r.role_code) FROM user_roles r JOIN users u ON u.id = r.user_id WHERE u.status = 'active' AND r.role_code IN ('trainer_admin','trainer_verifier','management_approver','finance_officer','dpo')), 'validated', (SELECT count(*) FROM data_retention_policies WHERE validated AND deleted_at IS NULL)) END $$;
CREATE FUNCTION sync_invitation(t uuid, new_status text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH x AS (UPDATE trainer_invitations SET status = new_status, updated_at = now() WHERE trainer_id = t AND status <> new_status AND app_signed_in() AND new_status IN ('in_progress','submitted','under_review','approved','revision_required','rejected') RETURNING id)
  INSERT INTO invitation_events(invitation_id, event) SELECT id, new_status FROM x $$;
-- Informasi proposal yang memang harus diketahui trainer sebelum memutuskan. Isi proposal lain tidak ikut.
CREATE FUNCTION my_proposals() RETURNS TABLE(candidate_id uuid, proposal_id uuid, proposal_no text, title text, recipient text, theme text, starts_on date, ends_on date, method text, location text, role text, status text, proposal_status text, note text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT c.id, p.id, p.proposal_no, p.title, p.recipient, r.theme, r.starts_on, r.ends_on, r.method, r.location, c.role, c.status, p.status, c.note, c.created_at
  FROM proposal_trainer_candidates c JOIN proposal_records p ON p.id = c.proposal_id JOIN client_requirements r ON r.id = p.requirement_id WHERE c.trainer_id = app_trainer() AND c.status <> 'selected' ORDER BY c.created_at DESC $$;

-- ───── Verifikasi hanya oleh petugas; perubahan trainer membatalkan verifikasi lama ─────
CREATE FUNCTION guard_verification() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_scope() = 'trainer' THEN
    IF TG_OP = 'INSERT' THEN NEW.verification_status := 'unverified'; NEW.verified_by := NULL; NEW.verified_at := NULL; NEW.verification_note := NULL; RETURN NEW; END IF;
    IF NEW.version <> OLD.version AND NEW.deleted_at IS NULL THEN NEW.verification_status := 'unverified'; NEW.verified_by := NULL; NEW.verified_at := NULL;
    ELSE NEW.verification_status := OLD.verification_status; NEW.verified_by := OLD.verified_by; NEW.verified_at := OLD.verified_at; NEW.verification_note := OLD.verification_note; END IF;
  ELSIF TG_OP = 'UPDATE' AND NEW.verification_status <> OLD.verification_status AND NEW.verification_status IN ('verified','rejected') AND NEW.verified_by IS DISTINCT FROM app_user() THEN RAISE EXCEPTION 'verifier_must_be_actor';
  END IF;
  RETURN NEW;
END $$;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['trainer_education','trainer_employment','trainer_experiences','trainer_certifications','trainer_publications','trainer_documents'] LOOP
  EXECUTE format('CREATE TRIGGER guard_verification BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION guard_verification()', t); END LOOP; END $$;
CREATE FUNCTION guard_competency() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_scope() = 'trainer' THEN
    IF TG_OP = 'INSERT' THEN NEW.verified_level := NULL; NEW.verified_by := NULL; NEW.verified_at := NULL;
    ELSE NEW.verified_level := OLD.verified_level; NEW.verified_by := OLD.verified_by; NEW.verified_at := OLD.verified_at; END IF;
  ELSIF TG_OP = 'UPDATE' AND app_scope() = 'staff' THEN NEW.self_level := OLD.self_level; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_competency BEFORE INSERT OR UPDATE ON trainer_competencies FOR EACH ROW EXECUTE FUNCTION guard_competency();
CREATE FUNCTION guard_profile() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_erasing() THEN RETURN NEW; END IF;
  IF app_scope() = 'trainer' THEN
    IF ROW(NEW.trainer_no, NEW.reviewed_by, NEW.reviewed_at, NEW.review_note, NEW.relationship) IS DISTINCT FROM ROW(OLD.trainer_no, OLD.reviewed_by, OLD.reviewed_at, OLD.review_note, OLD.relationship) THEN RAISE EXCEPTION 'profile_field_restricted'; END IF;
    IF NEW.status <> OLD.status AND NOT (OLD.status IN ('onboarding','revision_required') AND NEW.status = 'submitted') THEN RAISE EXCEPTION 'profile_transition_invalid'; END IF;
  ELSIF NEW.status <> OLD.status THEN
    IF NOT ((OLD.status = 'submitted' AND NEW.status IN ('under_review','active','revision_required','rejected')) OR (OLD.status = 'under_review' AND NEW.status IN ('active','revision_required','rejected')) OR (OLD.status = 'active' AND NEW.status IN ('inactive','revision_required')) OR (OLD.status = 'inactive' AND NEW.status = 'active') OR (OLD.status = 'rejected' AND NEW.status = 'revision_required') OR (OLD.status IN ('onboarding','revision_required') AND NEW.status IN ('submitted','inactive'))) THEN RAISE EXCEPTION 'profile_transition_invalid'; END IF;
    IF NEW.status = 'active' AND OLD.status IN ('submitted','under_review') AND NOT app_can('trainers.verify') THEN RAISE EXCEPTION 'verifier_required'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_profile BEFORE UPDATE ON trainer_profiles FOR EACH ROW EXECUTE FUNCTION guard_profile();
CREATE FUNCTION guard_administrative() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  -- Data pajak dan rekening baru boleh dikumpulkan setelah ada kontrak atau penugasan.
  IF NOT EXISTS (SELECT 1 FROM trainer_contracts c WHERE c.trainer_id = NEW.trainer_id AND c.status IN ('sent','accepted') AND c.deleted_at IS NULL) AND NOT EXISTS (SELECT 1 FROM trainer_assignments a WHERE a.trainer_id = NEW.trainer_id AND a.status IN ('accepted','confirmed','completed')) THEN RAISE EXCEPTION 'administrative_requires_engagement'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_administrative BEFORE INSERT ON trainer_administrative FOR EACH ROW EXECUTE FUNCTION guard_administrative();

-- ───── CV: keputusan milik trainer, isi terkunci setelah disetujui ─────
CREATE FUNCTION guard_cv() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_erasing() THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN IF NEW.status <> 'draft' THEN RAISE EXCEPTION 'cv_must_start_draft'; END IF; RETURN NEW; END IF;
  IF ROW(NEW.cv_no, NEW.family_no, NEW.revision, NEW.trainer_id, NEW.kind, NEW.language, NEW.proposal_id) IS DISTINCT FROM ROW(OLD.cv_no, OLD.family_no, OLD.revision, OLD.trainer_id, OLD.kind, OLD.language, OLD.proposal_id) THEN RAISE EXCEPTION 'cv_identity_immutable'; END IF;
  IF OLD.status <> 'draft' AND ROW(NEW.content, NEW.content_sha256, NEW.photo_file_id) IS DISTINCT FROM ROW(OLD.content, OLD.content_sha256, OLD.photo_file_id) THEN RAISE EXCEPTION 'cv_content_immutable'; END IF;
  IF (OLD.pdf_file_id IS NOT NULL AND NEW.pdf_file_id IS DISTINCT FROM OLD.pdf_file_id) OR (OLD.docx_file_id IS NOT NULL AND NEW.docx_file_id IS DISTINCT FROM OLD.docx_file_id) THEN RAISE EXCEPTION 'cv_content_immutable'; END IF;
  IF NEW.status <> OLD.status THEN
    IF NOT ((OLD.status = 'draft' AND NEW.status IN ('awaiting_trainer','discarded')) OR (OLD.status = 'awaiting_trainer' AND NEW.status IN ('approved','revision_requested','declined')) OR (OLD.status = 'revision_requested' AND NEW.status = 'superseded') OR (OLD.status = 'approved' AND NEW.status = 'superseded')) THEN RAISE EXCEPTION 'cv_transition_invalid'; END IF;
    IF NEW.status = 'approved' AND NOT EXISTS (SELECT 1 FROM trainer_cv_approvals a WHERE a.cv_version_id = NEW.id AND a.trainer_id = NEW.trainer_id AND a.decision = 'approved' AND a.content_sha256 = NEW.content_sha256) THEN RAISE EXCEPTION 'cv_requires_trainer_approval'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_cv BEFORE INSERT OR UPDATE ON trainer_cv_versions FOR EACH ROW EXECUTE FUNCTION guard_cv();
CREATE FUNCTION guard_cv_approval() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_trainer() IS DISTINCT FROM NEW.trainer_id THEN RAISE EXCEPTION 'decision_belongs_to_trainer'; END IF;
  IF NOT EXISTS (SELECT 1 FROM trainer_cv_versions v WHERE v.id = NEW.cv_version_id AND v.trainer_id = NEW.trainer_id AND v.status = 'awaiting_trainer' AND v.content_sha256 = NEW.content_sha256) THEN RAISE EXCEPTION 'cv_version_changed'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_cv_approval BEFORE INSERT ON trainer_cv_approvals FOR EACH ROW EXECUTE FUNCTION guard_cv_approval();
CREATE FUNCTION guard_consent() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Aktivasi akun berjalan sebagai sistem karena sesi trainer belum ada; persetujuan sesudahnya hanya dari sesi trainer sendiri.
  IF app_scope() = 'system' AND NEW.purpose = 'onboarding' AND NEW.evidence ? 'invitation' THEN RETURN NEW; END IF;
  IF app_trainer() IS DISTINCT FROM NEW.trainer_id THEN RAISE EXCEPTION 'decision_belongs_to_trainer'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_consent BEFORE INSERT ON consent_records FOR EACH ROW EXECUTE FUNCTION guard_consent();
CREATE FUNCTION guard_withdrawal() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN IF app_trainer() IS DISTINCT FROM NEW.trainer_id OR NOT EXISTS (SELECT 1 FROM consent_records c WHERE c.id = NEW.consent_id AND c.trainer_id = NEW.trainer_id AND c.decision = 'granted') THEN RAISE EXCEPTION 'decision_belongs_to_trainer'; END IF; RETURN NEW; END IF;
  IF ROW(NEW.consent_id, NEW.trainer_id, NEW.reason, NEW.created_at) IS DISTINCT FROM ROW(OLD.consent_id, OLD.trainer_id, OLD.reason, OLD.created_at) THEN RAISE EXCEPTION 'append_only: consent_withdrawals'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_withdrawal BEFORE INSERT OR UPDATE ON consent_withdrawals FOR EACH ROW EXECUTE FUNCTION guard_withdrawal();
/* Keputusan terakhir yang berlaku: penolakan baru mengalahkan persetujuan lama. */
CREATE FUNCTION consent_active(t uuid, p text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce((SELECT c.decision = 'granted' AND (c.expires_at IS NULL OR c.expires_at > now()) AND NOT EXISTS (SELECT 1 FROM consent_withdrawals w WHERE w.consent_id = c.id)
    FROM consent_records c WHERE c.trainer_id = t AND c.purpose = p ORDER BY c.created_at DESC, c.consent_no DESC LIMIT 1), false) $$;

-- ───── Proposal: gerbang persetujuan CV ditegakkan database ─────
CREATE FUNCTION proposal_problems(p uuid) RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c record; a record; out text[] := '{}'; n int := 0;
BEGIN
  FOR c IN SELECT x.*, t.professional_name, t.full_name FROM proposal_trainer_candidates x JOIN trainer_profiles t ON t.id = x.trainer_id WHERE x.proposal_id = p AND x.status NOT IN ('declined','replaced') ORDER BY x.created_at LOOP
    n := n + 1;
    IF c.status <> 'confirmed' THEN out := out || format('%s belum mengonfirmasi ketersediaan.', coalesce(c.professional_name, c.full_name)); END IF;
    SELECT v.*, cv.status cv_status, cv.cv_no, cv.photo_file_id, cv.content_sha256, cv.family_no, cv.revision, r.cv_version_id consent_cv, r.proposal_id consent_proposal, r.decision, r.expires_at consent_expires, w.id withdrawn INTO a
      FROM proposal_cv_approvals v JOIN trainer_cv_versions cv ON cv.id = v.cv_version_id LEFT JOIN consent_records r ON r.id = v.consent_id LEFT JOIN consent_withdrawals w ON w.consent_id = r.id
      WHERE v.candidate_id = c.id ORDER BY v.created_at DESC LIMIT 1;
    IF NOT FOUND THEN out := out || format('Persetujuan CV %s belum diminta.', coalesce(c.professional_name, c.full_name)); CONTINUE; END IF;
    IF a.withdrawn IS NOT NULL OR a.status = 'withdrawn' THEN out := out || format('%s menarik persetujuan penggunaan CV.', coalesce(c.professional_name, c.full_name));
    ELSIF a.status <> 'approved' OR a.decision IS DISTINCT FROM 'granted' THEN out := out || format('%s belum menyetujui penggunaan CV %s.', coalesce(c.professional_name, c.full_name), a.cv_no);
    ELSIF a.expires_at < now() OR a.consent_expires < now() THEN out := out || format('Persetujuan CV %s sudah kedaluwarsa.', coalesce(c.professional_name, c.full_name));
    ELSIF a.cv_status <> 'approved' OR a.consent_cv IS DISTINCT FROM a.cv_version_id OR a.consent_proposal IS DISTINCT FROM p OR EXISTS (SELECT 1 FROM trainer_cv_versions z WHERE z.family_no = a.family_no AND z.revision > a.revision AND z.status = 'approved') THEN out := out || format('Versi CV %s berbeda dari versi yang disetujui.', coalesce(c.professional_name, c.full_name));
    ELSIF a.photo_file_id IS NOT NULL AND NOT consent_active(c.trainer_id, 'photo') THEN out := out || format('%s menarik persetujuan penggunaan foto.', coalesce(c.professional_name, c.full_name));
    END IF;
  END LOOP;
  IF n = 0 THEN out := out || 'Belum ada trainer yang dipilih.'::text; END IF;
  RETURN out;
END $$;
CREATE FUNCTION guard_proposal() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE problems text[];
BEGIN
  IF TG_OP = 'INSERT' THEN IF NEW.status <> 'draft' THEN RAISE EXCEPTION 'proposal_transition_invalid'; END IF; RETURN NEW; END IF;
  IF OLD.status IN ('finalized','sent','won','lost') AND ROW(NEW.title, NEW.recipient, NEW.background, NEW.approach, NEW.agenda, NEW.investment, NEW.terms, NEW.pdf_file_id, NEW.docx_file_id) IS DISTINCT FROM ROW(OLD.title, OLD.recipient, OLD.background, OLD.approach, OLD.agenda, OLD.investment, OLD.terms, OLD.pdf_file_id, OLD.docx_file_id) THEN RAISE EXCEPTION 'proposal_content_locked'; END IF;
  IF OLD.status = 'approved' AND NEW.status = 'approved' AND ROW(NEW.title, NEW.recipient, NEW.background, NEW.approach, NEW.agenda, NEW.investment, NEW.terms) IS DISTINCT FROM ROW(OLD.title, OLD.recipient, OLD.background, OLD.approach, OLD.agenda, OLD.investment, OLD.terms) THEN RAISE EXCEPTION 'proposal_content_locked'; END IF;
  IF NEW.status = OLD.status THEN RETURN NEW; END IF;
  IF NOT ((OLD.status = 'draft' AND NEW.status IN ('management_review','cancelled')) OR (OLD.status = 'management_review' AND NEW.status IN ('approved','draft','cancelled')) OR (OLD.status = 'approved' AND NEW.status IN ('finalized','draft','cancelled')) OR (OLD.status = 'finalized' AND NEW.status IN ('sent','draft','cancelled')) OR (OLD.status = 'sent' AND NEW.status IN ('won','lost','draft'))) THEN RAISE EXCEPTION 'proposal_transition_invalid'; END IF;
  IF NEW.status = 'approved' AND (NEW.approved_by IS NULL OR NEW.approved_by IS DISTINCT FROM app_user() OR NEW.approved_by = NEW.submitted_by OR NEW.approved_by = NEW.created_by OR NOT app_can('proposals.approve')) THEN RAISE EXCEPTION 'segregation_of_duties'; END IF;
  IF NEW.status IN ('management_review','approved','finalized','sent') THEN
    problems := proposal_problems(NEW.id);
    IF array_length(problems, 1) > 0 THEN RAISE EXCEPTION 'proposal_blocked: %', array_to_string(problems, ' '); END IF;
  END IF;
  IF NEW.status = 'finalized' AND NEW.approved_by IS NULL THEN RAISE EXCEPTION 'approver_required'; END IF;
  IF NEW.status = 'sent' AND (NEW.pdf_file_id IS NULL OR NEW.sent_by IS NULL) THEN RAISE EXCEPTION 'proposal_transition_invalid'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_proposal BEFORE INSERT OR UPDATE ON proposal_records FOR EACH ROW EXECUTE FUNCTION guard_proposal();
CREATE FUNCTION guard_trainer_answer() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE before jsonb := to_jsonb(OLD) - ARRAY['status','responded_at','note','decided_at','consent_id','evidence','updated_at','version','status_note','response'];
        after jsonb := to_jsonb(NEW) - ARRAY['status','responded_at','note','decided_at','consent_id','evidence','updated_at','version','status_note','response'];
BEGIN
  IF app_scope() = 'trainer' THEN
    IF before <> after THEN RAISE EXCEPTION 'profile_field_restricted'; END IF;
    IF NEW.status <> OLD.status AND NOT (CASE TG_TABLE_NAME
      WHEN 'proposal_trainer_candidates' THEN (OLD.status = 'availability_requested' AND NEW.status IN ('confirmed','declined')) OR (OLD.status = 'confirmed' AND NEW.status = 'declined')
      WHEN 'proposal_cv_approvals' THEN (OLD.status = 'requested' AND NEW.status IN ('approved','revision','declined')) OR (OLD.status = 'approved' AND NEW.status = 'withdrawn')
      WHEN 'trainer_assignments' THEN OLD.status = 'requested' AND NEW.status IN ('accepted','declined')
      WHEN 'trainer_contracts' THEN OLD.status = 'sent' AND NEW.status IN ('accepted','declined')
      WHEN 'trainer_nda' THEN OLD.status = 'sent' AND NEW.status IN ('accepted','declined')
      WHEN 'ai_processing_jobs' THEN OLD.status = 'awaiting_review' AND NEW.status IN ('accepted','rejected')
      ELSE false END) THEN RAISE EXCEPTION 'answer_transition_invalid'; END IF;
  ELSIF NEW.status <> OLD.status AND (TG_TABLE_NAME, NEW.status) IN (('proposal_trainer_candidates','confirmed'),('proposal_cv_approvals','approved'),('trainer_assignments','accepted'),('trainer_contracts','accepted'),('trainer_nda','accepted')) THEN RAISE EXCEPTION 'decision_belongs_to_trainer';
  END IF;
  IF TG_TABLE_NAME = 'proposal_cv_approvals' AND NEW.status = 'approved' AND NOT EXISTS (SELECT 1 FROM consent_records c WHERE c.id = (to_jsonb(NEW)->>'consent_id')::uuid AND c.decision = 'granted' AND c.proposal_id = (to_jsonb(NEW)->>'proposal_id')::uuid AND c.cv_version_id = (to_jsonb(NEW)->>'cv_version_id')::uuid) THEN RAISE EXCEPTION 'consent_required'; END IF;
  RETURN NEW;
END $$;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['proposal_trainer_candidates','proposal_cv_approvals','trainer_assignments','trainer_contracts','trainer_nda','ai_processing_jobs'] LOOP
  EXECUTE format('CREATE TRIGGER guard_trainer_answer BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION guard_trainer_answer()', t); END LOOP; END $$;

-- ───── Penugasan, evaluasi, dan keuangan ─────
CREATE FUNCTION guard_assignment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.ends_on < NEW.starts_on THEN RAISE EXCEPTION 'date_range_invalid'; END IF;
  IF TG_OP = 'INSERT' THEN IF NEW.status <> 'requested' THEN RAISE EXCEPTION 'assignment_transition_invalid'; END IF; RETURN NEW; END IF;
  IF NEW.status <> OLD.status AND NOT ((OLD.status = 'requested' AND NEW.status IN ('accepted','declined','cancelled')) OR (OLD.status = 'accepted' AND NEW.status IN ('confirmed','cancelled','requested')) OR (OLD.status = 'confirmed' AND NEW.status IN ('completed','cancelled','requested')) OR (OLD.status IN ('declined','cancelled') AND NEW.status = 'replaced')) THEN RAISE EXCEPTION 'assignment_transition_invalid'; END IF;
  -- Status selesai membuka tagihan, jadi baru berlaku pada hari terakhir pelatihan.
  IF NEW.status = 'completed' AND OLD.status <> 'completed' AND NEW.ends_on > (now() AT TIME ZONE 'Asia/Jakarta')::date THEN RAISE EXCEPTION 'assignment_not_finished'; END IF;
  -- Kunci per trainer supaya dua konfirmasi bersamaan tidak saling melewati pemeriksaan bentrok.
  IF NEW.status = 'confirmed' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('assign:' || NEW.trainer_id::text, 0));
    IF EXISTS (SELECT 1 FROM trainer_assignments a WHERE a.trainer_id = NEW.trainer_id AND a.id <> NEW.id AND a.status = 'confirmed' AND a.starts_on <= NEW.ends_on AND a.ends_on >= NEW.starts_on) THEN RAISE EXCEPTION 'assignment_conflict'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_assignment BEFORE INSERT OR UPDATE ON trainer_assignments FOR EACH ROW EXECUTE FUNCTION guard_assignment();
CREATE FUNCTION guard_evaluation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_scope() = 'trainer' THEN
    IF TG_OP = 'INSERT' THEN IF NEW.source <> 'self' OR NEW.status <> 'submitted' THEN RAISE EXCEPTION 'evaluation_self_only'; END IF; RETURN NEW; END IF;
    IF (to_jsonb(NEW) - ARRAY['response','responded_at','status']) <> (to_jsonb(OLD) - ARRAY['response','responded_at','status']) OR (NEW.status <> OLD.status AND NEW.status <> 'disputed') THEN RAISE EXCEPTION 'profile_field_restricted'; END IF;
  ELSIF TG_OP = 'UPDATE' AND NEW.status = 'verified' AND OLD.status <> 'verified' AND (NEW.verified_by IS DISTINCT FROM app_user() OR NEW.verified_by = NEW.created_by) THEN RAISE EXCEPTION 'segregation_of_duties';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_evaluation BEFORE INSERT OR UPDATE ON trainer_evaluations FOR EACH ROW EXECUTE FUNCTION guard_evaluation();
CREATE FUNCTION guard_fee() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN IF NEW.status <> 'proposed' OR NEW.approved_by IS NOT NULL THEN RAISE EXCEPTION 'approver_required'; END IF; RETURN NEW; END IF;
  IF OLD.status = 'approved' AND ROW(NEW.amount, NEW.unit, NEW.service, NEW.trainer_id) IS DISTINCT FROM ROW(OLD.amount, OLD.unit, OLD.service, OLD.trainer_id) THEN RAISE EXCEPTION 'fee_locked'; END IF;
  IF NEW.status = 'approved' AND OLD.status <> 'approved' AND (NOT app_can('fees.approve') OR NEW.approved_by IS DISTINCT FROM app_user() OR NEW.approved_by = NEW.created_by) THEN RAISE EXCEPTION 'segregation_of_duties'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_fee BEFORE INSERT OR UPDATE ON trainer_fee_rates FOR EACH ROW EXECUTE FUNCTION guard_fee();
CREATE FUNCTION guard_invoice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN IF NEW.status <> 'submitted' OR NEW.verified_by IS NOT NULL OR NEW.approved_by IS NOT NULL THEN RAISE EXCEPTION 'invoice_transition_invalid'; END IF; RETURN NEW; END IF;
  IF OLD.status <> 'submitted' AND ROW(NEW.gross, NEW.reimbursement, NEW.tax_withheld, NEW.net, NEW.trainer_id, NEW.assignment_id) IS DISTINCT FROM ROW(OLD.gross, OLD.reimbursement, OLD.tax_withheld, OLD.net, OLD.trainer_id, OLD.assignment_id) THEN RAISE EXCEPTION 'invoice_locked'; END IF;
  IF NEW.status <> OLD.status AND NOT ((OLD.status = 'submitted' AND NEW.status IN ('verified','rejected')) OR (OLD.status = 'verified' AND NEW.status IN ('approved','rejected')) OR (OLD.status = 'approved' AND NEW.status = 'paid')) THEN RAISE EXCEPTION 'invoice_transition_invalid'; END IF;
  IF NEW.status = 'verified' AND OLD.status = 'submitted' AND (NOT app_can('invoices.verify') OR NEW.verified_by IS DISTINCT FROM app_user() OR NEW.net IS NULL OR NEW.net <> NEW.gross + NEW.reimbursement - coalesce(NEW.tax_withheld, 0)) THEN RAISE EXCEPTION 'invoice_verification_invalid'; END IF;
  IF NEW.status = 'approved' AND OLD.status = 'verified' AND (NOT app_can('invoices.approve') OR NEW.approved_by IS DISTINCT FROM app_user() OR NEW.approved_by = NEW.verified_by) THEN RAISE EXCEPTION 'segregation_of_duties'; END IF;
  IF NEW.status = 'paid' AND NOT EXISTS (SELECT 1 FROM trainer_payments p WHERE p.invoice_id = NEW.id) THEN RAISE EXCEPTION 'payment_required'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_invoice BEFORE INSERT OR UPDATE ON trainer_invoices FOR EACH ROW EXECUTE FUNCTION guard_invoice();
CREATE FUNCTION guard_payment() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE i trainer_invoices%ROWTYPE;
BEGIN
  SELECT * INTO i FROM trainer_invoices WHERE id = NEW.invoice_id;
  IF NOT FOUND OR i.status <> 'approved' OR i.trainer_id <> NEW.trainer_id OR i.net <> NEW.amount THEN RAISE EXCEPTION 'payment_requires_approved_invoice'; END IF;
  IF NEW.recorded_by IS DISTINCT FROM app_user() OR NEW.recorded_by = i.approved_by THEN RAISE EXCEPTION 'segregation_of_duties'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_payment BEFORE INSERT ON trainer_payments FOR EACH ROW EXECUTE FUNCTION guard_payment();
CREATE FUNCTION guard_second_person() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.approved_by IS NOT NULL AND NEW.approved_by IS DISTINCT FROM OLD.approved_by THEN
    IF NEW.approved_by IS DISTINCT FROM app_user() OR NEW.approved_by = coalesce((to_jsonb(NEW)->>'created_by')::uuid, (to_jsonb(NEW)->>'requested_by')::uuid) THEN RAISE EXCEPTION 'segregation_of_duties'; END IF;
  END IF;
  IF NEW.status IN ('approved','active','executed') AND NEW.status <> OLD.status AND NEW.approved_by IS NULL THEN RAISE EXCEPTION 'approver_required'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_second_person BEFORE UPDATE ON privacy_registers FOR EACH ROW EXECUTE FUNCTION guard_second_person();
CREATE TRIGGER guard_second_person BEFORE UPDATE ON data_deletion_requests FOR EACH ROW EXECUTE FUNCTION guard_second_person();
CREATE TRIGGER guard_second_person BEFORE UPDATE ON ai_prompt_versions FOR EACH ROW EXECUTE FUNCTION guard_second_person();

CREATE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF app_erasing() AND TG_TABLE_NAME <> 'audit_logs' THEN RETURN CASE TG_OP WHEN 'DELETE' THEN OLD ELSE NEW END; END IF; RAISE EXCEPTION 'append_only: %', TG_TABLE_NAME; END $$;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['audit_logs','trainer_cv_approvals','consent_records','assignment_confirmations','document_verifications','profile_reviews','competency_assessments','data_disclosures','invitation_events','incident_events','ai_usage_logs','trainer_payments','trainer_matching_results','trainer_matching_evidence'] LOOP
  EXECUTE format('CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION forbid_change()', t); END LOOP; END $$;

-- ───── Penghapusan yang disetujui dua orang ─────
CREATE FUNCTION execute_deletion(request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE q data_deletion_requests%ROWTYPE; t uuid; n int; out jsonb := '{}'; x text;
BEGIN
  SELECT * INTO q FROM data_deletion_requests WHERE id = request FOR UPDATE;
  IF NOT FOUND OR q.status <> 'approved' OR q.approved_by IS NULL OR q.approved_by = q.requested_by OR NOT app_can('privacy.write','privacy.approve') THEN RAISE EXCEPTION 'deletion_not_approved'; END IF;
  PERFORM set_config('app.erasure', 'on', true);
  IF q.entity = 'trainer_invitations' THEN
    IF EXISTS (SELECT 1 FROM trainer_invitations i JOIN legal_holds h ON h.trainer_id = i.trainer_id AND h.released_at IS NULL WHERE i.id = q.entity_id) THEN RAISE EXCEPTION 'legal_hold_active'; END IF;
    UPDATE trainer_invitations SET name = 'Dihapus', email = NULL, phone = NULL, note = NULL, token_hash = NULL, code_hash = NULL, code_email = NULL, deleted_at = now() WHERE id = q.entity_id;
    out := jsonb_build_object('trainer_invitations', 1);
  ELSIF q.entity = 'trainer_profiles' THEN
    t := q.entity_id;
    IF EXISTS (SELECT 1 FROM legal_holds h WHERE h.trainer_id = t AND h.released_at IS NULL) THEN RAISE EXCEPTION 'legal_hold_active'; END IF;
    IF EXISTS (SELECT 1 FROM trainer_assignments a WHERE a.trainer_id = t AND a.status IN ('requested','accepted','confirmed')) OR EXISTS (SELECT 1 FROM trainer_invoices i WHERE i.trainer_id = t AND i.status IN ('submitted','verified','approved')) THEN RAISE EXCEPTION 'deletion_open_obligations'; END IF;
    UPDATE trainer_cv_versions SET content = '{}'::jsonb, photo_file_id = NULL, pdf_file_id = NULL, docx_file_id = NULL WHERE trainer_id = t;
    UPDATE trainer_profiles SET photo_file_id = NULL WHERE id = t;
    FOREACH x IN ARRAY ARRAY['trainer_education','trainer_employment','trainer_experiences','trainer_certifications','trainer_publications','trainer_competencies','competency_assessments','document_verifications','trainer_documents','conflict_of_interest','trainer_development_plans','trainer_availability'] LOOP
      EXECUTE format('DELETE FROM %I WHERE trainer_id = $1', x) USING t; GET DIAGNOSTICS n = ROW_COUNT; out := out || jsonb_build_object(x, n);
    END LOOP;
    -- Berkas tagihan, kontrak, dan pajak mengikuti kewajiban simpan hukum, jadi tidak ikut dihapus di sini.
    UPDATE knowledge_assets SET file_id = NULL WHERE trainer_id = t AND ownership = 'trainer';
    DELETE FROM files f WHERE f.trainer_id = t AND f.classification IN ('professional','photo','cv','knowledge') AND NOT EXISTS (SELECT 1 FROM knowledge_assets k WHERE k.file_id = f.id); GET DIAGNOSTICS n = ROW_COUNT; out := out || jsonb_build_object('files', n);
    UPDATE ai_processing_jobs SET output = NULL, findings = NULL WHERE trainer_id = t;
    UPDATE notification_logs SET recipient = 'dihapus', sealed_body = '' WHERE trainer_id = t;
    UPDATE trainer_contacts SET email = 'dihapus+' || left(t::text, 8) || '@invalid', phone = NULL WHERE trainer_id = t;
    UPDATE sessions s SET revoked_at = now() FROM users u WHERE u.trainer_id = t AND s.user_id = u.id AND s.revoked_at IS NULL;
    UPDATE users SET email = 'dihapus+' || left(t::text, 8) || '@invalid', name = 'Trainer dihapus', password_hash = NULL, totp_secret = NULL, status = 'disabled', deleted_at = now() WHERE trainer_id = t;
    UPDATE trainer_invitations SET name = 'Dihapus', email = NULL, phone = NULL WHERE trainer_id = t;
    UPDATE trainer_profiles SET full_name = 'Trainer dihapus', professional_name = NULL, titles = NULL, city = NULL, languages = '{}', current_position = NULL, current_organization = NULL, headline = NULL, headline_en = NULL, linkedin_url = NULL, website_url = NULL, summary = NULL, summary_en = NULL, industries = '{}', status = 'inactive', anonymized_at = now(), deleted_at = now() WHERE id = t;
    out := out || jsonb_build_object('trainer_profiles', 'anonim', 'dipertahankan', jsonb_build_array('consent_records','data_disclosures','trainer_contracts','trainer_invoices','trainer_payments','audit_logs'));
  ELSE RAISE EXCEPTION 'deletion_entity_unsupported';
  END IF;
  PERFORM set_config('app.erasure', '', true);
  UPDATE data_deletion_requests SET status = 'executed', executed_at = now(), evidence = out WHERE id = request;
  RETURN out;
END $$;

-- ───── Audit berantai ─────
CREATE FUNCTION audit_digest(prev text, seq bigint, at timestamptz, actor uuid, label text, action text, entity text, entity_id text, detail jsonb) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT encode(sha256(convert_to(concat_ws('|', prev, seq, to_char(at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US'), coalesce(actor::text,''), label, action, entity, coalesce(entity_id,''), detail::text), 'UTF8')), 'hex');
$$;
CREATE FUNCTION append_audit(actor uuid, label text, p_action text, p_entity text, p_entity_id text, p_detail jsonb) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE last audit_logs%ROWTYPE; n bigint; t timestamptz := clock_timestamp(); p text;
BEGIN
  PERFORM pg_advisory_xact_lock(720261226);
  SELECT * INTO last FROM audit_logs ORDER BY seq DESC LIMIT 1;
  n := coalesce(last.seq, 0) + 1; p := coalesce(last.hash, repeat('0', 64));
  INSERT INTO audit_logs(seq, at, actor_id, actor_label, action, entity, entity_id, detail, prev_hash, hash)
  VALUES (n, t, actor, label, p_action, p_entity, p_entity_id, p_detail, p, audit_digest(p, n, t, actor, label, p_action, p_entity, p_entity_id, p_detail));
  RETURN n;
END $$;
CREATE FUNCTION verify_audit_chain() RETURNS TABLE(checked bigint, broken_at bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH x AS (SELECT seq, prev_hash = coalesce(lag(hash) OVER (ORDER BY seq), repeat('0', 64)) AND seq = row_number() OVER (ORDER BY seq)
    AND hash = audit_digest(prev_hash, seq, at, actor_id, actor_label, action, entity, entity_id, detail) AS ok FROM audit_logs)
  SELECT count(*), min(seq) FILTER (WHERE NOT ok) FROM x;
$$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
