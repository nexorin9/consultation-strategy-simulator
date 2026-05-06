/**
 * 离散事件仿真引擎（DES Engine）
 * 核心仿真调度器，管理事件队列和时间推进
 */

import type { SimulationEvent } from './Event.js';
import type { SimulationStats, StrategyProfile } from '../../types/index.js';
import { EventQueue } from './EventQueue.js';
import { SimulationClock } from './SimulationClock.js';

export interface DESEngineConfig {
  maxEvents?: number;
  maxTime?: number;
}

export interface PayoffResult {
  avgWaitTime: number;
  responseRate: number;
  completionRate: number;
  bottleneckScore: number;
}

/**
 * 离散事件仿真引擎
 */
export class DESEngine {
  private eventQueue: EventQueue;
  private clock: SimulationClock;
  private stats: SimulationStats;
  private config: Required<DESEngineConfig>;
  private departmentProfiles: Map<string, StrategyProfile>;

  constructor(config: DESEngineConfig = {}) {
    this.eventQueue = new EventQueue();
    this.clock = new SimulationClock();
    this.departmentProfiles = new Map();
    this.config = {
      maxEvents: config.maxEvents ?? 10000,
      maxTime: config.maxTime ?? Number.MAX_SAFE_INTEGER
    };
    this.stats = this.createInitialStats();
  }

  private createInitialStats(): SimulationStats {
    return {
      totalEvents: 0,
      currentTime: 0,
      departments: new Map()
    };
  }

  /**
   * 初始化科室策略
   */
  setDepartmentProfiles(profiles: Map<string, StrategyProfile>): void {
    this.departmentProfiles = profiles;
  }

  /**
   * 入队事件
   */
  enqueueEvent(event: SimulationEvent): void {
    this.eventQueue.enqueue(event);
  }

  /**
   * 获取当前仿真时间
   */
  getCurrentTime(): number {
    return this.clock.getCurrentTime();
  }

  /**
   * 运行仿真直到满足终止条件
   */
  runUntil(maxEvents?: number | null, endTime?: number | null): SimulationStats {
    const maxEventsLimit = maxEvents ?? this.config.maxEvents;
    const endTimeLimit = endTime ?? this.config.maxTime;

    this.stats.totalEvents = 0;
    this.stats.currentTime = 0;
    // 保留已初始化的科室统计，只重置计数器
    for (const [, deptStats] of this.stats.departments) {
      deptStats.responseCount = 0;
      deptStats.rejectCount = 0;
      deptStats.totalResponseTime = 0;
    }

    while (!this.eventQueue.isEmpty()) {
      // 先查看下一个事件的时间戳，避免提前推进时钟
      const nextEvent = this.eventQueue.peek();
      if (nextEvent && nextEvent.timestamp > endTimeLimit) {
        // 下一个事件超出时间范围，提前终止
        break;
      }

      const event = this.eventQueue.dequeue();
      if (!event) break;

      // 检查事件数限制
      if (this.stats.totalEvents >= maxEventsLimit) {
        break;
      }

      // 推进时钟
      this.clock.advanceTo(event.timestamp);
      this.stats.currentTime = event.timestamp;

      // 处理事件
      this.processEvent(event);
      this.stats.totalEvents++;
    }

    return this.stats;
  }

  /**
   * 处理单个事件
   */
  private processEvent(event: SimulationEvent): void {
    let deptStats = this.stats.departments.get(event.departmentId!);

    // 如果该科室还没有统计记录，初始化
    if (!deptStats) {
      deptStats = { responseCount: 0, rejectCount: 0, totalResponseTime: 0 };
      this.stats.departments.set(event.departmentId!, deptStats);
    }

    switch (event.type) {
      case 'response':
        deptStats.responseCount++;
        const applyTime = (event.data as { applyTime?: number }).applyTime ?? event.timestamp;
        const responseTime = event.timestamp - applyTime;
        deptStats.totalResponseTime += responseTime;
        break;
      case 'reject':
        deptStats.rejectCount++;
        break;
    }
  }

  /**
   * 计算科室收益
   */
  calculatePayoff(deptId: string): PayoffResult {
    const deptStats = this.stats.departments.get(deptId);
    if (!deptStats) {
      return { avgWaitTime: 0, responseRate: 0, completionRate: 0, bottleneckScore: 0 };
    }

    const total = deptStats.responseCount + deptStats.rejectCount;
    const responseRate = total > 0 ? deptStats.responseCount / total : 0;
    const avgWaitTime =
      deptStats.responseCount > 0 ? deptStats.totalResponseTime / deptStats.responseCount : 0;

    return {
      avgWaitTime,
      responseRate,
      completionRate: responseRate,
      bottleneckScore: avgWaitTime * (1 - responseRate)
    };
  }

  /**
   * 获取仿真统计
   */
  getStats(): SimulationStats {
    return this.stats;
  }

  /**
   * 获取部门统计
   */
  getDepartmentStats(deptId: string) {
    return this.stats.departments.get(deptId);
  }
}
