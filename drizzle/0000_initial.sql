CREATE TABLE "ai_processing_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_no" text NOT NULL,
	"use_case" text NOT NULL,
	"trainer_id" uuid,
	"subject_type" text,
	"subject_id" uuid,
	"prompt_id" uuid,
	"model" text,
	"fields_sent" text[] DEFAULT '{}'::text[] NOT NULL,
	"redactions" integer DEFAULT 0 NOT NULL,
	"input_hash" text,
	"status" text NOT NULL,
	"output" jsonb,
	"findings" jsonb,
	"error" text,
	"requested_by" uuid,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_processing_jobs_job_no_unique" UNIQUE("job_no")
);

CREATE TABLE "ai_prompt_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"use_case" text NOT NULL,
	"prompt_version" integer NOT NULL,
	"system_prompt" text NOT NULL,
	"model" text NOT NULL,
	"max_tokens" integer NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_by" uuid,
	"approved_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_prompt_versions_one" UNIQUE("use_case","prompt_version")
);

CREATE TABLE "ai_usage_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"model" text NOT NULL,
	"input_tokens" integer NOT NULL,
	"output_tokens" integer NOT NULL,
	"cost_micro_usd" bigint NOT NULL,
	"latency_ms" integer NOT NULL,
	"stop_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "assignment_confirmations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assignment_id" uuid NOT NULL,
	"trainer_id" uuid NOT NULL,
	"decision" text NOT NULL,
	"note" text,
	"evidence" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "audit_logs" (
	"seq" bigint PRIMARY KEY NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"actor_id" uuid,
	"actor_label" text NOT NULL,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text,
	"detail" jsonb NOT NULL,
	"prev_hash" text NOT NULL,
	"hash" text NOT NULL
);

CREATE TABLE "auth_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"purpose" text NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_tokens_token_hash_unique" UNIQUE("token_hash")
);

CREATE TABLE "client_requirements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"requirement_no" text NOT NULL,
	"client_name" text NOT NULL,
	"industry" text,
	"theme" text NOT NULL,
	"objectives" text,
	"participants_description" text,
	"participant_level" text,
	"regulations" text,
	"starts_on" date,
	"ends_on" date,
	"location" text,
	"language" text DEFAULT 'Indonesia' NOT NULL,
	"method" text DEFAULT 'offline' NOT NULL,
	"service_type" text,
	"duration_hours" numeric,
	"budget" bigint,
	"trainer_fee_budget" bigint,
	"deliverables" text,
	"status" text DEFAULT 'open' NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"external_ref" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "client_requirements_requirement_no_unique" UNIQUE("requirement_no"),
	CONSTRAINT "client_requirements_external_ref_unique" UNIQUE("external_ref")
);

CREATE TABLE "competency_assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"competency_id" uuid NOT NULL,
	"level" integer NOT NULL,
	"method" text NOT NULL,
	"evidence" text NOT NULL,
	"assessor_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "competency_taxonomy" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"name_en" text,
	"category" text,
	"description" text,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "competency_taxonomy_code_unique" UNIQUE("code")
);

CREATE TABLE "conflict_of_interest" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"organization" text NOT NULL,
	"relationship" text NOT NULL,
	"starts_on" date,
	"ends_on" date,
	"description" text,
	"status" text DEFAULT 'declared' NOT NULL,
	"review_note" text,
	"reviewed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "consent_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"consent_no" text NOT NULL,
	"trainer_id" uuid NOT NULL,
	"purpose" text NOT NULL,
	"basis" text NOT NULL,
	"decision" text NOT NULL,
	"proposal_id" uuid,
	"cv_version_id" uuid,
	"document_version" text,
	"recipient" text,
	"notice_id" uuid,
	"consent_text_id" uuid NOT NULL,
	"expires_at" timestamp with time zone,
	"evidence" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "consent_records_consent_no_unique" UNIQUE("consent_no")
);

CREATE TABLE "consent_texts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"purpose" text NOT NULL,
	"text_version" integer NOT NULL,
	"basis" text NOT NULL,
	"body" text NOT NULL,
	"body_en" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "consent_texts_version" UNIQUE("purpose","text_version")
);

CREATE TABLE "consent_withdrawals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"consent_id" uuid NOT NULL,
	"trainer_id" uuid NOT NULL,
	"reason" text,
	"review_status" text DEFAULT 'pending' NOT NULL,
	"review_note" text,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "consent_withdrawals_consent_id_unique" UNIQUE("consent_id")
);

CREATE TABLE "data_deletion_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"policy_code" text,
	"entity" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"label" text NOT NULL,
	"method" text NOT NULL,
	"reason" text NOT NULL,
	"status" text DEFAULT 'proposed' NOT NULL,
	"requested_by" uuid,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"executed_at" timestamp with time zone,
	"evidence" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "data_disclosures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"proposal_id" uuid,
	"cv_version_id" uuid,
	"consent_id" uuid,
	"recipient" text NOT NULL,
	"purpose" text NOT NULL,
	"channel" text NOT NULL,
	"document_sha256" text,
	"disclosed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "data_retention_policies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"category" text NOT NULL,
	"basis" text NOT NULL,
	"days" integer,
	"method" text NOT NULL,
	"validated" boolean DEFAULT false NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "data_retention_policies_code_unique" UNIQUE("code")
);

CREATE TABLE "data_subject_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_no" text NOT NULL,
	"trainer_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"description" text,
	"status" text DEFAULT 'received' NOT NULL,
	"identity_check" text NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"handled_by" uuid,
	"resolution" text,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "data_subject_requests_case_no_unique" UNIQUE("case_no")
);

CREATE TABLE "document_verifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"entity" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"decision" text NOT NULL,
	"note" text,
	"verifier_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"mime" text NOT NULL,
	"size" integer NOT NULL,
	"sha256" text NOT NULL,
	"content" "bytea" NOT NULL,
	"classification" text DEFAULT 'internal' NOT NULL,
	"trainer_id" uuid,
	"scan_status" text NOT NULL,
	"scan_detail" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid
);

CREATE TABLE "incident_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"incident_id" uuid NOT NULL,
	"stage" text NOT NULL,
	"note" text NOT NULL,
	"actor_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "integration_configs" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"direction" text NOT NULL,
	"description" text NOT NULL,
	"data_owner" text NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid
);

CREATE TABLE "integration_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"integration" text NOT NULL,
	"kind" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_hash" text NOT NULL,
	"status" integer NOT NULL,
	"response" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "integration_events_key" UNIQUE("integration","idempotency_key")
);

CREATE TABLE "intellectual_property_rights" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"asset_id" uuid NOT NULL,
	"holder" text NOT NULL,
	"share_percent" numeric,
	"basis" text NOT NULL,
	"terms" text,
	"starts_on" date,
	"ends_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "invitation_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invitation_id" uuid NOT NULL,
	"event" text NOT NULL,
	"channel" text,
	"actor_id" uuid,
	"detail" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"idempotency_key" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"max_attempts" integer DEFAULT 5 NOT NULL,
	"run_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "jobs_idempotency_key_unique" UNIQUE("idempotency_key")
);

CREATE TABLE "knowledge_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"asset_no" text NOT NULL,
	"trainer_id" uuid,
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"ownership" text NOT NULL,
	"owner_name" text NOT NULL,
	"author" text NOT NULL,
	"revision" text DEFAULT '1.0' NOT NULL,
	"classification" text DEFAULT 'internal' NOT NULL,
	"copyright_status" text NOT NULL,
	"license" text,
	"usage_rights" text NOT NULL,
	"approved_audience" text,
	"expires_on" date,
	"file_id" uuid,
	"shared_with_trainers" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'submitted' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "knowledge_assets_asset_no_unique" UNIQUE("asset_no")
);

CREATE TABLE "legal_holds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"placed_by" uuid NOT NULL,
	"released_by" uuid,
	"released_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "notification_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"template_code" text NOT NULL,
	"category" text NOT NULL,
	"channel" text NOT NULL,
	"recipient" text NOT NULL,
	"trainer_id" uuid,
	"subject" text NOT NULL,
	"sealed_body" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"idempotency_key" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"error" text,
	"sent_at" timestamp with time zone,
	"sent_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_logs_idempotency_key_unique" UNIQUE("idempotency_key")
);

CREATE TABLE "notification_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"language" text NOT NULL,
	"category" text DEFAULT 'operational' NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"whatsapp" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	CONSTRAINT "notification_templates_one" UNIQUE("code","language")
);

CREATE TABLE "number_sequences" (
	"prefix" text NOT NULL,
	"year" integer NOT NULL,
	"last_value" integer NOT NULL,
	CONSTRAINT "number_sequences_prefix_year_pk" PRIMARY KEY("prefix","year")
);

CREATE TABLE "permissions" (
	"code" text PRIMARY KEY NOT NULL,
	"description" text NOT NULL
);

CREATE TABLE "privacy_notices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"notice_version" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"body_en" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"published_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "privacy_notices_notice_version_unique" UNIQUE("notice_version")
);

CREATE TABLE "privacy_registers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"code" text NOT NULL,
	"title" text NOT NULL,
	"purpose" text,
	"data_categories" text,
	"basis" text,
	"recipients" text,
	"location" text,
	"safeguards" text,
	"risk" text,
	"assessment" text,
	"review_on" date,
	"status" text DEFAULT 'draft' NOT NULL,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "privacy_registers_code_unique" UNIQUE("code")
);

CREATE TABLE "profile_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"decision" text NOT NULL,
	"note" text,
	"reviewer_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "proposal_cv_approvals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposal_id" uuid NOT NULL,
	"candidate_id" uuid NOT NULL,
	"trainer_id" uuid NOT NULL,
	"cv_version_id" uuid NOT NULL,
	"consent_id" uuid,
	"status" text DEFAULT 'requested' NOT NULL,
	"recipient" text NOT NULL,
	"purpose" text NOT NULL,
	"shared_info" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"requested_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	"note" text
);

