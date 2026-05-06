/**
 * analyze-dept 命令 - 基于历史数据，分析指定科室的响应行为特征
 */

import { Command } from 'commander';
import { loadFromDatabase } from '../../data-adapter/ConsultationLoader.js';
import {
  analyzeDepartmentBehavior,
  computeResponseTimeDistribution,
  computeRejectRate,
  getAllDepartmentProfiles
} from '../../data-adapter/DepartmentAnalyzer.js';

export const analyzeCommand = new Command()
  .name('analyze-dept')
  .description('基于历史数据，分析指定科室的响应行为特征')
  .option('--dept <id>', '科室ID（支持 all）', 'all')
  .option('--output <type>', '输出格式 (table|json)', 'table')
  .action(async (options) => {
    try {
      const records = await loadFromDatabase();
      if (records.length === 0) {
        console.error('错误：数据库中没有会诊记录，请先运行 load-data 命令');
        process.exit(1);
      }

      const allDepts = [...new Set(records.map((r) => r.targetDept))];

      if (options.dept === 'all') {
        // 分析所有科室
        const profiles = getAllDepartmentProfiles(records);

        if (options.output === 'json') {
          const result = Object.fromEntries(profiles);
          console.log(JSON.stringify(result, null, 2));
        } else {
          console.log('\n=== 科室行为分析 ===\n');
          for (const [deptId, profile] of profiles) {
            const dist = computeResponseTimeDistribution(records, deptId);
            const rejectRate = computeRejectRate(records, deptId);

            console.log(`科室：${deptId}`);
            console.log(`  立即响应率：${(profile.immediateProb * 100).toFixed(1)}%`);
            console.log(`  延迟响应率：${(profile.delayedProb * 100).toFixed(1)}%`);
            console.log(`  拒绝率：${(profile.rejectProb * 100).toFixed(1)}%`);
            console.log(`  平均响应延迟：${(profile.avgResponseDelay / 60000).toFixed(1)} 分钟`);
            console.log(
              `  响应时间分布：均值 ${(dist.mean / 60000).toFixed(1)}分钟, 标准差 ${(dist.std / 60000).toFixed(1)}分钟`
            );
            console.log(`  拒绝率：${(rejectRate * 100).toFixed(1)}%`);
            console.log();
          }
        }
      } else {
        // 分析指定科室
        const profile = analyzeDepartmentBehavior(records, options.dept);
        const dist = computeResponseTimeDistribution(records, options.dept);
        const rejectRate = computeRejectRate(records, options.dept);

        if (options.output === 'json') {
          console.log(
            JSON.stringify(
              { deptId: options.dept, profile, distribution: dist, rejectRate },
              null,
              2
            )
          );
        } else {
          console.log(`\n=== 科室 ${options.dept} 行为分析 ===\n`);
          console.log(`立即响应率：${(profile.immediateProb * 100).toFixed(1)}%`);
          console.log(`延迟响应率：${(profile.delayedProb * 100).toFixed(1)}%`);
          console.log(`拒绝率：${(profile.rejectProb * 100).toFixed(1)}%`);
          console.log(`平均响应延迟：${(profile.avgResponseDelay / 60000).toFixed(1)} 分钟`);
          console.log('\n响应时间分布：');
          console.log(`  均值：${(dist.mean / 60000).toFixed(1)} 分钟`);
          console.log(`  标准差：${(dist.std / 60000).toFixed(1)} 分钟`);
          console.log(`  25%分位：${(dist.p25 / 60000).toFixed(1)} 分钟`);
          console.log(`  中位数：${(dist.p50 / 60000).toFixed(1)} 分钟`);
          console.log(`  75%分位：${(dist.p75 / 60000).toFixed(1)} 分钟`);
          console.log(`  90%分位：${(dist.p90 / 60000).toFixed(1)} 分钟`);
          console.log(`拒绝率：${(rejectRate * 100).toFixed(1)}%`);
        }
      }
    } catch (error) {
      console.error('分析失败：', error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });
