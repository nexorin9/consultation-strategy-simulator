/**
 * report 命令 - 生成综合分析报告
 */

import { Command } from 'commander';
import { loadFromDatabase } from '../../data-adapter/ConsultationLoader.js';
import { createGameEngine } from '../../game-engine/ConsultationGameEngine.js';
import { loadSimulationResult, listRecentResults } from '../../scoring-engine/ResultRepository.js';
import { formatSummaryTable, formatDepartmentTable } from '../formatters/TableFormatter.js';
import type { Department, StrategyProfile, GameConfig } from '../../types/index.js';

export const reportCommand = new Command()
  .name('report')
  .description('生成综合分析报告，包含瓶颈识别和改进建议')
  .option('--run-id <id>', '指定仿真结果ID')
  .option('--format <type>', '输出格式 (table|json|markdown)', 'table')
  .option('--output <path>', '输出到文件')
  .action(async (options) => {
    try {
      let result;

      if (options.runId) {
        // 加载指定仿真结果
        const loaded = await loadSimulationResult(options.runId);
        if (!loaded) {
          console.error(`错误：找不到仿真结果 ${options.runId}`);
          process.exit(1);
        }
        result = loaded;
      } else {
        // 运行新仿真
        const records = await loadFromDatabase();
        if (records.length === 0) {
          console.error('错误：数据库中没有会诊记录，请先运行 load-data 命令');
          process.exit(1);
        }

        const allDepts = [...new Set(records.map((r) => r.targetDept))];
        const departments: Department[] = allDepts.map((id) => ({ id, name: id, type: '其他' }));

        const profiles = new Map<string, StrategyProfile>();
        for (const deptId of allDepts) {
          const { analyzeDepartmentBehavior } =
            await import('../../data-adapter/DepartmentAnalyzer.js');
          profiles.set(deptId, analyzeDepartmentBehavior(records, deptId));
        }

        const engine = createGameEngine({
          departments,
          baseStrategies: profiles,
          simulationRuns: 100
        });

        result = engine.runMultipleRuns(100);
      }

      // 输出报告
      if (options.format === 'json') {
        const output = JSON.stringify(result, null, 2);
        if (options.output) {
          const { writeFileSync } = await import('fs');
          writeFileSync(options.output, output);
          console.log(`报告已写入：${options.output}`);
        } else {
          console.log(output);
        }
        return;
      }

      // 输出表格格式
      if (options.format === 'table') {
        const records = await loadFromDatabase();
        const allDepts = [...new Set(records.map((r) => r.targetDept))];
        const departments: Department[] = allDepts.map((id) => ({ id, name: id, type: '其他' }));

        const profiles = new Map<string, StrategyProfile>();
        for (const deptId of allDepts) {
          const { analyzeDepartmentBehavior } =
            await import('../../data-adapter/DepartmentAnalyzer.js');
          profiles.set(deptId, analyzeDepartmentBehavior(records, deptId));
        }

        const engine = createGameEngine({
          departments,
          baseStrategies: profiles,
          simulationRuns: 100
        });
        const simResult = engine.runMultipleRuns(100);
        const reports = engine.generateDepartmentReports(simResult);

        console.log('\n' + formatSummaryTable(result) + '\n');
        console.log('科室排名：\n');
        console.log(formatDepartmentTable(reports));
        console.log('\n瓶颈分析：');
        const bottlenecks = engine.getBottleneckDepartments(simResult);
        if (bottlenecks.length > 0) {
          console.log('以下科室需要重点关注：');
          for (const deptId of bottlenecks) {
            console.log(`  - ${deptId}`);
          }
        } else {
          console.log('未发现明显瓶颈科室');
        }
        return;
      }

      // markdown 格式输出
      const records = await loadFromDatabase();
      const allDepts = [...new Set(records.map((r) => r.targetDept))];
      const departments: Department[] = allDepts.map((id) => ({ id, name: id, type: '其他' }));

      const profiles = new Map<string, StrategyProfile>();
      for (const deptId of allDepts) {
        const { analyzeDepartmentBehavior } =
          await import('../../data-adapter/DepartmentAnalyzer.js');
        profiles.set(deptId, analyzeDepartmentBehavior(records, deptId));
      }

      const engine = createGameEngine({
        departments,
        baseStrategies: profiles,
        simulationRuns: 100
      });
      const simResult = engine.runMultipleRuns(100);
      const reports = engine.generateDepartmentReports(simResult);

      const lines: string[] = [];
      lines.push('### 会诊时效博弈推演报告\n');
      lines.push(`生成时间：${new Date().toLocaleString('zh-CN')}\n`);

      lines.push('## 整体指标\n');
      lines.push(`- 平均等待时间：${(result.avgWaitTime / 60000).toFixed(2)} 分钟`);
      lines.push(`- 响应率：${(result.responseRate * 100).toFixed(2)}%`);
      lines.push(`- 完成率：${(result.completionRate * 100).toFixed(2)}%`);
      lines.push(`- 瓶颈分数：${result.bottleneckScore.toFixed(2)}`);
      lines.push(`- 仿真次数：${result.runCount}`);
      lines.push('');

      lines.push('## 科室排名\n');
      lines.push('| 排名 | 科室 | 平均等待 | 响应率 | 瓶颈分数 |');
      lines.push('|------|------|---------|--------|----------|');
      for (const r of reports) {
        lines.push(
          `| ${r.rank} | ${r.deptId} | ${(r.avgWaitTime / 60000).toFixed(1)}分钟 | ${(r.responseRate * 100).toFixed(0)}% | ${r.bottleneckScore.toFixed(2)} |`
        );
      }
      lines.push('');

      lines.push('## 瓶颈分析\n');
      const bottlenecks = engine.getBottleneckDepartments(simResult);
      if (bottlenecks.length > 0) {
        lines.push('以下科室需要重点关注：');
        for (const deptId of bottlenecks) {
          lines.push(`- ${deptId}`);
        }
      } else {
        lines.push('未发现明显瓶颈科室');
      }
      lines.push('');

      lines.push('## 改进建议\n');
      lines.push('1. 关注瓶颈科室的响应延迟问题');
      lines.push('2. 优化科室内部分诊流程');
      lines.push('3. 建立会诊时效考核机制');

      const output = lines.join('\n');

      if (options.output) {
        const { writeFileSync } = await import('fs');
        writeFileSync(options.output, output);
        console.log(`报告已写入：${options.output}`);
      } else {
        console.log(output);
      }
    } catch (error) {
      console.error('报告生成失败：', error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });
