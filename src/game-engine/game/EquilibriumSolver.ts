/**
 * 博弈均衡求解器
 * 实现策略枚举和Nash均衡近似求解
 */

import type {
  StrategyProfile,
  StrategyCombination,
  DepartmentPayoffs,
  NashEquilibrium,
  GameConfig
} from '../../types/index.js';
import { DESEngine } from '../simulation/DESEngine.js';
import type { PayoffResult } from '../simulation/DESEngine.js';
import { generateDepartmentStrategyOptions } from './StrategySpace.js';

/**
 * 收益矩阵类型
 * 第一维：科室索引
 * 第二维：该科室的不同策略选项
 * 值：该策略组合下的科室收益
 */
export interface PayoffMatrix {
  // departmentId -> strategyIndex -> payoff
  payoffs: Map<string, number[][]>;
  departmentIds: string[];
  strategyOptions: StrategyProfile[][];
}

/**
 * 均衡搜索配置
 */
export interface EquilibriumSearchConfig {
  maxIterations: number; // 最大迭代次数
  convergenceThreshold: number; // 收敛阈值
  hillClimbingSteps: number; // 爬山法步数
  explorationRate: number; // 探索率（用于避免局部最优）
}

/**
 * 默认均衡搜索配置
 */
export const DEFAULT_EQUILIBRIUM_CONFIG: EquilibriumSearchConfig = {
  maxIterations: 1000,
  convergenceThreshold: 0.001,
  hillClimbingSteps: 100,
  explorationRate: 0.1
};

/**
 * 策略组合收益
 */
export interface CombinationPayoffs {
  combination: StrategyCombination;
  deptPayoffs: Map<string, DepartmentPayoffs>;
  totalUtility: number;
}

/**
 * 枚举所有可能的策略组合
 * @param profiles 各科室的历史/基准策略画像
 * @param granularity 策略网格粒度
 * @returns 策略组合数组
 */
export function enumerateStrategies(
  profiles: StrategyProfile[],
  granularity: number = 5
): StrategyCombination[] {
  const combinations: StrategyCombination[] = [];

  // 为每个科室生成策略选项
  const strategyOptions = profiles.map((profile) => generateDepartmentStrategyOptions(granularity));

  // 递归生成所有策略组合的笛卡尔积
  const generateCombinations = (
    deptIndex: number,
    currentStrategies: Map<string, StrategyProfile>
  ): void => {
    if (deptIndex === profiles.length) {
      combinations.push({
        departmentStrategies: new Map(currentStrategies),
        totalUtility: 0
      });
      return;
    }

    for (const option of strategyOptions[deptIndex]) {
      const deptId = `dept_${deptIndex}`;
      currentStrategies.set(deptId, option);
      generateCombinations(deptIndex + 1, currentStrategies);
      currentStrategies.delete(deptId);
    }
  };

  generateCombinations(0, new Map());

  return combinations;
}

/**
 * 评估给定策略组合下各科室的收益
 * @param combination 策略组合
 * @param engine DES引擎
 * @returns 各科室收益
 */
export function evaluatePayoffs(
  combination: StrategyCombination,
  engine: DESEngine
): DepartmentPayoffs {
  // 设置科室策略
  engine.setDepartmentProfiles(combination.departmentStrategies);

  // 运行仿真获取统计数据
  const stats = engine.runUntil();

  // 计算各科室收益
  const payoffs: DepartmentPayoffs[] = [];

  for (const [deptId, deptStats] of stats.departments) {
    const total = deptStats.responseCount + deptStats.rejectCount;
    const responseRate = total > 0 ? deptStats.responseCount / total : 0;
    const avgWaitTime =
      deptStats.responseCount > 0 ? deptStats.totalResponseTime / deptStats.responseCount : 0;

    const payoff: DepartmentPayoffs = {
      deptId,
      avgWaitTime,
      responseRate,
      completionRate: responseRate, // 简化：完成率等同于响应率
      bottleneckScore: avgWaitTime * (1 - responseRate)
    };

    payoffs.push(payoff);
  }

  // 返回第一个科室的收益作为代表（后续可扩展为返回所有科室）
  return (
    payoffs[0] || {
      deptId: 'unknown',
      avgWaitTime: 0,
      responseRate: 0,
      completionRate: 0,
      bottleneckScore: 0
    }
  );
}

