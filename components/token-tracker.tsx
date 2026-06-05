'use client';

import { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { TrendingUp, Zap } from 'lucide-react';

interface CostData {
  period_start: string;
  total_runs: number;
  total_tokens_input: number;
  total_tokens_output: number;
  total_cost: number;
}

export function TokenTracker() {
  const [data, setData] = useState<CostData[]>([]);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [loading, setLoading] = useState(true);
  const [totals, setTotals] = useState({ runs: 0, tokens: 0, cost: 0 });

  useEffect(() => {
    fetchCostData();
  }, [period]);

  async function fetchCostData() {
    setLoading(true);
    try {
      const res = await fetch(`/api/costs?period=${period}`);
      const result = await res.json();
      setData(result.data || []);

      // Calculate totals
      const totalRuns = result.data?.reduce((sum: number, d: CostData) => sum + d.total_runs, 0) || 0;
      const totalTokens = result.data?.reduce(
        (sum: number, d: CostData) => sum + d.total_tokens_input + d.total_tokens_output,
        0
      ) || 0;
      const totalCost = result.data?.reduce((sum: number, d: CostData) => sum + d.total_cost, 0) || 0;
      setTotals({ runs: totalRuns, tokens: totalTokens, cost: totalCost });
    } catch (error) {
      console.error('Failed to fetch cost data:', error);
    } finally {
      setLoading(false);
    }
  }

  const formatDate = (dateStr: any) => {
    if (!dateStr) return '';
    const date = new Date(dateStr as string);
    return period === 'daily'
      ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : period === 'weekly'
      ? `Week ${date.getDate()}`
      : date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Period selector */}
      <div className="flex gap-2">
        {(['daily', 'weekly', 'monthly'] as const).map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              period === p
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {p.charAt(0).toUpperCase() + p.slice(1)}
          </button>
        ))}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="p-4 rounded-lg bg-white border border-gray-200">
          <div className="text-xs text-gray-500 mb-1">Total Runs</div>
          <div className="text-2xl font-semibold">{totals.runs}</div>
        </div>
        <div className="p-4 rounded-lg bg-white border border-gray-200">
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
            <Zap className="w-3 h-3" />
            Total Tokens
          </div>
          <div className="text-2xl font-semibold">
            {(totals.tokens / 1000).toFixed(1)}k
          </div>
        </div>
        <div className="p-4 rounded-lg bg-white border border-gray-200">
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
            <TrendingUp className="w-3 h-3" />
            Total Cost
          </div>
          <div className="text-2xl font-semibold">${totals.cost.toFixed(2)}</div>
        </div>
      </div>

      {/* Chart */}
      {data.length > 0 ? (
        <div className="p-4 rounded-lg bg-white border border-gray-200">
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis
                dataKey="period_start"
                tickFormatter={formatDate}
                tick={{ fontSize: 12 }}
              />
              <YAxis
                tick={{ fontSize: 12 }}
                tickFormatter={(value) => `$${value.toFixed(2)}`}
              />
              <Tooltip
                formatter={(value) => [`$${(value as number)?.toFixed(4) ?? '0.0000'}`, 'Cost']}
                labelFormatter={formatDate}
              />
              <Line
                type="monotone"
                dataKey="total_cost"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={{ fill: '#3b82f6', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="text-center p-8 text-gray-500">
          <p>No cost data available yet</p>
        </div>
      )}
    </div>
  );
}