CREATE TABLE "proposal_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposal_no" text NOT NULL,
	"requirement_id" uuid NOT NULL,
	"title" text NOT NULL,
	"recipient" text NOT NULL,
	"language" text DEFAULT 'id' NOT NULL,
	"background" text,
	"approach" text,
	"agenda" text,
	"investment" text,
	"terms" text,
	"valid_until" date,
	"status" text DEFAULT 'draft' NOT NULL,
	"submitted_by" uuid,
	"submitted_at" timestamp with time zone,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"approval_note" text,
	"finalized_by" uuid,
	"finalized_at" timestamp with time zone,
	"pdf_file_id" uuid,
	"docx_file_id" uuid,
	"sent_by" uuid,
	"sent_at" timestamp with time zone,
	"sent_channel" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "proposal_records_proposal_no_unique" UNIQUE("proposal_no")
);

CREATE TABLE "proposal_trainer_candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposal_id" uuid NOT NULL,
	"trainer_id" uuid NOT NULL,
	"role" text DEFAULT 'lead' NOT NULL,
	"status" text DEFAULT 'selected' NOT NULL,
	"result_id" uuid,
	"requested_at" timestamp with time zone,
	"responded_at" timestamp with time zone,
	"note" text,
	"replaced_reason" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "rate_limits" (
	"bucket" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"hits" integer NOT NULL
);

CREATE TABLE "recovery_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"code_hash" text NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "requirement_certifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"requirement_id" uuid NOT NULL,
	"name" text NOT NULL,
	"mandatory" boolean DEFAULT true NOT NULL
);

CREATE TABLE "requirement_competencies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"requirement_id" uuid NOT NULL,
	"competency_id" uuid NOT NULL,
	"min_level" integer DEFAULT 3 NOT NULL,
	"mandatory" boolean DEFAULT false NOT NULL,
	CONSTRAINT "requirement_competencies_one" UNIQUE("requirement_id","competency_id")
);

CREATE TABLE "role_permissions" (
	"role_code" text NOT NULL,
	"permission_code" text NOT NULL,
	CONSTRAINT "role_permissions_role_code_permission_code_pk" PRIMARY KEY("role_code","permission_code")
);

CREATE TABLE "roles" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"scope" text NOT NULL
);

CREATE TABLE "security_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"severity" text NOT NULL,
	"user_id" uuid,
	"ip_hash" text,
	"detail" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "security_incidents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"incident_no" text NOT NULL,
	"title" text NOT NULL,
	"severity" text NOT NULL,
	"stage" text DEFAULT 'detection' NOT NULL,
	"description" text NOT NULL,
	"personal_data" boolean DEFAULT false NOT NULL,
	"detected_at" timestamp with time zone NOT NULL,
	"confirmed_at" timestamp with time zone,
	"notify_due_at" timestamp with time zone,
	"data_affected" text,
	"subjects_affected" integer,
	"impact" text,
	"root_cause" text,
	"corrective_action" text,
	"authority_notified_at" timestamp with time zone,
	"subjects_notified_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "security_incidents_incident_no_unique" UNIQUE("incident_no")
);

CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"stage" text NOT NULL,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "sessions_token_hash_unique" UNIQUE("token_hash")
);

CREATE TABLE "system_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid
);

CREATE TABLE "trainer_administrative" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"basis" text NOT NULL,
	"sealed" text NOT NULL,
	"account_hint" text,
	"status" text DEFAULT 'submitted' NOT NULL,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trainer_administrative_trainer_id_unique" UNIQUE("trainer_id")
);

CREATE TABLE "trainer_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assignment_no" text NOT NULL,
	"trainer_id" uuid NOT NULL,
	"proposal_id" uuid,
	"title" text NOT NULL,
	"client_name" text NOT NULL,
	"role" text DEFAULT 'trainer' NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"preparation_due" date,
	"evaluation_due" date,
	"mode" text DEFAULT 'offline' NOT NULL,
	"location" text,
	"instructions" text,
	"status" text DEFAULT 'requested' NOT NULL,
	"status_note" text,
	"replaces_id" uuid,
	"external_ref" text,
	"confirmed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "trainer_assignments_assignment_no_unique" UNIQUE("assignment_no")
);

CREATE TABLE "trainer_availability" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"status" text NOT NULL,
	"note" text,
	"assignment_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid
);

CREATE TABLE "trainer_certifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"name" text NOT NULL,
	"body" text NOT NULL,
	"number" text,
	"issued_on" date,
	"valid_until" date,
	"verification_url" text,
	"document_id" uuid,
	"verification_status" text DEFAULT 'unverified' NOT NULL,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"verification_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "trainer_competencies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"competency_id" uuid NOT NULL,
	"self_level" integer NOT NULL,
	"years" integer,
	"note" text,
	"verified_level" integer,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "trainer_contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trainer_contacts_trainer_id_unique" UNIQUE("trainer_id")
);

