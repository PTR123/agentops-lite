'use client';

import { useEffect, useState, useRef } from 'react';
import { FileText, Plus, Minus, AlertTriangle } from 'lucide-react';

interface FileChange {
  id: number;
  run_id: number;
  file_path: string;
  operation: 'create' | 'modify' | 'delete';
  lines_added: number;
  lines_removed: number;
  diff_content: string;
  is_risky: boolean;
  risk_reason: string;
}

interface DiffVisualizerProps {
  runId: number | null;
}

export function DiffVisualizer({ runId }: DiffVisualizerProps) {
  const [changes, setChanges] = useState<FileChange[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedChange, setExpandedChange] = useState<number | null>(null);

  useEffect(() => {
    if (runId) {
      fetchChanges(runId);
      setExpandedChange(null);
    }
  }, [runId]);

  async function fetchChanges(id: number) {
    setLoading(true);
    try {
      const res = await fetch(`/api/runs/${id}/changes`);
      const data = await res.json();
      setChanges(data.changes || []);
    } catch (error) {
      console.error('Failed to fetch changes:', error);
    } finally {
      setLoading(false);
    }
  }

  const getOperationIcon = (operation: string) => {
    switch (operation) {
      case 'create':
        return <Plus className="w-4 h-4 text-green-500" />;
      case 'delete':
        return <Minus className="w-4 h-4 text-red-500" />;
      default:
        return <FileText className="w-4 h-4 text-blue-500" />;
    }
  };

  const parseDiffLines = (diffContent: string) => {
    const lines = diffContent.split('\n');
    return lines.map((line, idx) => {
      let type = 'context';
      if (line.startsWith('+')) type = 'add';
      else if (line.startsWith('-')) type = 'remove';
      else if (line.startsWith('@@')) type = 'header';
      return { content: line, type, lineNum: idx };
    });
  };

  if (!runId) {
    return (
      <div className="text-center p-8 text-gray-500">
        <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
        <p>Select a run to view diffs</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (changes.length === 0) {
    return (
      <div className="text-center p-8 text-gray-500">
        <p>No file changes recorded for this run</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {changes.map((change) => (
        <div
          key={change.id}
          className={`border rounded-lg ${
            change.is_risky ? 'border-red-300 bg-red-50' : 'border-gray-200 bg-white'
          }`}
        >
          <div
            onClick={() => setExpandedChange(expandedChange === change.id ? null : change.id)}
            className="p-4 cursor-pointer hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {getOperationIcon(change.operation)}
                <span className="font-mono text-sm truncate max-w-md">
                  {change.file_path}
                </span>
                {change.is_risky && (
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                )}
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span className="text-green-600 flex items-center gap-1">
                  <Plus className="w-3 h-3" />
                  {change.lines_added}
                </span>
                <span className="text-red-600 flex items-center gap-1">
                  <Minus className="w-3 h-3" />
                  {change.lines_removed}
                </span>
              </div>
            </div>

            {change.is_risky && (
              <div className="mt-2 text-xs text-red-600 bg-red-100 px-2 py-1 rounded">
                ⚠️ {change.risk_reason}
              </div>
            )}
          </div>

          {expandedChange === change.id && change.diff_content && (
            <div className="border-t border-gray-200 p-4 bg-gray-50 overflow-auto max-h-96">
              <pre className="text-xs font-mono">
                {parseDiffLines(change.diff_content).map((line, idx) => (
                  <div
                    key={idx}
                    className={`px-2 ${
                      line.type === 'add'
                        ? 'bg-green-100 text-green-800'
                        : line.type === 'remove'
                        ? 'bg-red-100 text-red-800'
                        : line.type === 'header'
                        ? 'bg-blue-100 text-blue-800 font-semibold'
                        : ''
                    }`}
                  >
                    {line.content}
                  </div>
                ))}
              </pre>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}