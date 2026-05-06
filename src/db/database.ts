/**
 * SQLite数据库封装
 */

import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

let dbInstance: Database.Database | null = null;

/**
 * 获取数据库实例（单例）
 */
export function getDatabase(): Database.Database {
  if (!dbInstance) {
    const dbPath = join(process.cwd(), 'data', 'consultation-sim.db');
    dbInstance = new Database(dbPath);
    dbInstance.pragma('journal_mode = WAL');
    dbInstance.pragma('foreign_keys = ON');
    // 自动初始化数据库 Schema
    initializeDatabase();
  }
  return dbInstance;
}

/**
 * 关闭数据库连接
 */
export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

/**
 * 初始化数据库Schema
 */
export function initializeDatabase(): void {
  const db = getDatabase();
  const schemaPath = join(__dirname, 'schema.sql');
  const schema = readFileSync(schemaPath, 'utf-8');

  // 执行schema创建
  db.exec(schema);
}

/**
 * 重置数据库（删除所有数据）
 */
export function resetDatabase(): void {
  const db = getDatabase();
  db.exec(`
    DELETE FROM consultation_records;
    DELETE FROM departments;
    DELETE FROM simulation_results;
    DELETE FROM strategy_profiles;
  `);
}

/**
 * 导出数据库类供直接使用
 */
export { Database };
