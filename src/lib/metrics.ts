import "server-only";
import { sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { today } from "./labels";

export type Period = { from: string; to: string; competencyId?: string; industry?: string; city?: string };
type Count = { label: string; n: number };
/** Semua angka dihitung dari data berjalan. RLS tetap berlaku, jadi bagian tanpa izin bernilai nol dan tidak ditampilkan. */
export async function dashboard(db: Db, f: Period) {
  const T = sql`(select t.* from trainer_profiles t where t.deleted_at is null ${f.city ? sql`and t.city = ${f.city}` : sql``} ${f.industry ? sql`and ${f.industry} = any(t.industries)` : sql``} ${f.competencyId ? sql`and exists (select 1 from trainer_competencies c where c.trainer_id = t.id and c.competency_id = ${f.competencyId}::uuid and c.deleted_at is null)` : sql``})`;
  const one = async (q: ReturnType<typeof sql>) => (await db.execute<Record<string, number>>(q)).rows[0]!;
  const many = async (q: ReturnType<typeof sql>) => (await db.execute<Count>(q)).rows;
  const trainers = await one(sql`select count(*)::int total, count(*) filter (where status = 'active')::int active, count(*) filter (where status in ('submitted','under_review'))::int verifying, count(*) filter (where status in ('onboarding','revision_required'))::int onboarding, coalesce(round(avg(completeness)), 0)::int completeness from ${T} t`);
  const work = await one(sql`select (select count(*)::int from trainer_cv_versions where status = 'awaiting_trainer') cv, (select count(*)::int from proposal_cv_approvals where status = 'requested') consent, (select count(*)::int from trainer_assignments where status = 'confirmed' and starts_on >= ${today()}) upcoming, (select count(*)::int from trainer_invitations where status in ('sent','opened') and deleted_at is null) invited,
    (select count(*)::int from trainer_certifications c join trainer_profiles t on t.id = c.trainer_id where c.deleted_at is null and t.status = 'active' and c.valid_until between ${today()}::date and ${today()}::date + 90) expiring`);
  const money = await one(sql`select count(*) filter (where status in ('submitted','verified','approved'))::int open, coalesce(sum(coalesce(net, gross + reimbursement)) filter (where status in ('submitted','verified','approved')), 0)::float8 amount from trainer_invoices`);
  const privacy = await one(sql`select (select count(*)::int from data_subject_requests where status in ('received','in_progress')) dsr, (select count(*)::int from data_subject_requests where status in ('received','in_progress') and due_at < now()) late, (select count(*)::int from security_incidents where closed_at is null) incidents, (select count(*)::int from consent_withdrawals where review_status = 'pending') withdrawals`);
  const ai = await one(sql`select count(*)::int calls, coalesce(sum(cost_micro_usd), 0)::float8 / 1e6 cost from ai_usage_logs where created_at >= ${f.from}::date and created_at < ${f.to}::date + 1`);
  const busy = await one(sql`select coalesce(sum(a.ends_on - a.starts_on + 1), 0)::int days, count(distinct a.trainer_id)::int trainers from trainer_assignments a join ${T} t on t.id = a.trainer_id where a.status in ('confirmed','completed') and a.starts_on <= ${f.to}::date and a.ends_on >= ${f.from}::date`);
  const perf = await one(sql`select round(avg(e.average)::numeric, 2)::float8 avg, count(*)::int n from trainer_evaluations e join ${T} t on t.id = e.trainer_id where e.status = 'verified' and e.source <> 'self'`);
  return {
    trainers, work, money, privacy, ai, busy, perf,
    byCompetency: await many(sql`select k.name as label, count(*)::int n from trainer_competencies c join ${T} t on t.id = c.trainer_id join competency_taxonomy k on k.id = c.competency_id where c.deleted_at is null and t.status = 'active' group by 1 order by 2 desc, 1 limit 10`),
    byIndustry: await many(sql`select i as label, count(*)::int n from ${T} t, unnest(t.industries) i where t.status = 'active' group by 1 order by 2 desc, 1 limit 8`),
    byCity: await many(sql`select coalesce(t.city, 'Belum diisi') as label, count(*)::int n from ${T} t where t.status = 'active' group by 1 order by 2 desc, 1 limit 8`),
    availability: await many(sql`select coalesce((select v.status from trainer_availability v where v.trainer_id = t.id and ${today()}::date between v.starts_on and v.ends_on order by (v.status = 'confirmed') desc limit 1), 'unknown') as label, count(*)::int n from ${T} t where t.status = 'active' group by 1 order by 2 desc`),
  };
}
export const filterOptions = async (db: Db) => ({ cities: (await db.execute<{ v: string }>(sql`select distinct city v from trainer_profiles where city is not null and deleted_at is null order by 1`)).rows.map((r) => r.v), industries: (await db.execute<{ v: string }>(sql`select distinct i v from trainer_profiles, unnest(industries) i where deleted_at is null order by 1`)).rows.map((r) => r.v) });
