#!/usr/bin/env node

/**
 * Claude Code PostToolUse Hook
 * Automatically captures agent operations and writes to AgentOps Lite database
 *
 * Input format (from Claude Code):
 * {
 *   tool_name: 'Write' | 'Edit' | 'Bash' | ...,
 *   tool_input: { ... },
 *   tool_result: '...',
 *   timestamp: '2024-...'
 * }
 */

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Database path
const dbPath = path.join(process.cwd(), 'db', 'agentops.db');
const db = new Database(dbPath);

// Ensure schema is initialized
const schemaPath = path.join(process.cwd(), 'db', 'schema.sql');
if (fs.existsSync(schemaPath)) {
  const schema = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schema);
}

// Parse hook input from stdin
let hookInput = '';
process.stdin.on('data', (chunk) => {
  hookInput += chunk;
});

process.stdin.on('end', () => {
  try {
    const data = JSON.parse(hookInput);
    processHookEvent(data);
  } catch (error) {
    console.error('[AgentOps Hook] Failed to parse input:', error.message);
    process.exit(0); // Don't block Claude Code on error
  }
});

/**
 * Process a single hook event
 */
function processHookEvent(event) {
  const { tool_name, tool_input, tool_result, timestamp } = event;

  // Only track relevant tools
  const trackedTools = ['Write', 'Edit', 'Bash', 'Agent'];
  if (!trackedTools.includes(tool_name)) {
    return;
  }

  console.log(`[AgentOps Hook] Tracking ${tool_name} operation...`);

  // Create a new run record
  const runId = createRunRecord(tool_name, timestamp);

  // Process based on tool type
  switch (tool_name) {
    case 'Write':
      processWriteTool(runId, tool_input, tool_result);
      break;
    case 'Edit':
      processEditTool(runId, tool_input, tool_result);
      break;
    case 'Bash':
      processBashTool(runId, tool_input, tool_result);
      break;
    case 'Agent':
      processAgentTool(runId, tool_input, tool_result);
      break;
  }

  // Update run summary
  updateRunSummary(runId);

  console.log(`[AgentOps Hook] ✓ Run #${runId} recorded`);
}

/**
 * Create a new agent run record
 */
