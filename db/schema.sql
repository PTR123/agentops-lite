-- AgentOps Lite Database Schema

-- Agent runs table: tracks each agent execution
CREATE TABLE IF NOT EXISTS agent_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  duration_seconds INTEGER NOT NULL,
  files_modified TEXT, -- JSON array of file paths
  diff_summary TEXT, -- Brief summary of changes
  token_input INTEGER DEFAULT 0,
  token_output INTEGER DEFAULT 0,
  estimated_cost REAL DEFAULT 0.0, -- USD
  status TEXT DEFAULT 'success', -- 'success', 'warning', 'blocked'
  trigger_source TEXT DEFAULT 'claude-code', -- 'claude-code', 'cursor', 'codex'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- File changes table: detailed changes per file
CREATE TABLE IF NOT EXISTS file_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id INTEGER NOT NULL,
  file_path TEXT NOT NULL,
  operation TEXT NOT NULL, -- 'create', 'modify', 'delete'
  lines_added INTEGER DEFAULT 0,
  lines_removed INTEGER DEFAULT 0,
  diff_content TEXT, -- Full diff content
  is_risky BOOLEAN DEFAULT FALSE, -- Flagged as potentially dangerous
  risk_reason TEXT, -- Why it's flagged
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (run_id) REFERENCES agent_runs(id) ON DELETE CASCADE
);

-- Guard rail alerts table: violations and warnings
CREATE TABLE IF NOT EXISTS guard_alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id INTEGER NOT NULL,
  alert_type TEXT NOT NULL, -- 'file_delete', 'env_modify', 'shell_exec', 'large_delete'
  severity TEXT DEFAULT 'medium', -- 'low', 'medium', 'high', 'critical'
  message TEXT NOT NULL,
  file_path TEXT, -- Associated file if applicable
  is_resolved BOOLEAN DEFAULT FALSE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (run_id) REFERENCES agent_runs(id) ON DELETE CASCADE
);

-- Guard rail rules table: configurable detection rules
CREATE TABLE IF NOT EXISTS guard_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rule_type TEXT NOT NULL UNIQUE, -- 'block_env_files', 'max_delete_lines', 'block_shell_commands'
  is_enabled BOOLEAN DEFAULT TRUE,
  threshold_value INTEGER, -- For numeric thresholds (e.g., max 50 lines delete)
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Insert default guard rules
INSERT OR IGNORE INTO guard_rules (rule_type, is_enabled, threshold_value, description) VALUES
  ('block_env_files', TRUE, NULL, 'Block modifications to .env, .env.local, credentials files'),
  ('max_delete_lines', TRUE, 50, 'Flag when deleting more than 50 lines in a single operation'),
  ('block_shell_commands', TRUE, NULL, 'Flag potentially dangerous shell commands'),
  ('block_config_files', TRUE, NULL, 'Block modifications to package.json, tsconfig.json without review');

-- Cost tracking table: daily/weekly/monthly aggregations
CREATE TABLE IF NOT EXISTS cost_tracking (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  period_type TEXT NOT NULL, -- 'daily', 'weekly', 'monthly'
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  total_runs INTEGER DEFAULT 0,
  total_tokens_input INTEGER DEFAULT 0,
  total_tokens_output INTEGER DEFAULT 0,
  total_cost REAL DEFAULT 0.0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(period_type, period_start)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_agent_runs_timestamp ON agent_runs(timestamp);
CREATE INDEX IF NOT EXISTS idx_agent_runs_status ON agent_runs(status);
CREATE INDEX IF NOT EXISTS idx_file_changes_run_id ON file_changes(run_id);
CREATE INDEX IF NOT EXISTS idx_file_changes_risky ON file_changes(is_risky);
CREATE INDEX IF NOT EXISTS idx_guard_alerts_severity ON guard_alerts(severity);