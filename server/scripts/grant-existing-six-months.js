// One-time, explicit production operation. New registrations do not use this.
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

async function main() {
  if (!process.argv.includes('--apply')) throw new Error('Pass --apply to grant existing organizations six months.');
  require('dotenv').config({ path: path.join(__dirname, '../.env.production.local'), quiet: true });
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  const client = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true }, connectionTimeoutMillis: 15000 });
  try {
    await client.connect();
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('existing-six-month-grant'))");
    await client.query('CREATE TABLE IF NOT EXISTS _subscription_grants (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const name = 'existing-organizations-six-months-2026-12-21';
    const done = await client.query('SELECT name FROM _subscription_grants WHERE name=$1', [name]);
    if (done.rowCount) {
      await client.query('ROLLBACK');
      console.log('Already applied; no organizations changed.');
      return;
    }
    const before = await client.query('SELECT id,name,subscription_status,subscription_expiry,is_approved FROM organizations ORDER BY id FOR UPDATE');
    const directory = path.join(__dirname, '../../backups');
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, `pre-six-month-grant-${Date.now()}.json`), JSON.stringify(before.rows, null, 2));
    const result = await client.query(`UPDATE organizations SET subscription_status='active', is_approved=true,
      subscription_expiry=GREATEST(COALESCE(subscription_expiry,now()), now()+interval '6 months'), updated_at=now()
      RETURNING id,subscription_expiry`);
    await client.query('INSERT INTO _subscription_grants(name) VALUES ($1)', [name]);
    await client.query('COMMIT');
    console.log(JSON.stringify({ updated: result.rowCount, earliestExpiry: result.rows.map(r => r.subscription_expiry).sort()[0] }));
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally { await client.end(); }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
