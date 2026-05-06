/**
 * 会诊策略博弈推演器 - 核心数据类型定义
 */

// 会诊记录状态枚举
export enum ConsultationStatus {
  Pending = 'pending', // 待派单
  Dispatched = 'dispatched', // 已派单
  Responding = 'responding', // 响应中
  Arrived = 'arrived', // 已到达
  Completed = 'completed', // 已完成
  Rejected = 'rejected', // 已拒绝
  Timeout = 'timeout' // 超时
}

// 会诊紧急程度枚举
export enum Urgency {
  Routine = 'routine', // 常规
  Urgent = 'urgent', // 紧急
  Critical = 'critical' // 危重
}

// 会诊记录接口
export interface ConsultationRecord {
  id: string;
  applyDept: string; // 申请科室ID
  targetDept: string; // 目标科室ID
  applyTime: number; // 申请时间（Unix时间戳，毫秒）
  responseTime: number | null; // 响应时间（毫秒），null表示未响应
  arrivalTime: number | null; // 到达时间（毫秒）
  completeTime: number | null; // 完成时间（毫秒）
  urgency: Urgency; // 紧急程度
  status: ConsultationStatus; // 当前状态
}

// 科室信息接口
export interface Department {
  id: string;
  name: string; // 科室名称
  type: string; // 科室类型（如：内科、外科、医技）
}

// 策略类型枚举
export enum StrategyType {
  Immediate = 'immediate', // 立即响应
  Delayed = 'delayed', // 延迟响应
  Reject = 'reject' // 拒绝
}

// 科室策略画像
export interface StrategyProfile {
  immediateProb: number; // 立即响应概率 [0, 1]
  delayedProb: number; // 延迟响应概率 [0, 1]
  rejectProb: number; // 拒绝概率 [0, 1]
  avgResponseDelay: number; // 平均响应延迟（毫秒）
}

// 策略组合（用于博弈求解）
export interface StrategyCombination {
  departmentStrategies: Map<string, StrategyProfile>;
  totalUtility: number;
}

// 科室收益
export interface DepartmentPayoffs {
  deptId: string;
  avgWaitTime: number;
  responseRate: number;
  completionRate: number;
  bottleneckScore: number;
}

// 仿真单次运行结果
export interface SimulationRunResult {
  runId: string;
  records: ConsultationRecord[];
  startTime: number;
  endTime: number;
  stats: {
    totalConsultations: number;
    completed: number;
    rejected: number;
    timeout: number;
    avgWaitTime: number;
  };
}

// 仿真结果（多次运行的聚合）
export interface SimulationResult {
  strategyProfile: StrategyProfile;
  avgWaitTime: number;
  responseRate: number;
  completionRate: number;
  bottleneckScore: number;
  runCount: number;
  timestamp: number;
}

// 游戏配置
export interface GameConfig {
  departments: Department[];
  baseStrategies: Map<string, StrategyProfile>;
  simulationRuns: number;
  maxTime?: number; // 最大仿真时间（毫秒）
}

// 纳什均衡结果
export interface NashEquilibrium {
  strategies: Map<string, StrategyProfile>;
  convergence: boolean;
  iterations: number;
  utility: number;
}

// 科室报告
export interface DepartmentReport {
  deptId: string;
  avgWaitTime: number;
  responseRate: number;
  completionRate: number;
  bottleneckScore: number;
  rank: number;
}

// 仿真事件类型
export type EventType =
  | 'consultation_arrive'
  | 'dispatch'
  | 'response'
  | 'arrival'
  | 'complete'
  | 'reject'
  | 'timeout';

// 仿真事件
export interface Event {
  type: EventType;
  timestamp: number;
  data: unknown;
  departmentId?: string;
}

// 事件优先级队列接口
export interface EventQueue {
  enqueue(event: Event): void;
  dequeue(): Event | null;
  peek(): Event | null;
  size(): number;
  isEmpty(): boolean;
}

// 仿真时钟接口
export interface SimulationClock {
  getCurrentTime(): number;
  advanceTo(time: number): void;
  reset(): void;
}

// 仿真统计信息
export interface SimulationStats {
  totalEvents: number;
  currentTime: number;
  departments: Map<
    string,
    {
      responseCount: number;
      rejectCount: number;
      totalResponseTime: number;
    }
  >;
}

// 验证结果
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

// 数据库记录类型（用于序列化）
export interface ConsultationRecordRow {
  id: string;
  apply_dept: string;
  target_dept: string;
  apply_time: number;
  response_time: number | null;
  arrival_time: number | null;
  complete_time: number | null;
  urgency: string;
  status: string;
}

export interface DepartmentRow {
  id: string;
  name: string;
  type: string;
}

export interface SimulationResultRow {
  id: string;
  strategy_profile: string; // JSON string
  avg_wait_time: number;
  response_rate: number;
  completion_rate: number;
  bottleneck_score: number;
  run_count: number;
  timestamp: number;
}

// 比较结果
export interface ComparisonResult {
  runId1: string;
  runId2: string;
  avgWaitTimeDiff: number;
  responseRateDiff: number;
  completionRateDiff: number;
  bottleneckScoreDiff: number;
  improvementSuggestions: string[];
}
