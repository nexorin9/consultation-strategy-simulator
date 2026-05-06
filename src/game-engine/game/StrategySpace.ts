/**
 * 博弈策略空间定义
 * 定义各科室的策略空间（立即响应/延迟响应/拒绝的概率组合）
 */

import type { StrategyProfile, StrategyCombination, Department } from '../../types/index.js';

/**
 * 策略类型（已在 types/index.ts 中定义，此处引用）
 * Immediate - 立即响应
 * Delayed - 延迟响应
 * Reject - 拒绝
 */

/**
 * 策略空间配置
 */
export interface StrategySpaceConfig {
  granularity: number; // 策略网格粒度（每维采样点数）
  noiseLevel: number; // 变异噪声级别
  mutationProbability: number; // 变异概率
}

/**
 * 默认策略空间配置
 */
export const DEFAULT_STRATEGY_SPACE_CONFIG: StrategySpaceConfig = {
  granularity: 5,
  noiseLevel: 0.1,
  mutationProbability: 0.2
};

/**
 * 生成策略网格
 * 为每个科室生成组合策略空间
 * @param departments 科室列表
 * @param granularity 每维采样点数
 * @returns 策略组合数组
 */
export function generateStrategyGrid(
  departments: Department[],
  granularity: number = 5
): StrategyCombination[] {
  const combinations: StrategyCombination[] = [];

  // 为每个科室生成概率组合
  // 使用网格采样：每维从 0 到 1，步长为 1/(granularity-1)
  const step = 1 / (granularity - 1);
  const strategies: number[][] = [];

  // 生成所有概率组合
  for (let i = 0; i <= granularity - 1; i++) {
    for (let j = 0; j <= granularity - 1 - i; j++) {
      const k = granularity - 1 - i - j;
      strategies.push([
        i * step, // immediateProb
        j * step, // delayedProb
        k * step // rejectProb
      ]);
    }
  }

  // 为每个科室组合生成完整的策略组合
  // 使用递归生成笛卡尔积
  const generateCombinations = (
    deptIndex: number,
    currentStrategies: Map<string, StrategyProfile>
  ): void => {
    if (deptIndex === departments.length) {
      // 所有科室都已分配策略，计算总效用（此处为占位，后续由仿真引擎计算）
      combinations.push({
        departmentStrategies: new Map(currentStrategies),
        totalUtility: 0
      });
      return;
    }

    const dept = departments[deptIndex];
    for (const [immProb, delProb, rejProb] of strategies) {
      // 只有有效概率分布才添加（三个概率值有效且和为1）
      if (
        immProb >= 0 &&
        delProb >= 0 &&
        rejProb >= 0 &&
        Math.abs(immProb + delProb + rejProb - 1) < 0.001
      ) {
        const profile: StrategyProfile = {
          immediateProb: immProb,
          delayedProb: delProb,
          rejectProb: rejProb,
          avgResponseDelay: 30 * 60 * 1000 // 默认30分钟
        };
        currentStrategies.set(dept.id, profile);
        generateCombinations(deptIndex + 1, currentStrategies);
        currentStrategies.delete(dept.id);
      }
    }
  };

  generateCombinations(0, new Map());

  return combinations;
}

/**
 * 生成单个科室的策略选项列表
 * @param granularity 粒度
 * @returns 策略画像数组
 */
export function generateDepartmentStrategyOptions(granularity: number = 5): StrategyProfile[] {
  const options: StrategyProfile[] = [];
  const step = 1 / (granularity - 1);

  for (let i = 0; i <= granularity - 1; i++) {
    for (let j = 0; j <= granularity - 1 - i; j++) {
      const k = granularity - 1 - i - j;
      const immProb = i * step;
      const delProb = j * step;
      const rejProb = k * step;

      if (immProb >= 0 && delProb >= 0 && rejProb >= 0) {
        options.push({
          immediateProb: immProb,
          delayedProb: delProb,
          rejectProb: rejProb,
          avgResponseDelay: 30 * 60 * 1000
        });
      }
    }
  }

  return options;
}

