/**
 * DESEngine 单元测试
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { DESEngine } from './DESEngine.js';
import { EventQueue } from './EventQueue.js';
import { SimulationClock } from './SimulationClock.js';
import type { StrategyProfile } from '../../types/index.js';

describe('EventQueue', () => {
  it('should enqueue and dequeue events in timestamp order', () => {
    const queue = new EventQueue();

    queue.enqueue({ type: 'consultation_arrive', timestamp: 100, data: {} });
    queue.enqueue({ type: 'dispatch', timestamp: 50, data: {} });
    queue.enqueue({ type: 'response', timestamp: 200, data: {} });

    expect(queue.dequeue()?.timestamp).toBe(50);
    expect(queue.dequeue()?.timestamp).toBe(100);
    expect(queue.dequeue()?.timestamp).toBe(200);
    expect(queue.isEmpty()).toBe(true);
  });

  it('should peek without removing', () => {
    const queue = new EventQueue();
    queue.enqueue({ type: 'dispatch', timestamp: 100, data: {} });

    expect(queue.peek()?.timestamp).toBe(100);
    expect(queue.size()).toBe(1);
  });
});

describe('SimulationClock', () => {
  it('should track current time', () => {
    const clock = new SimulationClock();
    expect(clock.getCurrentTime()).toBe(0);

    clock.advanceTo(100);
    expect(clock.getCurrentTime()).toBe(100);

    clock.advanceBy(50);
    expect(clock.getCurrentTime()).toBe(150);
  });

  it('should reject backwards advancement', () => {
    const clock = new SimulationClock();
    clock.advanceTo(100);

    expect(() => clock.advanceTo(50)).toThrow();
  });

  it('should reset', () => {
    const clock = new SimulationClock();
    clock.advanceTo(100);
    clock.reset();
    expect(clock.getCurrentTime()).toBe(0);
  });
});

describe('DESEngine', () => {
  let engine: DESEngine;

  beforeEach(() => {
    engine = new DESEngine({ maxEvents: 1000, maxTime: 10000 });
  });

  it('should enqueue and retrieve events', () => {
    engine.enqueueEvent({
      type: 'consultation_arrive',
      timestamp: 100,
      data: {},
      departmentId: 'dept1'
    });
    engine.enqueueEvent({ type: 'dispatch', timestamp: 50, data: {}, departmentId: 'dept1' });

    const stats = engine.runUntil();
    expect(stats.totalEvents).toBe(2);
    expect(engine.getCurrentTime()).toBe(100);
  });

  it('should respect maxEvents limit', () => {
    for (let i = 0; i < 10; i++) {
      engine.enqueueEvent({ type: 'consultation_arrive', timestamp: i * 10, data: {} });
    }

    const stats = engine.runUntil(5);
    expect(stats.totalEvents).toBe(5);
  });

  it('should respect maxTime limit', () => {
    engine.enqueueEvent({ type: 'consultation_arrive', timestamp: 100, data: {} });
    engine.enqueueEvent({ type: 'dispatch', timestamp: 200, data: {} });

    const stats = engine.runUntil(null, 150);
    expect(stats.totalEvents).toBe(1);
    expect(stats.currentTime).toBe(100);
  });

  it('should track department statistics', () => {
    const profiles = new Map<string, StrategyProfile>();
    profiles.set('dept1', {
      immediateProb: 0.8,
      delayedProb: 0.15,
      rejectProb: 0.05,
      avgResponseDelay: 300
    });
    engine.setDepartmentProfiles(profiles);

    engine.enqueueEvent({
      type: 'response',
      timestamp: 100,
      data: { applyTime: 50 },
      departmentId: 'dept1'
    });
    engine.enqueueEvent({ type: 'reject', timestamp: 200, data: {}, departmentId: 'dept1' });

    engine.runUntil();

    const payoff = engine.calculatePayoff('dept1');
    expect(payoff.responseRate).toBe(0.5);
    expect(payoff.avgWaitTime).toBe(50);
  });

  it('should return zero payoff for unknown department', () => {
    const payoff = engine.calculatePayoff('unknown');
    expect(payoff.avgWaitTime).toBe(0);
    expect(payoff.responseRate).toBe(0);
  });
});
