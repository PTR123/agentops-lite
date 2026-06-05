#!/usr/bin/env node

/**
 * Real-time Claude Code Log Listener
 * Watches Claude Code transcript files and automatically captures agent activity
 *
 * Usage:
 *   node scripts/watch-claude-logs.js
 *
 * This script monitors:
 *   - ~/.claude/transcripts/*.jsonl (Claude Code session logs)
 *   - Project-specific transcript files
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const Database = require('better-sqlite3');

const dbPath = path.join(process.cwd(), 'db', 'agentops.db');
const db = new Database(dbPath);

// Claude Code transcript paths
const CLAUDE_TRANSCRIPT_DIR = path.join(process.env.HOME || '~', '.claude', 'transcripts');

console.log('[AgentOps Watcher] Starting real-time log listener...');
console.log(`[AgentOps Watcher] Watching: ${CLAUDE_TRANSCRIPT_DIR}`);

// Ensure transcript directory exists
if (!fs.existsSync(CLAUDE_TRANSCRIPT_DIR)) {
  console.warn('[AgentOps Watcher] Claude transcript directory not found');
  console.warn('[AgentOps Watcher] Claude Code may not have run yet, or transcripts are disabled');
}

// Track processed sessions to avoid duplicates
const processedSessions = new Set();

// Current active run
let currentRunId = null;
let currentRunStartTime = null;

/**
 * Process a new transcript file
 */
function processTranscriptFile(filePath) {
  console.log(`[AgentOps Watcher] Processing: ${path.basename(filePath)}`);

  const fileStream = fs.createReadStream(filePath);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  rl.on('line', (line) => {
    try {
      const event = JSON.parse(line);
      processTranscriptEvent(event, filePath);
    } catch (error) {
      // Skip malformed lines
    }
  });

  rl.on('close', () => {
    console.log(`[AgentOps Watcher] ✓ Completed: ${path.basename(filePath)}`);
  });
}

/**
 * Process individual transcript event
 */
function processTranscriptEvent(event, filePath) {
  // Extract event type
  const eventType = event.type || event.role || 'unknown';

  // Start new run on user message
  if (eventType === 'user' || eventType === 'human') {
    if (currentRunId) {
      finalizeRun(currentRunId);
    }
    currentRunId = createNewRun(event);
    currentRunStartTime = new Date(event.timestamp || Date.now());
    return;
  }

  // Track tool usage
  if (eventType === 'assistant' || eventType === 'tool_use') {
    if (!currentRunId) return;

    const toolName = event.tool_name || event.content?.tool_name || 'unknown';
    const toolInput = event.tool_input || event.content?.tool_input || {};
    const toolResult = event.tool_result || event.content?.tool_result || '';

    trackToolUsage(currentRunId, toolName, toolInput, toolResult);
    return;
  }

  // Track token usage
  if (event.usage || event.token_usage) {
    if (!currentRunId) return;
    updateTokenUsage(currentRunId, event.usage || event.token_usage);
  }
}

/**
 * Create new run record
 */
