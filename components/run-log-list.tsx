'use client';

import { useEffect, useState } from 'react';
import { Clock, FileText, AlertTriangle, CheckCircle, DollarSign } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface AgentRun {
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
}

export function RunLogList() {
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRun, setSelectedRun] = useState<number | null>(null);

  useEffect(() => {
    fetchRuns();
  }, []);

  async function fetchRuns() {
    try {
      const res = await fetch('/api/runs');
      const data = await res.json();
      setRuns(data.runs || []);
    } catch (error) {
      console.error('Failed to fetch runs:', error);
    } finally {
      setLoading(false);
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      case 'blocked':
        return <AlertTriangle className="w-4 h-4 text-red-500" />;
      default:
        return <CheckCircle className="w-4 h-4 text-gray-500" />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (runs.length === 0) {
    return (
      <div className="text-center p-8 text-gray-500">
        <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
        <p>No agent runs recorded yet</p>
        <p className="text-sm mt-2">Agent activity will appear here automatically</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {runs.map((run) => (
        <div
          key={run.id}
          onClick={() => setSelectedRun(run.id)}
          className={`p-4 rounded-lg border cursor-pointer transition-all ${
            selectedRun === run.id
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-200 hover:border-gray-300 bg-white'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              {getStatusIcon(run.status)}
              <span className="font-medium text-sm">
                Run #{run.id}
              </span>
              <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                {run.trigger_source}
              </span>
            </div>
            <span className="text-xs text-gray-500">
              {formatDistanceToNow(new Date(run.timestamp), { addSuffix: true })}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-4 mt-3 text-sm">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-gray-400" />
              <span className="text-gray-600">{run.duration_seconds}s</span>
            </div>
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-gray-400" />
              <span className="text-gray-600">{run.files_modified.length} files</span>
            </div>
            <div className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-gray-400" />
              <span className="text-gray-600">${run.estimated_cost.toFixed(4)}</span>
            </div>
          </div>

          <div className="mt-3 text-xs text-gray-500">
            {run.diff_summary}
          </div>

          {run.files_modified.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {run.files_modified.slice(0, 3).map((file, idx) => (
                <span key={idx} className="text-xs bg-gray-100 px-2 py-1 rounded truncate max-w-xs">
                  {file}
                </span>
              ))}
              {run.files_modified.length > 3 && (
                <span className="text-xs text-gray-500">
                  +{run.files_modified.length - 3} more
                </span>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}