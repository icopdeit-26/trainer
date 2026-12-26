import { Client } from "pg";
import { migrate } from "../../scripts/migrate";

/** Pengujian memakai PostgreSQL asli dengan pemilik skema dan peran aplikasi yang terpisah, sama seperti produksi. */
export default async function setup() {
  const base = process.env.TEST_PG_URL ?? "postgresql://postgres@127.0.0.1:5433";
  const u = new URL(base);
  const admin = new Client({ connectionString: `${base}/postgres` });
  await admin.connect();
  for (const role of ["rtiatms_owner", "rtiatms_app"]) await admin.query(`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${role}') THEN CREATE ROLE ${role} LOGIN PASSWORD 'local'; END IF; END $$`);
  await admin.query("DROP DATABASE IF EXISTS rtiatms_test WITH (FORCE)");
  await admin.query("CREATE DATABASE rtiatms_test OWNER rtiatms_owner");
  await admin.end();
  await migrate(`postgresql://rtiatms_owner:local@${u.host}/rtiatms_test`, "rtiatms_app");
}