CREATE TABLE "trainer_contracts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contract_no" text NOT NULL,
	"trainer_id" uuid NOT NULL,
	"assignment_id" uuid,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"starts_on" date,
	"ends_on" date,
	"payment_terms" text,
	"cancellation_terms" text,
	"travel_terms" text,
	"file_id" uuid,
	"status" text DEFAULT 'draft' NOT NULL,
	"content_sha256" text,
	"sent_at" timestamp with time zone,
	"responded_at" timestamp with time zone,
	"evidence" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "trainer_contracts_contract_no_unique" UNIQUE("contract_no")
);

CREATE TABLE "trainer_cv_approvals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cv_version_id" uuid NOT NULL,
	"trainer_id" uuid NOT NULL,
	"decision" text NOT NULL,
	"note" text,
	"content_sha256" text NOT NULL,
	"evidence" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "trainer_cv_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cv_no" text NOT NULL,
	"family_no" text NOT NULL,
	"revision" integer NOT NULL,
	"trainer_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"language" text NOT NULL,
	"proposal_id" uuid,
	"status" text DEFAULT 'draft' NOT NULL,
	"content" jsonb NOT NULL,
	"content_sha256" text NOT NULL,
	"source_note" text,
	"ai_job_id" uuid,
	"photo_file_id" uuid,
	"pdf_file_id" uuid,
	"docx_file_id" uuid,
	"approved_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trainer_cv_versions_cv_no_unique" UNIQUE("cv_no"),
	CONSTRAINT "trainer_cv_versions_family" UNIQUE("family_no","revision")
);

CREATE TABLE "trainer_development_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"competency_id" uuid,
	"target_level" integer,
	"due_on" date,
	"status" text DEFAULT 'planned' NOT NULL,
	"rationale" text,
	"outcome" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "trainer_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"classification" text NOT NULL,
	"file_id" uuid NOT NULL,
	"verification_status" text DEFAULT 'unverified' NOT NULL,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"verification_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "trainer_education" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"level" text NOT NULL,
	"institution" text NOT NULL,
	"program" text NOT NULL,
	"graduation_year" integer,
	"degree" text,
	"document_id" uuid,
	"verification_status" text DEFAULT 'unverified' NOT NULL,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"verification_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "trainer_employment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"company" text NOT NULL,
	"position" text NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date,
	"industry" text,
	"responsibilities" text,
	"achievements" text,
	"leadership" text,
	"under_nda" boolean DEFAULT false NOT NULL,
	"public_name" text,
	"document_id" uuid,
	"verification_status" text DEFAULT 'unverified' NOT NULL,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"verification_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "trainer_evaluations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"assignment_id" uuid NOT NULL,
	"source" text NOT NULL,
	"scores" jsonb NOT NULL,
	"average" numeric NOT NULL,
	"sample_size" integer DEFAULT 1 NOT NULL,
	"comment" text,
	"status" text DEFAULT 'submitted' NOT NULL,
	"response" text,
	"responded_at" timestamp with time zone,
	"review_note" text,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "trainer_experiences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"kind" text DEFAULT 'training' NOT NULL,
	"title" text NOT NULL,
	"theme" text,
	"year" integer,
	"client_name" text,
	"under_nda" boolean DEFAULT false NOT NULL,
	"public_name" text,
	"industry" text,
	"audience_type" text,
	"audience_level" text,
	"method" text,
	"duration_hours" numeric,
	"participants" integer,
	"role" text DEFAULT 'trainer' NOT NULL,
	"description" text,
	"reference" text,
	"competency_id" uuid,
	"document_id" uuid,
	"verification_status" text DEFAULT 'unverified' NOT NULL,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"verification_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "trainer_fee_rates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"service" text NOT NULL,
	"audience_level" text,
	"location_type" text,
	"unit" text NOT NULL,
	"amount" bigint NOT NULL,
	"includes_material" boolean DEFAULT false NOT NULL,
	"terms" text,
	"valid_from" date NOT NULL,
	"valid_until" date,
	"status" text DEFAULT 'proposed' NOT NULL,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "trainer_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invitation_no" text NOT NULL,
	"batch_no" text,
	"name" text NOT NULL,
	"email" text,
	"phone" text,
	"competency_id" uuid,
	"language" text DEFAULT 'id' NOT NULL,
	"channel" text DEFAULT 'email' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"token_hash" text,
	"code_hash" text,
	"code_email" text,
	"code_expires_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"opened_at" timestamp with time zone,
	"verified_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"reminders_sent" integer DEFAULT 0 NOT NULL,
	"last_reminder_at" timestamp with time zone,
	"identity_basis" text,
	"trainer_id" uuid,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "trainer_invitations_invitation_no_unique" UNIQUE("invitation_no"),
	CONSTRAINT "trainer_invitations_token_hash_unique" UNIQUE("token_hash")
);

