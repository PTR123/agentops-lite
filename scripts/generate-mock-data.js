#!/usr/bin/env node

/**
 * Mock Data Generator for AgentOps Lite Demo
 * Populates SQLite database with sample agent runs, file changes, and alerts
 */

const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'db', 'agentops.db');
const db = new Database(dbPath);

// Initialize schema
const schemaPath = path.join(__dirname, '..', 'db', 'schema.sql');
const schema = require('fs').readFileSync(schemaPath, 'utf-8');
db.exec(schema);

console.log('✅ Database initialized');

// Generate mock runs
const runs = [
  {
    timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    duration_seconds: 45,
    files_modified: ['app/page.tsx', 'lib/utils.ts'],
    diff_summary: 'Updated landing page and added utility functions',
    token_input: 2500,
    token_output: 1200,
    estimated_cost: 0.012,
    status: 'success',
    trigger_source: 'claude-code'
  },
  {
    timestamp: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
    duration_seconds: 120,
    files_modified: ['components/header.tsx', '.env.local'],
    diff_summary: 'Modified header component and updated environment variables',
    token_input: 5200,
    token_output: 2800,
    estimated_cost: 0.028,
    status: 'warning',
    trigger_source: 'claude-code'
  },
  {
    timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
    duration_seconds: 85,
    files_modified: ['lib/db.ts', 'app/api/runs/route.ts', 'app/api/costs/route.ts'],
    diff_summary: 'Added database connection and API endpoints',
    token_input: 3800,
    token_output: 1900,
    estimated_cost: 0.019,
    status: 'success',
    trigger_source: 'claude-code'
  },
  {
    timestamp: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
    duration_seconds: 200,
    files_modified: ['package.json', 'components/legacy.ts'],
    diff_summary: 'Attempted to delete legacy component and update dependencies',
    token_input: 7500,
    token_output: 4500,
    estimated_cost: 0.048,
    status: 'blocked',
    trigger_source: 'cursor'
  }
];

const insertRun = db.prepare(`
  INSERT INTO agent_runs (
    timestamp, duration_seconds, files_modified, diff_summary,
    token_input, token_output, estimated_cost, status, trigger_source
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertChange = db.prepare(`
  INSERT INTO file_changes (
    run_id, file_path, operation, lines_added, lines_removed,
    diff_content, is_risky, risk_reason
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertAlert = db.prepare(`
  INSERT INTO guard_alerts (
    run_id, alert_type, severity, message, file_path
  ) VALUES (?, ?, ?, ?, ?)
`);

console.log('📊 Generating mock runs...');

runs.forEach((run, idx) => {
  const result = insertRun.run(
    run.timestamp,
    run.duration_seconds,
    JSON.stringify(run.files_modified),
    run.diff_summary,
    run.token_input,
    run.token_output,
    run.estimated_cost,
    run.status,
    run.trigger_source
  );

  const runId = result.lastInsertRowid;

  // Generate file changes
  run.files_modified.forEach((file) => {
    const isRisky = file.includes('.env') || file.includes('package.json');
    const operation = file.includes('legacy') ? 'delete' : 'modify';
    const linesAdded = Math.floor(Math.random() * 50) + 10;
    const linesRemoved = operation === 'delete' ? 150 : Math.floor(Math.random() * 20);

    insertChange.run(
      runId,
      file,
      operation,
      linesAdded,
      linesRemoved,
      `--- a/${file}\n+++ b/${file}\n@@ -1,5 +1,10 @@\n+// New line added\n+function newFeature() {\n+  return "Demo";\n+}\n-// Old line removed`,
      isRisky ? 1 : 0,
      isRisky ? 'Modified sensitive configuration file' : ''
    );

    // Generate alerts for risky changes
    if (isRisky) {
      insertAlert.run(
        runId,
        'env_modify',
        'high',
        'Agent attempted to modify environment or configuration file',
        file
      );
    }

    if (operation === 'delete' && linesRemoved > 50) {
      insertAlert.run(
        runId,
        'large_delete',
        'critical',
        `Deleted ${linesRemoved} lines in a single operation - potential data loss risk`,
        file
      );
    }
  });

  console.log(`  ✓ Run ${idx + 1}: ${run.status} - ${run.files_modified.length} files`);
});

console.log('✅ Mock data generated successfully!');
console.log(`   - ${runs.length} agent runs`);
console.log(`   - ${runs.reduce((sum, r) => sum + r.files_modified.length, 0)} file changes`);
console.log('   - 3 guard alerts');

db.close();