function createNewRun(event) {
  const stmt = db.prepare(`
    INSERT INTO agent_runs (
      timestamp, duration_seconds, files_modified, diff_summary,
      token_input, token_output, estimated_cost, status, trigger_source
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const result = stmt.run(
    event.timestamp || new Date().toISOString(),
    0,
    JSON.stringify([]),
    'Processing...',
    0,
    0,
    0,
    'success',
    'claude-code'
  );

  return result.lastInsertRowid;
}

/**
 * Track tool usage
 */
function trackToolUsage(runId, toolName, input, result) {
  const trackedTools = ['Write', 'Edit', 'Bash', 'Agent'];
  if (!trackedTools.includes(toolName)) return;

  let filePath = 'unknown';
  let operation = 'modify';
  let linesAdded = 0;
  let linesRemoved = 0;

  // Extract file path based on tool
  if (toolName === 'Write' || toolName === 'Edit') {
    filePath = input.file_path || 'unknown';
    operation = toolName === 'Write' ? 'create' : 'modify';

    if (toolName === 'Write') {
      linesAdded = (input.content || '').split('\n').length;
    } else {
      linesRemoved = (input.old_string || '').split('\n').length;
      linesAdded = (input.new_string || '').split('\n').length;
    }
  }

  // Check for risky operations
  const isRisky = checkRisky(filePath, linesRemoved);
  const riskReason = isRisky ? `Modified sensitive file or large deletion (${linesRemoved} lines)` : '';

  // Insert change record
  const stmt = db.prepare(`
    INSERT INTO file_changes (
      run_id, file_path, operation, lines_added, lines_removed,
      diff_content, is_risky, risk_reason
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    runId,
    filePath,
    operation,
    linesAdded,
    linesRemoved,
    `${toolName}: ${filePath}`,
    isRisky ? 1 : 0,
    riskReason
  );

  if (isRisky) {
    createAlert(runId, 'risky_operation', 'high', riskReason, filePath);
  }
}

/**
 * Update token usage
 */
function updateTokenUsage(runId, usage) {
  const inputTokens = usage.input_tokens || usage.prompt_tokens || 0;
  const outputTokens = usage.output_tokens || usage.completion_tokens || 0;

  // Estimate cost (Claude pricing)
  const cost = (inputTokens * 0.000003) + (outputTokens * 0.000015);

  const stmt = db.prepare(`
    UPDATE agent_runs
    SET token_input = ?, token_output = ?, estimated_cost = ?
    WHERE id = ?
  `);

  stmt.run(inputTokens, outputTokens, cost, runId);
}

/**
 * Finalize run
 */
function finalizeRun(runId) {
  // Get all file changes
  const changesStmt = db.prepare('SELECT * FROM file_changes WHERE run_id = ?');
  const changes = changesStmt.all(runId);

  // Calculate duration
  const duration = currentRunStartTime
    ? Math.floor((new Date() - currentRunStartTime) / 1000)
    : 0;

  // Update summary
  const stmt = db.prepare(`
    UPDATE agent_runs
    SET
      files_modified = ?,
      diff_summary = ?,
      duration_seconds = ?,
      status = ?
    WHERE id = ?
  `);

  const files = changes.map(c => c.file_path);
  const hasAlerts = db.prepare('SELECT COUNT(*) as count FROM guard_alerts WHERE run_id = ?').get(runId).count > 0;

  stmt.run(
    JSON.stringify(files),
    `${files.length} files modified`,
    duration,
    hasAlerts ? 'warning' : 'success',
    runId
  );

  console.log(`[AgentOps Watcher] ✓ Run #${runId} finalized (${files.length} files, ${duration}s)`);
}

/**
 * Check for risky operations
 */
function checkRisky(filePath, lineCount) {
  const sensitiveFiles = ['.env', '.env.local', 'credentials', 'secrets'];
  const isSensitive = sensitiveFiles.some(s => filePath.includes(s));
  const isLargeDelete = lineCount > 50;

  return isSensitive || isLargeDelete;
}

/**
 * Create alert
 */
function createAlert(runId, type, severity, message, filePath) {
  const stmt = db.prepare(`
    INSERT INTO guard_alerts (run_id, alert_type, severity, message, file_path)
    VALUES (?, ?, ?, ?, ?)
  `);

  stmt.run(runId, type, severity, message, filePath);
  console.log(`[AgentOps Watcher] ⚠️ Alert: ${type}`);
}

// Watch for new transcript files
if (fs.existsSync(CLAUDE_TRANSCRIPT_DIR)) {
  fs.watch(CLAUDE_TRANSCRIPT_DIR, (eventType, filename) => {
    if (eventType === 'rename' && filename && filename.endsWith('.jsonl')) {
      const filePath = path.join(CLAUDE_TRANSCRIPT_DIR, filename);

      // Skip if already processed
      if (processedSessions.has(filename)) return;
      processedSessions.add(filename);

      // Wait for file to be fully written
      setTimeout(() => {
        if (fs.existsSync(filePath)) {
          processTranscriptFile(filePath);
        }
      }, 1000);
    }
  });

  // Process existing files
  const existingFiles = fs.readdirSync(CLAUDE_TRANSCRIPT_DIR)
    .filter(f => f.endsWith('.jsonl'));

  if (existingFiles.length > 0) {
    console.log(`[AgentOps Watcher] Found ${existingFiles.length} existing transcripts`);
    // Process latest transcript
    const latestFile = existingFiles.sort().pop();
    processTranscriptFile(path.join(CLAUDE_TRANSCRIPT_DIR, latestFile));
  }
} else {
  console.log('[AgentOps Watcher] No transcripts found. Waiting for Claude Code sessions...');
}

// Keep process running
process.on('SIGINT', () => {
  console.log('\n[AgentOps Watcher] Shutting down...');
  if (currentRunId) {
    finalizeRun(currentRunId);
  }
  db.close();
  process.exit(0);
});