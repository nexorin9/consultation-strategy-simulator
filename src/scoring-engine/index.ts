/**
 * 评分引擎模块导出
 */

export {
  scoreResponseTime,
  scoreResponseRate,
  scoreCompletenessRate,
  computeBottleneckScore,
  computeDepartmentBottleneckScore,
  generateDepartmentReport,
  DepartmentScorer,
  createDepartmentScorer
} from './DepartmentScorer.js';

export {
  saveSimulationResult,
  loadSimulationResult,
  listRecentResults,
  compareResults,
  cleanupOldResults,
  ResultRepository,
  createResultRepository
} from './ResultRepository.js';
