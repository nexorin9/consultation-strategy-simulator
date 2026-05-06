/**
 * 会诊博弈推演引擎
 * 整合状态机、DES引擎、博弈求解器，提供完整的博弈仿真接口
 */

import {
  ConsultationStatus,
  Urgency,
  type GameConfig,
  type Department,
  type StrategyProfile,
  type SimulationResult,
  type SimulationRunResult,
  type ConsultationRecord,
  type DepartmentReport
} from '../types/index.js';
import { ConsultationStateMachine } from './state-machine/ConsultationStateMachine.js';
import { ConsultationState } from './state-machine/ConsultationState.js';
import { DESEngine } from './simulation/DESEngine.js';

export interface GameEngineConfig {
  maxEvents?: number;
  maxTime?: number;
  defaultRuns?: number;
}

/**
 * 会诊博弈推演引擎
 * 整合状态机、DES引擎和策略配置，提供高级仿真接口
 */
export class ConsultationGameEngine {
  private stateMachine: ConsultationStateMachine;
  private desEngine: DESEngine;
  private config: GameConfig;
  private departmentProfiles: Map<string, StrategyProfile>;
  private runHistory: Map<string, SimulationRunResult>;

  constructor(config: GameEngineConfig = {}) {
    this.stateMachine = new ConsultationStateMachine();
    this.desEngine = new DESEngine({
      maxEvents: config.maxEvents ?? 10000,
      maxTime: config.maxTime ?? 24 * 60 * 60 * 1000 // 默认24小时
    });
    this.departmentProfiles = new Map();
    this.runHistory = new Map();
    this.config = {
      departments: [],
      baseStrategies: new Map(),
      simulationRuns: config.defaultRuns ?? 100
    };
  }

  /**
   * 初始化引擎配置
   */
  initialize(config: GameConfig): void {
    this.config = config;
    this.departmentProfiles = new Map(config.baseStrategies);
    this.desEngine.setDepartmentProfiles(this.departmentProfiles);
  }

  /**
   * 设置科室策略
   */
  setDepartmentProfiles(profiles: Map<string, StrategyProfile>): void {
    this.departmentProfiles = profiles;
    this.desEngine.setDepartmentProfiles(profiles);
  }

  /**
   * 获取科室策略
   */
  getDepartmentProfiles(): Map<string, StrategyProfile> {
    return new Map(this.departmentProfiles);
  }

  /**
   * 运行单次仿真
   */
  runSimulation(runId: string): SimulationRunResult {
    const baseTime = 0; // 使用相对时间，从0开始

    // 清空事件队列，创建新引擎实例
    this.desEngine = new DESEngine({
      maxEvents: 10000,
      maxTime: 24 * 60 * 60 * 1000
    });
    this.desEngine.setDepartmentProfiles(this.departmentProfiles);

    const records: ConsultationRecord[] = [];

    // 生成仿真事件（使用相对时间，从0开始）
    for (const dept of this.config.departments) {
      // 为每个科室生成一批会诊申请事件
      const consultationCount = Math.floor(Math.random() * 10) + 5; // 每个科室5-15个会诊
      for (let i = 0; i < consultationCount; i++) {
        const applyTimeOffset = Math.floor(Math.random() * 8 * 60 * 60 * 1000); // 8小时内随机偏移量（毫秒）
        const targetDeptId = this.getRandomTargetDepartment(dept.id);

        // 创建会诊记录
        const record = this.createConsultationRecord(
          `${runId}-${dept.id}-${i}`,
          dept.id,
          targetDeptId,
          applyTimeOffset // 使用相对时间作为applyTime
        );
        records.push(record);

        // 添加到达事件（时间戳为相对偏移量）
        const arriveEvent = this.createArriveEvent(record, baseTime);
        this.desEngine.enqueueEvent(arriveEvent);

        // 根据目标科室策略决定响应行为
        const targetProfile = this.departmentProfiles.get(targetDeptId);
        if (targetProfile) {
          const responseTimeOffset = this.calculateResponseTimeOffset(
            targetProfile,
            applyTimeOffset
          );

          // 决定是否拒绝
          if (Math.random() < targetProfile.rejectProb) {
            // 创建拒绝事件
            const rejectEvent = this.createRejectEvent(record, responseTimeOffset);
            this.desEngine.enqueueEvent(rejectEvent);
          } else {
            // 正常响应 - 添加响应事件
            const responseEvent = this.createResponseEvent(record, responseTimeOffset);
            this.desEngine.enqueueEvent(responseEvent);

            // 添加到达事件
            if (Math.random() < targetProfile.delayedProb) {
              // 延迟响应，到达时间更晚
              const arriveAtTime = responseTimeOffset + targetProfile.avgResponseDelay;
              const arriveEvent = {
                type: 'arrival' as const,
                timestamp: arriveAtTime,
                data: { ...record, arrivalTime: arriveAtTime },
                departmentId: record.targetDept
              };
              this.desEngine.enqueueEvent(arriveEvent);
            } else {
              // 立即响应
              const arriveAtTime = responseTimeOffset + Math.floor(Math.random() * 10 * 60 * 1000);
              const arriveEvent = {
                type: 'arrival' as const,
                timestamp: arriveAtTime,
                data: { ...record, arrivalTime: arriveAtTime },
                departmentId: record.targetDept
              };
              this.desEngine.enqueueEvent(arriveEvent);
            }

            // 添加完成事件
            const completeTime = responseTimeOffset + Math.floor(Math.random() * 60 * 60 * 1000);
            const completeEvent = this.createCompleteEvent(record, completeTime);
            this.desEngine.enqueueEvent(completeEvent);
          }
        }
      }
    }

    // 运行DES仿真
    const stats = this.desEngine.runUntil();

    // 从DES引擎的统计数据计算仿真结果
    let totalResponseTime = 0;
    let totalResponses = 0;
    let totalRejects = 0;

    for (const [, deptStats] of stats.departments) {
      totalResponseTime += deptStats.totalResponseTime;
      totalResponses += deptStats.responseCount;
      totalRejects += deptStats.rejectCount;
    }

    const totalConsultations = records.length;
    const avgWaitTime = totalResponses > 0 ? totalResponseTime / totalResponses : 0;
    const completionRate = totalConsultations > 0 ? totalResponses / totalConsultations : 0;
    const responseRate = totalConsultations > 0 ? totalResponses / totalConsultations : 0;

    const result: SimulationRunResult = {
      runId,
      records,
      startTime: Date.now(),
      endTime: Date.now(),
      stats: {
        totalConsultations,
        completed: totalResponses,
        rejected: totalRejects,
        timeout: 0,
        avgWaitTime
      }
    };

    this.runHistory.set(runId, result);
    return result;
  }

