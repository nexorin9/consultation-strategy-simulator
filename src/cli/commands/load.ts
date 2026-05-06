/**
 * load-data 命令 - 从 CSV/JSON 文件加载会诊历史数据到数据库
 */

import { Command } from 'commander';
import { loadConsultationData, saveToDatabase } from '../../data-adapter/ConsultationLoader.js';
import { getDatabase } from '../../db/database.js';

export const loadDataCommand = new Command()
  .name('load-data')
  .description('从 CSV/JSON 文件加载会诊历史数据到数据库')
  .option('--source <path>', '数据源文件路径（CSV 或 JSON）', '')
  .option('--format <type>', '数据格式 (csv|json)', 'auto')
  .option('--replace', '清空旧数据后重新加载', false)
  .option('--dept <id>', '仅加载指定目标科室的记录', '')
  .action(async (options) => {
    const verbose = process.argv.includes('--verbose');

    if (!options.source) {
      console.error('错误：必须指定 --source 参数');
      process.exit(1);
    }

    try {
      console.log(`正在加载数据：${options.source}`);
      const format = options.format === 'auto' ? undefined : options.format;
      let records = await loadConsultationData(
        options.source,
        format as 'csv' | 'json' | 'database' | undefined
      );

      // 过滤指定科室
      if (options.dept) {
        records = records.filter((r) => r.targetDept === options.dept);
      }

      // 保存到数据库
      await saveToDatabase(records, options.replace);

      // 输出统计信息
      const db = getDatabase();
      const stats = db
        .prepare(
          'SELECT COUNT(*) as total, COUNT(DISTINCT target_dept) as depts FROM consultation_records'
        )
        .get() as { total: number; depts: number };

      const timeRange = db
        .prepare(
          'SELECT MIN(apply_time) as minTime, MAX(apply_time) as maxTime FROM consultation_records'
        )
        .get() as { minTime: number; maxTime: number };

      console.log('\n=== 加载完成 ===');
      console.log(`记录数：${stats.total}`);
      console.log(`科室数：${stats.depts}`);
      if (timeRange.minTime && timeRange.maxTime) {
        const startDate = new Date(timeRange.minTime);
        const endDate = new Date(timeRange.maxTime);
        console.log(
          `时间范围：${startDate.toLocaleDateString('zh-CN')} ~ ${endDate.toLocaleDateString('zh-CN')}`
        );
      }

      if (verbose) {
        console.log('\n详细加载信息：');
        console.log(`- 源文件：${options.source}`);
        console.log(`- 格式：${format || '自动检测'}`);
        console.log(`- 替换模式：${options.replace ? '是' : '否'}`);
        console.log(`- 科室过滤：${options.dept || '无'}`);
      }
    } catch (error) {
      console.error('加载失败：', error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });
