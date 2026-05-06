/**
 * simulate 命令 - 运行单次或多次仿真
 */

import { Command } from 'commander';
import { loadFromDatabase } from '../../data-adapter/ConsultationLoader.js';
import { analyzeDepartmentBehavior } from '../../data-adapter/DepartmentAnalyzer.js';
import {
  ConsultationGameEngine,
  createGameEngine
} from '../../game-engine/ConsultationGameEngine.js';
import { parseStrategyProfile, loadProfileFromFile } from '../../config/index.js';
import type { Department, StrategyProfile, GameConfig } from '../../types/index.js';

export const simulateCommand = new Command()
  .name('simulate')
  .description('运行单次或多次仿真，使用指定或历史的科室策略配置文件')
  .option('--profile <path>', '策略配置文件路径 (JSON)')
  .option('--runs <number>', '仿真次数', '100')
  .option('--dept <id>', '针对特定科室仿真')
  .option('--output <path>', '结果输出文件路径')
  .action(async (options) => {
    try {
      console.log('正在初始化仿真引擎...');

      // 加载历史数据以获取科室策略
      let profiles = new Map<string, StrategyProfile>();
      let departments: Department[] = [];

      if (options.profile) {
        // 从配置文件加载策略
        const { readFileSync } = await import('fs');
        const config = JSON.parse(readFileSync(options.profile, 'utf-8'));

        // 支持两种格式：profiles 对象或 departments 对象
        if (config.profiles) {
          profiles = new Map(Object.entries(config.profiles));
        } else if (config.departments) {
          // 从 departments 配置中提取策略
          for (const [deptId, deptConfig] of Object.entries(config.departments)) {
            const deptData = deptConfig as { strategy?: StrategyProfile };
            if (deptData.strategy) {
              const profile = parseStrategyProfile(deptData.strategy);
              profiles.set(deptId, profile);
            }
          }
        }
        departments = config.departments || [];
      } else {
        // 从数据库分析历史策略
        const records = await loadFromDatabase();
        if (records.length === 0) {
          console.error('错误：数据库中没有会诊记录，请先运行 load-data 命令');
          process.exit(1);
        }

        const allDepts = [...new Set(records.map((r) => r.targetDept))];
        departments = allDepts.map((id) => ({ id, name: id, type: '其他' }));

        for (const deptId of allDepts) {
          const profile = analyzeDepartmentBehavior(records, deptId);
          profiles.set(deptId, profile);
        }
      }

      // 创建游戏引擎
      const gameConfig: GameConfig = {
        departments,
        baseStrategies: profiles,
        simulationRuns: parseInt(options.runs, 10)
      };

      const engine = createGameEngine(gameConfig);

      console.log(`开始仿真：${options.runs} 次...`);
      const result = engine.runMultipleRuns(parseInt(options.runs, 10));

      // 输出结果
      console.log('\n=== 仿真结果 ===');
      console.log(`平均等待时间：${(result.avgWaitTime / 60000).toFixed(2)} 分钟`);
      console.log(`响应率：${(result.responseRate * 100).toFixed(2)}%`);
      console.log(`完成率：${(result.completionRate * 100).toFixed(2)}%`);
      console.log(`瓶颈分数：${result.bottleneckScore.toFixed(2)}`);

      // 获取瓶颈科室
      const bottlenecks = engine.getBottleneckDepartments(result);
      if (bottlenecks.length > 0) {
        console.log(`瓶颈科室：${bottlenecks.join(', ')}`);
      }

      // 输出科室报告
      const reports = engine.generateDepartmentReports(result);
      if (reports.length > 0) {
        console.log('\n科室排名：');
        for (const report of reports.slice(0, 5)) {
          console.log(
            `  ${report.rank}. ${report.deptId}: 等待 ${(report.avgWaitTime / 60000).toFixed(1)}分钟, 响应率 ${(report.responseRate * 100).toFixed(0)}%`
          );
        }
      }

      // 保存到数据库
      const { saveSimulationResult } = await import('../../scoring-engine/ResultRepository.js');
      const runId = `sim-${Date.now()}`;
      await saveSimulationResult(result, runId);
      console.log(`\n结果已保存：${runId}`);

      // 输出到文件
      if (options.output) {
        const { writeFileSync } = await import('fs');
        writeFileSync(options.output, JSON.stringify({ runId, result }, null, 2));
        console.log(`结果已写入：${options.output}`);
      }
    } catch (error) {
      console.error('仿真失败：', error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });
