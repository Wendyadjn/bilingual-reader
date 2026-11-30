import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const directory = mkdtempSync(join(tmpdir(), 'bilingual-reader-test-'));
const connections = [];

// Run production SQL against SQLite on disk; only the Expo native bridge is replaced.
export async function openDatabaseAsync(name) {
  const sqlite = new DatabaseSync(join(directory, name));
  connections.push(sqlite);
  const db = {
    execAsync: async sql => sqlite.exec(sql),
    runAsync: async (sql, ...params) => sqlite.prepare(sql).run(...params),
    getAllAsync: async (sql, ...params) => sqlite.prepare(sql).all(...params),
    getFirstAsync: async (sql, ...params) => sqlite.prepare(sql).get(...params) ?? null,
    withExclusiveTransactionAsync: async task => {
      sqlite.exec('BEGIN EXCLUSIVE');
      try { await task(db); sqlite.exec('COMMIT'); }
      catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    },
  };
  return db;
}

export function closeConnections() {
  for (const connection of connections.splice(0)) connection.close();
}
export function cleanup() {
  closeConnections();
  rmSync(directory, { recursive: true, force: true });
}
