/**
 * 仿真结果持久化存储模块
 */

import { getDatabase } from '../db/database.js';
import type { SimulationResult, StrategyProfile, ComparisonResult } from '../types/index.js';

/**
 * 保存仿真结果到数据库
 */
export async function saveSimulationResult(result: SimulationResult, runId: string): Promise<void> {
  const db = getDatabase();

  const stmt = db.prepare(`
    INSERT INTO simulation_results (
      id, strategy_profile, avg_wait_time, response_rate,
      completion_rate, bottleneck_score, run_count, timestamp
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    runId,
    JSON.stringify(result.strategyProfile),
    result.avgWaitTime,
    result.responseRate,
    result.completionRate,
    result.bottleneckScore,
    result.runCount,
    result.timestamp
  );
}

/**
 * 从数据库加载仿真结果
 */
export async function loadSimulationResult(runId: string): Promise<SimulationResult | null> {
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT * FROM simulation_results WHERE id = ?
  `);

  const row = stmt.get(runId) as
    | {
        id: string;
        strategy_profile: string;
        avg_wait_time: number;
        response_rate: number;
        completion_rate: number;
        bottleneck_score: number;
        run_count: number;
        timestamp: number;
      }
    | undefined;

  if (!row) {
    return null;
  }

  return {
    strategyProfile: JSON.parse(row.strategy_profile) as StrategyProfile,
    avgWaitTime: row.avg_wait_time,
    responseRate: row.response_rate,
    completionRate: row.completion_rate,
    bottleneckScore: row.bottleneck_score,
    runCount: row.run_count,
    timestamp: row.timestamp
  };
}

/**
 * 列出最近的仿真结果
 */
export async function listRecentResults(limit: number = 10): Promise<SimulationResult[]> {
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT * FROM simulation_results
    ORDER BY timestamp DESC
    LIMIT ?
  `);

  const rows = stmt.all(limit) as Array<{
    id: string;
    strategy_profile: string;
    avg_wait_time: number;
    response_rate: number;
    completion_rate: number;
    bottleneck_score: number;
    run_count: number;
    timestamp: number;
  }>;

  return rows.map((row) => ({
    strategyProfile: JSON.parse(row.strategy_profile) as StrategyProfile,
    avgWaitTime: row.avg_wait_time,
    responseRate: row.response_rate,
    completionRate: row.completion_rate,
    bottleneckScore: row.bottleneck_score,
    runCount: row.run_count,
    timestamp: row.timestamp
  }));
}

/**
 * 对比两次仿真结果
 */
export async function compareResults(
  runId1: string,
  runId2: string
): Promise<ComparisonResult | null> {
  const result1 = await loadSimulationResult(runId1);
  const result2 = await loadSimulationResult(runId2);

  if (!result1 || !result2) {
    return null;
  }

  const avgWaitTimeDiff = result1.avgWaitTime - result2.avgWaitTime;
  const responseRateDiff = result1.responseRate - result2.responseRate;
  const completionRateDiff = result1.completionRate - result2.completionRate;
  const bottleneckScoreDiff = result1.bottleneckScore - result2.bottleneckScore;

  const improvementSuggestions: string[] = [];

  if (avgWaitTimeDiff > 0) {
    improvementSuggestions.push(
      `平均等待时间增加了 ${avgWaitTimeDiff.toFixed(2)}ms，建议优化响应策略`
    );
  } else if (avgWaitTimeDiff < 0) {
    improvementSuggestions.push(
      `平均等待时间减少了 ${Math.abs(avgWaitTimeDiff).toFixed(2)}ms，保持当前策略`
    );
  }

  if (responseRateDiff < 0) {
    improvementSuggestions.push(
      `响应率下降了 ${Math.abs(responseRateDiff * 100).toFixed(2)}%，需关注科室响应积极性`
    );
  } else if (responseRateDiff > 0) {
    improvementSuggestions.push(`响应率提升了 ${(responseRateDiff * 100).toFixed(2)}%，策略有效`);
  }

  if (completionRateDiff < 0) {
    improvementSuggestions.push(
      `完成率下降了 ${Math.abs(completionRateDiff * 100).toFixed(2)}%，需检查流程瓶颈`
    );
  } else if (completionRateDiff > 0) {
    improvementSuggestions.push(
      `完成率提升了 ${(completionRateDiff * 100).toFixed(2)}%，流程优化有效`
    );
  }

  if (bottleneckScoreDiff > 0) {
    improvementSuggestions.push(
      `瓶颈分数上升了 ${bottleneckScoreDiff.toFixed(2)}，需重点关注瓶颈科室`
    );
  } else if (bottleneckScoreDiff < 0) {
    improvementSuggestions.push(
      `瓶颈分数下降了 ${Math.abs(bottleneckScoreDiff).toFixed(2)}，瓶颈问题有所缓解`
    );
  }

  return {
    runId1,
    runId2,
    avgWaitTimeDiff,
    responseRateDiff,
    completionRateDiff,
    bottleneckScoreDiff,
    improvementSuggestions
  };
}

/**
 * 清理旧仿真结果
 * @param daysOld 删除多少天前的结果
 * @returns 删除的记录数
 */
export async function cleanupOldResults(daysOld: number): Promise<number> {
  const db = getDatabase();

  const cutoffTimestamp = Date.now() - daysOld * 24 * 60 * 60 * 1000;

  const stmt = db.prepare(`
    DELETE FROM simulation_results WHERE timestamp < ?
  `);

  const result = stmt.run(cutoffTimestamp);
  return result.changes;
}

/**
 * ResultRepository 类封装
 */
export class ResultRepository {
  /**
   * 保存仿真结果
   */
  async save(result: SimulationResult, runId: string): Promise<void> {
    return saveSimulationResult(result, runId);
  }

  /**
   * 加载仿真结果
   */
  async load(runId: string): Promise<SimulationResult | null> {
    return loadSimulationResult(runId);
  }

  /**
   * 列出最近结果
   */
  async listRecent(limit: number = 10): Promise<SimulationResult[]> {
    return listRecentResults(limit);
  }

  /**
   * 对比两次结果
   */
  async compare(runId1: string, runId2: string): Promise<ComparisonResult | null> {
    return compareResults(runId1, runId2);
  }

  /**
   * 清理旧结果
   */
  async cleanup(daysOld: number): Promise<number> {
    return cleanupOldResults(daysOld);
  }
}

/**
 * 创建 ResultRepository 实例
 */
export function createResultRepository(): ResultRepository {
  return new ResultRepository();
}