CREATE TABLE "trainer_invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_no" text NOT NULL,
	"trainer_id" uuid NOT NULL,
	"assignment_id" uuid NOT NULL,
	"trainer_reference" text,
	"gross" bigint NOT NULL,
	"reimbursement" bigint DEFAULT 0 NOT NULL,
	"tax_withheld" bigint,
	"net" bigint,
	"tax_note" text,
	"file_id" uuid,
	"status" text DEFAULT 'submitted' NOT NULL,
	"note" text,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trainer_invoices_invoice_no_unique" UNIQUE("invoice_no")
);

CREATE TABLE "trainer_matching_evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"result_id" uuid NOT NULL,
	"criterion" text NOT NULL,
	"entity" text,
	"entity_id" uuid,
	"description" text NOT NULL,
	"verified" boolean NOT NULL
);

CREATE TABLE "trainer_matching_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"requirement_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"trainer_id" uuid NOT NULL,
	"eligible" boolean NOT NULL,
	"gates" jsonb NOT NULL,
	"score" numeric NOT NULL,
	"breakdown" jsonb NOT NULL,
	"confidence" text NOT NULL,
	"rank" integer NOT NULL,
	"reason" text NOT NULL,
	"gaps" text[] DEFAULT '{}'::text[] NOT NULL,
	"availability" text NOT NULL,
	"weights" jsonb NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "trainer_nda" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"nda_version" text NOT NULL,
	"body" text NOT NULL,
	"content_sha256" text NOT NULL,
	"status" text DEFAULT 'sent' NOT NULL,
	"valid_until" date,
	"responded_at" timestamp with time zone,
	"evidence" jsonb,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "trainer_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_id" uuid NOT NULL,
	"trainer_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"paid_on" date NOT NULL,
	"reference" text NOT NULL,
	"recorded_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trainer_payments_invoice_id_unique" UNIQUE("invoice_id")
);

CREATE TABLE "trainer_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_no" text NOT NULL,
	"full_name" text NOT NULL,
	"professional_name" text,
	"titles" text,
	"photo_file_id" uuid,
	"city" text,
	"country" text DEFAULT 'Indonesia',
	"languages" text[] DEFAULT '{}'::text[] NOT NULL,
	"current_position" text,
	"current_organization" text,
	"headline" text,
	"headline_en" text,
	"linkedin_url" text,
	"website_url" text,
	"summary" text,
	"summary_en" text,
	"relationship" text DEFAULT 'associate' NOT NULL,
	"categories" text[] DEFAULT '{}'::text[] NOT NULL,
	"industries" text[] DEFAULT '{}'::text[] NOT NULL,
	"delivery_modes" text[] DEFAULT '{}'::text[] NOT NULL,
	"service_types" text[] DEFAULT '{}'::text[] NOT NULL,
	"instruction_languages" text[] DEFAULT '{}'::text[] NOT NULL,
	"audience_levels" text[] DEFAULT '{}'::text[] NOT NULL,
	"travel_ready" boolean DEFAULT false NOT NULL,
	"regions" text[] DEFAULT '{}'::text[] NOT NULL,
	"status" text DEFAULT 'onboarding' NOT NULL,
	"completeness" integer DEFAULT 0 NOT NULL,
	"submitted_at" timestamp with time zone,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"last_active_at" timestamp with time zone,
	"anonymized_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "trainer_profiles_trainer_no_unique" UNIQUE("trainer_no")
);

CREATE TABLE "trainer_publications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"kind" text DEFAULT 'publication' NOT NULL,
	"title" text NOT NULL,
	"issuer" text,
	"year" integer,
	"url" text,
	"verification_status" text DEFAULT 'unverified' NOT NULL,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"verification_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "training_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assignment_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone,
	"location" text,
	"source" text DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "user_roles" (
	"user_id" uuid NOT NULL,
	"role_code" text NOT NULL,
	"granted_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_roles_user_id_role_code_pk" PRIMARY KEY("user_id","role_code")
);

CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"password_hash" text,
	"status" text DEFAULT 'invited' NOT NULL,
	"trainer_id" uuid,
	"email_verified_at" timestamp with time zone,
	"totp_secret" text,
	"totp_last_step" integer,
	"mfa_enabled_at" timestamp with time zone,
	"failed_logins" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"last_login_at" timestamp with time zone,
	"access_reviewed_at" timestamp with time zone,
	"access_reviewed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

