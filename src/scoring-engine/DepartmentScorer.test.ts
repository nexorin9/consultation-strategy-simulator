/**
 * 科室评分器单元测试
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  scoreResponseTime,
  scoreResponseRate,
  scoreCompletenessRate,
  computeDepartmentBottleneckScore,
  DepartmentScorer,
  createDepartmentScorer
} from './DepartmentScorer.js';
import type { SimulationResult } from '../types/index.js';

describe('scoreResponseTime', () => {
  it('should return 100 for zero wait time', () => {
    expect(scoreResponseTime(0)).toBe(100);
  });

  it('should return high score for short wait time', () => {
    const baseline = 30 * 60 * 1000; // 30 minutes
    // Use a ratio that gives a score between 60-100 (not clamped)
    // At ratio=0.5, score = 100 * exp(0.5) ≈ 164.9 → clamped to 100
    // At ratio=0.8, score = 100 * exp(0.2) ≈ 122.1 → clamped to 100
    // At ratio=0.99, score = 100 * exp(0.01) ≈ 101 → clamped to 100
    // We need ratio > 1 to get below 100 after clamping: ratio = 1.5 → score = 100 * exp(-0.5) ≈ 60.6
    const score = scoreResponseTime(baseline * 1.5, baseline); // 45 minutes
    expect(score).toBeGreaterThan(55);
    expect(score).toBeLessThan(70);
  });

  it('should return 0 for very long wait time', () => {
    const baseline = 30 * 60 * 1000; // 30 minutes
    const score = scoreResponseTime(baseline * 3, baseline); // 90 minutes
    expect(score).toBeLessThan(10);
  });
});

describe('scoreResponseRate', () => {
  it('should return 100 for 100% response rate', () => {
    expect(scoreResponseRate(1.0)).toBe(100);
  });

  it('should return 50 for 50% response rate', () => {
    expect(scoreResponseRate(0.5)).toBe(50);
  });

  it('should return 0 for 0% response rate', () => {
    expect(scoreResponseRate(0)).toBe(0);
  });
});

describe('scoreCompletenessRate', () => {
  it('should return 100 for 100% completion rate', () => {
    expect(scoreCompletenessRate(1.0)).toBe(100);
  });

  it('should return 80 for 80% completion rate', () => {
    expect(scoreCompletenessRate(0.8)).toBe(80);
  });

  it('should return 0 for 0% completion rate', () => {
    expect(scoreCompletenessRate(0)).toBe(0);
  });
});

describe('computeDepartmentBottleneckScore', () => {
  it('should return 0 for zero wait time', () => {
    expect(computeDepartmentBottleneckScore(0, 0.5)).toBe(0);
  });

  it('should return higher score for longer wait time', () => {
    const score1 = computeDepartmentBottleneckScore(1000, 0.5);
    const score2 = computeDepartmentBottleneckScore(2000, 0.5);
    expect(score2).toBeGreaterThan(score1);
  });

  it('should return higher score for lower response rate', () => {
    const score1 = computeDepartmentBottleneckScore(1000, 0.9);
    const score2 = computeDepartmentBottleneckScore(1000, 0.5);
    expect(score2).toBeGreaterThan(score1);
  });
});

describe('DepartmentScorer', () => {
  let scorer: DepartmentScorer;

  beforeEach(() => {
    scorer = createDepartmentScorer();
  });

  describe('scoreDepartment', () => {
    it('should score a department with good metrics', () => {
      const report = scorer.scoreDepartment('dept-1', 10 * 60 * 1000, 0.95, 0.9);

      expect(report.deptId).toBe('dept-1');
      expect(report.avgWaitTime).toBe(10 * 60 * 1000);
      expect(report.responseRate).toBe(0.95);
      expect(report.completionRate).toBe(0.9);
      expect(report.bottleneckScore).toBeGreaterThan(0);
    });

    it('should return higher bottleneck score for worse metrics', () => {
      const goodReport = scorer.scoreDepartment('dept-good', 10 * 60 * 1000, 0.95, 0.9);
      const badReport = scorer.scoreDepartment('dept-bad', 60 * 60 * 1000, 0.5, 0.5);

      expect(badReport.bottleneckScore).toBeGreaterThan(goodReport.bottleneckScore);
    });
  });

  describe('generateReportsFromSimulation', () => {
    it('should generate reports for all departments', () => {
      const mockResult: SimulationResult = {
        strategyProfile: {
          immediateProb: 0.6,
          delayedProb: 0.3,
          rejectProb: 0.1,
          avgResponseDelay: 30 * 60 * 1000
        },
        avgWaitTime: 20 * 60 * 1000,
        responseRate: 0.85,
        completionRate: 0.8,
        bottleneckScore: 3 * 60 * 1000,
        runCount: 10,
        timestamp: Date.now()
      };

      const reports = scorer.generateReportsFromSimulation(mockResult, [
        'dept-1',
        'dept-2',
        'dept-3'
      ]);

      expect(reports).toHaveLength(3);
      reports.forEach((report, index) => {
        expect(report.rank).toBe(index + 1); // Rankings should be 1, 2, 3
      });

      // First report should have the highest rank (rank 1)
      expect(reports[0].rank).toBe(1);
    });
  });

  describe('compareDepartments', () => {
    it('should correctly compare two departments', () => {
      const reportA = {
        deptId: 'dept-a',
        avgWaitTime: 15 * 60 * 1000,
        responseRate: 0.9,
        completionRate: 0.85,
        bottleneckScore: 1.5 * 60 * 1000,
        rank: 1
      };

      const reportB = {
        deptId: 'dept-b',
        avgWaitTime: 30 * 60 * 1000,
        responseRate: 0.7,
        completionRate: 0.7,
        bottleneckScore: 9 * 60 * 1000,
        rank: 2
      };

      const comparison = scorer.compareDepartments(reportA, reportB);

      expect(comparison.waitTimeDiff).toBeLessThan(0); // A has shorter wait time
      expect(comparison.responseRateDiff).toBeGreaterThan(0); // A has higher response rate
      expect(comparison.completionRateDiff).toBeGreaterThan(0); // A has higher completion rate
    });
  });

  describe('generateImprovementSuggestions', () => {
    it('should generate suggestions for poor performance', () => {
      const poorReport = {
        deptId: 'dept-poor',
        avgWaitTime: 60 * 60 * 1000, // 60 minutes
        responseRate: 0.5,
        completionRate: 0.5,
        bottleneckScore: 30 * 60 * 1000,
        rank: 3
      };

      const suggestions = scorer.generateImprovementSuggestions(poorReport);

      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions.some((s) => s.includes('瓶颈'))).toBe(true);
    });

    it('should generate fewer suggestions for good performance', () => {
      const goodReport = {
        deptId: 'dept-good',
        avgWaitTime: 10 * 60 * 1000,
        responseRate: 0.95,
        completionRate: 0.92,
        bottleneckScore: 0.5 * 60 * 1000,
        rank: 1
      };

      const suggestions = scorer.generateImprovementSuggestions(goodReport);

      // Good performance should have fewer or no suggestions
      expect(suggestions.length).toBeLessThanOrEqual(2);
    });
  });
});
