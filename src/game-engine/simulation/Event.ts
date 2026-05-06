/**
 * 仿真事件类型定义
 */

import type { EventType } from '../../types/index.js';

export type { EventType };

/**
 * 仿真事件
 * 用于离散事件仿真引擎的事件对象
 */
export interface SimulationEvent {
  type: EventType;
  timestamp: number;
  data: unknown;
  departmentId?: string;
}

/**
 * 创建新事件
 */
export function createEvent(
  type: EventType,
  timestamp: number,
  data: unknown = {},
  departmentId?: string
): SimulationEvent {
  return {
    type,
    timestamp,
    data,
    departmentId
  };
}