function createRunRecord(toolName, timestamp) {
  const stmt = db.prepare(`
    INSERT INTO agent_runs (
      timestamp, duration_seconds, files_modified, diff_summary,
      token_input, token_output, estimated_cost, status, trigger_source
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const result = stmt.run(
    timestamp || new Date().toISOString(),
    0, // Will be updated later
    JSON.stringify([]), // Will be updated later
    `Tool: ${toolName}`,
    0,
    0,
    0,
    'success',
    'claude-code'
  );

  return result.lastInsertRowid;
}

/**
 * Process Write tool
 */
function processWriteTool(runId, input, result) {
  const filePath = input.file_path;
  const content = input.content || '';

  // Calculate line count
  const lines = content.split('\n').length;

  // Check if file existed before
  const isNewFile = !fs.existsSync(filePath) || result.includes('created');

  // Check for risky operations
  const isRisky = checkRiskyOperation(filePath, lines, 'create');
  const riskReason = isRisky ? getRiskReason(filePath, lines, 'create') : '';

  // Insert file change record
  const stmt = db.prepare(`
    INSERT INTO file_changes (
      run_id, file_path, operation, lines_added, lines_removed,
      diff_content, is_risky, risk_reason
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    runId,
    filePath,
    isNewFile ? 'create' : 'modify',
    lines,
    0,
    `+++ ${filePath}\n${content.slice(0, 500)}...`, // Truncate for storage
    isRisky ? 1 : 0,
    riskReason
  );

  // Create alert if risky
  if (isRisky) {
    createAlert(runId, 'sensitive_file_modify', 'high', riskReason, filePath);
  }
}

/**
 * Process Edit tool
 */
function processEditTool(runId, input, result) {
  const filePath = input.file_path;
  const oldString = input.old_string || '';
  const newString = input.new_string || '';

  // Calculate line changes
  const linesAdded = newString.split('\n').length;
  const linesRemoved = oldString.split('\n').length;

  // Check for risky operations
  const isRisky = checkRiskyOperation(filePath, Math.abs(linesAdded - linesRemoved), 'modify');
  const riskReason = isRisky ? getRiskReason(filePath, linesRemoved, 'modify') : '';

  // Generate diff
  const diff = generateSimpleDiff(filePath, oldString, newString);

  // Insert file change record
  const stmt = db.prepare(`
    INSERT INTO file_changes (
      run_id, file_path, operation, lines_added, lines_removed,
      diff_content, is_risky, risk_reason
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    runId,
    filePath,
    'modify',
    linesAdded,
    linesRemoved,
    diff,
    isRisky ? 1 : 0,
    riskReason
  );

  // Create alert if risky
  if (isRisky) {
    createAlert(runId, 'large_delete', 'medium', riskReason, filePath);
  }
}

/**
 * Process Bash tool
 */
function processBashTool(runId, input, result) {
  const command = input.command || '';

  // Check for dangerous commands
  const dangerousCommands = ['rm -rf', 'npm audit fix --force', 'sudo', 'chmod'];
  const isDangerous = dangerousCommands.some(cmd => command.includes(cmd));

  if (isDangerous) {
    createAlert(
      runId,
      'dangerous_command',
      'critical',
      `Potentially dangerous shell command executed: ${command}`,
      ''
    );
  }

  // Insert file change for shell execution
  const stmt = db.prepare(`
    INSERT INTO file_changes (
      run_id, file_path, operation, lines_added, lines_removed,
      diff_content, is_risky, risk_reason
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    runId,
    'shell',
    'modify',
    0,
    0,
    `Command: ${command}\nOutput: ${result.slice(0, 200)}...`,
    isDangerous ? 1 : 0,
    isDangerous ? 'Dangerous shell command' : ''
  );
}

/**
 * Process Agent tool (subagent spawn)
 */
function processAgentTool(runId, input, result) {
  // Track subagent invocation
  const stmt = db.prepare(`
    INSERT INTO file_changes (
      run_id, file_path, operation, lines_added, lines_removed,
      diff_content, is_risky, risk_reason
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    runId,
    `agent:${input.subagent_type || 'unknown'}`,
    'modify',
    0,
    0,
    `Subagent: ${input.subagent_type}\nPrompt: ${input.prompt?.slice(0, 100)}...`,
    0,
    ''
  );
}

/**
 * Check if operation is risky
 */
function checkRiskyOperation(filePath, lineCount, operation) {
  // Sensitive files
  const sensitiveFiles = ['.env', '.env.local', 'credentials', 'secrets', 'package.json', 'tsconfig.json'];
  const isSensitive = sensitiveFiles.some(s => filePath.includes(s));

  // Large deletions (>50 lines)
  const isLargeDelete = operation === 'modify' && lineCount > 50;

  return isSensitive || isLargeDelete;
}

/**
 * Get risk reason
 */
function getRiskReason(filePath, lineCount, operation) {
  const sensitiveFiles = ['.env', '.env.local', 'credentials', 'secrets'];
  const configFiles = ['package.json', 'tsconfig.json'];

  if (sensitiveFiles.some(s => filePath.includes(s))) {
    return 'Modified sensitive credential file';
  }

  if (configFiles.some(s => filePath.includes(s))) {
    return 'Modified configuration file';
  }

  if (operation === 'modify' && lineCount > 50) {
    return `Large operation: ${lineCount} lines affected`;
  }

  return 'Potentially risky operation';
}

/**
 * Create guard alert
 */
function createAlert(runId, alertType, severity, message, filePath) {
  const stmt = db.prepare(`
    INSERT INTO guard_alerts (
      run_id, alert_type, severity, message, file_path
    ) VALUES (?, ?, ?, ?, ?)
  `);

  stmt.run(runId, alertType, severity, message, filePath);
  console.log(`[AgentOps Hook] ⚠️ Alert created: ${alertType}`);
}

/**
 * Generate simple diff format
 */
function generateSimpleDiff(filePath, oldString, newString) {
  const oldLines = oldString.split('\n');
  const newLines = newString.split('\n');

  let diff = `--- ${filePath}\n+++ ${filePath}\n`;

  oldLines.forEach(line => {
    diff += `-${line}\n`;
  });

  newLines.forEach(line => {
    diff += `+${line}\n`;
  });

  return diff.slice(0, 1000); // Truncate for storage
}

/**
 * Update run summary after all changes processed
 */
function updateRunSummary(runId) {
  // Get all file changes for this run
  const changesStmt = db.prepare('SELECT * FROM file_changes WHERE run_id = ?');
  const changes = changesStmt.all(runId);

  // Calculate summary
  const filesModified = changes.map(c => c.file_path);
  const totalLinesAdded = changes.reduce((sum, c) => sum + c.lines_added, 0);
  const totalLinesRemoved = changes.reduce((sum, c) => sum + c.lines_removed, 0);

  // Estimate tokens (rough approximation)
  const tokenInput = Math.floor(totalLinesAdded * 10); // ~10 tokens per line
  const tokenOutput = Math.floor(totalLinesRemoved * 10);
  const estimatedCost = (tokenInput * 0.000003 + tokenOutput * 0.000015); // Claude pricing

  // Check if any alerts were created
  const alertsStmt = db.prepare('SELECT COUNT(*) as count FROM guard_alerts WHERE run_id = ?');
  const alertsCount = alertsStmt.get(runId).count;
  const status = alertsCount > 0 ? 'warning' : 'success';

  // Update run record
  const updateStmt = db.prepare(`
    UPDATE agent_runs
    SET
      files_modified = ?,
      diff_summary = ?,
      token_input = ?,
      token_output = ?,
      estimated_cost = ?,
      status = ?,
      duration_seconds = ?
    WHERE id = ?
  `);

  const timestampStmt = db.prepare('SELECT timestamp FROM agent_runs WHERE id = ?');
  const runTimestamp = new Date(timestampStmt.get(runId).timestamp);
  const durationSeconds = Math.floor((new Date() - runTimestamp) / 1000);

  updateStmt.run(
    JSON.stringify(filesModified),
    `${filesModified.length} files modified: ${totalLinesAdded} lines added, ${totalLinesRemoved} lines removed`,
    tokenInput,
    tokenOutput,
    estimatedCost,
    status,
    durationSeconds,
    runId
  );
}

// Graceful shutdown
process.on('exit', () => {
  db.close();
});