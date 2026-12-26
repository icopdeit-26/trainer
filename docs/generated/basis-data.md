# ERD dan kamus data

<!-- Dibuat oleh `npm run docs`. Jangan diubah langsung. -->

74 tabel. Row Level Security, pemicu, dan fungsi audit ada di `drizzle/0001_security.sql`.

## ERD

```mermaid
erDiagram
  ai_processing_jobs ||--o{ ai_usage_logs : "job_id"
  ai_prompt_versions ||--o{ ai_processing_jobs : "prompt_id"
  client_requirements ||--o{ proposal_records : "requirement_id"
  client_requirements ||--o{ requirement_certifications : "requirement_id"
  client_requirements ||--o{ requirement_competencies : "requirement_id"
  client_requirements ||--o{ trainer_matching_results : "requirement_id"
  competency_taxonomy ||--o{ competency_assessments : "competency_id"
  competency_taxonomy ||--o{ requirement_competencies : "competency_id"
  competency_taxonomy ||--o{ trainer_competencies : "competency_id"
  competency_taxonomy ||--o{ trainer_development_plans : "competency_id"
  competency_taxonomy ||--o{ trainer_invitations : "competency_id"
  consent_records ||--o{ consent_withdrawals : "consent_id"
  consent_records ||--o{ data_disclosures : "consent_id"
  consent_records ||--o{ proposal_cv_approvals : "consent_id"
  consent_texts ||--o{ consent_records : "consent_text_id"
  files ||--o{ knowledge_assets : "file_id"
  files ||--o{ proposal_records : "docx_file_id"
  files ||--o{ proposal_records : "pdf_file_id"
  files ||--o{ trainer_contracts : "file_id"
  files ||--o{ trainer_cv_versions : "docx_file_id"
  files ||--o{ trainer_cv_versions : "pdf_file_id"
  files ||--o{ trainer_documents : "file_id"
  files ||--o{ trainer_invoices : "file_id"
  knowledge_assets ||--o{ intellectual_property_rights : "asset_id"
  permissions ||--o{ role_permissions : "permission_code"
  privacy_notices ||--o{ consent_records : "notice_id"
  proposal_records ||--o{ data_disclosures : "proposal_id"
  proposal_records ||--o{ proposal_cv_approvals : "proposal_id"
  proposal_records ||--o{ proposal_trainer_candidates : "proposal_id"
  proposal_records ||--o{ trainer_assignments : "proposal_id"
  proposal_trainer_candidates ||--o{ proposal_cv_approvals : "candidate_id"
  roles ||--o{ role_permissions : "role_code"
  roles ||--o{ user_roles : "role_code"
  security_incidents ||--o{ incident_events : "incident_id"
  trainer_assignments ||--o{ assignment_confirmations : "assignment_id"
  trainer_assignments ||--o{ trainer_availability : "assignment_id"
  trainer_assignments ||--o{ trainer_contracts : "assignment_id"
  trainer_assignments ||--o{ trainer_evaluations : "assignment_id"
  trainer_assignments ||--o{ trainer_invoices : "assignment_id"
  trainer_assignments ||--o{ training_events : "assignment_id"
  trainer_cv_versions ||--o{ data_disclosures : "cv_version_id"
  trainer_cv_versions ||--o{ proposal_cv_approvals : "cv_version_id"
  trainer_cv_versions ||--o{ trainer_cv_approvals : "cv_version_id"
  trainer_invitations ||--o{ invitation_events : "invitation_id"
  trainer_invoices ||--o{ trainer_payments : "invoice_id"
  trainer_matching_results ||--o{ trainer_matching_evidence : "result_id"
  trainer_profiles ||--o{ ai_processing_jobs : "trainer_id"
  trainer_profiles ||--o{ assignment_confirmations : "trainer_id"
  trainer_profiles ||--o{ competency_assessments : "trainer_id"
  trainer_profiles ||--o{ conflict_of_interest : "trainer_id"
  trainer_profiles ||--o{ consent_records : "trainer_id"
  trainer_profiles ||--o{ consent_withdrawals : "trainer_id"
  trainer_profiles ||--o{ data_disclosures : "trainer_id"
  trainer_profiles ||--o{ data_subject_requests : "trainer_id"
  trainer_profiles ||--o{ document_verifications : "trainer_id"
  trainer_profiles ||--o{ knowledge_assets : "trainer_id"
  trainer_profiles ||--o{ legal_holds : "trainer_id"
  trainer_profiles ||--o{ profile_reviews : "trainer_id"
  trainer_profiles ||--o{ proposal_cv_approvals : "trainer_id"
  trainer_profiles ||--o{ proposal_trainer_candidates : "trainer_id"
  trainer_profiles ||--o{ trainer_administrative : "trainer_id"
  trainer_profiles ||--o{ trainer_assignments : "trainer_id"
  trainer_profiles ||--o{ trainer_availability : "trainer_id"
  trainer_profiles ||--o{ trainer_certifications : "trainer_id"
  trainer_profiles ||--o{ trainer_competencies : "trainer_id"
  trainer_profiles ||--o{ trainer_contacts : "trainer_id"
  trainer_profiles ||--o{ trainer_contracts : "trainer_id"
  trainer_profiles ||--o{ trainer_cv_approvals : "trainer_id"
  trainer_profiles ||--o{ trainer_cv_versions : "trainer_id"
  trainer_profiles ||--o{ trainer_development_plans : "trainer_id"
  trainer_profiles ||--o{ trainer_documents : "trainer_id"
  trainer_profiles ||--o{ trainer_education : "trainer_id"
  trainer_profiles ||--o{ trainer_employment : "trainer_id"
  trainer_profiles ||--o{ trainer_evaluations : "trainer_id"
  trainer_profiles ||--o{ trainer_experiences : "trainer_id"
  trainer_profiles ||--o{ trainer_fee_rates : "trainer_id"
  trainer_profiles ||--o{ trainer_invitations : "trainer_id"
  trainer_profiles ||--o{ trainer_invoices : "trainer_id"
  trainer_profiles ||--o{ trainer_matching_results : "trainer_id"
  trainer_profiles ||--o{ trainer_nda : "trainer_id"
  trainer_profiles ||--o{ trainer_payments : "trainer_id"
  trainer_profiles ||--o{ trainer_publications : "trainer_id"
  users ||--o{ auth_tokens : "user_id"
  users ||--o{ recovery_codes : "user_id"
  users ||--o{ sessions : "user_id"
  users ||--o{ user_roles : "user_id"
```

## Kamus data

### ai_processing_jobs

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| job_no | text | Ya | Unik |
| use_case | text | Ya |  |
| trainer_id | uuid | Tidak | Merujuk trainer_profiles |
| subject_type | text | Tidak |  |
| subject_id | uuid | Tidak |  |
| prompt_id | uuid | Tidak | Merujuk ai_prompt_versions |
| model | text | Tidak |  |
| fields_sent | text[] | Ya |  |
| redactions | integer | Ya |  |
| input_hash | text | Tidak |  |
| status | text | Ya |  |
| output | jsonb | Tidak |  |
| findings | jsonb | Tidak |  |
| error | text | Tidak |  |
| requested_by | uuid | Tidak |  |
| reviewed_by | uuid | Tidak |  |
| reviewed_at | timestamp with time zone | Tidak |  |
| review_note | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### ai_prompt_versions

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| use_case | text | Ya |  |
| prompt_version | integer | Ya |  |
| system_prompt | text | Ya |  |
| model | text | Ya |  |
| max_tokens | integer | Ya |  |
| status | text | Ya |  |
| created_by | uuid | Tidak |  |
| approved_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### ai_usage_logs

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| job_id | uuid | Ya | Merujuk ai_processing_jobs |
| model | text | Ya |  |
| input_tokens | integer | Ya |  |
| output_tokens | integer | Ya |  |
| cost_micro_usd | bigint | Ya |  |
| latency_ms | integer | Ya |  |
| stop_reason | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### assignment_confirmations

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| assignment_id | uuid | Ya | Merujuk trainer_assignments |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| decision | text | Ya |  |
| note | text | Tidak |  |
| evidence | jsonb | Ya |  |
| created_at | timestamp with time zone | Ya |  |

### audit_logs

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| seq | bigint | Ya | Kunci utama |
| at | timestamp with time zone | Ya |  |
| actor_id | uuid | Tidak |  |
| actor_label | text | Ya |  |
| action | text | Ya |  |
| entity | text | Ya |  |
| entity_id | text | Tidak |  |
| detail | jsonb | Ya |  |
| prev_hash | text | Ya |  |
| hash | text | Ya |  |

