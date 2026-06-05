import fs from 'fs';
import path from 'path';

// Types
export interface AgentRun {
  id: number;
  timestamp: string;
  duration_seconds: number;
  files_modified: string[];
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

interface StaticData {
  runs: AgentRun[];
  changes: FileChange[];
  alerts: GuardAlert[];
  costs: any[];
}

let cachedData: StaticData | null = null;

function loadData(): StaticData {
  if (!cachedData) {
    const dataPath = path.join(process.cwd(), 'data', 'demo-data.json');
    const rawData = fs.readFileSync(dataPath, 'utf-8');
    cachedData = JSON.parse(rawData);

    // Parse JSON fields in runs
    cachedData!.runs = cachedData!.runs.map(run => ({
      ...run,
      files_modified: JSON.parse(run.files_modified as any)
    }));
  }
  return cachedData!;
}

// Query helpers
export function getRecentRuns(limit: number = 20): AgentRun[] {
  const data = loadData();
  return data.runs.slice(0, limit);
}

export function getRunById(id: number): AgentRun | null {
  const data = loadData();
  return data.runs.find(run => run.id === id) || null;
}

export function getFileChangesByRunId(runId: number): FileChange[] {
  const data = loadData();
  return data.changes.filter(change => change.run_id === runId);
}

export function getAlertsByRunId(runId: number): GuardAlert[] {
  const data = loadData();
  return data.alerts
    .filter(alert => alert.run_id === runId)
    .sort((a, b) => {
      const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      return severityOrder[b.severity] - severityOrder[a.severity];
    });
}

export function getCostTracking(periodType: 'daily' | 'weekly' | 'monthly'): any[] {
  const data = loadData();
  return data.costs.filter(cost => cost.period_type === periodType).slice(0, 30);
}

export function getAllAlerts(limit: number = 50): GuardAlert[] {
  const data = loadData();
  return data.alerts
    .sort((a, b) => {
      // Sort by: unresolved first, then by severity, then by date
      if (a.is_resolved !== b.is_resolved) {
        return a.is_resolved ? 1 : -1;
      }
      const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      if (severityOrder[b.severity] !== severityOrder[a.severity]) {
        return severityOrder[b.severity] - severityOrder[a.severity];
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    })
    .slice(0, limit);
}

// For static deployment, insert operations are disabled
export function insertAgentRun(_run: Partial<AgentRun>): number {
  throw new Error('Insert operations disabled in static deployment mode');
}

export function insertFileChange(_change: Partial<FileChange>): number {
  throw new Error('Insert operations disabled in static deployment mode');
}

export function insertGuardAlert(_alert: Partial<GuardAlert>): number {
  throw new Error('Insert operations disabled in static deployment mode');
}