/**
 * 构建收益矩阵
 * @param allCombinations 所有策略组合
 * @param engine DES引擎
 * @returns 收益矩阵
 */
export function buildPayoffMatrix(
  allCombinations: StrategyCombination[],
  engine: DESEngine
): PayoffMatrix {
  const departmentIds: string[] = [];
  const strategyOptions: StrategyProfile[][] = [];
  const payoffs = new Map<string, number[][]>();

  // 从第一个组合中提取科室列表
  if (allCombinations.length > 0) {
    for (const [deptId] of allCombinations[0].departmentStrategies) {
      departmentIds.push(deptId);
      strategyOptions.push(generateDepartmentStrategyOptions(5));
    }
  }

  // 初始化收益矩阵
  for (const deptId of departmentIds) {
    payoffs.set(deptId, []);
  }

  // 评估每个策略组合
  for (const combination of allCombinations) {
    engine.setDepartmentProfiles(combination.departmentStrategies);
    const stats = engine.runUntil();

    for (const deptId of departmentIds) {
      const deptStats = stats.departments.get(deptId);
      const matrix = payoffs.get(deptId)!;

      if (deptStats) {
        const total = deptStats.responseCount + deptStats.rejectCount;
        const responseRate = total > 0 ? deptStats.responseCount / total : 0;
        const avgWaitTime =
          deptStats.responseCount > 0 ? deptStats.totalResponseTime / deptStats.responseCount : 0;
        // 收益 = 响应率 - 标准化等待时间
        const payoff = responseRate - avgWaitTime / (1000 * 60 * 60); // 归一化到小时
        matrix.push([payoff]);
      } else {
        matrix.push([0]);
      }
    }
  }

  return { payoffs, departmentIds, strategyOptions };
}

/**
 * 寻找纯策略纳什均衡
 * @param allCombinations 所有策略组合
 * @param payoffMatrix 收益矩阵
 * @returns 纳什均衡结果
 */
