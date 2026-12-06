const path = require('node:path');
const crypto = require('node:crypto');

require('../../backend/node_modules/dotenv').config({
  path: path.resolve(__dirname, '../../backend/.env'),
  quiet: true
});

const { Client } = require('../../backend/node_modules/pg');

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 30000
});

const tables = [
  ['app_user', 'user_id'],
  ['category', 'category_id'],
  ['cosmetic_item', 'item_id'],
  ['app_session', 'token_hash']
];

async function main() {
  await client.connect();

  await client.query(
    'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'
  );

  const snapshot = {};

  for (const [table, primaryKey] of tables) {
    const result = await client.query(`
      SELECT row_to_json(t)::text AS row_data
      FROM public.${table} AS t
      ORDER BY ${primaryKey}
    `);

    const hash = crypto
      .createHash('sha256')
      .update(JSON.stringify(result.rows))
      .digest('hex');

    snapshot[table] = {
      count: result.rowCount,
      sha256: hash
    };
  }

  await client.query('COMMIT');

  console.log(JSON.stringify(snapshot, null, 2));
}

main()
  .catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => client.end());
