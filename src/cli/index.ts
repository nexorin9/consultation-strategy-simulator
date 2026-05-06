/**
 * 会诊策略博弈推演器 - CLI 主入口
 */

import { Command } from 'commander';
import { loadDataCommand } from './commands/load.js';
import { simulateCommand } from './commands/simulate.js';
import { analyzeCommand } from './commands/analyze.js';
import { equilibriumCommand } from './commands/equilibrium.js';
import { reportCommand } from './commands/report.js';
import { compareCommand } from './commands/compare.js';

const program = new Command();

program
  .name('consultation-sim')
  .description('会诊时效博弈推演器 - 将多科室会诊流程建模为多玩家博弈游戏')
  .version('1.0.0');

// 注册全局选项
program
  .option('--json', '以 JSON 格式输出结果', false)
  .option('--verbose', '显示详细调试信息', false);

// 注册子命令
program.addCommand(loadDataCommand);
program.addCommand(simulateCommand);
program.addCommand(analyzeCommand);
program.addCommand(equilibriumCommand);
program.addCommand(reportCommand);
program.addCommand(compareCommand);

program.parse();
