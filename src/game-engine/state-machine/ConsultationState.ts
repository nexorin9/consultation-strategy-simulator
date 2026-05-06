/**
 * 会诊状态枚举
 * 定义会诊申请的生命周期状态
 */

export enum ConsultationState {
  Pending = 'pending', // 待派单 - 申请已提交，等待分配
  Dispatched = 'dispatched', // 已派单 - 已分配到目标科室，等待响应
  Responding = 'responding', // 响应中 - 目标科室已收到派单，正在处理
  Arrived = 'arrived', // 已到达 - 会诊医生已前往申请科室
  Completed = 'completed', // 已完成 - 会诊已完成
  Rejected = 'rejected', // 已拒绝 - 目标科室拒绝会诊
  Timeout = 'timeout' // 超时 - 响应或到达超时
}

/**
 * 会诊事件枚举
 * 定义状态转换触发事件
 */
export enum ConsultationEvent {
  Dispatch = 'dispatch', // 派单
  Respond = 'respond', // 响应
  Arrival = 'arrival', // 到达
  Complete = 'complete', // 完成
  Reject = 'reject', // 拒绝
  Timeout = 'timeout' // 超时
}

/**
 * 状态转换规则映射
 * key: 当前状态
 * value: 事件到新状态的映射
 */
export const STATE_TRANSITIONS: Record<
  ConsultationState,
  Partial<Record<ConsultationEvent, ConsultationState>>
> = {
  [ConsultationState.Pending]: {
    [ConsultationEvent.Dispatch]: ConsultationState.Dispatched,
    [ConsultationEvent.Timeout]: ConsultationState.Timeout,
    [ConsultationEvent.Reject]: ConsultationState.Rejected
  },
  [ConsultationState.Dispatched]: {
    [ConsultationEvent.Respond]: ConsultationState.Responding,
    [ConsultationEvent.Timeout]: ConsultationState.Timeout,
    [ConsultationEvent.Reject]: ConsultationState.Rejected
  },
  [ConsultationState.Responding]: {
    [ConsultationEvent.Arrival]: ConsultationState.Arrived,
    [ConsultationEvent.Timeout]: ConsultationState.Timeout,
    [ConsultationEvent.Reject]: ConsultationState.Rejected
  },
  [ConsultationState.Arrived]: {
    [ConsultationEvent.Complete]: ConsultationState.Completed,
    [ConsultationEvent.Timeout]: ConsultationState.Timeout
  },
  [ConsultationState.Completed]: {}, // 终态，无转换
  [ConsultationState.Rejected]: {}, // 终态，无转换
  [ConsultationState.Timeout]: {} // 终态，无转换
};

/**
 * 获取某个状态的所有有效目标状态
 */
export function getValidTransitions(state: ConsultationState): ConsultationState[] {
  const transitions = STATE_TRANSITIONS[state];
  return Object.values(transitions).filter((s): s is ConsultationState => s !== undefined);
}

/**
 * 检查状态是否为终态
 */
export function isFinalState(state: ConsultationState): boolean {
  return [
    ConsultationState.Completed,
    ConsultationState.Rejected,
    ConsultationState.Timeout
  ].includes(state);
}
