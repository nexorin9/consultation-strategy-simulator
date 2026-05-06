# Consultation Strategy Simulator

Models multi-department consultation processes as a multi-player game, uses discrete event simulation to derive waiting time distributions under different response strategies, and outputs department-level strategy scores.

## Background

In actual hospital operations, consultation processes involve collaboration and game theory dynamics between multiple departments:
- The requesting department wants a quick response
- The invited department needs to balance its workload against urgency
- Overall efficiency depends on each party's strategic choices

This tool uses game theory modeling and discrete event simulation to help the medical affairs office / quality control office analyze department strategy behaviors, identify bottleneck departments, and optimize overall consultation efficiency.

## Core Concepts

### Game Model
- **Participants**: Clinical departments
- **Strategy Space**: Immediate response, delayed response, rejection
- **Payoff Function**: Calculated based on waiting time, response rate, and completion rate

### Discrete Event Simulation (DES)
- Event types: Request, dispatch, response, arrival, completion, rejection
- Time advancement: Priority queue driven
- Configurable simulation runs for statistical significance

### Nash Equilibrium Solver
- Strategy enumeration + hill climbing local search
- Outputs optimal strategy recommendations for each department at equilibrium

## Tech Stack

- **Runtime**: Node.js 20+
- **Language**: TypeScript (strict mode)
- **Database**: SQLite (better-sqlite3)
- **Build**: tsc + tsx

## Installation

```bash
npm install
```

## Quick Start

### 1. Generate Sample Data

```bash
npm run cli -- generate-sample
```

### 2. Load Consultation History Data

```bash
npm run cli -- load-data --source data/sample-consultations.json --format json
```

### 3. Analyze Department Behavior

```bash
npm run cli -- analyze-dept --dept all
```

### 4. Run Simulation

```bash
npm run cli -- simulate --runs 100
```

### 5. Find Game Equilibrium

```bash
npm run cli -- find-equilibrium --granularity 5
```

### 6. Generate Comprehensive Report

```bash
npm run cli -- report --format table
```

## CLI Commands

| Command | Description |
|---------|-------------|
| `load-data` | Load consultation history data |
| `analyze-dept` | Analyze department response behavior |
| `simulate` | Run discrete event simulation |
| `find-equilibrium` | Solve game equilibrium |
| `report` | Generate comprehensive analysis report |
| `compare` | Compare two simulation results |

Use `npm run cli -- <command> --help` for detailed usage.

## Command Reference

### load-data
Load consultation history data in CSV or JSON format into the database.
```bash
npm run cli -- load-data --source data/sample-consultations.json --replace
```
- `--source`: Data file path
- `--format`: Data format (csv/json), auto-detected by default
- `--replace`: Clear old data and reload
- `--dept`: Only load records for the specified target department

### analyze-dept
Analyze the response behavior characteristics of a specified department based on historical data.
```bash
npm run cli -- analyze-dept --dept D001
npm run cli -- analyze-dept --dept all --output table
```
- `--dept`: Department ID, supports `all` to analyze all departments
- `--output`: Output format (table/json)

Output metrics:
- **immediateProb**: Immediate response probability (response time < 30 minutes)
- **delayedProb**: Delayed response probability
- **rejectProb**: Rejection probability
- **avgResponseDelay**: Average response delay

### simulate
Run discrete event simulation using specified or historical department strategies.
```bash
npm run cli -- simulate --runs 100
npm run cli -- simulate --profile data/default-profiles.json --runs 50
```
- `--profile`: Strategy configuration file path
- `--runs`: Number of simulation runs, default 100
- `--dept`: Simulate for specific department

### find-equilibrium
Run game equilibrium solver and output optimal strategy recommendations for each department.
```bash
npm run cli -- find-equilibrium --granularity 5
```
- `--granularity`: Strategy grid granularity (larger value = more precise but slower search)
- `--max-iter`: Maximum iterations

### report
Generate comprehensive analysis report including bottleneck identification and improvement suggestions.
```bash
npm run cli -- report --format table
npm run cli -- report --format json --output report.json
```

### compare
Compare two simulation results and visualize the impact of strategy changes.
```bash
npm run cli -- compare --run1 <id> --run2 <id>
```

## How to Interpret Simulation Results

### Bottleneck Department Identification
Bottleneck score = Average waiting time × (1 - Response rate)
- Higher score indicates more serious problems in that department
- Recommended to prioritize optimizing departments with the highest bottleneck score

### Strategy Scoring Dimensions
- **Response Time Score (0-100)**: Higher score for shorter waiting time
- **Response Rate Score (0-100)**: Higher score for higher response rate
- **Completion Rate Score (0-100)**: Higher score for higher completion rate
- **Overall Score**: Weighted average (waiting time 40% + response rate 30% + completion rate 30%)

### Nash Equilibrium Interpretation
- At equilibrium, no department can benefit by unilaterally changing its strategy
- Practical recommendation: Use equilibrium strategy as baseline, observe deviation from equilibrium
- Larger deviation means greater opportunity for that department to improve performance through strategy adjustment

## Example Output

```
=== Department Response Behavior Analysis ===

Department D001 (Internal Medicine):
  Immediate response probability: 65.2%
  Delayed response probability: 28.3%
  Rejection probability: 6.5%
  Average response delay: 23 minutes

Rank | Dept | Bottleneck Score | Response Rate | Avg Wait Time
-----|------|------------------|---------------|---------------
  1  | D003 |      892ms       |     72.3%     |    45 minutes
  2  | D002 |      654ms       |     81.5%     |    32 minutes
  3  | D001 |      321ms       |     89.2%     |    18 minutes
```

## Project Structure

```
consultation-strategy-simulator/
├── src/
│   ├── cli/              # Command line interface
│   ├── game-engine/      # Game simulation engine
│   │   ├── simulation/   # Discrete event simulation
│   │   ├── game/         # Game solver
│   │   └── state-machine/ # State machine
│   ├── scoring-engine/   # Scoring engine
│   ├── data-adapter/     # Data adapter
│   ├── config/           # Configuration and validation
│   └── db/               # Database
├── data/                 # Sample data
├── tests/                # Tests
└── dist/                 # Build output
```

## Output Metrics

- **Average Waiting Time**: Total time from request to completion
- **Response Rate**: Proportion of consultations with timely response
- **Completion Rate**: Proportion of successfully completed consultations
- **Bottleneck Score**: Identifies bottleneck departments in the system

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
