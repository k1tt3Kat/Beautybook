const path = require('node:path');
const { randomUUID } = require('node:crypto');

require('../../backend/node_modules/dotenv').config({
  path: path.resolve(__dirname, '../../backend/.env'),
  quiet: true
});

const { Client } = require('../../backend/node_modules/pg');

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 30000
});

const results = [];

async function expectError(name, sql, params, code, constraint) {
  await client.query('SAVEPOINT test_case');

  let error;

  try {
    await client.query(sql, params);
  } catch (caught) {
    error = caught;
  } finally {
    await client.query('ROLLBACK TO SAVEPOINT test_case');
    await client.query('RELEASE SAVEPOINT test_case');
  }

  const passed =
    error?.code === code &&
    (!constraint || error?.constraint === constraint);

  results.push({
    test: name,
    expected: code,
    actual: error?.code || 'NO ERROR',
    result: passed ? 'PASS' : 'FAIL'
  });
}

async function main() {
  await client.connect();
  await client.query('BEGIN');

  const suffix = randomUUID();
  const email = `test-${suffix}@example.com`;
  const categoryName = `test-${suffix}`;

  try {
    const ids = await client.query(`
      SELECT
        LEAST(COALESCE(
          (SELECT MIN(user_id) FROM app_user), 0
        ), 0) - 1 AS uid,
        LEAST(COALESCE(
          (SELECT MIN(category_id) FROM category), 0
        ), 0) - 1 AS cid,
        LEAST(COALESCE(
          (SELECT MIN(item_id) FROM cosmetic_item), 0
        ), 0) - 1 AS iid
    `);

    const { uid, cid, iid } = ids.rows[0];

    await client.query(`
      INSERT INTO app_user
        (user_id, username, email, password_hash)
      VALUES ($1, $2, $3, $4)
    `, [uid, 'Test User', email, 'test_hash']);

    await client.query(`
      INSERT INTO category (category_id, name)
      VALUES ($1, $2)
    `, [cid, categoryName]);

    await client.query(`
      INSERT INTO cosmetic_item
        (item_id, user_id, category_id,
         name, brand, expiration_date)
      VALUES ($1, $2, $3, $4, NULL, '2020-01-01')
    `, [iid, uid, cid, 'Test Cosmetic']);

    results.push({
      test: 'Valid records, NULL brand, expired date',
      expected: 'SUCCESS',
      actual: 'SUCCESS',
      result: 'PASS'
    });

    await expectError(
      'PK: duplicate user_id',
      `INSERT INTO app_user
       (user_id, username, email, password_hash)
       VALUES ($1, 'Test', $2, 'hash')`,
      [uid, `other-${email}`],
      '23505',
      'app_user_pkey'
    );

    await expectError(
      'FK: nonexistent user',
      `UPDATE cosmetic_item
       SET user_id = $1 WHERE item_id = $2`,
      [uid - 1, iid],
      '23503',
      'cosmetic_item_user_id_fkey'
    );

    await expectError(
      'FK: nonexistent category',
      `UPDATE cosmetic_item
       SET category_id = $1 WHERE item_id = $2`,
      [cid - 1, iid],
      '23503',
      'cosmetic_item_category_id_fkey'
    );

    await expectError(
      'UNIQUE: duplicate email',
      `INSERT INTO app_user
       (user_id, username, email, password_hash)
       VALUES ($1, 'Test', $2, 'hash')`,
      [uid - 1, email],
      '23505',
      'app_user_email_key'
    );

    await expectError(
      'UNIQUE: duplicate category',
      `INSERT INTO category (category_id, name)
       VALUES ($1, $2)`,
      [cid - 1, categoryName],
      '23505',
      'category_name_key'
    );

    await expectError(
      'NOT NULL: item name',
      `UPDATE cosmetic_item
       SET name = NULL WHERE item_id = $1`,
      [iid],
      '23502'
    );

    await expectError(
      'NOT NULL: expiration date',
      `UPDATE cosmetic_item
       SET expiration_date = NULL WHERE item_id = $1`,
      [iid],
      '23502'
    );

    const checks = [
      ['app_user', 'username', 'user_id', uid,
       'chk_username_not_empty'],
      ['app_user', 'email', 'user_id', uid,
       'chk_email_not_empty'],
      ['app_user', 'password_hash', 'user_id', uid,
       'chk_password_hash_not_empty'],
      ['category', 'name', 'category_id', cid,
       'chk_category_name_not_empty'],
      ['cosmetic_item', 'name', 'item_id', iid,
       'chk_item_name_not_empty']
    ];

    for (const [table, column, pk, id, constraint] of checks) {
      for (const value of ['', '   ']) {
        await expectError(
          `CHECK: ${table}.${column} ${
            value === '' ? 'empty' : 'spaces'
          }`,
          `UPDATE ${table}
           SET ${column} = $1 WHERE ${pk} = $2`,
          [value, id],
          '23514',
          constraint
        );
      }
    }

  } finally {
    await client.query('ROLLBACK');
    console.log('Transaction rolled back');
  }

  console.table(results);

  const passed = results.filter(
    row => row.result === 'PASS'
  ).length;

  console.log(`TOTAL: ${passed}/${results.length} passed`);

  if (passed !== results.length) {
    process.exitCode = 1;
  }
}

main()
  .catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => client.end());
