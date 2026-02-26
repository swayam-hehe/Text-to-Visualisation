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
      );
    case 'scatter':
      return (
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--slate-700)" />
            <XAxis type="number" dataKey={xKey} stroke="var(--slate-400)" tick={{ fontSize: 9 }} />
            <YAxis type="number" dataKey={yKeys[0]} stroke="var(--slate-400)" tick={{ fontSize: 9 }} />
            <Tooltip contentStyle={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)', color: 'var(--slate-100)', fontSize: 10 }} />
            <Scatter data={data} fill={colors[0]} />
          </ScatterChart>
        </ResponsiveContainer>
      );
    default:
      return (
        <div className="overflow-auto h-full">
          <table className="w-full text-left text-[10px] border-collapse">
            <thead>
              <tr className="border-b border-darkBorder text-slate-400">
                {Object.keys(data[0] || {}).map(col => (
                  <th key={col} className="pb-2 px-2">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-darkBorder/30">
              {data.slice(0, 30).map((row, ri) => (
                <tr key={ri} className="hover:bg-darkSidebar/20">
                  {Object.keys(data[0]).map(col => (
                    <td key={col} className="py-1.5 px-2 text-slate-300">{row[col] === null ? '-' : String(row[col])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

// Sub-component to fetch data and render a chart for a specific widget
function DashboardWidget({ widget, onDelete, onCustomize, isEditMode }: WidgetDataProps) {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Extract config with fallbacks
  const config = widget.visualization.chart_config || {};
  const chart_type = config.chart_type || widget.visualization.chart_type || 'bar';
  const x_axis = config.x_axis || '';
  const y_axis = Array.isArray(config.y_axis) ? config.y_axis : (config.y_axis ? [config.y_axis] : []);
  const customColors = config.colors || [];

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      const result = await executeWidgetSql(widget.query.database_id, widget.query.generated_sql);
      if (result.success) {
        setData(result.rows);
      } else {
        setError(result.error || 'Query failed');
      }
      setLoading(false);
    };
    load();
  }, [widget.query.generated_sql, widget.query.database_id]);

  return (
    <div className="w-full h-full flex flex-col">
      <div className="flex justify-between items-start mb-2 shrink-0">
        <div className="min-w-0 pr-2">
          <h4 className="font-bold text-slate-200 text-xs truncate" title={widget.query.question}>
            {widget.query.question === '__dashboard_reload__' ? 'Dashboard Chart' : widget.query.question}
          </h4>
          <p className="text-[10px] text-slate-500 italic mt-0.5 capitalize">
            {chart_type} chart
          </p>
        </div>
        {isEditMode && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => onCustomize(widget)}
              className="text-slate-500 hover:text-blue-400 p-1 hover:bg-blue-500/10 rounded-lg transition-colors"
              title="Customize settings"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onDelete(widget.id)}
              className="text-slate-500 hover:text-red-400 p-1 hover:bg-red-500/10 rounded-lg transition-colors"
              title="Remove widget"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 bg-darkBg/30 border border-darkBorder/40 rounded-xl p-2">
        {loading ? (
          <div className="flex items-center justify-center h-full text-slate-500 text-xs gap-2">
            <RefreshCw className="w-4 h-4 animate-spin" /> Loading data...
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-full p-4 text-center text-xs text-red-400 gap-2">
            <AlertTriangle className="w-5 h-5 text-red-500" />
            <p>{error}</p>
          </div>
        ) : (
          renderChart(chart_type, x_axis, y_axis, data, customColors)
        )}
      </div>
    </div>
  );
}

export default function DashboardBuilder() {
  const { dashboards, setDashboards, activeDatabase, groqApiKey } = useStore();
  const [activeDashboardId, setActiveDashboardId] = useState<number | null>(null);
  const [dashboardDetails, setDashboardDetails] = useState<any>(null);
  
  const [newDashName, setNewDashName] = useState('');
  const [newDashDesc, setNewDashDesc] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Sider drawer options (Right drawer sliding panel inside canvas editor)
  const [drawerTab, setDrawerTab] = useState<'import' | 'ai'>('import');
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [isEditMode, setIsEditMode] = useState<boolean>(true);
  const [historyQueries, setHistoryQueries] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // AI Assistant Box
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiCreating, setAiCreating] = useState(false);

  // AI Dashboard Summary State
  const [aiNarrative, setAiNarrative] = useState('');
  const [loadingNarrative, setLoadingNarrative] = useState(false);
  const [narrativeOpen, setNarrativeOpen] = useState(false);

  // Widget Customizer modal state
  const [editingWidget, setEditingWidget] = useState<any>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editChartType, setEditChartType] = useState('bar');
  const [editXAxis, setEditXAxis] = useState('');
  const [editYAxis, setEditYAxis] = useState<string[]>([]);
  const [editColorTheme, setEditColorTheme] = useState('blue');
  const [editColumns, setEditColumns] = useState<string[]>([]);
  const [loadingModalCols, setLoadingModalCols] = useState(false);

  const fetchDashboards = async () => {
    try {
      const res = await api.get('/dashboards');
      setDashboards(res.data);
      // Keep activeDashboardId as null on initial load to display portal list!
    } catch (err) {
      console.error(err);
    }
  };

  const fetchQueryHistory = async () => {
    try {
      const res = await api.get('/queries/history');
      const successful = res.data.filter((q: any) => q.status === 'success');
      setHistoryQueries(successful);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDashboards();
    fetchQueryHistory();
  }, []);

  const loadDashboardDetails = async (id: number) => {
    setLoading(true);
    setError('');
    setAiNarrative(''); 
    setNarrativeOpen(false);
    setIsDrawerOpen(false); // Reset drawer
    try {
      const res = await api.get(`/dashboards/${id}`);
      setDashboardDetails(res.data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch dashboard layout detail.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeDashboardId) {
      loadDashboardDetails(activeDashboardId);
    } else {
      setDashboardDetails(null);
    }
  }, [activeDashboardId]);

  const handleRecommendDashboard = async () => {
    if (!activeDatabase) return;
    setGenerating(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.post('/dashboards/recommend', {
        database_id: activeDatabase.id,
        api_key: groqApiKey
      });
      if (res.data && res.data.dashboard_id) {
        setSuccess('AI recommended dashboard generated successfully!');
        await fetchDashboards();
        setActiveDashboardId(res.data.dashboard_id);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to auto-generate recommended dashboard.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateDashboard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDashName.trim()) return;

    setError('');
    setSuccess('');
    try {
      const res = await api.post('/dashboards', {
        name: newDashName,
        description: newDashDesc
      });
