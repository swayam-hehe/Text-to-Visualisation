import React, { useState, useEffect } from 'react';
import api from '../api';
import { useStore } from '../store/useStore';
import { 
  ResponsiveContainer, BarChart, Bar, LineChart, Line, PieChart, Pie, AreaChart, Area,
  ScatterChart, Scatter,
  XAxis, YAxis, CartesianGrid, Tooltip, Cell, Legend
} from 'recharts';
import { 
  Plus, Trash2, ArrowUp, ArrowDown, Grid, HardDrive, RefreshCw, AlertTriangle,
  Settings, Eye, Edit3, Search, TrendingUp, TrendingDown, ArrowLeft,
  FileText, X
} from 'lucide-react';

interface WidgetDataProps {
  widget: any;
  onDelete: (widgetId: number) => void;
  onCustomize: (widget: any) => void;
  isEditMode: boolean;
}

// Re-run the widget's SQL directly against the backend
async function executeWidgetSql(databaseId: number, sql: string): Promise<{ success: boolean; columns: string[]; rows: any[]; error?: string }> {
  try {
    const res = await api.post('/queries/ask', {
      question: '__dashboard_reload__',
      database_id: databaseId,
      sql_query: sql,
    });
    if (res.data && res.data.results) {
      return {
        success: res.data.results.success !== false,
        columns: res.data.results.columns || [],
        rows: res.data.results.rows || [],
      };
    }
    return { success: false, columns: [], rows: [], error: 'Invalid response format' };
  } catch (err: any) {
    return { success: false, columns: [], rows: [], error: err.response?.data?.error || err.message };
  }
}

const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#f97316'];

function formatKpiValue(value: any, columnName: string = '') {
  if (value === null || value === undefined) return '-';
  const num = Number(value);
  if (isNaN(num)) return String(value);

  const colLower = columnName.toLowerCase();
  const isCurrency = colLower.includes('sales') || colLower.includes('revenue') || colLower.includes('amount') || colLower.includes('price') || colLower.includes('cost') || colLower.includes('refund');
  const isPercent = colLower.includes('rate') || colLower.includes('percent') || colLower.includes('share') || colLower.includes('pct');

  let formatted = '';
  if (num >= 1e9) {
    formatted = (num / 1e9).toFixed(1) + 'B';
  } else if (num >= 1e6) {
    formatted = (num / 1e6).toFixed(1) + 'M';
  } else if (num >= 1e3) {
    formatted = (num / 1e3).toFixed(1) + 'K';
  } else {
    formatted = num % 1 === 0 ? num.toString() : num.toFixed(2);
  }

  if (isCurrency) {
    return '$' + formatted;
  }
  if (isPercent) {
    return formatted + '%';
  }
  return formatted;
}

function renderChart(chartType: string, xAxis: string, yAxis: string[], data: any[], customColors?: string[]) {
  const colors = customColors && customColors.length > 0 ? customColors : CHART_COLORS;

  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-slate-500 text-xs">
        No records to display.
      </div>
    );
  }

  // Fallbacks for chart variables if undefined
  const xKey = xAxis || Object.keys(data[0])[0];
  const yKeys = yAxis && yAxis.length > 0 ? yAxis : [Object.keys(data[0]).find(k => typeof data[0][k] === 'number') || Object.keys(data[0])[1]];

  switch (chartType) {
    case 'kpi': {
      const kpiKey = yKeys[0] || '';
      if (!kpiKey) {
        return (
          <div className="flex items-center justify-center h-full text-slate-500 text-xs">
            Select a metric to view KPI status.
          </div>
        );
      }

      const values = data.map(r => Number(r[kpiKey])).filter(v => !isNaN(v));
      const latestValue = values[values.length - 1] ?? 0;
      const sum = values.reduce((a, b) => a + b, 0);
      const firstValue = values[0] ?? 0;

      const displayValue = data.length === 1 ? latestValue : sum;
      const displayLabel = data.length === 1 ? 'Value' : 'Total Aggregate';

      let percentageChange = 0;
      if (data.length > 1 && firstValue !== 0) {
        percentageChange = ((latestValue - firstValue) / Math.abs(firstValue)) * 100;
      }

      return (
        <div className="flex flex-col justify-between h-full p-1.5 relative overflow-hidden">
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">
              {kpiKey.replace(/_/g, ' ')} ({displayLabel})
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white tracking-tight">
                {formatKpiValue(displayValue, kpiKey)}
              </span>
              {data.length > 1 && percentageChange !== 0 && (
                <span className={`text-[10px] font-bold flex items-center gap-0.5 px-1.5 py-0.5 rounded-full ${
                  percentageChange > 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                }`}>
                  {percentageChange > 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {percentageChange > 0 ? '+' : ''}{percentageChange.toFixed(1)}%
                </span>
              )}
            </div>
          </div>

          {data.length > 1 && (
            <div className="h-14 w-full mt-3 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="kpiSparkGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={percentageChange >= 0 ? '#10b981' : '#ef4444'} stopOpacity={0.25} />
                      <stop offset="95%" stopColor={percentageChange >= 0 ? '#10b981' : '#ef4444'} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Tooltip
                    contentStyle={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)', color: 'var(--slate-100)', fontSize: 9, padding: '4px' }}
                    labelStyle={{ fontSize: 9 }}
                  />
                  <Area
                    type="monotone"
                    dataKey={kpiKey}
                    stroke={percentageChange >= 0 ? '#10b981' : '#ef4444'}
                    strokeWidth={1.8}
                    fillOpacity={1}
                    fill="url(#kpiSparkGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      );
    }
    case 'bar':
      return (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--slate-700)" />
            <XAxis dataKey={xKey} stroke="var(--slate-400)" tick={{ fontSize: 9 }} />
            <YAxis stroke="var(--slate-400)" tick={{ fontSize: 9 }} />
            <Tooltip contentStyle={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)', color: 'var(--slate-100)', fontSize: 10 }} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            {yKeys.map((yKey, idx) => (
              <Bar key={yKey} dataKey={yKey} fill={colors[idx % colors.length]} radius={[2, 2, 0, 0]} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      );
    case 'line':
      return (
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--slate-700)" />
            <XAxis dataKey={xKey} stroke="var(--slate-400)" tick={{ fontSize: 9 }} />
            <YAxis stroke="var(--slate-400)" tick={{ fontSize: 9 }} />
            <Tooltip contentStyle={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)', color: 'var(--slate-100)', fontSize: 10 }} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            {yKeys.map((yKey, idx) => (
              <Line key={yKey} type="monotone" dataKey={yKey} stroke={colors[idx % colors.length]} strokeWidth={2} dot={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      );
    case 'area':
      return (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              {colors.map((color, idx) => (
                <linearGradient key={`grad-${idx}`} id={`dbGrad-${idx}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--slate-700)" />
            <XAxis dataKey={xKey} stroke="var(--slate-400)" tick={{ fontSize: 9 }} />
            <YAxis stroke="var(--slate-400)" tick={{ fontSize: 9 }} />
            <Tooltip contentStyle={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)', color: 'var(--slate-100)', fontSize: 10 }} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            {yKeys.map((yKey, idx) => (
              <Area key={yKey} type="monotone" dataKey={yKey} stroke={colors[idx % colors.length]} fill={`url(#dbGrad-${idx})`} strokeWidth={2} />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      );
    case 'pie':
      return (
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              outerRadius="55%"
              dataKey={yKeys[0]}
              nameKey={xKey}
              label={({ name, percent }) => `${name}: ${percent ? (percent * 100).toFixed(0) : 0}%`}
              labelLine={false}
            >
              {data.map((_, index) => (
                <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)', color: 'var(--slate-100)', fontSize: 10 }} />
          </PieChart>
        </ResponsiveContainer>