/**
 * 对策略画像添加噪声变异
 * @param profile 原始策略画像
 * @param noiseLevel 噪声级别 [0, 1]
 * @returns 变异后的策略画像
 */
export function mutateStrategy(
  profile: StrategyProfile,
  noiseLevel: number = 0.1
): StrategyProfile {
  // 添加高斯噪声
  const addNoise = (value: number): number => {
    // Box-Muller 变换生成正态分布随机数
    const u1 = Math.random();
    const u2 = Math.random();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return value + z * noiseLevel;
  };

  let immProb = addNoise(profile.immediateProb);
  let delProb = addNoise(profile.delayedProb);
  let rejProb = addNoise(profile.rejectProb);

  // 裁剪到 [0, 1]
  immProb = Math.max(0, Math.min(1, immProb));
  delProb = Math.max(0, Math.min(1, delProb));
  rejProb = Math.max(0, Math.min(1, rejProb));

  // 归一化使三者和为1
  const sum = immProb + delProb + rejProb;
  if (sum > 0) {
    immProb /= sum;
    delProb /= sum;
    rejProb /= sum;
  } else {
    // 如果全为0，使用默认分布
    immProb = 0.6;
    delProb = 0.3;
    rejProb = 0.1;
  }

  // 响应延迟也添加噪声
  const delayNoise = 1 + (Math.random() - 0.5) * noiseLevel * 0.5;
  const avgResponseDelay = Math.max(
    5 * 60 * 1000, // 最小5分钟
    profile.avgResponseDelay * delayNoise
  );

  return {
    immediateProb: immProb,
    delayedProb: delProb,
    rejectProb: rejProb,
    avgResponseDelay
  };
}

/**
 * 计算两个策略画像之间的距离
 * @param p1 策略画像1
 * @param p2 策略画像2
 * @returns 欧几里得距离
 */
export function strategyDistance(p1: StrategyProfile, p2: StrategyProfile): number {
  const d1 = p1.immediateProb - p2.immediateProb;
  const d2 = p1.delayedProb - p2.delayedProb;
  const d3 = p1.rejectProb - p2.rejectProb;
  return Math.sqrt(d1 * d1 + d2 * d2 + d3 * d3);
}

/**
 * 验证策略画像是否有效
 * @param profile 策略画像
 * @returns 是否有效
 */
export function isValidStrategyProfile(profile: StrategyProfile): boolean {
  const { immediateProb, delayedProb, rejectProb } = profile;

  // 检查概率范围
  if (immediateProb < 0 || immediateProb > 1) return false;
  if (delayedProb < 0 || delayedProb > 1) return false;
  if (rejectProb < 0 || rejectProb > 1) return false;

  // 检查概率和（允许浮点误差）
  const sum = immediateProb + delayedProb + rejectProb;
  if (Math.abs(sum - 1) > 0.001) return false;

  // 检查响应延迟
  if (profile.avgResponseDelay < 0) return false;

  return true;
}

/**
 * 获取策略类型的文字描述
 * @param profile 策略画像
 * @returns 描述字符串
 */
export function getStrategyDescription(profile: StrategyProfile): string {
  const parts: string[] = [];

  if (profile.immediateProb > 0.6) {
    parts.push('积极响应型');
  } else if (profile.immediateProb > 0.3) {
    parts.push('平衡型');
  } else {
    parts.push('保守型');
  }

  if (profile.rejectProb > 0.2) {
    parts.push('高拒绝');
  } else if (profile.rejectProb > 0.1) {
    parts.push('适度拒绝');
  }

  if (profile.avgResponseDelay > 60 * 60 * 1000) {
    parts.push('长延迟');
  } else if (profile.avgResponseDelay > 30 * 60 * 1000) {
    parts.push('中延迟');
  } else {
    parts.push('短延迟');
  }

  return parts.join(' + ') || '未知';
}
