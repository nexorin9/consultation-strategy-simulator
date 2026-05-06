/**
 * 科室历史行为分析器
 * 基于会诊历史数据，计算各科室的响应概率分布和行为特征
 */

import type { ConsultationRecord, StrategyProfile, Urgency } from '../types/index.js';
import { ConsultationStatus } from '../types/index.js';

/**
 * 响应时间分布统计
 */
export interface ResponseTimeDistribution {
  mean: number;
  std: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
}

/**
 * 统计计算辅助函数
 */
function computeStats(values: number[]): { mean: number; std: number; percentiles: number[] } {
  if (values.length === 0) {
    return { mean: 0, std: 0, percentiles: [0, 0, 0, 0, 0] };
  }

  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  const std = Math.sqrt(variance);

  const percentile = (p: number): number => {
    const idx = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[Math.max(0, idx)];
  };

  return {
    mean,
    std,
    percentiles: [percentile(25), percentile(50), percentile(75), percentile(90), percentile(100)]
  };
}

/**
 * 分析指定科室的行为特征
 */
export function analyzeDepartmentBehavior(
  records: ConsultationRecord[],
  deptId: string
): StrategyProfile {
  // 获取针对该科室的会诊记录
  const targetRecords = records.filter((r) => r.targetDept === deptId);

  if (targetRecords.length === 0) {
    // 返回默认策略
    return {
      immediateProb: 0.0,
      delayedProb: 0.0,
      rejectProb: 1.0,
      avgResponseDelay: 0
    };
  }

  // 计算响应时间（申请到响应的时间）
  const responseTimes: number[] = [];
  let immediateCount = 0;
  let delayedCount = 0;
  let rejectCount = 0;
  let totalResponseDelay = 0;
  let responseCount = 0;

  for (const record of targetRecords) {
    if (record.status === ConsultationStatus.Rejected) {
      rejectCount++;
    } else if (record.responseTime !== null) {
      const delay = record.responseTime - record.applyTime;
      responseTimes.push(delay);

      // 立即响应：响应延迟 < 30分钟
      if (delay < 30 * 60 * 1000) {
        immediateCount++;
      } else {
        delayedCount++;
      }
      totalResponseDelay += delay;
      responseCount++;
    }
  }

  const total = targetRecords.length;
  const immediateProb = immediateCount / total;
  const delayedProb = delayedCount / total;
  const rejectProb = rejectCount / total;
  const avgResponseDelay = responseCount > 0 ? totalResponseDelay / responseCount : 0;

  return {
    immediateProb,
    delayedProb,
    rejectProb,
    avgResponseDelay
  };
}

/**
 * 计算指定科室的响应时间分布
 */
export function computeResponseTimeDistribution(
  records: ConsultationRecord[],
  deptId: string
): ResponseTimeDistribution {
  const targetRecords = records.filter((r) => r.targetDept === deptId);

  const responseTimes: number[] = [];
  for (const record of targetRecords) {
    if (record.responseTime !== null && record.status !== ConsultationStatus.Rejected) {
      const delay = record.responseTime - record.applyTime;
      responseTimes.push(delay);
    }
  }

  const stats = computeStats(responseTimes);

  return {
    mean: stats.mean,
    std: stats.std,
    p25: stats.percentiles[0],
    p50: stats.percentiles[1],
    p75: stats.percentiles[2],
    p90: stats.percentiles[3]
  };
}

/**
 * 计算指定科室的拒绝率
 */
export function computeRejectRate(records: ConsultationRecord[], deptId: string): number {
  const targetRecords = records.filter((r) => r.targetDept === deptId);

  if (targetRecords.length === 0) {
    return 0;
  }

  const rejectedCount = targetRecords.filter(
    (r) => r.status === ConsultationStatus.Rejected
  ).length;

  return rejectedCount / targetRecords.length;
}

/**
 * 获取所有科室的策略画像
 */
export function getAllDepartmentProfiles(
  records: ConsultationRecord[]
): Map<string, StrategyProfile> {
  // 收集所有涉及的目标科室
  const deptIds = new Set<string>();
  for (const record of records) {
    deptIds.add(record.targetDept);
  }

  const profiles = new Map<string, StrategyProfile>();
  for (const deptId of deptIds) {
    profiles.set(deptId, analyzeDepartmentBehavior(records, deptId));
  }

  return profiles;
}

/**
 * 计算科室间的响应率对比
 */
export function compareDepartmentResponseRates(
  records: ConsultationRecord[],
  deptIds: string[]
): Map<string, number> {
  const rates = new Map<string, number>();

  for (const deptId of deptIds) {
    const targetRecords = records.filter((r) => r.targetDept === deptId);
    const respondedCount = targetRecords.filter(
      (r) => r.status !== ConsultationStatus.Pending && r.status !== ConsultationStatus.Rejected
    ).length;
    rates.set(deptId, targetRecords.length > 0 ? respondedCount / targetRecords.length : 0);
  }

  return rates;
}
