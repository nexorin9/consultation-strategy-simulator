/**
 * CLI 表格格式化器
 * 使用 cli-table3 生成格式化的仿真结果表格
 */

import CliTable3 from 'cli-table3';
import type { SimulationResult, DepartmentReport, NashEquilibrium } from '../../types/index.js';

/**
 * 格式化仿真结果表格
 */
export function formatSimulationTable(results: SimulationResult[]): string {
  const table = new CliTable3({
    head: ['策略配置', '平均等待(分钟)', '响应率', '完成率', '瓶颈分数', '仿真次数']
  });

  for (const r of results) {
    table.push([
      formatStrategyProfile(r.strategyProfile),
      (r.avgWaitTime / 60000).toFixed(2),
      `${(r.responseRate * 100).toFixed(1)}%`,
      `${(r.completionRate * 100).toFixed(1)}%`,
      r.bottleneckScore.toFixed(2),
      r.runCount
    ]);
  }

  return table.toString();
}

/**
 * 格式化科室报告表格
 */
export function formatDepartmentTable(reports: DepartmentReport[]): string {
  const table = new CliTable3({
    head: ['排名', '科室ID', '平均等待(分钟)', '响应率', '完成率', '瓶颈分数']
  });

  for (const r of reports) {
    table.push([
      r.rank,
      r.deptId,
      (r.avgWaitTime / 60000).toFixed(2),
      `${(r.responseRate * 100).toFixed(1)}%`,
      `${(r.completionRate * 100).toFixed(1)}%`,
      r.bottleneckScore.toFixed(2)
    ]);
  }

  return table.toString();
}

/**
 * 格式化纳什均衡表格
 */
export function formatEquilibriumTable(equilibrium: NashEquilibrium): string {
  const table = new CliTable3({
    head: ['科室', '立即响应%', '延迟响应%', '拒绝率%', '平均延迟(分钟)']
  });

  for (const [deptId, profile] of equilibrium.strategies) {
    table.push([
      deptId,
      (profile.immediateProb * 100).toFixed(1),
      (profile.delayedProb * 100).toFixed(1),
      (profile.rejectProb * 100).toFixed(1),
      (profile.avgResponseDelay / 60000).toFixed(2)
    ]);
  }

  const summaryTable = new CliTable3({
    head: ['收敛', '迭代次数', '效用']
  });

  summaryTable.push([
    equilibrium.convergence ? '是' : '否',
    equilibrium.iterations,
    equilibrium.utility.toFixed(4)
  ]);

  return table.toString() + '\n' + summaryTable.toString();
}

/**
 * 格式化策略配置为简短字符串
 */
function formatStrategyProfile(profile: {
  immediateProb: number;
  delayedProb: number;
  rejectProb: number;
  avgResponseDelay: number;
}): string {
  return `[${(profile.immediateProb * 100).toFixed(0)}%|${(profile.delayedProb * 100).toFixed(0)}%|${(profile.rejectProb * 100).toFixed(0)}%]`;
}

/**
 * 格式化对比结果表格
 */
export function formatCompareTable(
  run1Id: string,
  run2Id: string,
  waitTimeDiff: number,
  responseRateDiff: number,
  completionRateDiff: number,
  bottleneckScoreDiff: number
): string {
  const table = new CliTable3({
    head: ['指标', run1Id, run2Id, '变化', '说明']
  });

  table.push([
    '平均等待时间',
    `${(waitTimeDiff > 0 ? -(waitTimeDiff / 60000) : waitTimeDiff / 60000).toFixed(2)} 分钟`,
    `${(0).toFixed(2)} 分钟`,
    `${(waitTimeDiff / 60000).toFixed(2)} 分钟`,
    waitTimeDiff < 0 ? '改善' : waitTimeDiff > 0 ? '恶化' : '不变'
  ]);

  table.push([
    '响应率',
    `${(responseRateDiff * 100).toFixed(1)}%`,
    '0.0%',
    `${(responseRateDiff * 100).toFixed(1)}%`,
    responseRateDiff > 0 ? '提升' : responseRateDiff < 0 ? '下降' : '不变'
  ]);

  table.push([
    '完成率',
    `${(completionRateDiff * 100).toFixed(1)}%`,
    '0.0%',
    `${(completionRateDiff * 100).toFixed(1)}%`,
    completionRateDiff > 0 ? '提升' : completionRateDiff < 0 ? '下降' : '不变'
  ]);

  table.push([
    '瓶颈分数',
    `${bottleneckScoreDiff.toFixed(2)}`,
    '0.00',
    `${bottleneckScoreDiff.toFixed(2)}`,
    bottleneckScoreDiff < 0 ? '改善' : bottleneckScoreDiff > 0 ? '恶化' : '不变'
  ]);

  return table.toString();
}

/**
 * 格式化简要统计表格
 */
export function formatSummaryTable(result: SimulationResult): string {
  const table = new CliTable3({
    head: ['指标', '值']
  });

  table.push(['平均等待时间', `${(result.avgWaitTime / 60000).toFixed(2)} 分钟`]);
  table.push(['响应率', `${(result.responseRate * 100).toFixed(2)}%`]);
  table.push(['完成率', `${(result.completionRate * 100).toFixed(2)}%`]);
  table.push(['瓶颈分数', result.bottleneckScore.toFixed(2)]);
  table.push(['仿真次数', result.runCount.toString()]);
  table.push(['时间戳', new Date(result.timestamp).toLocaleString('zh-CN')]);

  return table.toString();
}
