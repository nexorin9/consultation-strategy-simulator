/**
 * 策略配置文件 Schema 验证
 */

import { z } from 'zod';
import type { StrategyProfile, ValidationResult } from '../types/index.js';

// Zod schema for StrategyProfile
export const StrategyProfileSchema = z.object({
  immediateProb: z.number().min(0).max(1, '立即响应概率必须在 [0, 1] 范围内'),
  delayedProb: z.number().min(0).max(1, '延迟响应概率必须在 [0, 1] 范围内'),
  rejectProb: z.number().min(0).max(1, '拒绝概率必须在 [0, 1] 范围内'),
  avgResponseDelay: z.number().min(0, '平均响应延迟不能为负数')
});

// 验证三个概率之和是否 <= 1（允许留有"不确定"概率空间）
export const StrategyProbabilitySchema = z
  .object({
    immediateProb: z.number().min(0).max(1),
    delayedProb: z.number().min(0).max(1),
    rejectProb: z.number().min(0).max(1)
  })
  .refine((data) => data.immediateProb + data.delayedProb + data.rejectProb <= 1 + 1e-9, {
    message: '三个概率之和不能超过 1'
  });

// 科室策略配置（单个科室）
export const DepartmentStrategySchema = z.object({
  deptId: z.string().min(1, '科室ID不能为空'),
  deptName: z.string().optional(),
  strategy: StrategyProfileSchema
});

// 完整策略配置文件
export const StrategyConfigSchema = z.object({
  version: z.string().default('1.0'),
  description: z.string().optional(),
  departments: z.record(z.string(), DepartmentStrategySchema),
  defaultStrategy: StrategyProfileSchema.optional()
});

export type StrategyConfig = z.infer<typeof StrategyConfigSchema>;

/**
 * 解析并验证 StrategyProfile
 */
export function parseStrategyProfile(json: unknown): StrategyProfile {
  const result = StrategyProfileSchema.safeParse(json);
  if (!result.success) {
    const errorMessages = result.error.issues.map((e: { message: string }) => e.message).join(', ');
    throw new Error(`策略配置解析失败: ${errorMessages}`);
  }
  return result.data;
}

/**
 * 验证 StrategyProfile
 */
export function validateStrategyProfile(profile: StrategyProfile): ValidationResult {
  const errors: string[] = [];

  if (profile.immediateProb < 0 || profile.immediateProb > 1) {
    errors.push(`立即响应概率 ${profile.immediateProb} 超出 [0, 1] 范围`);
  }
  if (profile.delayedProb < 0 || profile.delayedProb > 1) {
    errors.push(`延迟响应概率 ${profile.delayedProb} 超出 [0, 1] 范围`);
  }
  if (profile.rejectProb < 0 || profile.rejectProb > 1) {
    errors.push(`拒绝概率 ${profile.rejectProb} 超出 [0, 1] 范围`);
  }
  if (profile.avgResponseDelay < 0) {
    errors.push(`平均响应延迟 ${profile.avgResponseDelay} 不能为负数`);
  }

  const totalProb = profile.immediateProb + profile.delayedProb + profile.rejectProb;
  if (totalProb > 1 + 1e-9) {
    errors.push(`三个概率之和 ${totalProb} 超过 1`);
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * 从文件加载策略配置
 */
export async function loadProfileFromFile(filePath: string): Promise<StrategyProfile> {
  const fs = await import('fs');
  const path = await import('path');

  const fullPath = path.resolve(filePath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`策略配置文件不存在: ${fullPath}`);
  }

  const content = fs.readFileSync(fullPath, 'utf-8');
  const json = JSON.parse(content);

  // 如果是完整配置（含 departments），提取第一个科室的策略
  if ('departments' in json && typeof json.departments === 'object') {
    const deptKeys = Object.keys(json.departments);
    if (deptKeys.length === 0) {
      throw new Error('策略配置文件中没有科室策略');
    }
    const firstDept = json.departments[deptKeys[0]];
    return parseStrategyProfile(firstDept.strategy || firstDept);
  }

  // 如果是直接的策略配置
  return parseStrategyProfile(json);
}

/**
 * 将 StrategyProfile 转换为 CLI 参数格式
 */
export function profileToCliArgs(profile: StrategyProfile): string[] {
  const args: string[] = [];
  args.push(`--immediate-prob=${profile.immediateProb}`);
  args.push(`--delayed-prob=${profile.delayedProb}`);
  args.push(`--reject-prob=${profile.rejectProb}`);
  args.push(`--avg-delay=${profile.avgResponseDelay}`);
  return args;
}

/**
 * 从 CLI 参数创建 StrategyProfile
 */
export function createProfileFromCliArgs(args: {
  immediateProb?: number;
  delayedProb?: number;
  rejectProb?: number;
  avgResponseDelay?: number;
}): StrategyProfile {
  return {
    immediateProb: args.immediateProb ?? 0.5,
    delayedProb: args.delayedProb ?? 0.3,
    rejectProb: args.rejectProb ?? 0.2,
    avgResponseDelay: args.avgResponseDelay ?? 3600000 // 默认 1 小时
  };
}

/**
 * 生成默认策略配置文件内容
 */
export function generateDefaultProfileTemplate(): string {
  const defaultProfile: StrategyProfile = {
    immediateProb: 0.5,
    delayedProb: 0.3,
    rejectProb: 0.2,
    avgResponseDelay: 3600000 // 1小时
  };

  const config: StrategyConfig = {
    version: '1.0',
    description: '会诊策略博弈推演器 - 默认策略配置',
    departments: {
      DEPT001: {
        deptId: 'DEPT001',
        deptName: '内科',
        strategy: defaultProfile
      },
      DEPT002: {
        deptId: 'DEPT002',
        deptName: '外科',
        strategy: defaultProfile
      }
    },
    defaultStrategy: defaultProfile
  };

  return JSON.stringify(config, null, 2);
}
