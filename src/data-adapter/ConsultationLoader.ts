/**
 * 会诊历史数据加载器
 * 支持从CSV/JSON文件或数据库加载会诊记录
 */

import { readFileSync } from 'fs';
import { join } from 'path';
import { getDatabase, resetDatabase } from '../db/database.js';
import type {
  ConsultationRecord,
  ConsultationRecordRow,
  Urgency,
  ConsultationStatus
} from '../types/index.js';
import { Urgency as UrgencyEnum, ConsultationStatus as StatusEnum } from '../types/index.js';

// Urgency映射
const urgencyMap: Record<string, Urgency> = {
  routine: UrgencyEnum.Routine,
  urgent: UrgencyEnum.Urgent,
  critical: UrgencyEnum.Critical,
  '0': UrgencyEnum.Routine,
  '1': UrgencyEnum.Urgent,
  '2': UrgencyEnum.Critical
};

// Status映射
const statusMap: Record<string, ConsultationStatus> = {
  pending: StatusEnum.Pending,
  dispatched: StatusEnum.Dispatched,
  responding: StatusEnum.Responding,
  arrived: StatusEnum.Arrived,
  completed: StatusEnum.Completed,
  rejected: StatusEnum.Rejected,
  timeout: StatusEnum.Timeout
};

/**
 * 从CSV文件加载会诊记录
 */
export async function loadFromCSV(filePath: string): Promise<ConsultationRecord[]> {
  const content = readFileSync(filePath, 'utf-8');
  const lines = content.trim().split('\n');

  if (lines.length < 2) {
    throw new Error('CSV文件格式错误：需要包含表头和数据行');
  }

  const headers = lines[0].split(',').map((h) => h.trim());

  // 查找必要的列索引
  const findIndex = (name: string): number => {
    const idx = headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());
    if (idx === -1) throw new Error(`CSV缺少必要列：${name}`);
    return idx;
  };

  const idIdx = findIndex('id');
  const applyDeptIdx = findIndex('apply_dept');
  const targetDeptIdx = findIndex('target_dept');
  const applyTimeIdx = findIndex('apply_time');
  const responseTimeIdx = headers.findIndex((h) => h.toLowerCase() === 'response_time');
  const arrivalTimeIdx = headers.findIndex((h) => h.toLowerCase() === 'arrival_time');
  const completeTimeIdx = headers.findIndex((h) => h.toLowerCase() === 'complete_time');
  const urgencyIdx = findIndex('urgency');
  const statusIdx = findIndex('status');

  const records: ConsultationRecord[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',');
    if (values.length < headers.length) continue;

    const parseTime = (val: string | undefined): number | null => {
      if (!val || val.trim() === '' || val === 'null' || val === 'undefined') return null;
      const num = Number(val);
      return isNaN(num) ? null : num;
    };

    records.push({
      id: values[idIdx].trim(),
      applyDept: values[applyDeptIdx].trim(),
      targetDept: values[targetDeptIdx].trim(),
      applyTime: Number(values[applyTimeIdx].trim()),
      responseTime: parseTime(values[responseTimeIdx]),
      arrivalTime: parseTime(values[arrivalTimeIdx]),
      completeTime: parseTime(values[completeTimeIdx]),
      urgency: urgencyMap[values[urgencyIdx].trim().toLowerCase()] || 'routine',
      status: statusMap[values[statusIdx].trim().toLowerCase()] || 'pending'
    });
  }

  return records;
}

/**
 * 从JSON文件加载会诊记录
 */
export async function loadFromJSON(filePath: string): Promise<ConsultationRecord[]> {
  const content = readFileSync(filePath, 'utf-8');
  const data = JSON.parse(content);

  if (Array.isArray(data)) {
    return data.map(normalizeRecord);
  } else if (data.consultations && Array.isArray(data.consultations)) {
    return data.consultations.map(normalizeRecord);
  } else if (data.records && Array.isArray(data.records)) {
    return data.records.map(normalizeRecord);
  } else {
    throw new Error('JSON格式错误：需要包含 consultations/records 数组');
  }
}

/**
 * 标准化记录格式
 */
function normalizeRecord(raw: Record<string, unknown>): ConsultationRecord {
  return {
    id: String(raw.id || ''),
    applyDept: String(raw.applyDept || raw.apply_dept || raw.applyDeptId || ''),
    targetDept: String(raw.targetDept || raw.target_dept || raw.targetDeptId || ''),
    applyTime: Number(raw.applyTime || raw.apply_time || 0),
    responseTime: raw.responseTime != null ? Number(raw.responseTime) : null,
    arrivalTime: raw.arrivalTime != null ? Number(raw.arrivalTime) : null,
    completeTime: raw.completeTime != null ? Number(raw.completeTime) : null,
    urgency: urgencyMap[String(raw.urgency || 'routine').toLowerCase()] || 'routine',
    status: statusMap[String(raw.status || 'pending').toLowerCase()] || 'pending'
  };
}

/**
 * 从数据库加载会诊记录
 */
export async function loadFromDatabase(): Promise<ConsultationRecord[]> {
  const db = getDatabase();
  const rows = db.prepare('SELECT * FROM consultation_records').all() as ConsultationRecordRow[];

  return rows.map((row) => ({
    id: row.id,
    applyDept: row.apply_dept,
    targetDept: row.target_dept,
    applyTime: row.apply_time,
    responseTime: row.response_time,
    arrivalTime: row.arrival_time,
    completeTime: row.complete_time,
    urgency: urgencyMap[row.urgency] || 'routine',
    status: statusMap[row.status] || 'pending'
  }));
}

/**
 * 保存会诊记录到数据库
 */
export async function saveToDatabase(
  records: ConsultationRecord[],
  replace: boolean = false
): Promise<void> {
  const db = getDatabase();

  if (replace) {
    resetDatabase();
  }

  // 确保 departments 表有数据（用于外键约束）
  const existingDepts = db.prepare('SELECT COUNT(*) as cnt FROM departments').get() as {
    cnt: number;
  };
  if (existingDepts.cnt === 0) {
    // 插入默认科室
    const depts = ['D001', 'D002', 'D003', 'D004', 'D005'];
    const deptNames = ['内科', '外科', '儿科', '妇产科', '急诊科'];
    const insertDept = db.prepare('INSERT INTO departments (id, name, type) VALUES (?, ?, ?)');
    for (let i = 0; i < depts.length; i++) {
      insertDept.run(depts[i], deptNames[i], i < 2 ? '内科' : '其他');
    }
  }

  // 使用事务插入记录
  const insert = db.prepare(`
    INSERT INTO consultation_records
    (id, apply_dept, target_dept, apply_time, response_time, arrival_time, complete_time, urgency, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertMany = db.transaction((records: ConsultationRecord[]) => {
    for (const record of records) {
      insert.run(
        record.id,
        record.applyDept,
        record.targetDept,
        record.applyTime,
        record.responseTime,
        record.arrivalTime,
        record.completeTime,
        record.urgency,
        record.status
      );
    }
  });

  insertMany(records);
}

/**
 * 加载会诊记录（自动检测格式）
 */
export async function loadConsultationData(
  source: string,
  format?: 'csv' | 'json' | 'database'
): Promise<ConsultationRecord[]> {
  if (format === 'database' || (!format && source === ':memory:')) {
    return loadFromDatabase();
  }

  const ext = source.toLowerCase().endsWith('.csv') ? 'csv' : 'json';
  const actualFormat = format || ext;

  if (actualFormat === 'csv') {
    return loadFromCSV(source);
  } else {
    return loadFromJSON(source);
  }
}