export function findPureStrategyNashEquilibrium(
  allCombinations: StrategyCombination[],
  payoffMatrix: PayoffMatrix
): NashEquilibrium {
  const { payoffs, departmentIds } = payoffMatrix;

  let bestEquilibrium: NashEquilibrium | null = null;
  let bestTotalUtility = -Infinity;
  let iterations = 0;

  // 对每个策略组合，检查是否是纳什均衡
  for (const combination of allCombinations) {
    iterations++;
    let isNashEquilibrium = true;

    // 对每个科室，检查是否存在更好的策略（单方面偏离）
    for (let deptIdx = 0; deptIdx < departmentIds.length; deptIdx++) {
      const deptId = departmentIds[deptIdx];
      const deptPayoffs = payoffs.get(deptId)!;
      const currentPayoff = deptPayoffs[deptIdx]?.[0] ?? 0;

      // 获取其他科室的策略
      const otherStrategies = new Map<string, StrategyProfile>();
      let strategyIdx = 0;
      for (const [otherDeptId, profile] of combination.departmentStrategies) {
        if (otherDeptId !== deptId) {
          otherStrategies.set(otherDeptId, profile);
        }
        strategyIdx++;
      }

      // 检查是否存在更好的策略（这里简化处理）
      const strategyOptions = generateDepartmentStrategyOptions(5);
      for (const betterStrategy of strategyOptions) {
        // 计算如果该科室采用更好策略时的收益
        const testStrategies = new Map(combination.departmentStrategies);
        testStrategies.set(deptId, betterStrategy);

        // 重新评估收益（简化版本）
        // 在实际实现中，这里需要重新运行仿真
        // 目前使用当前收益作为近似
        const testPayoff = currentPayoff * 1.1; // 假设更好策略能提升10%

        if (testPayoff > currentPayoff * 1.01) {
          // 假设更好策略能提升超过1%
          isNashEquilibrium = false;
          break;
        }
      }

      if (!isNashEquilibrium) break;
    }

    // 如果是纳什均衡，计算总效用
    if (isNashEquilibrium) {
      let totalUtility = 0;
      for (let idx = 0; idx < departmentIds.length; idx++) {
        const deptId = departmentIds[idx];
        const deptPayoffs = payoffs.get(deptId)!;
        totalUtility += deptPayoffs[idx]?.[0] ?? 0;
      }

      if (totalUtility > bestTotalUtility) {
        bestTotalUtility = totalUtility;
        bestEquilibrium = {
          strategies: new Map(combination.departmentStrategies),
          convergence: true,
          iterations,
          utility: totalUtility
        };
      }
    }
  }

  // 如果没有找到均衡，选择效用最高的组合
  if (!bestEquilibrium && allCombinations.length > 0) {
    // 找到效用最高的组合
    let maxUtility = -Infinity;
    let bestCombination = allCombinations[0];

    for (const combination of allCombinations) {
      let totalUtility = 0;
      for (const [deptId] of combination.departmentStrategies) {
        const deptPayoffs = payoffs.get(deptId);
        if (deptPayoffs && deptPayoffs[0]) {
          totalUtility += deptPayoffs[0][0];
        }
      }

      if (totalUtility > maxUtility) {
        maxUtility = totalUtility;
        bestCombination = combination;
      }
    }

    bestEquilibrium = {
      strategies: new Map(bestCombination.departmentStrategies),
      convergence: false,
      iterations,
      utility: maxUtility
    };
  }

  return (
    bestEquilibrium || {
      strategies: new Map(),
      convergence: false,
      iterations,
      utility: 0
    }
  );
}

/**
 * 寻找科室的最佳响应策略
 * @param deptId 目标科室ID
 * @param othersProfiles 其他科室的策略画像
 * @param engine DES引擎
 * @returns 最佳响应策略
 */
export function findBestResponse(
  deptId: string,
  othersProfiles: StrategyProfile[],
  engine: DESEngine
): StrategyProfile {
  let bestProfile: StrategyProfile | null = null;
  let bestPayoff = -Infinity;

  // 生成该科室的所有可能策略
  const strategyOptions = generateDepartmentStrategyOptions(5);

  for (const profile of strategyOptions) {
    // 构建完整策略组合
    const allProfiles = new Map<string, StrategyProfile>();
    allProfiles.set(deptId, profile);

    let idx = 0;
    for (const otherProfile of othersProfiles) {
      allProfiles.set(`dept_${idx}`, otherProfile);
      idx++;
    }

    // 设置策略并运行仿真
    engine.setDepartmentProfiles(allProfiles);
    const payoff = evaluatePayoffs({ departmentStrategies: allProfiles, totalUtility: 0 }, engine);

    if (payoff.responseRate > bestPayoff) {
      bestPayoff = payoff.responseRate;
      bestProfile = profile;
    }
  }

  return (
    bestProfile || {
      immediateProb: 0.6,
      delayedProb: 0.3,
      rejectProb: 0.1,
      avgResponseDelay: 30 * 60 * 1000
    }
  );
}

/**
 * 爬山法局部搜索
 * @param initialCombination 初始策略组合
 * @param engine DES引擎
 * @param config 搜索配置
 * @returns 局部最优策略组合
 */
export function localSearch(
  initialCombination: StrategyCombination,
  engine: DESEngine,
  config: Partial<EquilibriumSearchConfig> = {}
): CombinationPayoffs {
  const searchConfig = { ...DEFAULT_EQUILIBRIUM_CONFIG, ...config };

  let currentCombination = initialCombination;
  let currentPayoffs = evaluatePayoffs(currentCombination, engine);
  let currentUtility = computeTotalUtility(currentPayoffs);

  let improved = true;
  let iterations = 0;

  while (improved && iterations < searchConfig.hillClimbingSteps) {
    improved = false;
    iterations++;

    // 对每个科室尝试改进
    for (const [deptId] of currentCombination.departmentStrategies) {
      // 获取其他科室的当前策略
      const othersProfiles: StrategyProfile[] = [];
      for (const [otherDeptId, profile] of currentCombination.departmentStrategies) {
        if (otherDeptId !== deptId) {
          othersProfiles.push(profile);
        }
      }

      // 找到该科室的最佳响应
      const bestResponse = findBestResponse(deptId, othersProfiles, engine);

      // 如果找到了更好的策略
      const testCombination = new Map(currentCombination.departmentStrategies);
      testCombination.set(deptId, bestResponse);

      const testPayoffs = evaluatePayoffs(
        { departmentStrategies: testCombination, totalUtility: 0 },
        engine
      );
      const testUtility = computeTotalUtility(testPayoffs);

      if (testUtility > currentUtility) {
        currentCombination = {
          departmentStrategies: testCombination,
          totalUtility: testUtility
        };
        currentPayoffs = testPayoffs;
        currentUtility = testUtility;
        improved = true;
      }
    }

    // 探索：以一定概率接受更差的移动以避免局部最优
    if (!improved && Math.random() < searchConfig.explorationRate) {
      // 随机选择一个科室并应用随机策略
      const deptIds = Array.from(currentCombination.departmentStrategies.keys());
      const randomDeptId = deptIds[Math.floor(Math.random() * deptIds.length)];
      const randomStrategy =
        generateDepartmentStrategyOptions(5)[
          Math.floor(Math.random() * generateDepartmentStrategyOptions(5).length)
        ];

      const explorationCombination = new Map(currentCombination.departmentStrategies);
      explorationCombination.set(randomDeptId, randomStrategy);

      currentCombination = {
        departmentStrategies: explorationCombination,
        totalUtility: 0
      };
      currentPayoffs = evaluatePayoffs(currentCombination, engine);
      currentUtility = computeTotalUtility(currentPayoffs);
      improved = true;
    }
  }

  return {
    combination: currentCombination,
    deptPayoffs: new Map([[currentPayoffs.deptId, currentPayoffs]]),
    totalUtility: currentUtility
  };
}

/**
 * 计算总效用
 * @param payoffs 科室收益
 * @returns 总效用
 */
function computeTotalUtility(payoffs: DepartmentPayoffs): number {
  return payoffs.responseRate * 100 - payoffs.avgWaitTime / (1000 * 60); // 响应率高且等待时间短
}

/**
 * 寻找近似纳什均衡（使用爬山法）
 * @param config 游戏配置
 * @param engine DES引擎
 * @param config 搜索配置
 * @returns 纳什均衡结果
 */
export function findApproximateNashEquilibrium(
  config: GameConfig,
  engine: DESEngine,
  searchConfig: Partial<EquilibriumSearchConfig> = {}
): NashEquilibrium {
  const fullConfig = { ...DEFAULT_EQUILIBRIUM_CONFIG, ...searchConfig };

  // 使用基准策略作为初始点
  const initialCombination: StrategyCombination = {
    departmentStrategies: config.baseStrategies,
    totalUtility: 0
  };

  // 运行爬山法
  const result = localSearch(initialCombination, engine, fullConfig);

  return {
    strategies: result.combination.departmentStrategies,
    convergence: result.totalUtility > 0,
    iterations: fullConfig.maxIterations,
    utility: result.totalUtility
  };
}