ALTER TABLE "ai_processing_jobs" ADD CONSTRAINT "ai_processing_jobs_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "ai_processing_jobs" ADD CONSTRAINT "ai_processing_jobs_prompt_id_ai_prompt_versions_id_fk" FOREIGN KEY ("prompt_id") REFERENCES "public"."ai_prompt_versions"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_job_id_ai_processing_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."ai_processing_jobs"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "assignment_confirmations" ADD CONSTRAINT "assignment_confirmations_assignment_id_trainer_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."trainer_assignments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "assignment_confirmations" ADD CONSTRAINT "assignment_confirmations_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "auth_tokens" ADD CONSTRAINT "auth_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "competency_assessments" ADD CONSTRAINT "competency_assessments_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "competency_assessments" ADD CONSTRAINT "competency_assessments_competency_id_competency_taxonomy_id_fk" FOREIGN KEY ("competency_id") REFERENCES "public"."competency_taxonomy"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "conflict_of_interest" ADD CONSTRAINT "conflict_of_interest_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_notice_id_privacy_notices_id_fk" FOREIGN KEY ("notice_id") REFERENCES "public"."privacy_notices"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_consent_text_id_consent_texts_id_fk" FOREIGN KEY ("consent_text_id") REFERENCES "public"."consent_texts"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "consent_withdrawals" ADD CONSTRAINT "consent_withdrawals_consent_id_consent_records_id_fk" FOREIGN KEY ("consent_id") REFERENCES "public"."consent_records"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "consent_withdrawals" ADD CONSTRAINT "consent_withdrawals_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "data_disclosures" ADD CONSTRAINT "data_disclosures_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "data_disclosures" ADD CONSTRAINT "data_disclosures_proposal_id_proposal_records_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."proposal_records"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "data_disclosures" ADD CONSTRAINT "data_disclosures_cv_version_id_trainer_cv_versions_id_fk" FOREIGN KEY ("cv_version_id") REFERENCES "public"."trainer_cv_versions"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "data_disclosures" ADD CONSTRAINT "data_disclosures_consent_id_consent_records_id_fk" FOREIGN KEY ("consent_id") REFERENCES "public"."consent_records"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "document_verifications" ADD CONSTRAINT "document_verifications_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "incident_events" ADD CONSTRAINT "incident_events_incident_id_security_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."security_incidents"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "intellectual_property_rights" ADD CONSTRAINT "intellectual_property_rights_asset_id_knowledge_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."knowledge_assets"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "invitation_events" ADD CONSTRAINT "invitation_events_invitation_id_trainer_invitations_id_fk" FOREIGN KEY ("invitation_id") REFERENCES "public"."trainer_invitations"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "knowledge_assets" ADD CONSTRAINT "knowledge_assets_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "knowledge_assets" ADD CONSTRAINT "knowledge_assets_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "legal_holds" ADD CONSTRAINT "legal_holds_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "profile_reviews" ADD CONSTRAINT "profile_reviews_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "proposal_cv_approvals" ADD CONSTRAINT "proposal_cv_approvals_proposal_id_proposal_records_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."proposal_records"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "proposal_cv_approvals" ADD CONSTRAINT "proposal_cv_approvals_candidate_id_proposal_trainer_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."proposal_trainer_candidates"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "proposal_cv_approvals" ADD CONSTRAINT "proposal_cv_approvals_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "proposal_cv_approvals" ADD CONSTRAINT "proposal_cv_approvals_cv_version_id_trainer_cv_versions_id_fk" FOREIGN KEY ("cv_version_id") REFERENCES "public"."trainer_cv_versions"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "proposal_cv_approvals" ADD CONSTRAINT "proposal_cv_approvals_consent_id_consent_records_id_fk" FOREIGN KEY ("consent_id") REFERENCES "public"."consent_records"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "proposal_records" ADD CONSTRAINT "proposal_records_requirement_id_client_requirements_id_fk" FOREIGN KEY ("requirement_id") REFERENCES "public"."client_requirements"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "proposal_records" ADD CONSTRAINT "proposal_records_pdf_file_id_files_id_fk" FOREIGN KEY ("pdf_file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "proposal_records" ADD CONSTRAINT "proposal_records_docx_file_id_files_id_fk" FOREIGN KEY ("docx_file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "proposal_trainer_candidates" ADD CONSTRAINT "proposal_trainer_candidates_proposal_id_proposal_records_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."proposal_records"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "proposal_trainer_candidates" ADD CONSTRAINT "proposal_trainer_candidates_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "recovery_codes" ADD CONSTRAINT "recovery_codes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "requirement_certifications" ADD CONSTRAINT "requirement_certifications_requirement_id_client_requirements_id_fk" FOREIGN KEY ("requirement_id") REFERENCES "public"."client_requirements"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "requirement_competencies" ADD CONSTRAINT "requirement_competencies_requirement_id_client_requirements_id_fk" FOREIGN KEY ("requirement_id") REFERENCES "public"."client_requirements"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "requirement_competencies" ADD CONSTRAINT "requirement_competencies_competency_id_competency_taxonomy_id_fk" FOREIGN KEY ("competency_id") REFERENCES "public"."competency_taxonomy"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_code_roles_code_fk" FOREIGN KEY ("role_code") REFERENCES "public"."roles"("code") ON DELETE no action ON UPDATE no action;
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_code_permissions_code_fk" FOREIGN KEY ("permission_code") REFERENCES "public"."permissions"("code") ON DELETE no action ON UPDATE no action;
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_administrative" ADD CONSTRAINT "trainer_administrative_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_assignments" ADD CONSTRAINT "trainer_assignments_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_assignments" ADD CONSTRAINT "trainer_assignments_proposal_id_proposal_records_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."proposal_records"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_availability" ADD CONSTRAINT "trainer_availability_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_availability" ADD CONSTRAINT "trainer_availability_assignment_id_trainer_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."trainer_assignments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_certifications" ADD CONSTRAINT "trainer_certifications_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_competencies" ADD CONSTRAINT "trainer_competencies_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_competencies" ADD CONSTRAINT "trainer_competencies_competency_id_competency_taxonomy_id_fk" FOREIGN KEY ("competency_id") REFERENCES "public"."competency_taxonomy"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_contacts" ADD CONSTRAINT "trainer_contacts_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_contracts" ADD CONSTRAINT "trainer_contracts_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_contracts" ADD CONSTRAINT "trainer_contracts_assignment_id_trainer_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."trainer_assignments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_contracts" ADD CONSTRAINT "trainer_contracts_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_cv_approvals" ADD CONSTRAINT "trainer_cv_approvals_cv_version_id_trainer_cv_versions_id_fk" FOREIGN KEY ("cv_version_id") REFERENCES "public"."trainer_cv_versions"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_cv_approvals" ADD CONSTRAINT "trainer_cv_approvals_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_cv_versions" ADD CONSTRAINT "trainer_cv_versions_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_cv_versions" ADD CONSTRAINT "trainer_cv_versions_pdf_file_id_files_id_fk" FOREIGN KEY ("pdf_file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_cv_versions" ADD CONSTRAINT "trainer_cv_versions_docx_file_id_files_id_fk" FOREIGN KEY ("docx_file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_development_plans" ADD CONSTRAINT "trainer_development_plans_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_development_plans" ADD CONSTRAINT "trainer_development_plans_competency_id_competency_taxonomy_id_fk" FOREIGN KEY ("competency_id") REFERENCES "public"."competency_taxonomy"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_documents" ADD CONSTRAINT "trainer_documents_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_documents" ADD CONSTRAINT "trainer_documents_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_education" ADD CONSTRAINT "trainer_education_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_employment" ADD CONSTRAINT "trainer_employment_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_evaluations" ADD CONSTRAINT "trainer_evaluations_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_evaluations" ADD CONSTRAINT "trainer_evaluations_assignment_id_trainer_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."trainer_assignments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_experiences" ADD CONSTRAINT "trainer_experiences_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_fee_rates" ADD CONSTRAINT "trainer_fee_rates_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_invitations" ADD CONSTRAINT "trainer_invitations_competency_id_competency_taxonomy_id_fk" FOREIGN KEY ("competency_id") REFERENCES "public"."competency_taxonomy"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_invitations" ADD CONSTRAINT "trainer_invitations_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_invoices" ADD CONSTRAINT "trainer_invoices_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_invoices" ADD CONSTRAINT "trainer_invoices_assignment_id_trainer_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."trainer_assignments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_invoices" ADD CONSTRAINT "trainer_invoices_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_matching_evidence" ADD CONSTRAINT "trainer_matching_evidence_result_id_trainer_matching_results_id_fk" FOREIGN KEY ("result_id") REFERENCES "public"."trainer_matching_results"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_matching_results" ADD CONSTRAINT "trainer_matching_results_requirement_id_client_requirements_id_fk" FOREIGN KEY ("requirement_id") REFERENCES "public"."client_requirements"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_matching_results" ADD CONSTRAINT "trainer_matching_results_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_nda" ADD CONSTRAINT "trainer_nda_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_payments" ADD CONSTRAINT "trainer_payments_invoice_id_trainer_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."trainer_invoices"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_payments" ADD CONSTRAINT "trainer_payments_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "trainer_publications" ADD CONSTRAINT "trainer_publications_trainer_id_trainer_profiles_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainer_profiles"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "training_events" ADD CONSTRAINT "training_events_assignment_id_trainer_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."trainer_assignments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_code_roles_code_fk" FOREIGN KEY ("role_code") REFERENCES "public"."roles"("code") ON DELETE no action ON UPDATE no action;
CREATE INDEX "ai_processing_jobs_trainer" ON "ai_processing_jobs" USING btree ("trainer_id");
CREATE INDEX "ai_processing_jobs_at" ON "ai_processing_jobs" USING btree ("created_at");
CREATE UNIQUE INDEX "ai_prompt_versions_active" ON "ai_prompt_versions" USING btree ("use_case") WHERE status = 'active';
CREATE INDEX "ai_usage_logs_at" ON "ai_usage_logs" USING btree ("created_at");
CREATE INDEX "audit_logs_entity" ON "audit_logs" USING btree ("entity","entity_id");
CREATE INDEX "audit_logs_at" ON "audit_logs" USING btree ("at");
CREATE INDEX "competency_assessments_trainer" ON "competency_assessments" USING btree ("trainer_id");
CREATE INDEX "conflict_of_interest_trainer" ON "conflict_of_interest" USING btree ("trainer_id");
CREATE INDEX "consent_records_trainer" ON "consent_records" USING btree ("trainer_id","purpose");
CREATE INDEX "consent_records_proposal" ON "consent_records" USING btree ("proposal_id");
CREATE UNIQUE INDEX "data_deletion_requests_open" ON "data_deletion_requests" USING btree ("entity","entity_id") WHERE status in ('proposed','approved');
CREATE INDEX "data_disclosures_trainer" ON "data_disclosures" USING btree ("trainer_id");
CREATE INDEX "data_subject_requests_status" ON "data_subject_requests" USING btree ("status");
CREATE INDEX "document_verifications_trainer" ON "document_verifications" USING btree ("trainer_id");
CREATE INDEX "files_trainer" ON "files" USING btree ("trainer_id");
CREATE INDEX "incident_events_incident" ON "incident_events" USING btree ("incident_id");
CREATE INDEX "invitation_events_invitation" ON "invitation_events" USING btree ("invitation_id");
CREATE INDEX "jobs_due" ON "jobs" USING btree ("status","run_at");
CREATE INDEX "notification_logs_status" ON "notification_logs" USING btree ("status");
CREATE INDEX "proposal_cv_approvals_proposal" ON "proposal_cv_approvals" USING btree ("proposal_id");
CREATE INDEX "proposal_cv_approvals_trainer" ON "proposal_cv_approvals" USING btree ("trainer_id");
CREATE UNIQUE INDEX "proposal_candidates_active" ON "proposal_trainer_candidates" USING btree ("proposal_id","trainer_id") WHERE status not in ('declined','replaced');
CREATE INDEX "proposal_candidates_trainer" ON "proposal_trainer_candidates" USING btree ("trainer_id");
CREATE INDEX "security_events_at" ON "security_events" USING btree ("created_at");
CREATE INDEX "sessions_user" ON "sessions" USING btree ("user_id");
CREATE INDEX "trainer_assignments_trainer" ON "trainer_assignments" USING btree ("trainer_id","starts_on");
CREATE INDEX "trainer_availability_range" ON "trainer_availability" USING btree ("trainer_id","starts_on","ends_on");
CREATE INDEX "trainer_certifications_trainer" ON "trainer_certifications" USING btree ("trainer_id");
CREATE INDEX "trainer_certifications_expiry" ON "trainer_certifications" USING btree ("valid_until");
CREATE UNIQUE INDEX "trainer_competencies_one" ON "trainer_competencies" USING btree ("trainer_id","competency_id") WHERE deleted_at is null;
CREATE INDEX "trainer_competencies_competency" ON "trainer_competencies" USING btree ("competency_id");
CREATE INDEX "trainer_contracts_trainer" ON "trainer_contracts" USING btree ("trainer_id");
CREATE INDEX "trainer_cv_approvals_cv" ON "trainer_cv_approvals" USING btree ("cv_version_id");
CREATE INDEX "trainer_cv_versions_trainer" ON "trainer_cv_versions" USING btree ("trainer_id");
CREATE INDEX "trainer_cv_versions_proposal" ON "trainer_cv_versions" USING btree ("proposal_id");
CREATE INDEX "trainer_development_plans_trainer" ON "trainer_development_plans" USING btree ("trainer_id");
CREATE INDEX "trainer_documents_trainer" ON "trainer_documents" USING btree ("trainer_id");
CREATE INDEX "trainer_education_trainer" ON "trainer_education" USING btree ("trainer_id");
CREATE INDEX "trainer_employment_trainer" ON "trainer_employment" USING btree ("trainer_id");
CREATE INDEX "trainer_evaluations_trainer" ON "trainer_evaluations" USING btree ("trainer_id");
CREATE INDEX "trainer_experiences_trainer" ON "trainer_experiences" USING btree ("trainer_id");
CREATE INDEX "trainer_fee_rates_trainer" ON "trainer_fee_rates" USING btree ("trainer_id");
CREATE INDEX "trainer_invitations_status" ON "trainer_invitations" USING btree ("status");
CREATE UNIQUE INDEX "trainer_invitations_open_email" ON "trainer_invitations" USING btree (lower("email")) WHERE status in ('draft','sent','opened') and deleted_at is null;
CREATE INDEX "trainer_invoices_trainer" ON "trainer_invoices" USING btree ("trainer_id");
CREATE INDEX "trainer_matching_evidence_result" ON "trainer_matching_evidence" USING btree ("result_id");
CREATE INDEX "trainer_matching_results_run" ON "trainer_matching_results" USING btree ("requirement_id","run_id");
CREATE INDEX "trainer_nda_trainer" ON "trainer_nda" USING btree ("trainer_id");
CREATE INDEX "trainer_profiles_status" ON "trainer_profiles" USING btree ("status");
CREATE INDEX "trainer_publications_trainer" ON "trainer_publications" USING btree ("trainer_id");
CREATE INDEX "training_events_assignment" ON "training_events" USING btree ("assignment_id");
CREATE UNIQUE INDEX "users_email" ON "users" USING btree (lower("email"));
CREATE UNIQUE INDEX "users_trainer" ON "users" USING btree ("trainer_id");