### auth_tokens

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| user_id | uuid | Ya | Merujuk users |
| purpose | text | Ya |  |
| token_hash | text | Ya | Unik |
| expires_at | timestamp with time zone | Ya |  |
| used_at | timestamp with time zone | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### client_requirements

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| requirement_no | text | Ya | Unik |
| client_name | text | Ya |  |
| industry | text | Tidak |  |
| theme | text | Ya |  |
| objectives | text | Tidak |  |
| participants_description | text | Tidak |  |
| participant_level | text | Tidak |  |
| regulations | text | Tidak |  |
| starts_on | date | Tidak |  |
| ends_on | date | Tidak |  |
| location | text | Tidak |  |
| language | text | Ya |  |
| method | text | Ya |  |
| service_type | text | Tidak |  |
| duration_hours | numeric | Tidak |  |
| budget | bigint | Tidak |  |
| trainer_fee_budget | bigint | Tidak |  |
| deliverables | text | Tidak |  |
| status | text | Ya |  |
| source | text | Ya |  |
| external_ref | text | Tidak | Unik |
| notes | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### competency_assessments

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| competency_id | uuid | Ya | Merujuk competency_taxonomy |
| level | integer | Ya |  |
| method | text | Ya |  |
| evidence | text | Ya |  |
| assessor_id | uuid | Ya |  |
| created_at | timestamp with time zone | Ya |  |

### competency_taxonomy

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| code | text | Ya | Unik |
| name | text | Ya |  |
| name_en | text | Tidak |  |
| category | text | Tidak |  |
| description | text | Tidak |  |
| status | text | Ya |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### conflict_of_interest

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| organization | text | Ya |  |
| relationship | text | Ya |  |
| starts_on | date | Tidak |  |
| ends_on | date | Tidak |  |
| description | text | Tidak |  |
| status | text | Ya |  |
| review_note | text | Tidak |  |
| reviewed_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### consent_records

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| consent_no | text | Ya | Unik |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| purpose | text | Ya |  |
| basis | text | Ya |  |
| decision | text | Ya |  |
| proposal_id | uuid | Tidak |  |
| cv_version_id | uuid | Tidak |  |
| document_version | text | Tidak |  |
| recipient | text | Tidak |  |
| notice_id | uuid | Tidak | Merujuk privacy_notices |
| consent_text_id | uuid | Ya | Merujuk consent_texts |
| expires_at | timestamp with time zone | Tidak |  |
| evidence | jsonb | Ya |  |
| created_at | timestamp with time zone | Ya |  |

### consent_texts

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| purpose | text | Ya |  |
| text_version | integer | Ya |  |
| basis | text | Ya |  |
| body | text | Ya |  |
| body_en | text | Ya |  |
| active | boolean | Ya |  |
| created_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### consent_withdrawals

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| consent_id | uuid | Ya | Unik. Merujuk consent_records |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| reason | text | Tidak |  |
| review_status | text | Ya |  |
| review_note | text | Tidak |  |
| reviewed_by | uuid | Tidak |  |
| reviewed_at | timestamp with time zone | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### data_deletion_requests

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| policy_code | text | Tidak |  |
| entity | text | Ya |  |
| entity_id | uuid | Ya |  |
| label | text | Ya |  |
| method | text | Ya |  |
| reason | text | Ya |  |
| status | text | Ya |  |
| requested_by | uuid | Tidak |  |
| approved_by | uuid | Tidak |  |
| approved_at | timestamp with time zone | Tidak |  |
| executed_at | timestamp with time zone | Tidak |  |
| evidence | jsonb | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### data_disclosures

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| proposal_id | uuid | Tidak | Merujuk proposal_records |
| cv_version_id | uuid | Tidak | Merujuk trainer_cv_versions |
| consent_id | uuid | Tidak | Merujuk consent_records |
| recipient | text | Ya |  |
| purpose | text | Ya |  |
| channel | text | Ya |  |
| document_sha256 | text | Tidak |  |
| disclosed_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### data_retention_policies

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| code | text | Ya | Unik |
| category | text | Ya |  |
| basis | text | Ya |  |
| days | integer | Tidak |  |
| method | text | Ya |  |
| validated | boolean | Ya |  |
| notes | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### data_subject_requests

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| case_no | text | Ya | Unik |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| kind | text | Ya |  |
| description | text | Tidak |  |
| status | text | Ya |  |
| identity_check | text | Ya |  |
| due_at | timestamp with time zone | Ya |  |
| handled_by | uuid | Tidak |  |
| resolution | text | Tidak |  |
| resolved_at | timestamp with time zone | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### document_verifications

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| entity | text | Ya |  |
| entity_id | uuid | Ya |  |
| decision | text | Ya |  |
| note | text | Tidak |  |
| verifier_id | uuid | Ya |  |
| created_at | timestamp with time zone | Ya |  |

### files

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| name | text | Ya |  |
| mime | text | Ya |  |
| size | integer | Ya |  |
| sha256 | text | Ya |  |
| content | bytea | Ya |  |
| classification | text | Ya |  |
| trainer_id | uuid | Tidak |  |
| scan_status | text | Ya |  |
| scan_detail | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |

