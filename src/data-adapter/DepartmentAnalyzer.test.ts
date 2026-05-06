/**
 * 科室历史行为分析器 - 单元测试
 */

import { describe, it, expect } from 'vitest';
import {
  analyzeDepartmentBehavior,
  computeResponseTimeDistribution,
  computeRejectRate,
  getAllDepartmentProfiles,
  compareDepartmentResponseRates
} from './DepartmentAnalyzer.js';
import type { ConsultationRecord, StrategyProfile } from '../types/index.js';
import { ConsultationStatus, Urgency } from '../types/index.js';

describe('DepartmentAnalyzer', () => {
  // 创建测试数据
  const createTestRecord = (overrides: Partial<ConsultationRecord> = {}): ConsultationRecord => ({
    id: 'TEST001',
    applyDept: 'D001',
    targetDept: 'D002',
    applyTime: 1000000000000,
    responseTime: null,
    arrivalTime: null,
    completeTime: null,
    urgency: Urgency.Routine,
    status: ConsultationStatus.Pending,
    ...overrides
  });

  describe('analyzeDepartmentBehavior', () => {
    it('should return default strategy for unknown department', () => {
      const records: ConsultationRecord[] = [];
      const profile = analyzeDepartmentBehavior(records, 'UNKNOWN');
      expect(profile.immediateProb).toBe(0);
      expect(profile.delayedProb).toBe(0);
      expect(profile.rejectProb).toBe(1);
    });

    it('should calculate correct response probabilities', () => {
      const records: ConsultationRecord[] = [
        // 立即响应 (10分钟)
        createTestRecord({
          id: 'R1',
          targetDept: 'D001',
          applyTime: 1000000000000,
          responseTime: 1000000000000 + 10 * 60 * 1000, // 10分钟
          status: ConsultationStatus.Responding
        }),
        // 延迟响应 (2小时)
        createTestRecord({
          id: 'R2',
          targetDept: 'D001',
          applyTime: 1000000000000,
          responseTime: 1000000000000 + 2 * 60 * 60 * 1000, // 2小时
          status: ConsultationStatus.Responding
        }),
        // 拒绝
        createTestRecord({
          id: 'R3',
          targetDept: 'D001',
          applyTime: 1000000000000,
          responseTime: null,
          status: ConsultationStatus.Rejected
        }),
        // 未响应
        createTestRecord({
          id: 'R4',
          targetDept: 'D001',
          applyTime: 1000000000000,
          responseTime: null,
          status: ConsultationStatus.Pending
        })
      ];

      const profile = analyzeDepartmentBehavior(records, 'D001');
      expect(profile.immediateProb).toBe(0.25); // 1/4
      expect(profile.delayedProb).toBe(0.25); // 1/4
      expect(profile.rejectProb).toBe(0.25); // 1/4
    });
  });

  describe('computeResponseTimeDistribution', () => {
    it('should return zero distribution for empty records', () => {
      const records: ConsultationRecord[] = [];
      const dist = computeResponseTimeDistribution(records, 'D001');
      expect(dist.mean).toBe(0);
      expect(dist.std).toBe(0);
    });

    it('should calculate correct percentiles', () => {
      const baseTime = 1000000000000;
      const records: ConsultationRecord[] = [
        createTestRecord({
          id: 'R1',
          targetDept: 'D001',
          applyTime: baseTime,
          responseTime: baseTime + 10 * 60 * 1000, // 10分钟
          status: ConsultationStatus.Responding
        }),
        createTestRecord({
          id: 'R2',
          targetDept: 'D001',
          applyTime: baseTime,
          responseTime: baseTime + 20 * 60 * 1000, // 20分钟
          status: ConsultationStatus.Responding
        }),
        createTestRecord({
          id: 'R3',
          targetDept: 'D001',
          applyTime: baseTime,
          responseTime: baseTime + 30 * 60 * 1000, // 30分钟
          status: ConsultationStatus.Responding
        }),
        createTestRecord({
          id: 'R4',
          targetDept: 'D001',
          applyTime: baseTime,
          responseTime: baseTime + 40 * 60 * 1000, // 40分钟
          status: ConsultationStatus.Responding
        }),
        createTestRecord({
          id: 'R5',
          targetDept: 'D001',
          applyTime: baseTime,
          responseTime: baseTime + 50 * 60 * 1000, // 50分钟
          status: ConsultationStatus.Responding
        })
      ];

      const dist = computeResponseTimeDistribution(records, 'D001');
      expect(dist.mean).toBe(30 * 60 * 1000); // 30分钟
      expect(dist.p50).toBe(30 * 60 * 1000); // 中位数
    });

    it('should exclude rejected records', () => {
      const baseTime = 1000000000000;
      const records: ConsultationRecord[] = [
        createTestRecord({
          id: 'R1',
          targetDept: 'D001',
          applyTime: baseTime,
          responseTime: baseTime + 10 * 60 * 1000,
          status: ConsultationStatus.Responding
        }),
        createTestRecord({
          id: 'R2',
          targetDept: 'D001',
          applyTime: baseTime,
          responseTime: null,
          status: ConsultationStatus.Rejected
        })
      ];

      const dist = computeResponseTimeDistribution(records, 'D001');
      expect(dist.mean).toBe(10 * 60 * 1000);
    });
  });

  describe('computeRejectRate', () => {
    it('should return 0 for empty records', () => {
      const records: ConsultationRecord[] = [];
      const rate = computeRejectRate(records, 'D001');
      expect(rate).toBe(0);
    });

    it('should calculate correct reject rate', () => {
      const records: ConsultationRecord[] = [
        createTestRecord({ id: 'R1', targetDept: 'D001', status: ConsultationStatus.Rejected }),
        createTestRecord({ id: 'R2', targetDept: 'D001', status: ConsultationStatus.Rejected }),
        createTestRecord({ id: 'R3', targetDept: 'D001', status: ConsultationStatus.Completed }),
        createTestRecord({ id: 'R4', targetDept: 'D001', status: ConsultationStatus.Completed }),
        createTestRecord({ id: 'R5', targetDept: 'D001', status: ConsultationStatus.Completed })
      ];

      const rate = computeRejectRate(records, 'D001');
      expect(rate).toBe(0.4); // 2/5
    });
  });

  describe('getAllDepartmentProfiles', () => {
    it('should return profiles for all departments', () => {
      const records: ConsultationRecord[] = [
        createTestRecord({ id: 'R1', targetDept: 'D001' }),
        createTestRecord({ id: 'R2', targetDept: 'D002' }),
        createTestRecord({ id: 'R3', targetDept: 'D001' }),
        createTestRecord({ id: 'R4', targetDept: 'D003' })
      ];

      const profiles = getAllDepartmentProfiles(records);
      expect(profiles.size).toBe(3); // D001, D002, D003
    });
  });

  describe('compareDepartmentResponseRates', () => {
    it('should compare response rates correctly', () => {
      const records: ConsultationRecord[] = [
        createTestRecord({ id: 'R1', targetDept: 'D001', status: ConsultationStatus.Completed }),
        createTestRecord({ id: 'R2', targetDept: 'D001', status: ConsultationStatus.Completed }),
        createTestRecord({ id: 'R3', targetDept: 'D001', status: ConsultationStatus.Rejected }),
        createTestRecord({ id: 'R4', targetDept: 'D002', status: ConsultationStatus.Completed })
      ];

      const rates = compareDepartmentResponseRates(records, ['D001', 'D002']);
      expect(rates.get('D001')).toBeCloseTo(0.67, 1); // ~2/3
      expect(rates.get('D002')).toBe(1); // 1/1
    });
  });
});