  /**
   * 计算响应时间（相对偏移量）
   */
  private calculateResponseTimeOffset(profile: StrategyProfile, applyTimeOffset: number): number {
    if (Math.random() < profile.immediateProb) {
      // 立即响应（短延迟）
      return applyTimeOffset + Math.floor(Math.random() * 5 * 60 * 1000); // 0-5分钟
    } else {
      // 延迟响应
      return applyTimeOffset + profile.avgResponseDelay;
    }
  }

  /**
   * 运行多次仿真并聚合结果
   */
  runMultipleRuns(n: number): SimulationResult {
    let totalAvgWaitTime = 0;
    let totalResponseRate = 0;
    let totalCompletionRate = 0;
    let totalBottleneckScore = 0;
    const results: SimulationRunResult[] = [];

    for (let i = 0; i < n; i++) {
      const runId = `run-${Date.now()}-${i}`;
      const result = this.runSimulation(runId);
      results.push(result);

      totalAvgWaitTime += result.stats.avgWaitTime;
      totalCompletionRate += result.stats.completed / result.stats.totalConsultations;
    }

    const runCount = n;
    const avgWaitTime = totalAvgWaitTime / runCount;
    const completionRate = totalCompletionRate / runCount;

    // 计算瓶颈分数（使用最后一次运行的科室统计）
    const lastStats = this.desEngine.getStats();
    let maxBottleneck = 0;
    for (const [, deptStats] of lastStats.departments) {
      const total = deptStats.responseCount + deptStats.rejectCount;
      const responseRate = total > 0 ? deptStats.responseCount / total : 0;
      const avgTime =
        deptStats.responseCount > 0 ? deptStats.totalResponseTime / deptStats.responseCount : 0;
      const bottleneck = avgTime * (1 - responseRate);
      if (bottleneck > maxBottleneck) {
        maxBottleneck = bottleneck;
      }
    }
    totalBottleneckScore = maxBottleneck;

    // 响应率估算
    totalResponseRate = totalCompletionRate; // 简化处理

    // 获取一个代表性策略画像
    const firstProfile = this.departmentProfiles.values().next().value;
    const strategyProfile: StrategyProfile = firstProfile || {
      immediateProb: 0.6,
      delayedProb: 0.3,
      rejectProb: 0.1,
      avgResponseDelay: 30 * 60 * 1000
    };

    return {
      strategyProfile,
      avgWaitTime,
      responseRate: totalResponseRate,
      completionRate,
      bottleneckScore: totalBottleneckScore,
      runCount,
      timestamp: Date.now()
    };
  }

  /**
   * 获取指定科室的收益
   */
  getPayoffForDepartment(deptId: string, result: SimulationResult): number {
    // 计算收益：响应率高且等待时间短则收益高
    const responseScore = result.responseRate * 100;
    const timeScore = result.avgWaitTime / (1000 * 60); // 转换为分钟
    return responseScore - timeScore * 0.5; // 等待时间越短越好
  }

  /**
   * 获取瓶颈科室列表
   */
  getBottleneckDepartments(result: SimulationResult): string[] {
    const stats = this.desEngine.getStats();
    const bottleneckScores: Array<{ deptId: string; score: number }> = [];

    for (const [deptId, deptStats] of stats.departments) {
      const total = deptStats.responseCount + deptStats.rejectCount;
      if (total === 0) continue;

      const responseRate = deptStats.responseCount / total;
      const avgTime =
        deptStats.responseCount > 0 ? deptStats.totalResponseTime / deptStats.responseCount : 0;
      const bottleneckScore = avgTime * (1 - responseRate);

      bottleneckScores.push({ deptId, score: bottleneckScore });
    }

    // 按瓶颈分数降序排序，取前3个
    bottleneckScores.sort((a, b) => b.score - a.score);
    return bottleneckScores.slice(0, 3).map((item) => item.deptId);
  }

  /**
   * 生成科室报告
   */
  generateDepartmentReports(result: SimulationResult): DepartmentReport[] {
    const stats = this.desEngine.getStats();
    const reports: DepartmentReport[] = [];

    for (const [deptId, deptStats] of stats.departments) {
      const total = deptStats.responseCount + deptStats.rejectCount;
      if (total === 0) continue;

      const responseRate = deptStats.responseCount / total;
      const avgTime =
        deptStats.responseCount > 0 ? deptStats.totalResponseTime / deptStats.responseCount : 0;
      const bottleneckScore = avgTime * (1 - responseRate);

      reports.push({
        deptId,
        avgWaitTime: avgTime,
        responseRate,
        completionRate: responseRate,
        bottleneckScore,
        rank: 0 // 待排序后填充
      });
    }

    // 按瓶颈分数降序排序并分配排名
    reports.sort((a, b) => b.bottleneckScore - a.bottleneckScore);
    for (let i = 0; i < reports.length; i++) {
      reports[i].rank = i + 1;
    }

    return reports;
  }

  /**
   * 获取仿真统计数据
   */
  getStats() {
    return this.desEngine.getStats();
  }

  // ========== 私有辅助方法 ==========

  /**
   * 创建会诊记录
   */
  private createConsultationRecord(
    id: string,
    applyDept: string,
    targetDept: string,
    applyTime: number
  ): ConsultationRecord {
    return {
      id,
      applyDept,
      targetDept,
      applyTime,
      responseTime: null,
      arrivalTime: null,
      completeTime: null,
      urgency: Urgency.Routine,
      status: ConsultationStatus.Pending
    };
  }

  /**
   * 创建到达事件
   */
  private createArriveEvent(record: ConsultationRecord, baseTime: number) {
    return {
      type: 'consultation_arrive' as const,
      timestamp: record.applyTime,
      data: record,
      departmentId: record.targetDept
    };
  }

  /**
   * 创建响应事件
   */
  private createResponseEvent(record: ConsultationRecord, responseTime: number) {
    return {
      type: 'response' as const,
      timestamp: responseTime,
      data: { ...record, applyTime: record.applyTime },
      departmentId: record.targetDept
    };
  }

  /**
   * 创建拒绝事件
   */
  private createRejectEvent(record: ConsultationRecord, rejectTime: number) {
    return {
      type: 'reject' as const,
      timestamp: rejectTime,
      data: record,
      departmentId: record.targetDept
    };
  }

  /**
   * 创建完成事件
   */
  private createCompleteEvent(record: ConsultationRecord, completeTime: number) {
    return {
      type: 'complete' as const,
      timestamp: completeTime,
      data: record,
      departmentId: record.targetDept
    };
  }

  /**
   * 获取随机目标科室
   */
  private getRandomTargetDepartment(excludeDeptId: string): string {
    const otherDepts = this.config.departments.filter((d: Department) => d.id !== excludeDeptId);
    if (otherDepts.length === 0) {
      return excludeDeptId;
    }
    const randomIndex = Math.floor(Math.random() * otherDepts.length);
    return otherDepts[randomIndex].id;
  }
}

/**
 * 便捷函数：创建并初始化游戏引擎
 */
export function createGameEngine(
  config: GameConfig,
  engineConfig?: GameEngineConfig
): ConsultationGameEngine {
  const engine = new ConsultationGameEngine(engineConfig);
  engine.initialize(config);
  return engine;
}