### incident_events

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| incident_id | uuid | Ya | Merujuk security_incidents |
| stage | text | Ya |  |
| note | text | Ya |  |
| actor_id | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### integration_configs

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| code | text | Ya | Kunci utama |
| name | text | Ya |  |
| direction | text | Ya |  |
| description | text | Ya |  |
| data_owner | text | Ya |  |
| enabled | boolean | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| updated_by | uuid | Tidak |  |

### integration_events

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| integration | text | Ya |  |
| kind | text | Ya |  |
| idempotency_key | text | Ya |  |
| request_hash | text | Ya |  |
| status | integer | Ya |  |
| response | jsonb | Ya |  |
| created_at | timestamp with time zone | Ya |  |

### intellectual_property_rights

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| asset_id | uuid | Ya | Merujuk knowledge_assets |
| holder | text | Ya |  |
| share_percent | numeric | Tidak |  |
| basis | text | Ya |  |
| terms | text | Tidak |  |
| starts_on | date | Tidak |  |
| ends_on | date | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### invitation_events

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| invitation_id | uuid | Ya | Merujuk trainer_invitations |
| event | text | Ya |  |
| channel | text | Tidak |  |
| actor_id | uuid | Tidak |  |
| detail | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### jobs

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| type | text | Ya |  |
| payload | jsonb | Ya |  |
| idempotency_key | text | Ya | Unik |
| status | text | Ya |  |
| attempts | integer | Ya |  |
| max_attempts | integer | Ya |  |
| run_at | timestamp with time zone | Ya |  |
| finished_at | timestamp with time zone | Tidak |  |
| last_error | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### knowledge_assets

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| asset_no | text | Ya | Unik |
| trainer_id | uuid | Tidak | Merujuk trainer_profiles |
| title | text | Ya |  |
| kind | text | Ya |  |
| ownership | text | Ya |  |
| owner_name | text | Ya |  |
| author | text | Ya |  |
| revision | text | Ya |  |
| classification | text | Ya |  |
| copyright_status | text | Ya |  |
| license | text | Tidak |  |
| usage_rights | text | Ya |  |
| approved_audience | text | Tidak |  |
| expires_on | date | Tidak |  |
| file_id | uuid | Tidak | Merujuk files |
| shared_with_trainers | boolean | Ya |  |
| status | text | Ya |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### legal_holds

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| reason | text | Ya |  |
| placed_by | uuid | Ya |  |
| released_by | uuid | Tidak |  |
| released_at | timestamp with time zone | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### notification_logs

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| template_code | text | Ya |  |
| category | text | Ya |  |
| channel | text | Ya |  |
| recipient | text | Ya |  |
| trainer_id | uuid | Tidak |  |
| subject | text | Ya |  |
| sealed_body | text | Ya |  |
| status | text | Ya |  |
| idempotency_key | text | Ya | Unik |
| attempts | integer | Ya |  |
| error | text | Tidak |  |
| sent_at | timestamp with time zone | Tidak |  |
| sent_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### notification_templates

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| code | text | Ya |  |
| language | text | Ya |  |
| category | text | Ya |  |
| subject | text | Ya |  |
| body | text | Ya |  |
| whatsapp | text | Ya |  |
| active | boolean | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| updated_by | uuid | Tidak |  |

### number_sequences

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| prefix | text | Ya |  |
| year | integer | Ya |  |
| last_value | integer | Ya |  |

### permissions

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| code | text | Ya | Kunci utama |
| description | text | Ya |  |

### privacy_notices

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| notice_version | text | Ya | Unik |
| title | text | Ya |  |
| body | text | Ya |  |
| body_en | text | Tidak |  |
| status | text | Ya |  |
| published_at | timestamp with time zone | Tidak |  |
| published_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### privacy_registers

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| kind | text | Ya |  |
| code | text | Ya | Unik |
| title | text | Ya |  |
| purpose | text | Tidak |  |
| data_categories | text | Tidak |  |
| basis | text | Tidak |  |
| recipients | text | Tidak |  |
| location | text | Tidak |  |
| safeguards | text | Tidak |  |
| risk | text | Tidak |  |
| assessment | text | Tidak |  |
| review_on | date | Tidak |  |
| status | text | Ya |  |
| approved_by | uuid | Tidak |  |
| approved_at | timestamp with time zone | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### profile_reviews

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| decision | text | Ya |  |
| note | text | Tidak |  |
| reviewer_id | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### proposal_cv_approvals

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| proposal_id | uuid | Ya | Merujuk proposal_records |
| candidate_id | uuid | Ya | Merujuk proposal_trainer_candidates |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| cv_version_id | uuid | Ya | Merujuk trainer_cv_versions |
| consent_id | uuid | Tidak | Merujuk consent_records |
| status | text | Ya |  |
| recipient | text | Ya |  |
| purpose | text | Ya |  |
| shared_info | text | Ya |  |
| expires_at | timestamp with time zone | Ya |  |
| requested_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| decided_at | timestamp with time zone | Tidak |  |
| note | text | Tidak |  |

