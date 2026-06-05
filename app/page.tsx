'use client';

import { useState } from 'react';
import { RunLogList } from '@/components/run-log-list';
import { DiffVisualizer } from '@/components/diff-visualizer';
import { TokenTracker } from '@/components/token-tracker';
import { GuardAlerts } from '@/components/guard-alerts';
import { ThemeToggle } from '@/components/theme-toggle';
import { DataExporter } from '@/components/data-exporter';
import { Activity, FileText, TrendingUp, Shield } from 'lucide-react';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'runs' | 'diffs' | 'tokens' | 'alerts'>('runs');
  const [selectedRunId, setSelectedRunId] = useState<number | null>(null);

  const tabs = [
    { id: 'runs', label: 'Run Log', icon: Activity },
    { id: 'diffs', label: 'Diff View', icon: FileText },
    { id: 'tokens', label: 'Token Tracker', icon: TrendingUp },
    { id: 'alerts', label: 'Guard Alerts', icon: Shield },
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">AgentOps Lite</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">AI Agent 运行审计仪表盘</p>
            </div>
            <div className="flex items-center gap-4">
              <DataExporter />
              <ThemeToggle />
              <div className="text-xs text-gray-400 dark:text-gray-500">
                MVP v0.1.0
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Tabs */}
        <div className="mb-6">
          <div className="flex gap-2 border-b border-gray-200">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-3 border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                <span className="font-medium">{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Tab content */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {activeTab === 'runs' && (
            <>
              <div className="lg:col-span-1">
                <div className="bg-white rounded-lg border border-gray-200 p-4">
                  <h2 className="font-semibold mb-4">Recent Runs</h2>
                  <RunLogList />
                </div>
              </div>
              <div className="lg:col-span-1">
                <div className="bg-white rounded-lg border border-gray-200 p-4">
                  <h2 className="font-semibold mb-4">Token Tracker</h2>
                  <TokenTracker />
                </div>
              </div>
            </>
          )}

          {activeTab === 'diffs' && (
            <div className="lg:col-span-2">
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <h2 className="font-semibold mb-4">Code Changes</h2>
                <DiffVisualizer runId={selectedRunId} />
              </div>
            </div>
          )}

          {activeTab === 'tokens' && (
            <div className="lg:col-span-2">
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <h2 className="font-semibold mb-4">Cost & Token Analytics</h2>
                <TokenTracker />
              </div>
            </div>
          )}

          {activeTab === 'alerts' && (
            <div className="lg:col-span-2">
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <GuardAlerts />
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>AgentOps Lite - Local Agent Auditing</span>
            <span>SQLite Database</span>
          </div>
        </div>
      </footer>
    </div>
  );
}