const { Client } = require('../../backend/node_modules/pg');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');

const itemId = -30001;
const userId = 1;

const connectionString = process.env.DATABASE_URL;

const a = new Client({ connectionString, connectionTimeoutMillis: 10000 });
const b = new Client({ connectionString, connectionTimeoutMillis: 10000 });
const observer = new Client({ connectionString, connectionTimeoutMillis: 10000 });

const sql = fs.readFileSync(
    path.join(__dirname, '../queries/update_cosmetic_volume.sql'),
    'utf8'
);

const [, lockSql, updateSql] = sql
    .split(';')
    .map(statement => statement.trim())
    .filter(Boolean);

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitForLock(blockedPid, blockingPid) {
for (let i = 0; i < 30; i++) {
        const { rows } = await observer.query(
            `SELECT $2::INTEGER = ANY(
                pg_blocking_pids($1::INTEGER)
            ) AS blocked`,
            [blockedPid, blockingPid]
        );

if (rows[0].blocked) {
return true;
        }

await sleep(200);
    }

return false;
}

async function main() {
    let fixtureCreated = false;
    let pendingLock;

    assert.ok(connectionString, 'DATABASE_URL is missing');
    assert.equal(new URL(connectionString).hostname, process.env.TEST_DATABASE_HOST,
        'Connection must point to the isolated test database');
    assert.equal(process.env.ALLOW_R3_TESTS, 'true',
        'Explicit permission to run R3 tests is required');

    const connected = [];
    try {
        for (const client of [a, b, observer]) {
            await client.connect();
            connected.push(client);
        }

        assert.equal((await observer.query('SELECT current_database() AS name')).rows[0].name,
            new URL(connectionString).pathname.slice(1));
        await observer.query("SET statement_timeout = '30s'");

        const pidA = (await a.query(
            'SELECT pg_backend_pid() AS pid'
        )).rows[0].pid;

        const pidB = (await b.query(
            'SELECT pg_backend_pid() AS pid'
        )).rows[0].pid;

        assert.notEqual(pidA, pidB);

        console.table([
            {
                connection: 'A',
                client_pid: a.processID,
                database_pid: pidA
            },
            {
                connection: 'B',
                client_pid: b.processID,
                database_pid: pidB
            }
        ]);

await a.query("SET statement_timeout = '30s'");
await b.query("SET statement_timeout = '30s'");

await observer.query(`
            INSERT INTO cosmetic_item (
                item_id,
                user_id,
                category_id,
                name,
                expiration_date,
                initial_volume,
                remaining_volume,
                volume_unit
            )
            VALUES (
                -30001, 1, 1,
                'R3 concurrency test',
                DATE '2030-12-31',
                50, 20, 'ml'
            )
        `);

        fixtureCreated = true;

        console.log('Scenario 1: concurrent volume updates');

await a.query('BEGIN ISOLATION LEVEL READ COMMITTED');
await a.query(lockSql, [itemId, userId]);

        const updateA = await a.query(
            updateSql,
            [itemId, userId, 50, 20, 'ml', 15]
        );

        assert.equal(updateA.rowCount, 1);

await b.query('BEGIN ISOLATION LEVEL READ COMMITTED');

        pendingLock = b.query(lockSql, [itemId, userId]);
        pendingLock.catch(() => { });

        const blocked = await waitForLock(
            pidB,
            pidA
        );

        assert.equal(blocked, true);

        const beforeCommit = await observer.query(
            `SELECT remaining_volume
             FROM cosmetic_item
             WHERE item_id = $1`,
            [itemId]
        );

await a.query('COMMIT');

        const lockedB = await pendingLock;

        const updateB = await b.query(
            updateSql,
            [itemId, userId, 50, 20, 'ml', 18]
        );

await b.query('ROLLBACK');

        const finalState = await observer.query(
            `SELECT remaining_volume
             FROM cosmetic_item
             WHERE item_id = $1`,
            [itemId]
        );

        const checks = [
            {
                test: 'Transaction A updated rows',
                expected: 1,
                actual: updateA.rowCount
            },
            {
                test: 'Transaction B blocked by A',
                expected: true,
                actual: blocked
            },
            {
                test: 'Volume before commit',
                expected: 20,
                actual: Number(beforeCommit.rows[0].remaining_volume)
            },
            {
                test: 'Volume received by B',
                expected: 15,
                actual: Number(lockedB.rows[0].remaining_volume)
            },
            {
                test: 'Transaction B updated rows',
                expected: 0,
                actual: updateB.rowCount
            },
            {
                test: 'Final remaining volume',
                expected: 15,
                actual: Number(finalState.rows[0].remaining_volume)
            }
        ];

        const results = checks.map(check => ({
            ...check,
            result: check.expected === check.actual
                ? 'PASS'
                : 'FAIL'
        }));

        console.table(results);

        const passed = results.filter(
row => row.result === 'PASS'
        ).length;

        console.log(`Passed: ${passed}/${results.length}`);

        assert.equal(passed, results.length);

        console.log('Scenario 2: manual update before routine execution');

await observer.query(
            'UPDATE cosmetic_item SET remaining_volume = 20 WHERE item_id = $1',
            [itemId]
        );

await observer.query('BEGIN');

try {
await observer.query(`
                INSERT INTO routine (
                    routine_id, user_id, routine_type
                )
                VALUES (-30001, 1, 'morning')
            `);

await observer.query(`
                INSERT INTO routine_item (
                    routine_id, item_id, user_id,
                    position, usage_amount
                )
                VALUES (-30001, -30001, 1, 1, 10)
            `);

await observer.query('COMMIT');
        } catch (error) {
await observer.query('ROLLBACK');
throw error;
        }

try {
await a.query('BEGIN ISOLATION LEVEL READ COMMITTED');
await a.query(lockSql, [itemId, userId]);

            const manualUpdate = await a.query(
                updateSql,
                [itemId, userId, 50, 20, 'ml', 5]
            );

await b.query('BEGIN ISOLATION LEVEL READ COMMITTED');

            const execution = b.query(
                'SELECT execute_routine($1, $2)',
                [userId, -30001]
            ).then(
result => ({ success: true, result }),
error => ({
                    success: false,
                    code: error.code,
                    message: error.message
                })
            );

            const routineBlocked = await waitForLock(pidB, pidA);

            const before = await observer.query(
                'SELECT remaining_volume FROM cosmetic_item WHERE item_id = $1',
                [itemId]
            );

await a.query('COMMIT');

            const executionResult = await execution;

await b.query('ROLLBACK');

            const state = await observer.query(`
                SELECT
                    remaining_volume,
                    (
                        SELECT COUNT(*)
                        FROM routine_execution
                        WHERE routine_id = -30001
                    ) AS executions,
                    (
                        SELECT COUNT(*)
                        FROM usage_log
                        WHERE item_id = -30001
                    ) AS usage_logs
                FROM cosmetic_item
                WHERE item_id = -30001
            `);

            const scenario2Checks = [
                {
                    test: 'Manual update affected rows',
                    expected: 1,
                    actual: manualUpdate.rowCount
                },
                {
                    test: 'Routine blocked by manual update',
                    expected: true,
                    actual: routineBlocked
                },
                {
                    test: 'Volume before commit',
                    expected: 20,
                    actual: Number(before.rows[0].remaining_volume)
                },
                {
                    test: 'Routine execution rejected',
                    expected: false,
                    actual: executionResult.success
                },
                {
                    test: 'Insufficient volume error',
                    expected: true,
                    actual: executionResult.code === 'P0001'
                        && executionResult.message?.includes(
                            'Недостаточный остаток средства'
                        )
                },
                {
                    test: 'Final remaining volume',
                    expected: 5,
                    actual: Number(state.rows[0].remaining_volume)
                },
                {
                    test: 'Routine executions created',
                    expected: 0,
                    actual: Number(state.rows[0].executions)
                },
                {
                    test: 'Usage logs created',
                    expected: 0,
                    actual: Number(state.rows[0].usage_logs)
                }
            ];

            const scenario2Results = scenario2Checks.map(check => ({
                ...check,
                result: check.expected === check.actual
                    ? 'PASS'
                    : 'FAIL'
            }));

            console.table(scenario2Results);
            console.log('Routine response:', executionResult.message);

            const passed2 = scenario2Results.filter(
row => row.result === 'PASS'
            ).length;

            console.log(`Scenario 2 passed: ${passed2}/${scenario2Results.length}`);

            assert.equal(passed2, scenario2Results.length);

            console.log('Scenario 3: routine execution before manual update');

await observer.query(
                'UPDATE cosmetic_item SET remaining_volume = 20 WHERE item_id = $1',
                [itemId]
            );

await a.query('BEGIN ISOLATION LEVEL READ COMMITTED');

            const routineExecution = await a.query(
                'SELECT execute_routine($1, $2) AS execution_id',
                [userId, -30001]
            );

await b.query('BEGIN ISOLATION LEVEL READ COMMITTED');

            pendingLock = b.query(lockSql, [itemId, userId]);
            pendingLock.catch(() => { });

            const manualBlocked = await waitForLock(pidB, pidA);

            const beforeRoutineCommit = await observer.query(
                'SELECT remaining_volume FROM cosmetic_item WHERE item_id = $1',
                [itemId]
            );

await a.query('COMMIT');

            const manualLocked = await pendingLock;

            const staleUpdate = await b.query(
                updateSql,
                [itemId, userId, 50, 20, 'ml', 5]
            );

await b.query('ROLLBACK');

            const scenario3State = await observer.query(`
                SELECT
                    remaining_volume,
                    (
                        SELECT COUNT(*)
                        FROM routine_execution
                        WHERE routine_id = -30001
                    ) AS executions,
                    (
                        SELECT COUNT(*)
                        FROM usage_log
                        WHERE item_id = -30001
                    ) AS usage_logs,
                    (
                        SELECT SUM(used_amount)
                        FROM usage_log
                        WHERE item_id = -30001
                    ) AS total_used
                FROM cosmetic_item
                WHERE item_id = -30001
            `);

            const scenario3Checks = [
                {
                    test: 'Routine execution created',
                    expected: true,
                    actual: Number.isInteger(
                        routineExecution.rows[0].execution_id
                    )
                },
                {
                    test: 'Manual update blocked by routine',
                    expected: true,
                    actual: manualBlocked
                },
                {
                    test: 'Volume before commit',
                    expected: 20,
                    actual: Number(
                        beforeRoutineCommit.rows[0].remaining_volume
                    )
                },
                {
                    test: 'Volume received by manual update',
                    expected: 10,
                    actual: Number(
                        manualLocked.rows[0].remaining_volume
                    )
                },
                {
                    test: 'Stale manual update affected rows',
                    expected: 0,
                    actual: staleUpdate.rowCount
                },
                {
                    test: 'Final remaining volume',
                    expected: 10,
                    actual: Number(
                        scenario3State.rows[0].remaining_volume
                    )
                },
                {
                    test: 'Routine executions created',
                    expected: 1,
                    actual: Number(scenario3State.rows[0].executions)
                },
                {
                    test: 'Usage logs created',
                    expected: 1,
                    actual: Number(scenario3State.rows[0].usage_logs)
                },
                {
                    test: 'Total used volume',
                    expected: 10,
                    actual: Number(scenario3State.rows[0].total_used)
                }
            ];

            const scenario3Results = scenario3Checks.map(check => ({
                ...check,
                result: check.expected === check.actual
                    ? 'PASS'
                    : 'FAIL'
            }));

            console.table(scenario3Results);

            const passed3 = scenario3Results.filter(
row => row.result === 'PASS'
            ).length;

            console.log(
                `Scenario 3 passed: ${passed3}/${scenario3Results.length}`
            );

            assert.equal(passed3, scenario3Results.length);

            function reportScenario(number, checks) {
                const results = checks.map(check => ({
                    ...check,
                    result: check.expected === check.actual
                        ? 'PASS'
                        : 'FAIL'
                }));

                console.table(results);

                const passed = results.filter(
row => row.result === 'PASS'
                ).length;

                console.log(
                    `Scenario ${number} passed: ${passed}/${results.length}`
                );

                assert.equal(passed, results.length);
            }

            async function resetVolume() {
await observer.query(
                    'UPDATE cosmetic_item SET remaining_volume = 20 WHERE item_id = $1',
                    [itemId]
                );
            }

            async function getVolume() {
                const { rows } = await observer.query(
                    'SELECT remaining_volume FROM cosmetic_item WHERE item_id = $1',
                    [itemId]
                );

return Number(rows[0].remaining_volume);
            }

            console.log('Scenario 4: reverse order of manual updates');

await resetVolume();

await b.query('BEGIN ISOLATION LEVEL READ COMMITTED');
await b.query(lockSql, [itemId, userId]);

            const firstUpdate = await b.query(
                updateSql,
                [itemId, userId, 50, 20, 'ml', 18]
            );

await a.query('BEGIN ISOLATION LEVEL READ COMMITTED');

            pendingLock = a.query(lockSql, [itemId, userId]);
            pendingLock.catch(() => { });

            const reverseBlocked = await waitForLock(pidA, pidB);

            const reverseBeforeCommit = await getVolume();

await b.query('COMMIT');

            const reverseLocked = await pendingLock;

            const secondUpdate = await a.query(
                updateSql,
                [itemId, userId, 50, 20, 'ml', 15]
            );

await a.query('ROLLBACK');

reportScenario(4, [
                {
                    test: 'Transaction B updated rows',
                    expected: 1,
                    actual: firstUpdate.rowCount
                },
                {
                    test: 'Transaction A blocked by B',
                    expected: true,
                    actual: reverseBlocked
                },
                {
                    test: 'Volume before commit',
                    expected: 20,
                    actual: reverseBeforeCommit
                },
                {
                    test: 'Volume received by A',
                    expected: 18,
                    actual: Number(
                        reverseLocked.rows[0].remaining_volume
                    )
                },
                {
                    test: 'Transaction A updated rows',
                    expected: 0,
                    actual: secondUpdate.rowCount
                },
                {
                    test: 'Final remaining volume',
                    expected: 18,
                    actual: await getVolume()
                }
            ]);

            console.log('Scenario 5: rollback of first transaction');

await resetVolume();

await a.query('BEGIN ISOLATION LEVEL READ COMMITTED');
await a.query(lockSql, [itemId, userId]);

            const rolledBackUpdate = await a.query(
                updateSql,
                [itemId, userId, 50, 20, 'ml', 15]
            );

await b.query('BEGIN ISOLATION LEVEL READ COMMITTED');

            pendingLock = b.query(lockSql, [itemId, userId]);
            pendingLock.catch(() => { });

            const rollbackBlocked = await waitForLock(pidB, pidA);

await a.query('ROLLBACK');

            const afterRollback = await pendingLock;

            const successfulUpdate = await b.query(
                updateSql,
                [itemId, userId, 50, 20, 'ml', 18]
            );

await b.query('COMMIT');

reportScenario(5, [
                {
                    test: 'Transaction A updated rows',
                    expected: 1,
                    actual: rolledBackUpdate.rowCount
                },
                {
                    test: 'Transaction B blocked by A',
                    expected: true,
                    actual: rollbackBlocked
                },
                {
                    test: 'Volume after rollback',
                    expected: 20,
                    actual: Number(
                        afterRollback.rows[0].remaining_volume
                    )
                },
                {
                    test: 'Transaction B updated rows',
                    expected: 1,
                    actual: successfulUpdate.rowCount
                },
                {
                    test: 'Final remaining volume',
                    expected: 18,
                    actual: await getVolume()
                }
            ]);

            console.log('Scenario 6: unprotected volume updates');

await resetVolume();

await a.query('BEGIN ISOLATION LEVEL READ COMMITTED');
await b.query('BEGIN ISOLATION LEVEL READ COMMITTED');

            const unprotectedReadSql = `
                SELECT remaining_volume
                FROM cosmetic_item
                WHERE item_id = $1 AND user_id = $2
            `;

            const unprotectedUpdateSql = `
                UPDATE cosmetic_item
                SET remaining_volume = $3
                WHERE item_id = $1 AND user_id = $2
                RETURNING remaining_volume
            `;

            const readA = await a.query(
                unprotectedReadSql,
                [itemId, userId]
            );

            const readB = await b.query(
                unprotectedReadSql,
                [itemId, userId]
            );

            const unprotectedA = await a.query(
                unprotectedUpdateSql,
                [itemId, userId, 15]
            );

            pendingLock = b.query(
                unprotectedUpdateSql,
                [itemId, userId, 18]
            );

            pendingLock.catch(() => { });

            const unprotectedBlocked = await waitForLock(pidB, pidA);

await a.query('COMMIT');

            const unprotectedB = await pendingLock;

await b.query('COMMIT');

            const unprotectedFinalVolume = await getVolume();

reportScenario(6, [
                {
                    test: 'Initial volume read by A',
                    expected: 20,
                    actual: Number(readA.rows[0].remaining_volume)
                },
                {
                    test: 'Initial volume read by B',
                    expected: 20,
                    actual: Number(readB.rows[0].remaining_volume)
                },
                {
                    test: 'Transaction A updated rows',
                    expected: 1,
                    actual: unprotectedA.rowCount
                },
                {
                    test: 'Transaction B waited for A',
                    expected: true,
                    actual: unprotectedBlocked
                },
                {
                    test: 'Stale update accepted',
                    expected: 1,
                    actual: unprotectedB.rowCount
                },
                {
                    test: 'Final remaining volume',
                    expected: 18,
                    actual: unprotectedFinalVolume
                },
                {
                    test: 'Lost update reproduced',
                    expected: true,
                    actual: unprotectedA.rowCount === 1
                        && unprotectedB.rowCount === 1
                        && unprotectedFinalVolume === 18
                }
            ]);

        } finally {
await Promise.allSettled([a.query('ROLLBACK'), b.query('ROLLBACK')]);

await observer.query('BEGIN');

try {
await observer.query(`
                    DELETE FROM usage_log
                    WHERE execution_id IN (
                        SELECT execution_id
                        FROM routine_execution
                        WHERE routine_id = -30001
                    )
                `);

await observer.query(
                    'DELETE FROM routine_execution WHERE routine_id = -30001'
                );

await observer.query(
                    'DELETE FROM routine_item WHERE routine_id = -30001'
                );

await observer.query(
                    'DELETE FROM routine WHERE routine_id = -30001'
                );

await observer.query('COMMIT');

                console.log('Test routine cleaned up');
            } catch (error) {
await observer.query('ROLLBACK');
throw error;
            }
        }

    } finally {
        await Promise.allSettled(
            connected.filter(client => client !== observer)
                .map(client => client.query('ROLLBACK'))
        );
        if (pendingLock) await pendingLock.catch(() => {});

try {
if (fixtureCreated) {
                const deleted = await observer.query(
                    `DELETE FROM cosmetic_item
                     WHERE item_id = $1 AND user_id = $2`,
                    [itemId, userId]
                );

                console.log('Deleted test items:', deleted.rowCount);
            }
        } finally {
await Promise.allSettled([a, b, observer].map(client => client.end()));
        }
    }
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