### proposal_records

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| proposal_no | text | Ya | Unik |
| requirement_id | uuid | Ya | Merujuk client_requirements |
| title | text | Ya |  |
| recipient | text | Ya |  |
| language | text | Ya |  |
| background | text | Tidak |  |
| approach | text | Tidak |  |
| agenda | text | Tidak |  |
| investment | text | Tidak |  |
| terms | text | Tidak |  |
| valid_until | date | Tidak |  |
| status | text | Ya |  |
| submitted_by | uuid | Tidak |  |
| submitted_at | timestamp with time zone | Tidak |  |
| approved_by | uuid | Tidak |  |
| approved_at | timestamp with time zone | Tidak |  |
| approval_note | text | Tidak |  |
| finalized_by | uuid | Tidak |  |
| finalized_at | timestamp with time zone | Tidak |  |
| pdf_file_id | uuid | Tidak | Merujuk files |
| docx_file_id | uuid | Tidak | Merujuk files |
| sent_by | uuid | Tidak |  |
| sent_at | timestamp with time zone | Tidak |  |
| sent_channel | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### proposal_trainer_candidates

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| proposal_id | uuid | Ya | Merujuk proposal_records |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| role | text | Ya |  |
| status | text | Ya |  |
| result_id | uuid | Tidak |  |
| requested_at | timestamp with time zone | Tidak |  |
| responded_at | timestamp with time zone | Tidak |  |
| note | text | Tidak |  |
| replaced_reason | text | Tidak |  |
| created_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### rate_limits

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| bucket | text | Ya | Kunci utama |
| window_start | timestamp with time zone | Ya |  |
| hits | integer | Ya |  |

### recovery_codes

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| user_id | uuid | Ya | Merujuk users |
| code_hash | text | Ya |  |
| used_at | timestamp with time zone | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### requirement_certifications

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| requirement_id | uuid | Ya | Merujuk client_requirements |
| name | text | Ya |  |
| mandatory | boolean | Ya |  |

### requirement_competencies

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| requirement_id | uuid | Ya | Merujuk client_requirements |
| competency_id | uuid | Ya | Merujuk competency_taxonomy |
| min_level | integer | Ya |  |
| mandatory | boolean | Ya |  |

### role_permissions

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| role_code | text | Ya | Merujuk roles |
| permission_code | text | Ya | Merujuk permissions |

### roles

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| code | text | Ya | Kunci utama |
| name | text | Ya |  |
| description | text | Ya |  |
| scope | text | Ya |  |

### security_events

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| kind | text | Ya |  |
| severity | text | Ya |  |
| user_id | uuid | Tidak |  |
| ip_hash | text | Tidak |  |
| detail | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### security_incidents

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| incident_no | text | Ya | Unik |
| title | text | Ya |  |
| severity | text | Ya |  |
| stage | text | Ya |  |
| description | text | Ya |  |
| personal_data | boolean | Ya |  |
| detected_at | timestamp with time zone | Ya |  |
| confirmed_at | timestamp with time zone | Tidak |  |
| notify_due_at | timestamp with time zone | Tidak |  |
| data_affected | text | Tidak |  |
| subjects_affected | integer | Tidak |  |
| impact | text | Tidak |  |
| root_cause | text | Tidak |  |
| corrective_action | text | Tidak |  |
| authority_notified_at | timestamp with time zone | Tidak |  |
| subjects_notified_at | timestamp with time zone | Tidak |  |
| closed_at | timestamp with time zone | Tidak |  |
| created_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### sessions

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| user_id | uuid | Ya | Merujuk users |
| token_hash | text | Ya | Unik |
| stage | text | Ya |  |
| user_agent | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| last_seen_at | timestamp with time zone | Ya |  |
| expires_at | timestamp with time zone | Ya |  |
| revoked_at | timestamp with time zone | Tidak |  |

### system_settings

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| key | text | Ya | Kunci utama |
| value | jsonb | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| updated_by | uuid | Tidak |  |

### trainer_administrative

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Unik. Merujuk trainer_profiles |
| basis | text | Ya |  |
| sealed | text | Ya |  |
| account_hint | text | Tidak |  |
| status | text | Ya |  |
| verified_by | uuid | Tidak |  |
| verified_at | timestamp with time zone | Tidak |  |
| updated_at | timestamp with time zone | Ya |  |

