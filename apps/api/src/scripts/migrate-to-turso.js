/**
 * Copia uma base SQLite existente para um banco libSQL/Turso ainda vazio.
 * Não imprime dados acadêmicos: somente nomes de tabelas e contagens.
 */
'use strict';

const path = require('node:path');
const fs = require('node:fs');
const sqlite3 = require('sqlite3');
const { createClient } = require('@libsql/client/web');

const sourcePath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(process.cwd(), 'database', 'escola.db');
const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

function all(database, sql, params = []) {
  return new Promise((resolve, reject) => {
    database.all(sql, params, (error, rows) => error ? reject(error) : resolve(rows || []));
  });
}

function quoteIdentifier(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

async function createLocalBackup(local) {
  const backupPath = path.join(path.dirname(sourcePath), `escola.pre-turso-${Date.now()}.db`);
  const backupDatabase = new sqlite3.Database(backupPath);
  try {
    await new Promise((resolve, reject) => local.backup(backupDatabase, (error) => error ? reject(error) : resolve()));
    console.log(`Cópia de segurança local criada: ${path.basename(backupPath)} (${fs.statSync(backupPath).size} bytes).`);
  } finally {
    await new Promise((resolve) => backupDatabase.close(() => resolve()));
  }
}

async function migrate() {
  if (!url || !authToken) {
    throw new Error('Defina TURSO_DATABASE_URL e TURSO_AUTH_TOKEN no arquivo .env antes da migração.');
  }

  const local = new sqlite3.Database(sourcePath, sqlite3.OPEN_READONLY);
  const remote = createClient({ url, authToken });
  try {
    const localViolations = await all(local, 'PRAGMA foreign_key_check');
    if (localViolations.length > 0) {
      throw new Error(`A origem possui ${localViolations.length} violação(ões) de chave estrangeira; corrija-as antes da migração.`);
    }

    const existingTables = await remote.execute(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    );
    if (existingTables.rows.length > 0) {
      throw new Error('O banco Turso de destino não está vazio. A migração foi cancelada sem alterar dados.');
    }

    await createLocalBackup(local);

    const objects = await all(
      local,
      `SELECT type, name, sql FROM sqlite_master
       WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'
       ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END, name`
    );
    const tables = objects.filter((object) => object.type === 'table');
    const schemaObjects = objects.filter((object) => object.type !== 'table');

    for (const table of tables) await remote.execute(table.sql);

    const copiedCounts = {};
    for (const table of tables) {
      const tableName = quoteIdentifier(table.name);
      const rows = await all(local, `SELECT * FROM ${tableName}`);
      const columns = rows.length ? Object.keys(rows[0]) : (await all(local, `PRAGMA table_info(${tableName})`)).map((column) => column.name);
      if (columns.length > 0) {
        const insertSql = `INSERT INTO ${tableName} (${columns.map(quoteIdentifier).join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
        for (let offset = 0; offset < rows.length; offset += 50) {
          const transaction = await remote.transaction('write');
          try {
            await transaction.batch(rows.slice(offset, offset + 50).map((row) => ({
              sql: insertSql,
              args: columns.map((column) => row[column] === undefined ? null : row[column])
            })));
            await transaction.commit();
          } catch (error) {
            try { await transaction.rollback(); } catch (_rollbackError) { /* Keep the import error. */ }
            throw error;
          }
        }
      }
      copiedCounts[table.name] = rows.length;
      console.log(`Importada ${table.name}: ${rows.length} registro(s).`);
    }

    const sequences = await all(local, "SELECT name, seq FROM sqlite_sequence").catch(() => []);
    for (const sequence of sequences) {
      const current = await remote.execute('SELECT seq FROM sqlite_sequence WHERE name = ?', [sequence.name]);
      if (current.rows.length > 0) {
        const currentSequence = Number(current.rows[0].seq) || 0;
        if (Number(sequence.seq) > currentSequence) {
          await remote.execute('UPDATE sqlite_sequence SET seq = ? WHERE name = ?', [sequence.seq, sequence.name]);
        }
      } else {
        await remote.execute('INSERT INTO sqlite_sequence (name, seq) VALUES (?, ?)', [sequence.name, sequence.seq]);
      }
    }

    for (const object of schemaObjects) await remote.execute(object.sql);

    const remoteViolations = await remote.execute('PRAGMA foreign_key_check');
    if (remoteViolations.rows.length > 0) {
      throw new Error(`O destino contém ${remoteViolations.rows.length} violação(ões) de chave estrangeira após a cópia.`);
    }

    for (const table of tables) {
      const result = await remote.execute(`SELECT COUNT(*) AS count FROM ${quoteIdentifier(table.name)}`);
      const actualCount = Number(result.rows[0].count);
      if (actualCount !== copiedCounts[table.name]) {
        throw new Error(`A conferência de contagem falhou para ${table.name}: origem ${copiedCounts[table.name]}, destino ${actualCount}.`);
      }
    }
    console.log(`Migração concluída: ${tables.length} tabela(s) copiadas e conferidas em ${url}.`);
  } finally {
    remote.close();
    await new Promise((resolve) => local.close(() => resolve()));
  }
}

migrate().catch((error) => {
  console.error('Migração para Turso não concluída:', error.message);
  process.exitCode = 1;
});
