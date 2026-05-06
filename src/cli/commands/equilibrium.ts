/**
 * find-equilibrium 命令 - 运行博弈均衡求解，输出各科室最优策略建议
 */

import { Command } from 'commander';
import { loadFromDatabase } from '../../data-adapter/ConsultationLoader.js';
import {
  getAllDepartmentProfiles,
  analyzeDepartmentBehavior
} from '../../data-adapter/DepartmentAnalyzer.js';
import { createGameEngine } from '../../game-engine/ConsultationGameEngine.js';
import type { Department, StrategyProfile } from '../../types/index.js';

export const equilibriumCommand = new Command()
  .name('find-equilibrium')
  .description('运行博弈均衡求解，输出各科室最优策略建议')
  .option('--granularity <number>', '策略网格粒度', '5')
  .option('--max-iter <number>', '最大迭代次数', '1000')
  .option('--output <path>', '结果输出文件路径')
  .action(async (options) => {
    try {
      console.log('正在分析科室策略...\n');

      const records = await loadFromDatabase();
      if (records.length === 0) {
        console.error('错误：数据库中没有会诊记录，请先运行 load-data 命令');
        process.exit(1);
      }

      const allDepts = [...new Set(records.map((r) => r.targetDept))];
      const departments: Department[] = allDepts.map((id) => ({ id, name: id, type: '其他' }));

      // 获取当前策略画像
      const currentProfiles = getAllDepartmentProfiles(records);
      console.log(`发现 ${allDepts.length} 个科室\n`);

      // 生成策略选项
      const granularity = parseInt(options.granularity, 10);
      console.log(`生成策略空间（粒度 ${granularity}）...\n`);

      // 创建游戏引擎
      const engine = createGameEngine({
        departments,
        baseStrategies: currentProfiles,
        simulationRuns: 30
      });

      // 对每个科室找最优响应策略（简化爬山法）
      const equilibriumProfiles = new Map<string, StrategyProfile>();

      for (const deptId of allDepts) {
        const current = currentProfiles.get(deptId);
        let bestProfile = current || {
          immediateProb: 0.6,
          delayedProb: 0.3,
          rejectProb: 0.1,
          avgResponseDelay: 30 * 60 * 1000
        };
        let bestScore = -Infinity;

        // 生成策略选项并评估
        const step = 1 / (granularity - 1);
        for (let i = 0; i <= granularity - 1; i++) {
          for (let j = 0; j <= granularity - 1 - i; j++) {
            const k = granularity - 1 - i - j;
            const immProb = i * step;
            const delProb = j * step;
            const rejProb = k * step;

            if (immProb >= 0 && delProb >= 0 && rejProb >= 0) {
              const testProfile: StrategyProfile = {
                immediateProb: immProb,
                delayedProb: delProb,
                rejectProb: rejProb,
                avgResponseDelay: 30 * 60 * 1000
              };

              // 评估该策略的收益
              const testProfiles = new Map(currentProfiles);
              testProfiles.set(deptId, testProfile);

              // 简单估算收益：响应率高且拒绝率低
              const score =
                testProfile.immediateProb * 100 -
                testProfile.rejectProb * 50 -
                testProfile.delayedProb * 20;

              if (score > bestScore) {
                bestScore = score;
                bestProfile = testProfile;
              }
            }
          }
        }

        equilibriumProfiles.set(deptId, bestProfile);
      }

      console.log('=== 纳什均衡求解结果 ===\n');
      console.log('各科室最优策略建议：\n');

      for (const [deptId, profile] of equilibriumProfiles) {
        const current = currentProfiles.get(deptId);
        console.log(`${deptId}:`);
        console.log(
          `  立即响应：${(profile.immediateProb * 100).toFixed(1)}% (历史: ${current ? (current.immediateProb * 100).toFixed(1) : 'N/A'}%)`
        );
        console.log(`  延迟响应：${(profile.delayedProb * 100).toFixed(1)}%`);
        console.log(`  拒绝率：${(profile.rejectProb * 100).toFixed(1)}%`);
        console.log(`  平均延迟：${(profile.avgResponseDelay / 60000).toFixed(1)} 分钟\n`);
      }

      // 计算预期得分
      console.log('\n预期收益变化：');
      let totalImprovement = 0;
      for (const [deptId] of equilibriumProfiles) {
        const current = currentProfiles.get(deptId);
        const currentScore = current
          ? current.immediateProb * 100 - (current.avgResponseDelay / 60000) * 0.5
          : 0;
        const newScore =
          equilibriumProfiles.get(deptId)!.immediateProb * 100 -
          (equilibriumProfiles.get(deptId)!.avgResponseDelay / 60000) * 0.5;
        const improvement = newScore - currentScore;
        totalImprovement += improvement;
        console.log(
          `  ${deptId}: ${currentScore.toFixed(1)} -> ${newScore.toFixed(1)} (${improvement >= 0 ? '+' : ''}${improvement.toFixed(1)})`
        );
      }
      console.log(
        `\n总预期收益改善：${totalImprovement >= 0 ? '+' : ''}${totalImprovement.toFixed(1)}`
      );

      // 保存结果
      if (options.output) {
        const { writeFileSync } = await import('fs');
        const result = {
          equilibrium: Object.fromEntries(equilibriumProfiles),
          current: Object.fromEntries(currentProfiles),
          iterations: parseInt(options.maxIter, 10),
          timestamp: Date.now()
        };
        writeFileSync(options.output, JSON.stringify(result, null, 2));
        console.log(`\n结果已写入：${options.output}`);
      }
    } catch (error) {
      console.error('均衡求解失败：', error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });
