/**
 * 数据适配器模块导出
 */

export {
  loadFromCSV,
  loadFromJSON,
  loadFromDatabase,
  saveToDatabase,
  loadConsultationData
} from './ConsultationLoader.js';

export {
  analyzeDepartmentBehavior,
  computeResponseTimeDistribution,
  computeRejectRate,
  getAllDepartmentProfiles,
  compareDepartmentResponseRates
} from './DepartmentAnalyzer.js';

export type { ConsultationRecord, StrategyProfile } from '../types/index.js';
export type { ResponseTimeDistribution } from './DepartmentAnalyzer.js';