### trainer_assignments

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| assignment_no | text | Ya | Unik |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| proposal_id | uuid | Tidak | Merujuk proposal_records |
| title | text | Ya |  |
| client_name | text | Ya |  |
| role | text | Ya |  |
| starts_on | date | Ya |  |
| ends_on | date | Ya |  |
| preparation_due | date | Tidak |  |
| evaluation_due | date | Tidak |  |
| mode | text | Ya |  |
| location | text | Tidak |  |
| instructions | text | Tidak |  |
| status | text | Ya |  |
| status_note | text | Tidak |  |
| replaces_id | uuid | Tidak |  |
| external_ref | text | Tidak |  |
| confirmed_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### trainer_availability

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| starts_on | date | Ya |  |
| ends_on | date | Ya |  |
| status | text | Ya |  |
| note | text | Tidak |  |
| assignment_id | uuid | Tidak | Merujuk trainer_assignments |
| created_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |

### trainer_certifications

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| name | text | Ya |  |
| body | text | Ya |  |
| number | text | Tidak |  |
| issued_on | date | Tidak |  |
| valid_until | date | Tidak |  |
| verification_url | text | Tidak |  |
| document_id | uuid | Tidak |  |
| verification_status | text | Ya |  |
| verified_by | uuid | Tidak |  |
| verified_at | timestamp with time zone | Tidak |  |
| verification_note | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### trainer_competencies

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| competency_id | uuid | Ya | Merujuk competency_taxonomy |
| self_level | integer | Ya |  |
| years | integer | Tidak |  |
| note | text | Tidak |  |
| verified_level | integer | Tidak |  |
| verified_by | uuid | Tidak |  |
| verified_at | timestamp with time zone | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### trainer_contacts

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Unik. Merujuk trainer_profiles |
| email | text | Ya |  |
| phone | text | Tidak |  |
| updated_at | timestamp with time zone | Ya |  |

### trainer_contracts

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| contract_no | text | Ya | Unik |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| assignment_id | uuid | Tidak | Merujuk trainer_assignments |
| kind | text | Ya |  |
| title | text | Ya |  |
| body | text | Tidak |  |
| starts_on | date | Tidak |  |
| ends_on | date | Tidak |  |
| payment_terms | text | Tidak |  |
| cancellation_terms | text | Tidak |  |
| travel_terms | text | Tidak |  |
| file_id | uuid | Tidak | Merujuk files |
| status | text | Ya |  |
| content_sha256 | text | Tidak |  |
| sent_at | timestamp with time zone | Tidak |  |
| responded_at | timestamp with time zone | Tidak |  |
| evidence | jsonb | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### trainer_cv_approvals

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| cv_version_id | uuid | Ya | Merujuk trainer_cv_versions |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| decision | text | Ya |  |
| note | text | Tidak |  |
| content_sha256 | text | Ya |  |
| evidence | jsonb | Ya |  |
| created_at | timestamp with time zone | Ya |  |

### trainer_cv_versions

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| cv_no | text | Ya | Unik |
| family_no | text | Ya |  |
| revision | integer | Ya |  |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| kind | text | Ya |  |
| language | text | Ya |  |
| proposal_id | uuid | Tidak |  |
| status | text | Ya |  |
| content | jsonb | Ya |  |
| content_sha256 | text | Ya |  |
| source_note | text | Tidak |  |
| ai_job_id | uuid | Tidak |  |
| photo_file_id | uuid | Tidak |  |
| pdf_file_id | uuid | Tidak | Merujuk files |
| docx_file_id | uuid | Tidak | Merujuk files |
| approved_at | timestamp with time zone | Tidak |  |
| created_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |

