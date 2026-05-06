/**
 * compare 命令 - 对比两次仿真结果，可视化策略变化的影响
 */

import { Command } from 'commander';
import { loadSimulationResult } from '../../scoring-engine/ResultRepository.js';
import { formatCompareTable } from '../formatters/TableFormatter.js';
import type { SimulationResult } from '../../types/index.js';

export const compareCommand = new Command()
  .name('compare')
  .description('对比两次仿真结果，可视化策略变化的影响')
  .requiredOption('--run1 <id>', '第一次仿真结果ID')
  .requiredOption('--run2 <id>', '第二次仿真结果ID')
  .option('--format <type>', '输出格式 (table|markdown)', 'markdown')
  .option('--output <path>', '输出到文件')
  .action(async (options) => {
    try {
      const result1 = await loadSimulationResult(options.run1);
      const result2 = await loadSimulationResult(options.run2);

      if (!result1) {
        console.error(`错误：找不到仿真结果 ${options.run1}`);
        process.exit(1);
      }
      if (!result2) {
        console.error(`错误：找不到仿真结果 ${options.run2}`);
        process.exit(1);
      }

      // 计算差异
      const avgWaitTimeDiff = result2.avgWaitTime - result1.avgWaitTime;
      const responseRateDiff = result2.responseRate - result1.responseRate;
      const completionRateDiff = result2.completionRate - result1.completionRate;
      const bottleneckScoreDiff = result2.bottleneckScore - result1.bottleneckScore;

      // 表格格式输出
      if (options.format === 'table') {
        console.log('\n=== 仿真结果对比 ===\n');
        console.log(
          formatCompareTable(
            options.run1,
            options.run2,
            avgWaitTimeDiff,
            responseRateDiff,
            completionRateDiff,
            bottleneckScoreDiff
          )
        );
        return;
      }

      const formatDiff = (
        name: string,
        value: number,
        unit: string,
        lowerIsBetter: boolean = true
      ): string => {
        const sign = value > 0 ? '+' : '';
        const better = lowerIsBetter
          ? value < 0
            ? ' (改善)'
            : ' (恶化)'
          : value > 0
            ? ' (改善)'
            : ' (恶化)';
        return `${name}：${sign}${value.toFixed(2)} ${unit}${better}`;
      };

      const lines: string[] = [];
      lines.push('### 仿真结果对比\n');
      lines.push(`对比：${options.run1} vs ${options.run2}\n`);
      lines.push('## 指标变化\n');
      lines.push(
        `- 平均等待时间：${(result1.avgWaitTime / 60000).toFixed(2)} -> ${(result2.avgWaitTime / 60000).toFixed(2)} ${formatDiff('', avgWaitTimeDiff / 60000, '分钟')}`
      );
      lines.push(
        `- 响应率：${(result1.responseRate * 100).toFixed(2)}% -> ${(result2.responseRate * 100).toFixed(2)}% ${formatDiff('', responseRateDiff * 100, '%')}`
      );
      lines.push(
        `- 完成率：${(result1.completionRate * 100).toFixed(2)}% -> ${(result2.completionRate * 100).toFixed(2)}% ${formatDiff('', completionRateDiff * 100, '%')}`
      );
      lines.push(
        `- 瓶颈分数：${result1.bottleneckScore.toFixed(2)} -> ${result2.bottleneckScore.toFixed(2)} ${formatDiff('', bottleneckScoreDiff, '', true)}`
      );
      lines.push('');

      lines.push('## 改进行动建议\n');

      if (avgWaitTimeDiff < 0) {
        lines.push(
          `- 平均等待时间缩短了 ${(-avgWaitTimeDiff / 60000).toFixed(1)} 分钟，建议继续优化当前策略`
        );
      } else {
        lines.push(
          `- 平均等待时间增加了 ${(avgWaitTimeDiff / 60000).toFixed(1)} 分钟，建议检查是否有新瓶颈出现`
        );
      }

      if (responseRateDiff > 0) {
        lines.push(`- 响应率提升了 ${(responseRateDiff * 100).toFixed(1)}%，继续保持`);
      } else if (responseRateDiff < 0) {
        lines.push(`- 响应率下降了 ${(-responseRateDiff * 100).toFixed(1)}%，需要关注科室配合度`);
      }

      if (completionRateDiff > 0) {
        lines.push(`- 完成率提升了 ${(completionRateDiff * 100).toFixed(1)}%`);
      } else if (completionRateDiff < 0) {
        lines.push(`- 完成率下降了 ${(-completionRateDiff * 100).toFixed(1)}%，需排查流程问题`);
      }

      if (bottleneckScoreDiff < 0) {
        lines.push(`- 瓶颈分数下降，整体流程有所改善`);
      }

      const output = lines.join('\n');

      if (options.output) {
        const { writeFileSync } = await import('fs');
        writeFileSync(options.output, output);
        console.log(`对比报告已写入：${options.output}`);
      } else {
        console.log(output);
      }
    } catch (error) {
      console.error('对比失败：', error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });
