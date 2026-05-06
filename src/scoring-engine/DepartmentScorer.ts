/**
 * 科室响应策略评分器
 * 基于仿真结果，计算各科室的响应策略评分和多维度指标
 */

import type { SimulationResult, DepartmentReport, StrategyProfile } from '../types/index.js';

// 基线等待时间阈值（毫秒）- 30分钟
const BASELINE_WAIT_TIME = 30 * 60 * 1000;

// 高响应率阈值
const HIGH_RESPONSE_RATE = 0.95;

// 高完成率阈值
const HIGH_COMPLETION_RATE = 0.9;

/**
 * 响应时间评分（0-100）
 * 等待时间越短分数越高
 */
export function scoreResponseTime(
  avgWaitTime: number,
  baseline: number = BASELINE_WAIT_TIME
): number {
  if (avgWaitTime <= 0) return 100;
  if (avgWaitTime >= baseline * 2) return 0;

  // 使用指数衰减评分
  const ratio = avgWaitTime / baseline;
  const score = 100 * Math.exp(-ratio + 1);
  return Math.max(0, Math.min(100, score));
}

/**
 * 响应率评分（0-100）
 * 响应率越高分数越高
 */
export function scoreResponseRate(responseRate: number): number {
  return Math.max(0, Math.min(100, responseRate * 100));
}

/**
 * 完成率评分（0-100）
 * 完成率越高分数越高
 */
export function scoreCompletenessRate(completionRate: number): number {
  return Math.max(0, Math.min(100, completionRate * 100));
}

/**
 * 计算瓶颈分数
 * 瓶颈 = 平均响应时间 * (1 - 响应率)
 * 瓶颈越高分数越高，表示问题越严重
 */
export function computeBottleneckScore(result: SimulationResult): Map<string, number> {
  const scores = new Map<string, number>();

  // 从仿真结果中提取科室级数据
  // 这里使用 avgWaitTime 和响应率来估算瓶颈
  const avgWaitTime = result.avgWaitTime;
  const responseRate = result.responseRate;

  // 瓶颈分数 = 平均等待时间 * (1 - 响应率)
  // 等待时间越长、响应率越低，瓶颈越严重
  const bottleneckScore = avgWaitTime * (1 - responseRate);

  scores.set('overall', bottleneckScore);

  return scores;
}

/**
 * 计算科室级瓶颈分数
 */
export function computeDepartmentBottleneckScore(
  avgWaitTime: number,
  responseRate: number
): number {
  if (avgWaitTime <= 0) return 0;
  return avgWaitTime * (1 - responseRate);
}

/**
 * 生成科室报告
 */
export function generateDepartmentReport(
  deptId: string,
  avgWaitTime: number,
  responseRate: number,
  completionRate: number,
  bottleneckScore: number,
  rank: number
): DepartmentReport {
  return {
    deptId,
    avgWaitTime,
    responseRate,
    completionRate,
    bottleneckScore,
    rank
  };
}

/**
 * 科室评分器类
 */
export class DepartmentScorer {
  private baselineWaitTime: number;

  constructor(baselineWaitTime: number = BASELINE_WAIT_TIME) {
    this.baselineWaitTime = baselineWaitTime;
  }

  /**
   * 评估单个科室的响应策略
   */
  scoreDepartment(
    deptId: string,
    avgWaitTime: number,
    responseRate: number,
    completionRate: number
  ): DepartmentReport {
    // 计算各维度得分
    const waitTimeScore = scoreResponseTime(avgWaitTime, this.baselineWaitTime);
    const responseScore = scoreResponseRate(responseRate);
    const completionScore = scoreCompletenessRate(completionRate);
    const bottleneckScore = computeDepartmentBottleneckScore(avgWaitTime, responseRate);

    // 综合评分（加权平均）
    const overallScore = waitTimeScore * 0.4 + responseScore * 0.3 + completionScore * 0.3;

    return {
      deptId,
      avgWaitTime,
      responseRate,
      completionRate,
      bottleneckScore,
      rank: 0 // 待排序后填充
    };
  }

  /**
   * 从仿真结果生成所有科室的报告
   */
  generateReportsFromSimulation(
    result: SimulationResult,
    departmentIds: string[]
  ): DepartmentReport[] {
    const reports: DepartmentReport[] = [];

    for (const deptId of departmentIds) {
      // 简化处理：使用整体平均值作为各科室的估算
      // 实际实现中应该从 SimulationRunResult 中按科室统计
      const report = this.scoreDepartment(
        deptId,
        result.avgWaitTime,
        result.responseRate,
        result.completionRate
      );
      reports.push(report);
    }

    // 按瓶颈分数降序排序并分配排名
    reports.sort((a, b) => b.bottleneckScore - a.bottleneckScore);
    for (let i = 0; i < reports.length; i++) {
      reports[i].rank = i + 1;
    }

    return reports;
  }

  /**
   * 比较两个科室的评分
   */
  compareDepartments(
    a: DepartmentReport,
    b: DepartmentReport
  ): {
    waitTimeDiff: number;
    responseRateDiff: number;
    completionRateDiff: number;
    overallDiff: number;
  } {
    const aOverall = this.calculateOverallScore(a);
    const bOverall = this.calculateOverallScore(b);

    return {
      waitTimeDiff: a.avgWaitTime - b.avgWaitTime,
      responseRateDiff: a.responseRate - b.responseRate,
      completionRateDiff: a.completionRate - b.completionRate,
      overallDiff: aOverall - bOverall
    };
  }

  /**
   * 计算科室综合评分
   */
  private calculateOverallScore(report: DepartmentReport): number {
    const waitTimeScore = scoreResponseTime(report.avgWaitTime, this.baselineWaitTime);
    const responseScore = scoreResponseRate(report.responseRate);
    const completionScore = scoreCompletenessRate(report.completionRate);
    return waitTimeScore * 0.4 + responseScore * 0.3 + completionScore * 0.3;
  }

  /**
   * 生成改进建议
   */
  generateImprovementSuggestions(report: DepartmentReport): string[] {
    const suggestions: string[] = [];

    // 基于瓶颈分数
    if (report.bottleneckScore > BASELINE_WAIT_TIME * 0.5) {
      suggestions.push('瓶颈严重：建议优化科室响应流程，减少等待时间');
    }

    // 基于响应率
    if (report.responseRate < HIGH_RESPONSE_RATE) {
      suggestions.push(
        `响应率偏低（${(report.responseRate * 100).toFixed(1)}%）：建议提高立即响应概率`
      );
    }

    // 基于完成率
    if (report.completionRate < HIGH_COMPLETION_RATE) {
      suggestions.push(
        `完成率偏低（${(report.completionRate * 100).toFixed(1)}%）：建议加强会诊流程跟踪`
      );
    }

    // 基于等待时间
    if (report.avgWaitTime > this.baselineWaitTime) {
      const excessMinutes = Math.round(report.avgWaitTime / 60000);
      suggestions.push(`等待时间过长（超过基线${excessMinutes}分钟）：建议分析延迟原因`);
    }

    return suggestions;
  }
}

/**
 * 便捷函数：创建科室评分器
 */
export function createDepartmentScorer(baselineWaitTime?: number): DepartmentScorer {
  return new DepartmentScorer(baselineWaitTime);
}