### trainer_development_plans

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| kind | text | Ya |  |
| title | text | Ya |  |
| competency_id | uuid | Tidak | Merujuk competency_taxonomy |
| target_level | integer | Tidak |  |
| due_on | date | Tidak |  |
| status | text | Ya |  |
| rationale | text | Tidak |  |
| outcome | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### trainer_documents

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| kind | text | Ya |  |
| title | text | Ya |  |
| classification | text | Ya |  |
| file_id | uuid | Ya | Merujuk files |
| verification_status | text | Ya |  |
| verified_by | uuid | Tidak |  |
| verified_at | timestamp with time zone | Tidak |  |
| verification_note | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### trainer_education

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| level | text | Ya |  |
| institution | text | Ya |  |
| program | text | Ya |  |
| graduation_year | integer | Tidak |  |
| degree | text | Tidak |  |
| document_id | uuid | Tidak |  |
| verification_status | text | Ya |  |
| verified_by | uuid | Tidak |  |
| verified_at | timestamp with time zone | Tidak |  |
| verification_note | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### trainer_employment

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| company | text | Ya |  |
| position | text | Ya |  |
| starts_on | date | Ya |  |
| ends_on | date | Tidak |  |
| industry | text | Tidak |  |
| responsibilities | text | Tidak |  |
| achievements | text | Tidak |  |
| leadership | text | Tidak |  |
| under_nda | boolean | Ya |  |
| public_name | text | Tidak |  |
| document_id | uuid | Tidak |  |
| verification_status | text | Ya |  |
| verified_by | uuid | Tidak |  |
| verified_at | timestamp with time zone | Tidak |  |
| verification_note | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### trainer_evaluations

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| assignment_id | uuid | Ya | Merujuk trainer_assignments |
| source | text | Ya |  |
| scores | jsonb | Ya |  |
| average | numeric | Ya |  |
| sample_size | integer | Ya |  |
| comment | text | Tidak |  |
| status | text | Ya |  |
| response | text | Tidak |  |
| responded_at | timestamp with time zone | Tidak |  |
| review_note | text | Tidak |  |
| verified_by | uuid | Tidak |  |
| verified_at | timestamp with time zone | Tidak |  |
| created_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### trainer_experiences

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| kind | text | Ya |  |
| title | text | Ya |  |
| theme | text | Tidak |  |
| year | integer | Tidak |  |
| client_name | text | Tidak |  |
| under_nda | boolean | Ya |  |
| public_name | text | Tidak |  |
| industry | text | Tidak |  |
| audience_type | text | Tidak |  |
| audience_level | text | Tidak |  |
| method | text | Tidak |  |
| duration_hours | numeric | Tidak |  |
| participants | integer | Tidak |  |
| role | text | Ya |  |
| description | text | Tidak |  |
| reference | text | Tidak |  |
| competency_id | uuid | Tidak |  |
| document_id | uuid | Tidak |  |
| verification_status | text | Ya |  |
| verified_by | uuid | Tidak |  |
| verified_at | timestamp with time zone | Tidak |  |
| verification_note | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### trainer_fee_rates

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| service | text | Ya |  |
| audience_level | text | Tidak |  |
| location_type | text | Tidak |  |
| unit | text | Ya |  |
| amount | bigint | Ya |  |
| includes_material | boolean | Ya |  |
| terms | text | Tidak |  |
| valid_from | date | Ya |  |
| valid_until | date | Tidak |  |
| status | text | Ya |  |
| approved_by | uuid | Tidak |  |
| approved_at | timestamp with time zone | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### trainer_invitations

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| invitation_no | text | Ya | Unik |
| batch_no | text | Tidak |  |
| name | text | Ya |  |
| email | text | Tidak |  |
| phone | text | Tidak |  |
| competency_id | uuid | Tidak | Merujuk competency_taxonomy |
| language | text | Ya |  |
| channel | text | Ya |  |
| status | text | Ya |  |
| token_hash | text | Tidak | Unik |
| code_hash | text | Tidak |  |
| code_email | text | Tidak |  |
| code_expires_at | timestamp with time zone | Tidak |  |
| expires_at | timestamp with time zone | Tidak |  |
| sent_at | timestamp with time zone | Tidak |  |
| opened_at | timestamp with time zone | Tidak |  |
| verified_at | timestamp with time zone | Tidak |  |
| revoked_at | timestamp with time zone | Tidak |  |
| reminders_sent | integer | Ya |  |
| last_reminder_at | timestamp with time zone | Tidak |  |
| identity_basis | text | Tidak |  |
| trainer_id | uuid | Tidak | Merujuk trainer_profiles |
| note | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### trainer_invoices

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| invoice_no | text | Ya | Unik |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| assignment_id | uuid | Ya | Merujuk trainer_assignments |
| trainer_reference | text | Tidak |  |
| gross | bigint | Ya |  |
| reimbursement | bigint | Ya |  |
| tax_withheld | bigint | Tidak |  |
| net | bigint | Tidak |  |
| tax_note | text | Tidak |  |
| file_id | uuid | Tidak | Merujuk files |
| status | text | Ya |  |
| note | text | Tidak |  |
| verified_by | uuid | Tidak |  |
| verified_at | timestamp with time zone | Tidak |  |
| approved_by | uuid | Tidak |  |
| approved_at | timestamp with time zone | Tidak |  |
| created_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### trainer_matching_evidence

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| result_id | uuid | Ya | Merujuk trainer_matching_results |
| criterion | text | Ya |  |
| entity | text | Tidak |  |
| entity_id | uuid | Tidak |  |
| description | text | Ya |  |
| verified | boolean | Ya |  |

