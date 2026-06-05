'use client';

import { useState } from 'react';
import { Download, FileJson, FileSpreadsheet } from 'lucide-react';

export function DataExporter() {
  const [isExporting, setIsExporting] = useState(false);

  const exportToJson = async () => {
    setIsExporting(true);
    try {
      const runsRes = await fetch('/api/runs');
      const runsData = await runsRes.json();

      const changesRes = await fetch('/api/runs/all/changes');
      const changesData = await changesRes.json();

      const alertsRes = await fetch('/api/alerts');
      const alertsData = await alertsRes.json();

      const exportData = {
        exported_at: new Date().toISOString(),
        runs: runsData.runs,
        changes: changesData.changes,
        alerts: alertsData.alerts,
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json',
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `agentops-export-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      setIsExporting(false);
    }
  };

  const exportToCsv = async () => {
    setIsExporting(true);
    try {
      const runsRes = await fetch('/api/runs');
      const runsData = await runsRes.json();

      // Convert runs to CSV
      const headers = [
        'ID',
        'Timestamp',
        'Duration',
        'Files',
        'Tokens Input',
        'Tokens Output',
        'Cost',
        'Status',
      ];
      const rows: string[][] = runsData.runs.map((run: any) => [
        run.id,
        run.timestamp,
        run.duration_seconds,
        run.files_modified.length,
        run.token_input,
        run.token_output,
        run.estimated_cost.toFixed(4),
        run.status,
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map((row: string[]) => row.join(',')),
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `agentops-runs-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex gap-2">
      <button
        onClick={exportToJson}
        disabled={isExporting}
        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
      >
        <FileJson className="w-4 h-4" />
        <span className="text-sm">JSON</span>
      </button>

      <button
        onClick={exportToCsv}
        disabled={isExporting}
        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
      >
        <FileSpreadsheet className="w-4 h-4" />
        <span className="text-sm">CSV</span>
      </button>
    </div>
  );
}