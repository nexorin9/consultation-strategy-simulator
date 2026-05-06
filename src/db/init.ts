/**
 * 数据库初始化模块
 */

import { getDatabase, initializeDatabase as initSchema, closeDatabase } from './database.js';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';

/**
 * 确保数据目录存在
 */
function ensureDataDirectory(): void {
  const dataDir = join(process.cwd(), 'data');
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, { recursive: true });
  }
}

/**
 * 初始化数据库连接和Schema
 */
export function initializeDatabase(): void {
  ensureDataDirectory();
  initSchema();
}

/**
 * 获取数据库连接
 */
export function getDb(): ReturnType<typeof getDatabase> {
  return getDatabase();
}

/**
 * 关闭数据库连接
 */
export function shutdownDatabase(): void {
  closeDatabase();
}

/**
 * 示例数据生成器
 */
export function generateSampleData(): void {
  const db = getDatabase();

  // 检查是否已有数据
  const count = db.prepare('SELECT COUNT(*) as count FROM departments').get() as { count: number };
  if (count.count > 0) {
    console.log('数据已存在，跳过示例数据生成');
    return;
  }

  // 插入科室数据
  const departments = [
    { id: 'cardiology', name: '心内科', type: '内科' },
    { id: 'neurology', name: '神经内科', type: '内科' },
    { id: 'orthopedics', name: '骨科', type: '外科' },
    { id: 'oncology', name: '肿瘤科', type: '内科' },
    { id: 'radiology', name: '放射科', type: '医技' }
  ];

  const insertDept = db.prepare('INSERT INTO departments (id, name, type) VALUES (?, ?, ?)');
  for (const dept of departments) {
    insertDept.run(dept.id, dept.name, dept.type);
  }

  // 生成会诊记录
  const statuses = [
    'pending',
    'dispatched',
    'responding',
    'arrived',
    'completed',
    'rejected',
    'timeout'
  ];
  const urgencies = ['routine', 'urgent', 'critical'];
  const now = Date.now();
  const threeMonthsAgo = now - 90 * 24 * 60 * 60 * 1000;

  const insertRecord = db.prepare(`
    INSERT INTO consultation_records
    (id, apply_dept, target_dept, apply_time, response_time, arrival_time, complete_time, urgency, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (let i = 0; i < 50; i++) {
    const applyDept = departments[Math.floor(Math.random() * departments.length)].id;
    let targetDept = departments[Math.floor(Math.random() * departments.length)].id;
    while (targetDept === applyDept) {
      targetDept = departments[Math.floor(Math.random() * departments.length)].id;
    }

    const applyTime = threeMonthsAgo + Math.random() * (now - threeMonthsAgo);
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    const urgency = urgencies[Math.floor(Math.random() * urgencies.length)];

    let responseTime: number | null = null;
    let arrivalTime: number | null = null;
    let completeTime: number | null = null;

    if (status !== 'pending' && status !== 'dispatched') {
      responseTime = applyTime + Math.random() * 3600000; // 1小时内响应
    }
    if (status === 'arrived' || status === 'completed') {
      arrivalTime = responseTime! + Math.random() * 7200000; // 2小时内到达
    }
    if (status === 'completed') {
      completeTime = arrivalTime! + Math.random() * 14400000; // 4小时内完成
    }

    insertRecord.run(
      `CR${String(i + 1).padStart(4, '0')}`,
      applyDept,
      targetDept,
      Math.floor(applyTime),
      responseTime ? Math.floor(responseTime) : null,
      arrivalTime ? Math.floor(arrivalTime) : null,
      completeTime ? Math.floor(completeTime) : null,
      urgency,
      status
    );
  }

  console.log('示例数据生成完成');
}

// 导出所有数据库相关模块
export { getDatabase } from './database.js';
export { initializeDatabase as initSchema } from './database.js';