### trainer_matching_results

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| requirement_id | uuid | Ya | Merujuk client_requirements |
| run_id | uuid | Ya |  |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| eligible | boolean | Ya |  |
| gates | jsonb | Ya |  |
| score | numeric | Ya |  |
| breakdown | jsonb | Ya |  |
| confidence | text | Ya |  |
| rank | integer | Ya |  |
| reason | text | Ya |  |
| gaps | text[] | Ya |  |
| availability | text | Ya |  |
| weights | jsonb | Ya |  |
| created_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### trainer_nda

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| nda_version | text | Ya |  |
| body | text | Ya |  |
| content_sha256 | text | Ya |  |
| status | text | Ya |  |
| valid_until | date | Tidak |  |
| responded_at | timestamp with time zone | Tidak |  |
| evidence | jsonb | Tidak |  |
| created_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### trainer_payments

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| invoice_id | uuid | Ya | Unik. Merujuk trainer_invoices |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| amount | bigint | Ya |  |
| paid_on | date | Ya |  |
| reference | text | Ya |  |
| recorded_by | uuid | Ya |  |
| created_at | timestamp with time zone | Ya |  |

### trainer_profiles

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_no | text | Ya | Unik |
| full_name | text | Ya |  |
| professional_name | text | Tidak |  |
| titles | text | Tidak |  |
| photo_file_id | uuid | Tidak |  |
| city | text | Tidak |  |
| country | text | Tidak |  |
| languages | text[] | Ya |  |
| current_position | text | Tidak |  |
| current_organization | text | Tidak |  |
| headline | text | Tidak |  |
| headline_en | text | Tidak |  |
| linkedin_url | text | Tidak |  |
| website_url | text | Tidak |  |
| summary | text | Tidak |  |
| summary_en | text | Tidak |  |
| relationship | text | Ya |  |
| categories | text[] | Ya |  |
| industries | text[] | Ya |  |
| delivery_modes | text[] | Ya |  |
| service_types | text[] | Ya |  |
| instruction_languages | text[] | Ya |  |
| audience_levels | text[] | Ya |  |
| travel_ready | boolean | Ya |  |
| regions | text[] | Ya |  |
| status | text | Ya |  |
| completeness | integer | Ya |  |
| submitted_at | timestamp with time zone | Tidak |  |
| reviewed_by | uuid | Tidak |  |
| reviewed_at | timestamp with time zone | Tidak |  |
| review_note | text | Tidak |  |
| last_active_at | timestamp with time zone | Tidak |  |
| anonymized_at | timestamp with time zone | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### trainer_publications

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| trainer_id | uuid | Ya | Merujuk trainer_profiles |
| kind | text | Ya |  |
| title | text | Ya |  |
| issuer | text | Tidak |  |
| year | integer | Tidak |  |
| url | text | Tidak |  |
| verification_status | text | Ya |  |
| verified_by | uuid | Tidak |  |
| verified_at | timestamp with time zone | Tidak |  |
| verification_note | text | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| updated_at | timestamp with time zone | Ya |  |
| created_by | uuid | Tidak |  |
| version | integer | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |

### training_events

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| assignment_id | uuid | Ya | Merujuk trainer_assignments |
| kind | text | Ya |  |
| title | text | Ya |  |
| starts_at | timestamp with time zone | Ya |  |
| ends_at | timestamp with time zone | Tidak |  |
| location | text | Tidak |  |
| source | text | Ya |  |
| created_at | timestamp with time zone | Ya |  |

### user_roles

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| user_id | uuid | Ya | Merujuk users |
| role_code | text | Ya | Merujuk roles |
| granted_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |

### users

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| id | uuid | Ya | Kunci utama |
| email | text | Ya |  |
| name | text | Ya |  |
| password_hash | text | Tidak |  |
| status | text | Ya |  |
| trainer_id | uuid | Tidak |  |
| email_verified_at | timestamp with time zone | Tidak |  |
| totp_secret | text | Tidak |  |
| totp_last_step | integer | Tidak |  |
| mfa_enabled_at | timestamp with time zone | Tidak |  |
| failed_logins | integer | Ya |  |
| locked_until | timestamp with time zone | Tidak |  |
| last_login_at | timestamp with time zone | Tidak |  |
| access_reviewed_at | timestamp with time zone | Tidak |  |
| access_reviewed_by | uuid | Tidak |  |
| created_at | timestamp with time zone | Ya |  |
| deleted_at | timestamp with time zone | Tidak |  |
