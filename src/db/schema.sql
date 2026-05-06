-- 会诊策略博弈推演器 - 数据库Schema

-- 科室信息表
CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  created_at INTEGER DEFAULT (strftime('%s', 'now'))
);

-- 会诊记录表
CREATE TABLE IF NOT EXISTS consultation_records (
  id TEXT PRIMARY KEY,
  apply_dept TEXT NOT NULL,
  target_dept TEXT NOT NULL,
  apply_time INTEGER NOT NULL,
  response_time INTEGER,
  arrival_time INTEGER,
  complete_time INTEGER,
  urgency TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at INTEGER DEFAULT (strftime('%s', 'now')),
  FOREIGN KEY (apply_dept) REFERENCES departments(id),
  FOREIGN KEY (target_dept) REFERENCES departments(id)
);

-- 仿真结果表
CREATE TABLE IF NOT EXISTS simulation_results (
  id TEXT PRIMARY KEY,
  strategy_profile TEXT NOT NULL,
  avg_wait_time REAL NOT NULL,
  response_rate REAL NOT NULL,
  completion_rate REAL NOT NULL,
  bottleneck_score REAL NOT NULL,
  run_count INTEGER NOT NULL,
  timestamp INTEGER NOT NULL,
  created_at INTEGER DEFAULT (strftime('%s', 'now'))
);

-- 策略画像表
CREATE TABLE IF NOT EXISTS strategy_profiles (
  id TEXT PRIMARY KEY,
  dept_id TEXT NOT NULL,
  immediate_prob REAL NOT NULL,
  delayed_prob REAL NOT NULL,
  reject_prob REAL NOT NULL,
  avg_response_delay REAL NOT NULL,
  created_at INTEGER DEFAULT (strftime('%s', 'now')),
  FOREIGN KEY (dept_id) REFERENCES departments(id)
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_consultation_records_apply_dept ON consultation_records(apply_dept);
CREATE INDEX IF NOT EXISTS idx_consultation_records_target_dept ON consultation_records(target_dept);
CREATE INDEX IF NOT EXISTS idx_consultation_records_apply_time ON consultation_records(apply_time);
CREATE INDEX IF NOT EXISTS idx_consultation_records_status ON consultation_records(status);
CREATE INDEX IF NOT EXISTS idx_simulation_results_timestamp ON simulation_results(timestamp);