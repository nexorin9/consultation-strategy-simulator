/**
 * 会诊流程状态机
 * 实现会诊申请的状态转换逻辑
 */

import {
  ConsultationState,
  ConsultationEvent,
  STATE_TRANSITIONS,
  isFinalState,
  getValidTransitions
} from './ConsultationState.js';
import type { ConsultationRecord } from '../../types/index.js';

export class ConsultationStateMachine {
  /**
   * 根据当前状态和事件获取下一状态
   */
  getNextState(currentState: ConsultationState, event: ConsultationEvent): ConsultationState {
    const transitions = STATE_TRANSITIONS[currentState];
    if (!transitions) {
      throw new Error(`无效状态: ${currentState}`);
    }

    const nextState = transitions[event];
    if (nextState === undefined) {
      throw new Error(`在状态 ${currentState} 下无法处理事件 ${event}`);
    }

    return nextState;
  }

  /**
   * 检查是否可以从当前状态转换到目标状态
   */
  canTransition(currentState: ConsultationState, targetState: ConsultationState): boolean {
    const validTransitions = getValidTransitions(currentState);
    return validTransitions.includes(targetState);
  }

  /**
   * 检查事件是否可以触发状态转换
   */
  canHandleEvent(currentState: ConsultationState, event: ConsultationEvent): boolean {
    const transitions = STATE_TRANSITIONS[currentState];
    return transitions?.[event] !== undefined;
  }

  /**
   * 从会诊记录获取当前状态
   */
  getCurrentState(record: ConsultationRecord): ConsultationState {
    return this.recordStatusToState(record.status);
  }

  /**
   * 将通用的 ConsultationStatus 转换为 ConsultationState
   * 用于兼容已有的数据模型
   */
  private recordStatusToState(status: string): ConsultationState {
    const statusMap: Record<string, ConsultationState> = {
      pending: ConsultationState.Pending,
      dispatched: ConsultationState.Dispatched,
      responding: ConsultationState.Responding,
      arrived: ConsultationState.Arrived,
      completed: ConsultationState.Completed,
      rejected: ConsultationState.Rejected,
      timeout: ConsultationState.Timeout
    };

    const state = statusMap[status.toLowerCase()];
    if (!state) {
      throw new Error(`未知的状态: ${status}`);
    }
    return state;
  }

  /**
   * 获取会诊记录在特定状态下已过去的时间（毫秒）
   */
  getElapsedTime(record: ConsultationRecord, state: ConsultationState): number {
    const currentTime = this.getCurrentState(record);
    if (currentTime !== state) {
      throw new Error(`会诊记录当前状态 ${currentTime} 与指定状态 ${state} 不匹配`);
    }

    // 根据当前状态确定起始时间字段
    let startTime: number | null = null;

    switch (state) {
      case ConsultationState.Pending:
        startTime = record.applyTime;
        break;
      case ConsultationState.Dispatched:
        // 派单时间暂时用 responseTime 作为近似
        startTime = record.responseTime ?? record.applyTime;
        break;
      case ConsultationState.Responding:
        startTime = record.responseTime ?? record.applyTime;
        break;
      case ConsultationState.Arrived:
        startTime = record.arrivalTime ?? record.responseTime ?? record.applyTime;
        break;
      case ConsultationState.Completed:
      case ConsultationState.Rejected:
      case ConsultationState.Timeout:
        // 终态计算总耗时
        startTime = record.applyTime;
        break;
      default:
        throw new Error(`未知状态: ${state}`);
    }

    const endTime = this.getStateEndTime(record, state);
    return endTime - startTime;
  }

  /**
   * 获取状态结束时间
   */
  private getStateEndTime(record: ConsultationRecord, state: ConsultationState): number {
    switch (state) {
      case ConsultationState.Pending:
        return record.responseTime ?? Date.now();
      case ConsultationState.Dispatched:
        return record.responseTime ?? Date.now();
      case ConsultationState.Responding:
        return record.arrivalTime ?? Date.now();
      case ConsultationState.Arrived:
        return record.completeTime ?? Date.now();
      case ConsultationState.Completed:
        return record.completeTime ?? Date.now();
      case ConsultationState.Rejected:
        return record.responseTime ?? Date.now();
      case ConsultationState.Timeout:
        return record.responseTime ?? record.applyTime + this.getTimeoutThreshold();
      default:
        throw new Error(`未知状态: ${state}`);
    }
  }

  /**
   * 获取超时阈值（默认30分钟 = 1800000ms）
   */
  private getTimeoutThreshold(): number {
    return 30 * 60 * 1000; // 30 minutes
  }

  /**
   * 执行状态转换
   * 返回新的状态和是否成功
   */
  transition(
    record: ConsultationRecord,
    event: ConsultationEvent
  ): {
    success: boolean;
    newState?: ConsultationState;
    error?: string;
  } {
    try {
      const currentState = this.getCurrentState(record);

      if (isFinalState(currentState)) {
        return {
          success: false,
          error: `当前状态 ${currentState} 为终态，无法进行任何转换`
        };
      }

      const nextState = this.getNextState(currentState, event);
      return { success: true, newState: nextState };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 获取状态的可读描述
   */
  getStateDescription(state: ConsultationState): string {
    const descriptions: Record<ConsultationState, string> = {
      [ConsultationState.Pending]: '待派单 - 会诊申请已提交，等待分配到目标科室',
      [ConsultationState.Dispatched]: '已派单 - 已分配到目标科室，等待科室响应',
      [ConsultationState.Responding]: '响应中 - 目标科室已收到派单，正在处理会诊请求',
      [ConsultationState.Arrived]: '已到达 - 会诊医生已前往申请科室',
      [ConsultationState.Completed]: '已完成 - 会诊已完成',
      [ConsultationState.Rejected]: '已拒绝 - 目标科室拒绝了会诊请求',
      [ConsultationState.Timeout]: '超时 - 会诊响应或到达超时'
    };
    return descriptions[state];
  }
}
