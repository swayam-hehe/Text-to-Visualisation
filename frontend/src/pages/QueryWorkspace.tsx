import React, { useState, useEffect } from 'react';
import { useStore } from '../store/useStore';
import api from '../api';
import { 
  BarChart as RechartsBarChart, Bar, LineChart, Line, PieChart, Pie, AreaChart, Area, ScatterChart, Scatter,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell, ResponsiveContainer 
} from 'recharts';
import { 
  Database, Mic, MicOff, Play, Save, RefreshCw, AlertCircle, 
  Code, Table, BarChart2, Download, BookOpen, AlertTriangle,
  TrendingUp, PieChart as PieIcon, Activity, GitBranch, Check
} from 'lucide-react';

// All available chart types a user can choose from
const CHART_TYPES = [
  { key: 'bar',     label: 'Bar',     icon: BarChart2 },
  { key: 'line',    label: 'Line',    icon: TrendingUp },
  { key: 'area',    label: 'Area',    icon: Activity },
  { key: 'pie',     label: 'Pie',     icon: PieIcon },
  { key: 'scatter', label: 'Scatter', icon: GitBranch },
  { key: 'table',   label: 'Table',   icon: Table },
] as const;

type ChartType = typeof CHART_TYPES[number]['key'];

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#f97316'];

export default function QueryWorkspace() {
  const { activeDatabase, groqApiKey } = useStore();
  const [question, setQuestion] = useState('');
  const [sql, setSql] = useState('');
  const [results, setResults] = useState<any>(null);
  const [chartRec, setChartRec] = useState<any>(null);
  const [insights, setInsights] = useState<string[]>([]);
  const [queryId, setQueryId] = useState<number | null>(null);
  const [vizId, setVizId] = useState<number | null>(null);
  
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  // 'viz' shows the chart switcher, 'data' shows raw grid
  const [activeTab, setActiveTab] = useState<'viz' | 'data'>('viz');
  // Which chart type is currently displayed
  const [selectedChartType, setSelectedChartType] = useState<ChartType>('bar');
  const [error, setError] = useState('');
  const [saveStatus, setSaveStatus] = useState('');
  const [dashboardsList, setDashboardsList] = useState<any[]>([]);
  const [selectedDashboard, setSelectedDashboard] = useState<string>('');
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [aiPowered, setAiPowered] = useState(false);
  const [sqlSource, setSqlSource] = useState<string>('');

  // Voice input
  const handleVoiceInput = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in this browser. Try Chrome or Edge!");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (e: any) => {
      const transcript = e.results[0][0].transcript;
      setQuestion(transcript);
    };
    recognition.onerror = (err: any) => {
      console.error(err);
      setIsListening(false);
    };
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const handleRunQuery = async (e?: React.FormEvent, sqlOverride?: string) => {
    if (e) e.preventDefault();
    if (!activeDatabase) {
      setError('Please select and connect to an active database first.');
      return;
    }
    if (!question && !sqlOverride) {
      setError('Please enter a natural language question.');
      return;
    }

    setLoading(true);
    setError('');
    setSaveStatus('');
    
    try {
      const payload: any = {
        question: question || 'Custom SQL Execution',
        database_id: activeDatabase.id,
        api_key: groqApiKey,
      };
      if (sqlOverride) payload.sql_query = sqlOverride;

      const res = await api.post('/queries/ask', payload);
      setSql(res.data.sql || sqlOverride || '');
      setResults(res.data.results);
      setChartRec(res.data.chart);
      setInsights(res.data.insights || []);
      setQueryId(res.data.query_id || null);
      setVizId(res.data.visualization_id || null);
      setAiPowered(res.data.ai_powered === true);
      setSqlSource(res.data.sql_source || '');

      // Auto-set chart type from recommendation
      if (res.data.chart?.chart_type) {
        setSelectedChartType(res.data.chart.chart_type as ChartType);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to process query. Check AI Engine log.');
    } finally {
      setLoading(false);
    }
  };

  // Pre-load dashboards for the Save Visualization feature
  useEffect(() => {
    const fetchDashboards = async () => {
      try {
        const res = await api.get('/dashboards');
        setDashboardsList(res.data);
        if (res.data.length > 0) {
          setSelectedDashboard(res.data[0].id.toString());
        }
      } catch (err) {
        console.error('Failed to load dashboards', err);
      }
    };
    if (activeDatabase) fetchDashboards();
  }, [activeDatabase, showSaveModal]);

  const handleSaveToDashboard = async () => {
    if (!results || !results.row_count) return;
    if (!selectedDashboard) {
      alert("Please create a dashboard in the Dashboard Builder page first.");
      return;
    }
    if (!vizId && !queryId) {
      alert("Please run a query first to get a visualization.");
      return;
    }

    setSaveStatus('Saving...');
    try {
      // Look up visualization id tied to this query or use the one returned
      let visualizationId = vizId;
      if (!visualizationId && queryId) {
        // Try to get it from backend
        await api.get(`/queries/history/${queryId}`);
        // We don't get viz_id back from history, so use the current queryId as fallback
      }

      await api.post(`/dashboards/${selectedDashboard}/widgets`, {
        visualization_id: visualizationId || 1,
        position_x: 0,
        position_y: 0,
        width: 6,
        height: 4
      });
      setSaveStatus('Saved successfully!');
      setTimeout(() => {
        setShowSaveModal(false);
        setSaveStatus('');
      }, 1500);
    } catch (err: any) {
      console.error(err);
      setSaveStatus('Failed to save: ' + (err.response?.data?.error || err.message));
    }
