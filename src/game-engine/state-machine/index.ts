/**
 * 会诊流程状态机模块
 */

export {
  ConsultationState,
  ConsultationEvent,
  STATE_TRANSITIONS,
  isFinalState,
  getValidTransitions
} from './ConsultationState.js';

export { ConsultationStateMachine } from './ConsultationStateMachine.js';
