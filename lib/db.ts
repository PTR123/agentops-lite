import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), 'db', 'agentops.db');

// Lazy initialization to avoid build-time errors
let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL'); // Better performance
    initializeSchema();
  }
  return db;
}

function initializeSchema() {
  const schemaPath = path.join(process.cwd(), 'db', 'schema.sql');
  const schema = require('fs').readFileSync(schemaPath, 'utf-8');
  getDb().exec(schema);
}

// Graceful shutdown
export function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}

// Types
export interface AgentRun {
  id: number;
  timestamp: string;
  duration_seconds: number;
  files_modified: string[]; // JSON parsed
  diff_summary: string;
  token_input: number;
  token_output: number;
  estimated_cost: number;
  status: 'success' | 'warning' | 'blocked';
  trigger_source: string;
  created_at: string;
}

export interface FileChange {
  id: number;
  run_id: number;
  file_path: string;
  operation: 'create' | 'modify' | 'delete';
  lines_added: number;
  lines_removed: number;
  diff_content: string;
  is_risky: boolean;
  risk_reason: string;
  created_at: string;
}

export interface GuardAlert {
  id: number;
  run_id: number;
  alert_type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  file_path: string;
  is_resolved: boolean;
  created_at: string;
}

// Query helpers
export function getRecentRuns(limit: number = 20): AgentRun[] {
  const stmt = getDb().prepare(`
    SELECT * FROM agent_runs
    ORDER BY timestamp DESC
    LIMIT ?
  `);
  const rows = stmt.all(limit) as any[];
  return rows.map(row => ({
    ...row,
    files_modified: JSON.parse(row.files_modified || '[]')
  }));
}

export function getRunById(id: number): AgentRun | null {
  const stmt = getDb().prepare('SELECT * FROM agent_runs WHERE id = ?');
  const row = stmt.get(id) as any;
  if (!row) return null;
  return {
    ...row,
    files_modified: JSON.parse(row.files_modified || '[]')
  };
}

export function getFileChangesByRunId(runId: number): FileChange[] {
  const stmt = getDb().prepare(`
    SELECT * FROM file_changes
    WHERE run_id = ?
    ORDER BY created_at DESC
  `);
  return stmt.all(runId) as FileChange[];
}

export function getAlertsByRunId(runId: number): GuardAlert[] {
  const stmt = getDb().prepare(`
    SELECT * FROM guard_alerts
    WHERE run_id = ?
    ORDER BY severity DESC, created_at DESC
  `);
  return stmt.all(runId) as GuardAlert[];
}

export function getCostTracking(periodType: 'daily' | 'weekly' | 'monthly'): any[] {
  const stmt = getDb().prepare(`
    SELECT * FROM cost_tracking
    WHERE period_type = ?
    ORDER BY period_start DESC
    LIMIT 30
  `);
  return stmt.all(periodType);
}

export function insertAgentRun(run: Partial<AgentRun>): number {
  const stmt = getDb().prepare(`
    INSERT INTO agent_runs (
      timestamp, duration_seconds, files_modified, diff_summary,
      token_input, token_output, estimated_cost, status, trigger_source
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    run.timestamp || new Date().toISOString(),
    run.duration_seconds || 0,
    JSON.stringify(run.files_modified || []),
    run.diff_summary || '',
    run.token_input || 0,
    run.token_output || 0,
    run.estimated_cost || 0,
    run.status || 'success',
    run.trigger_source || 'claude-code'
  );
  return result.lastInsertRowid as number;
}

export function insertFileChange(change: Partial<FileChange>): number {
  const stmt = getDb().prepare(`
    INSERT INTO file_changes (
      run_id, file_path, operation, lines_added, lines_removed,
      diff_content, is_risky, risk_reason
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    change.run_id,
    change.file_path,
    change.operation,
    change.lines_added || 0,
    change.lines_removed || 0,
    change.diff_content || '',
    change.is_risky ? 1 : 0,
    change.risk_reason || ''
  );
  return result.lastInsertRowid as number;
}

export function insertGuardAlert(alert: Partial<GuardAlert>): number {
  const stmt = getDb().prepare(`
    INSERT INTO guard_alerts (
      run_id, alert_type, severity, message, file_path
    ) VALUES (?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    alert.run_id,
    alert.alert_type,
    alert.severity || 'medium',
    alert.message,
    alert.file_path || ''
  );
  return result.lastInsertRowid as number;
}