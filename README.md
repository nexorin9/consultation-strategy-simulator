# 会诊时效博弈推演器

将多科室会诊流程建模为多玩家博弈游戏，用离散事件仿真推演不同响应策略下的等待时间分布，输出科室级策略评分。

## 背景

在医院实际运营中，会诊流程涉及多个科室之间的协作与博弈：
- 申请科室希望快速得到响应
- 被邀科室需要权衡自身工作负载与紧急程度
- 整体效率取决于各方的策略选择

本工具通过博弈论建模与离散事件仿真，帮助医务科/质控办分析各科室的策略行为，识别瓶颈科室，优化整体会诊效率。

## 核心概念

### 博弈模型
- **参与者**：各临床科室
- **策略空间**：立即响应、延迟响应、拒绝
- **收益函数**：基于等待时间、响应率、完成率计算

### 离散事件仿真（DES）
- 事件类型：申请、派单、响应、到达、完成、拒绝
- 时间推进：优先级队列驱动
- 可配置的仿真次数用于统计显著性

### Nash 均衡求解
- 策略枚举 + 爬山法局部搜索
- 输出各科室在均衡状态下的最优策略建议

## 技术栈

- **运行时**：Node.js 20+
- **语言**：TypeScript (strict mode)
- **数据库**：SQLite (better-sqlite3)
- **构建**：tsc + tsx

## 安装

```bash
npm install
```

## 快速开始

### 1. 生成示例数据

```bash
npm run cli -- generate-sample
```

### 2. 加载会诊历史数据

```bash
npm run cli -- load-data --source data/sample-consultations.json --format json
```

### 3. 分析科室行为

```bash
npm run cli -- analyze-dept --dept all
```

### 4. 运行仿真

```bash
npm run cli -- simulate --runs 100
```

### 5. 查找博弈均衡

```bash
npm run cli -- find-equilibrium --granularity 5
```

### 6. 生成综合报告

```bash
npm run cli -- report --format table
```

## CLI 命令

| 命令 | 说明 |
|------|------|
| `load-data` | 加载会诊历史数据 |
| `analyze-dept` | 分析科室响应行为 |
| `simulate` | 运行离散事件仿真 |
| `find-equilibrium` | 求解博弈均衡 |
| `report` | 生成综合分析报告 |
| `compare` | 对比两次仿真结果 |

使用 `npm run cli -- <command> --help` 查看详细用法。

## 命令详细说明

### load-data
加载 CSV 或 JSON 格式的会诊历史数据到数据库。
```bash
npm run cli -- load-data --source data/sample-consultations.json --replace
```
- `--source`: 数据文件路径
- `--format`: 数据格式 (csv/json)，默认自动检测
- `--replace`: 清空旧数据后重新加载
- `--dept`: 仅加载指定目标科室的记录

### analyze-dept
基于历史数据，分析指定科室的响应行为特征。
```bash
npm run cli -- analyze-dept --dept D001
npm run cli -- analyze-dept --dept all --output table
```
- `--dept`: 科室ID，支持 `all` 分析所有科室
- `--output`: 输出格式 (table/json)

输出指标说明：
- **immediateProb**: 立即响应概率（响应时间 < 30分钟）
- **delayedProb**: 延迟响应概率
- **rejectProb**: 拒绝概率
- **avgResponseDelay**: 平均响应延迟

### simulate
运行离散事件仿真，使用指定或历史的科室策略。
```bash
npm run cli -- simulate --runs 100
npm run cli -- simulate --profile data/default-profiles.json --runs 50
```
- `--profile`: 策略配置文件路径
- `--runs`: 仿真次数，默认100
- `--dept`: 针对特定科室仿真

### find-equilibrium
运行博弈均衡求解，输出各科室最优策略建议。
```bash
npm run cli -- find-equilibrium --granularity 5
```
- `--granularity`: 策略网格粒度（数值越大搜索越精细但越慢）
- `--max-iter`: 最大迭代次数

### report
生成综合分析报告，包含瓶颈识别和改进建议。
```bash
npm run cli -- report --format table
npm run cli -- report --format json --output report.json
```

### compare
对比两次仿真结果，可视化策略变化的影响。
```bash
npm run cli -- compare --run1 <id> --run2 <id>
```

## 如何解读仿真结果

### 瓶颈科室识别
瓶颈分数 = 平均等待时间 × (1 - 响应率)
- 分数越高表示该科室问题越严重
- 建议优先优化瓶颈分数最高的科室

### 策略评分维度
- **响应时间评分 (0-100)**：等待时间越短分数越高
- **响应率评分 (0-100)**：响应率越高分数越高
- **完成率评分 (0-100)**：完成率越高分数越高
- **综合评分**：加权平均 (等待时间40% + 响应率30% + 完成率30%)

### 纳什均衡解读
- 均衡状态下，无科室能通过单方面改变策略获益
- 实际建议：以均衡策略为基准，观察实际与均衡的偏差
- 偏差越大，说明该科室越有机会通过策略调整提升表现

## 示例输出

```
=== 科室响应行为分析 ===

科室 D001（内科）：
  立即响应概率：65.2%
  延迟响应概率：28.3%
  拒绝概率：6.5%
  平均响应延迟：23分钟

排名 | 科室 | 瓶颈分数 | 响应率 | 平均等待时间
-----|------|---------|-------|-------------
  1  | D003 |  892ms  | 72.3% |    45分钟
  2  | D002 |  654ms  | 81.5% |    32分钟
  3  | D001 |  321ms  | 89.2% |    18分钟
```

## 项目结构

```
consultation-strategy-simulator/
├── src/
│   ├── cli/              # 命令行接口
│   ├── game-engine/      # 博弈仿真引擎
│   │   ├── simulation/   # 离散事件仿真
│   │   ├── game/         # 博弈求解
│   │   └── state-machine/ # 状态机
│   ├── scoring-engine/   # 评分引擎
│   ├── data-adapter/     # 数据适配器
│   ├── config/           # 配置与验证
│   └── db/               # 数据库
├── data/                 # 示例数据
├── tests/                # 测试
└── dist/                 # 构建输出
```

## 输出指标

- **平均等待时间**：从申请到完成的总时间
- **响应率**：及时响应的会诊比例
- **完成率**：成功完成的会诊比例
- **瓶颈分数**：识别系统中的瓶颈科室

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |