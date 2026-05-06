/**
 * 会诊状态机单元测试
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  ConsultationState,
  ConsultationEvent,
  STATE_TRANSITIONS,
  isFinalState,
  getValidTransitions
} from './ConsultationState.js';
import { ConsultationStateMachine } from './ConsultationStateMachine.js';
import type { ConsultationRecord } from '../../types/index.js';
import { Urgency, ConsultationStatus } from '../../types/index.js';

describe('ConsultationState', () => {
  it('should have all required states', () => {
    expect(ConsultationState.Pending).toBe('pending');
    expect(ConsultationState.Dispatched).toBe('dispatched');
    expect(ConsultationState.Responding).toBe('responding');
    expect(ConsultationState.Arrived).toBe('arrived');
    expect(ConsultationState.Completed).toBe('completed');
    expect(ConsultationState.Rejected).toBe('rejected');
    expect(ConsultationState.Timeout).toBe('timeout');
  });

  it('should have all required events', () => {
    expect(ConsultationEvent.Dispatch).toBe('dispatch');
    expect(ConsultationEvent.Respond).toBe('respond');
    expect(ConsultationEvent.Arrival).toBe('arrival');
    expect(ConsultationEvent.Complete).toBe('complete');
    expect(ConsultationEvent.Reject).toBe('reject');
    expect(ConsultationEvent.Timeout).toBe('timeout');
  });
});

describe('STATE_TRANSITIONS', () => {
  it('should define transitions from Pending state', () => {
    expect(STATE_TRANSITIONS[ConsultationState.Pending][ConsultationEvent.Dispatch]).toBe(
      ConsultationState.Dispatched
    );
    expect(STATE_TRANSITIONS[ConsultationState.Pending][ConsultationEvent.Timeout]).toBe(
      ConsultationState.Timeout
    );
    expect(STATE_TRANSITIONS[ConsultationState.Pending][ConsultationEvent.Reject]).toBe(
      ConsultationState.Rejected
    );
  });

  it('should define transitions from Dispatched state', () => {
    expect(STATE_TRANSITIONS[ConsultationState.Dispatched][ConsultationEvent.Respond]).toBe(
      ConsultationState.Responding
    );
    expect(STATE_TRANSITIONS[ConsultationState.Dispatched][ConsultationEvent.Timeout]).toBe(
      ConsultationState.Timeout
    );
  });

  it('should define transitions from Responding state', () => {
    expect(STATE_TRANSITIONS[ConsultationState.Responding][ConsultationEvent.Arrival]).toBe(
      ConsultationState.Arrived
    );
    expect(STATE_TRANSITIONS[ConsultationState.Responding][ConsultationEvent.Timeout]).toBe(
      ConsultationState.Timeout
    );
  });

  it('should define transitions from Arrived state', () => {
    expect(STATE_TRANSITIONS[ConsultationState.Arrived][ConsultationEvent.Complete]).toBe(
      ConsultationState.Completed
    );
    expect(STATE_TRANSITIONS[ConsultationState.Arrived][ConsultationEvent.Timeout]).toBe(
      ConsultationState.Timeout
    );
  });

  it('should have no transitions from final states', () => {
    expect(Object.keys(STATE_TRANSITIONS[ConsultationState.Completed]).length).toBe(0);
    expect(Object.keys(STATE_TRANSITIONS[ConsultationState.Rejected]).length).toBe(0);
    expect(Object.keys(STATE_TRANSITIONS[ConsultationState.Timeout]).length).toBe(0);
  });
});

describe('isFinalState', () => {
  it('should identify Completed as final state', () => {
    expect(isFinalState(ConsultationState.Completed)).toBe(true);
  });

  it('should identify Rejected as final state', () => {
    expect(isFinalState(ConsultationState.Rejected)).toBe(true);
  });

  it('should identify Timeout as final state', () => {
    expect(isFinalState(ConsultationState.Timeout)).toBe(true);
  });

  it('should identify non-final states correctly', () => {
    expect(isFinalState(ConsultationState.Pending)).toBe(false);
    expect(isFinalState(ConsultationState.Dispatched)).toBe(false);
    expect(isFinalState(ConsultationState.Responding)).toBe(false);
    expect(isFinalState(ConsultationState.Arrived)).toBe(false);
  });
});

describe('getValidTransitions', () => {
  it('should return valid transitions for Pending state', () => {
    const transitions = getValidTransitions(ConsultationState.Pending);
    expect(transitions).toContain(ConsultationState.Dispatched);
    expect(transitions).toContain(ConsultationState.Timeout);
    expect(transitions).toContain(ConsultationState.Rejected);
  });

  it('should return empty array for final states', () => {
    expect(getValidTransitions(ConsultationState.Completed)).toEqual([]);
    expect(getValidTransitions(ConsultationState.Rejected)).toEqual([]);
    expect(getValidTransitions(ConsultationState.Timeout)).toEqual([]);
  });
});

describe('ConsultationStateMachine', () => {
  let machine: ConsultationStateMachine;

  beforeEach(() => {
    machine = new ConsultationStateMachine();
  });

  describe('getNextState', () => {
    it('should transition from Pending to Dispatched on Dispatch event', () => {
      const nextState = machine.getNextState(ConsultationState.Pending, ConsultationEvent.Dispatch);
      expect(nextState).toBe(ConsultationState.Dispatched);
    });

    it('should transition from Dispatched to Responding on Respond event', () => {
      const nextState = machine.getNextState(
        ConsultationState.Dispatched,
        ConsultationEvent.Respond
      );
      expect(nextState).toBe(ConsultationState.Responding);
    });

    it('should transition from Responding to Arrived on Arrival event', () => {
      const nextState = machine.getNextState(
        ConsultationState.Responding,
        ConsultationEvent.Arrival
      );
      expect(nextState).toBe(ConsultationState.Arrived);
    });

    it('should transition from Arrived to Completed on Complete event', () => {
      const nextState = machine.getNextState(ConsultationState.Arrived, ConsultationEvent.Complete);
      expect(nextState).toBe(ConsultationState.Completed);
    });

    it('should throw error for invalid transition', () => {
      expect(() => {
        machine.getNextState(ConsultationState.Completed, ConsultationEvent.Dispatch);
      }).toThrow();
    });
  });

  describe('canTransition', () => {
    it('should return true for valid transitions', () => {
      expect(machine.canTransition(ConsultationState.Pending, ConsultationState.Dispatched)).toBe(
        true
      );
      expect(
        machine.canTransition(ConsultationState.Dispatched, ConsultationState.Responding)
      ).toBe(true);
    });

    it('should return false for invalid transitions', () => {
      expect(machine.canTransition(ConsultationState.Pending, ConsultationState.Completed)).toBe(
        false
      );
      expect(machine.canTransition(ConsultationState.Completed, ConsultationState.Pending)).toBe(
        false
      );
    });
  });

  describe('canHandleEvent', () => {
    it('should return true for handleable events', () => {
      expect(machine.canHandleEvent(ConsultationState.Pending, ConsultationEvent.Dispatch)).toBe(
        true
      );
      expect(machine.canHandleEvent(ConsultationState.Dispatched, ConsultationEvent.Respond)).toBe(
        true
      );
    });

    it('should return false for non-handleable events', () => {
      expect(machine.canHandleEvent(ConsultationState.Pending, ConsultationEvent.Complete)).toBe(
        false
      );
      expect(machine.canHandleEvent(ConsultationState.Completed, ConsultationEvent.Dispatch)).toBe(
        false
      );
    });
  });

  describe('transition', () => {
    const createMockRecord = (overrides: Partial<ConsultationRecord> = {}): ConsultationRecord => ({
      id: 'test-001',
      applyDept: 'dept-a',
      targetDept: 'dept-b',
      applyTime: Date.now() - 3600000, // 1 hour ago
      responseTime: null,
      arrivalTime: null,
      completeTime: null,
      urgency: Urgency.Routine,
      status: ConsultationStatus.Pending,
      ...overrides
    });

    it('should return success for valid transition', () => {
      const record = createMockRecord();
      const result = machine.transition(record, ConsultationEvent.Dispatch);
      expect(result.success).toBe(true);
      expect(result.newState).toBe(ConsultationState.Dispatched);
    });

    it('should return failure for final state', () => {
      const record = createMockRecord({ status: ConsultationStatus.Completed });
      const result = machine.transition(record, ConsultationEvent.Dispatch);
      expect(result.success).toBe(false);
      expect(result.error).toContain('终态');
    });

    it('should return failure for invalid event', () => {
      const record = createMockRecord();
      const result = machine.transition(record, ConsultationEvent.Complete);
      expect(result.success).toBe(false);
    });
  });

  describe('getStateDescription', () => {
    it('should return descriptions for all states', () => {
      expect(machine.getStateDescription(ConsultationState.Pending)).toContain('待派单');
      expect(machine.getStateDescription(ConsultationState.Completed)).toContain('已完成');
      expect(machine.getStateDescription(ConsultationState.Rejected)).toContain('拒绝');
      expect(machine.getStateDescription(ConsultationState.Timeout)).toContain('超时');
    });
  });

  describe('getElapsedTime', () => {
    const createMockRecord = (overrides: Partial<ConsultationRecord> = {}): ConsultationRecord => ({
      id: 'test-001',
      applyDept: 'dept-a',
      targetDept: 'dept-b',
      applyTime: Date.now() - 3600000,
      responseTime: null,
      arrivalTime: null,
      completeTime: null,
      urgency: Urgency.Routine,
      status: ConsultationStatus.Pending,
      ...overrides
    });

    it('should calculate elapsed time for Pending state', () => {
      const record = createMockRecord();
      const elapsed = machine.getElapsedTime(record, ConsultationState.Pending);
      expect(elapsed).toBeGreaterThanOrEqual(0);
      expect(elapsed).toBeLessThanOrEqual(3600000); // Within last hour
    });

    it('should throw error when state does not match record status', () => {
      const record = createMockRecord({ status: ConsultationStatus.Completed });
      expect(() => {
        machine.getElapsedTime(record, ConsultationState.Pending);
      }).toThrow();
    });
  });
});
