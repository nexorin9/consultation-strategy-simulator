/**
 * 示例数据生成器
 * 生成模拟会诊历史数据用于测试和演示
 */

import { writeFileSync } from 'fs';
import { join } from 'path';

// 科室配置
const DEPARTMENTS = [
  { id: 'D001', name: '内科', type: '内科' },
  { id: 'D002', name: '外科', type: '外科' },
  { id: 'D003', name: '儿科', type: '儿科' },
  { id: 'D004', name: '妇产科', type: '妇产科' },
  { id: 'D005', name: '急诊科', type: '急诊' }
];

// 紧急程度分布
const URGENCY_DISTRIBUTION = [
  { value: 'routine', weight: 60 },
  { value: 'urgent', weight: 30 },
  { value: 'critical', weight: 10 }
];

// 状态分布（基于历史完成率）
const STATUS_DISTRIBUTION = [
  { value: 'completed', weight: 75 },
  { value: 'pending', weight: 10 },
  { value: 'rejected', weight: 8 },
  { value: 'timeout', weight: 7 }
];

// 随机数工具
function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function weightedRandom<T>(items: { value: T; weight: number }[]): T {
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  let random = Math.random() * totalWeight;
  for (const item of items) {
    random -= item.weight;
    if (random <= 0) return item.value;
  }
  return items[items.length - 1].value;
}

// 生成单个会诊记录
function generateConsultationRecord(
  id: string,
  baseTime: number,
  deptIndex: number
): Record<string, unknown> {
  const targetDeptIndex = (deptIndex + randomInt(1, DEPARTMENTS.length - 1)) % DEPARTMENTS.length;
  const urgency = weightedRandom(URGENCY_DISTRIBUTION);
  const status = weightedRandom(STATUS_DISTRIBUTION);

  // 基于状态决定时间字段
  let responseTime: number | null = null;
  let arrivalTime: number | null = null;
  let completeTime: number | null = null;

  const responseDelay = randomInt(300, 1800) * 1000; // 5-30分钟
  const processDelay = randomInt(600, 3600) * 1000; // 10-60分钟

  if (status === 'completed') {
    responseTime = baseTime + responseDelay;
    arrivalTime = responseTime + randomInt(300, 900) * 1000; // 到达延迟
    completeTime = arrivalTime + processDelay;
  } else if (status === 'pending') {
    responseTime = null;
    arrivalTime = null;
    completeTime = null;
  } else if (status === 'rejected') {
    responseTime = baseTime + randomInt(600, 3600) * 1000; // 拒绝时间
    arrivalTime = null;
    completeTime = null;
  } else if (status === 'timeout') {
    responseTime = baseTime + randomInt(3600, 7200) * 1000; // 超时前响应
    arrivalTime = null;
    completeTime = null;
  }

  return {
    id,
    applyDept: DEPARTMENTS[deptIndex].id,
    targetDept: DEPARTMENTS[targetDeptIndex].id,
    applyTime: baseTime,
    responseTime,
    arrivalTime,
    completeTime,
    urgency,
    status
  };
}

// 生成完整的示例数据
function generateSampleData(count: number = 50): {
  departments: { id: string; name: string; type: string }[];
  consultations: Record<string, unknown>[];
} {
  const consultations: Record<string, unknown>[] = [];

  // 时间范围：最近3个月
  const now = Date.now();
  const threeMonthsAgo = now - 90 * 24 * 60 * 60 * 1000;

  for (let i = 0; i < count; i++) {
    const baseTime = randomInt(threeMonthsAgo, now);
    const deptIndex = randomInt(0, DEPARTMENTS.length - 1);
    const id = `C${String(i + 1).padStart(3, '0')}`;
    consultations.push(generateConsultationRecord(id, baseTime, deptIndex));
  }

  // 按申请时间排序
  consultations.sort((a, b) => (a.applyTime as number) - (b.applyTime as number));

  return {
    departments: DEPARTMENTS,
    consultations
  };
}

// 主函数
function main() {
  const count = parseInt(process.argv[2] || '50', 10);

  console.log(`正在生成 ${count} 条示例会诊记录...`);

  const data = generateSampleData(count);

  // 写入 JSON 文件
  const dataDir = join(process.cwd(), 'data');
  const outputPath = join(dataDir, 'sample-consultations.json');
  writeFileSync(outputPath, JSON.stringify(data.consultations, null, 2));
  console.log(`已生成示例数据：${outputPath}`);

  // 写入科室数据
  const deptOutputPath = join(dataDir, 'sample-departments.json');
  writeFileSync(deptOutputPath, JSON.stringify(data.departments, null, 2));
  console.log(`已生成科室数据：${deptOutputPath}`);

  // 输出统计
  console.log('\n=== 数据统计 ===');
  console.log(`记录数：${data.consultations.length}`);
  console.log(`科室数：${data.departments.length}`);
  console.log(`紧急程度分布：`);
  URGENCY_DISTRIBUTION.forEach(d => console.log(`  ${d.value}: ${d.weight}%`));
  console.log(`状态分布：`);
  STATUS_DISTRIBUTION.forEach(d => console.log(`  ${d.value}: ${d.weight}%`));

  // 统计各科室申请数
  const deptCounts: Record<string, number> = {};
  data.consultations.forEach(c => {
    const dept = c.applyDept as string;
    deptCounts[dept] = (deptCounts[dept] || 0) + 1;
  });
  console.log('\n各科室申请数：');
  Object.entries(deptCounts).forEach(([dept, count]) => {
    const deptName = data.departments.find(d => d.id === dept)?.name || dept;
    console.log(`  ${deptName} (${dept}): ${count}`);
  });
}

main();