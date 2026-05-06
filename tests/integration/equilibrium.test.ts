/**
 * 博弈均衡集成测试
 */

import { describe, it, expect } from 'vitest';
import { DESEngine } from '../../src/game-engine/simulation/DESEngine.js';
import {
  enumerateStrategies,
  evaluatePayoffs,
  findPureStrategyNashEquilibrium,
  findBestResponse,
  localSearch,
  buildPayoffMatrix
} from '../../src/game-engine/game/EquilibriumSolver.js';
import { generateDepartmentStrategyOptions } from '../../src/game-engine/game/StrategySpace.js';
import type { StrategyProfile, StrategyCombination } from '../../src/types/index.js';

describe('Equilibrium Integration Tests', () => {
  describe('Strategy enumeration', () => {
    it('should enumerate strategy combinations', () => {
      const profiles: StrategyProfile[] = [
        { immediateProb: 0.6, delayedProb: 0.3, rejectProb: 0.1, avgResponseDelay: 1800000 },
        { immediateProb: 0.7, delayedProb: 0.2, rejectProb: 0.1, avgResponseDelay: 1800000 }
      ];

      const combinations = enumerateStrategies(profiles, 3);

      expect(combinations).toBeDefined();
      expect(Array.isArray(combinations)).toBe(true);
      // With granularity=3, we have limited combinations per department
      expect(combinations.length).toBeGreaterThan(0);
    });

    it('should generate valid strategy profiles', () => {
      const options = generateDepartmentStrategyOptions(5);

      expect(options.length).toBeGreaterThan(0);

      // 验证每个策略的概率和为1
      for (const profile of options) {
        const sum = profile.immediateProb + profile.delayedProb + profile.rejectProb;
        expect(sum).toBeCloseTo(1, 2);
      }
    });
  });

  describe('Payoff evaluation', () => {
    it('should evaluate payoffs for a strategy combination', () => {
      const engine = new DESEngine();

      // 添加测试事件
      engine.enqueueEvent({
        type: 'response',
        timestamp: 3000,
        data: { applyTime: 1000 },
        departmentId: 'dept_0'
      });
      engine.enqueueEvent({
        type: 'reject',
        timestamp: 2000,
        data: {},
        departmentId: 'dept_0'
      });

      const profiles = new Map<string, StrategyProfile>();
      profiles.set('dept_0', {
        immediateProb: 0.6,
        delayedProb: 0.3,
        rejectProb: 0.1,
        avgResponseDelay: 1800000
      });

      const combination: StrategyCombination = {
        departmentStrategies: profiles,
        totalUtility: 0
      };

      const payoffs = evaluatePayoffs(combination, engine);

      expect(payoffs).toBeDefined();
      expect(payoffs.deptId).toBe('dept_0');
      expect(payoffs.responseRate).toBe(0.5);
    });

    it('should handle empty engine', () => {
      const engine = new DESEngine();

      const profiles = new Map<string, StrategyProfile>();
      profiles.set('dept_0', {
        immediateProb: 0.5,
        delayedProb: 0.4,
        rejectProb: 0.1,
        avgResponseDelay: 1800000
      });

      const combination: StrategyCombination = {
        departmentStrategies: profiles,
        totalUtility: 0
      };

      const payoffs = evaluatePayoffs(combination, engine);

      // empty engine returns first department or unknown
      expect(payoffs.deptId).toBeDefined();
      expect(payoffs.responseRate).toBe(0);
    });
  });

  describe('Nash equilibrium finding', () => {
    it('should find pure strategy Nash equilibrium', () => {
      const engine = new DESEngine({ maxEvents: 100, maxTime: 10000 });

      // 设置科室策略
      const profiles = new Map<string, StrategyProfile>();
      profiles.set('dept_0', {
        immediateProb: 0.6,
        delayedProb: 0.3,
        rejectProb: 0.1,
        avgResponseDelay: 1800000
      });
      profiles.set('dept_1', {
        immediateProb: 0.7,
        delayedProb: 0.2,
        rejectProb: 0.1,
        avgResponseDelay: 1800000
      });

      engine.setDepartmentProfiles(profiles);

      // 添加事件
      engine.enqueueEvent({
        type: 'response',
        timestamp: 2000,
        data: { applyTime: 1000 },
        departmentId: 'dept_0'
      });
      engine.enqueueEvent({
        type: 'response',
        timestamp: 3000,
        data: { applyTime: 1500 },
        departmentId: 'dept_1'
      });

      // 生成策略组合
      const strategyOptions = generateDepartmentStrategyOptions(3);
      const combinations: StrategyCombination[] = [];

      for (const p0 of strategyOptions.slice(0, 3)) {
        for (const p1 of strategyOptions.slice(0, 3)) {
          const combo = new Map<string, StrategyProfile>();
          combo.set('dept_0', p0);
          combo.set('dept_1', p1);
          combinations.push({ departmentStrategies: combo, totalUtility: 0 });
        }
      }

      // 构建收益矩阵
      const payoffMatrix = buildPayoffMatrix(combinations, engine);

      // 寻找均衡
      const equilibrium = findPureStrategyNashEquilibrium(combinations, payoffMatrix);

      expect(equilibrium).toBeDefined();
      expect(equilibrium.strategies).toBeDefined();
    });

    it('should handle when no equilibrium found', () => {
      const profiles = new Map<string, StrategyProfile>();
      profiles.set('dept_0', {
        immediateProb: 0.5,
        delayedProb: 0.4,
        rejectProb: 0.1,
        avgResponseDelay: 1800000
      });

      const combinations: StrategyCombination[] = [
        { departmentStrategies: profiles, totalUtility: 0 }
      ];

      const payoffMatrix: ReturnType<typeof buildPayoffMatrix> = {
        payoffs: new Map([['dept_0', [[0]]]]),
        departmentIds: ['dept_0'],
        strategyOptions: [generateDepartmentStrategyOptions(3)]
      };

      const equilibrium = findPureStrategyNashEquilibrium(combinations, payoffMatrix);

      // 应该返回有效结果
      expect(equilibrium).toBeDefined();
      expect(equilibrium.strategies).toBeDefined();
    });
  });

  describe('Best response finding', () => {
    it('should find best response for a department', () => {
      const engine = new DESEngine({ maxEvents: 100, maxTime: 10000 });

      // 添加事件
      engine.enqueueEvent({
        type: 'response',
        timestamp: 3000,
        data: { applyTime: 1000 },
        departmentId: 'dept_0'
      });
      engine.enqueueEvent({
        type: 'reject',
        timestamp: 2000,
        data: {},
        departmentId: 'dept_0'
      });

      const othersProfiles: StrategyProfile[] = [
        { immediateProb: 0.6, delayedProb: 0.3, rejectProb: 0.1, avgResponseDelay: 1800000 }
      ];

      const bestResponse = findBestResponse('dept_0', othersProfiles, engine);

      expect(bestResponse).toBeDefined();
      expect(bestResponse.immediateProb).toBeGreaterThanOrEqual(0);
      expect(bestResponse.delayedProb).toBeGreaterThanOrEqual(0);
      expect(bestResponse.rejectProb).toBeGreaterThanOrEqual(0);

      const sum = bestResponse.immediateProb + bestResponse.delayedProb + bestResponse.rejectProb;
      expect(sum).toBeCloseTo(1, 2);
    });
  });

  describe('Local search', () => {
    it('should perform local search for equilibrium', () => {
      const engine = new DESEngine({ maxEvents: 100, maxTime: 5000 });

      // 添加一些事件
      engine.enqueueEvent({
        type: 'response',
        timestamp: 2000,
        data: { applyTime: 1000 },
        departmentId: 'dept_0'
      });
      engine.enqueueEvent({
        type: 'response',
        timestamp: 3000,
        data: { applyTime: 1500 },
        departmentId: 'dept_1'
      });

      const initialCombination: StrategyCombination = {
        departmentStrategies: new Map([
          ['dept_0', { immediateProb: 0.6, delayedProb: 0.3, rejectProb: 0.1, avgResponseDelay: 1800000 }],
          ['dept_1', { immediateProb: 0.7, delayedProb: 0.2, rejectProb: 0.1, avgResponseDelay: 1800000 }]
        ]),
        totalUtility: 0
      };

      const result = localSearch(initialCombination, engine, {
        maxIterations: 10,
        convergenceThreshold: 0.001,
        hillClimbingSteps: 5,
        explorationRate: 0.1
      });

      expect(result).toBeDefined();
      expect(result.combination).toBeDefined();
      expect(typeof result.totalUtility).toBe('number');
    });

    it('should handle local search with single department', () => {
      const engine = new DESEngine();

      engine.enqueueEvent({
        type: 'response',
        timestamp: 2000,
        data: { applyTime: 1000 },
        departmentId: 'dept_0'
      });

      const initialCombination: StrategyCombination = {
        departmentStrategies: new Map([
          ['dept_0', { immediateProb: 0.5, delayedProb: 0.4, rejectProb: 0.1, avgResponseDelay: 1800000 }]
        ]),
        totalUtility: 0
      };

      const result = localSearch(initialCombination, engine);

      expect(result.combination).toBeDefined();
      expect(result.combination.departmentStrategies.has('dept_0')).toBe(true);
    });
  });
});