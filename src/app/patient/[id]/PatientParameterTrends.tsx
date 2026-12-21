'use client';

import React, { useState, useMemo } from 'react';
import { LabReport, Prescription } from '@/types';
import {
  extractPatientParameterTrends,
  CanonicalParameter,
  ParameterDataPoint,
  ClinicalAnomalyAlert,
} from '@/lib/clinical/parameter-trends';
import {
  Activity,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertTriangle,
  AlertCircle,
  Calendar,
  Layers,
  Table as TableIcon,
  Search,
  Filter,
  Copy,
  Check,
  ChevronDown,
  Sparkles,
  Droplet,
  Heart,
  Scale,
  Thermometer,
  ShieldAlert,
  Info,
} from 'lucide-react';

interface PatientParameterTrendsProps {
  labReports: LabReport[];
  prescriptions: Prescription[];
  patientName: string;
  patientGender?: string;
  onOpenLabEntry?: () => void;
}

export function PatientParameterTrends({
  labReports,
  prescriptions,
  patientName,
  patientGender,
  onOpenLabEntry,
}: PatientParameterTrendsProps) {
  // Extract and calculate all parameter trends
  const { parameters, categoryMap, anomalies, allDates } = useMemo(
    () => extractPatientParameterTrends({ labReports, prescriptions, patientGender }),
    [labReports, prescriptions, patientGender]
  );

  // Active view tab: 'chart' | 'flowsheet' | 'anomalies'
  const [activeView, setActiveView] = useState<'chart' | 'flowsheet' | 'anomalies'>('chart');

  // Currently selected primary parameter key (default to 'hb' if available, else first parameter)
  const defaultKey = useMemo(() => {
    if (parameters.some((p) => p.key === 'hb')) return 'hb';
    if (parameters.some((p) => p.key === 'creatinine')) return 'creatinine';
    if (parameters.length > 0) return parameters[0].key;
    return 'hb';
  }, [parameters]);

  const [selectedKey, setSelectedKey] = useState<string>(defaultKey);

  // Optional secondary parameter key for dual-parameter comparative graphing
  const [compareKey, setCompareKey] = useState<string>('none');

  // Time horizon filter: 'all' | '1y' | '6m' | '30d'
  const [timeFilter, setTimeFilter] = useState<'all' | '1y' | '6m' | '30d'>('all');

  // Parameter search query in selector dropdown
  const [searchQuery, setSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // Hovered data point for chart tooltip
  const [hoveredPoint, setHoveredPoint] = useState<ParameterDataPoint | null>(null);

  // Copy flowsheet feedback
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [renderNow] = useState(() => Date.now());

  // Selected parameter objects
  const primaryParam = parameters.find((p) => p.key === selectedKey) || parameters[0];
  const compareParam = compareKey !== 'none' ? parameters.find((p) => p.key === compareKey) : null;

  // Filter points based on selected time horizon
  const filterPointsByTime = (points: ParameterDataPoint[]) => {
    if (timeFilter === 'all') return points;
    const cutoffMap = {
      '30d': 30 * 24 * 60 * 60 * 1000,
      '6m': 180 * 24 * 60 * 60 * 1000,
      '1y': 365 * 24 * 60 * 60 * 1000,
    };
    const cutoff = renderNow - cutoffMap[timeFilter];
    const filtered = points.filter((p) => p.timestamp >= cutoff);
    return filtered.length > 0 ? filtered : points; // Fallback to all points if none in window
  };

  const activePoints = primaryParam ? filterPointsByTime(primaryParam.points) : [];
  const comparePoints = compareParam ? filterPointsByTime(compareParam.points) : [];

  // Filter parameters matching search query
  const filteredParameters = useMemo(() => {
    if (!searchQuery.trim()) return parameters;
    const q = searchQuery.toLowerCase();
    return parameters.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.key.toLowerCase().includes(q)
    );
  }, [parameters, searchQuery]);

  // Quick select pills: Hemoglobin (Hb), Creatinine, TLC/WBC, Platelets, Sugar (FBS/RBS), Blood Pressure, Weight
  const quickPillKeys = ['hb', 'creatinine', 'wbc', 'platelets', 'fbs', 'hba1c', 'rbs', 'bp_systolic', 'weight'];

  // Handle Flowsheet Copy
  const handleCopyFlowsheet = () => {
    if (parameters.length === 0) return;
    const lines: string[] = [];
    lines.push(`CLINICAL PARAMETER FLOWSHEET — ${patientName.toUpperCase()}`);
    lines.push(`Generated: ${new Date().toLocaleDateString()}`);
    lines.push('------------------------------------------------------------');

    parameters.forEach((param) => {
      const pointSummaries = param.points.map((p) => `${p.date}: ${p.value} ${p.unit} (${p.flag})`).join(' | ');
      lines.push(`${param.displayName} (${param.standardUnit}): ${pointSummaries}`);
    });

    navigator.clipboard.writeText(lines.join('\n'));
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2500);
  };

  // If no parameters at all exist
  if (parameters.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
          <Droplet className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-slate-800">No Patient Parameters Recorded Yet</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
          Diagnostic laboratory investigations (such as Hemoglobin Hb, CBC, Renal, Liver, Blood Sugars) and vital signs
          entered during OPD consultations or IPD rounds will automatically generate longitudinal trend curves here.
        </p>
        {onOpenLabEntry && (
          <button
            onClick={onOpenLabEntry}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium rounded-lg shadow-xs transition"
          >
            <Activity className="w-4 h-4" />
            <span>Enter Diagnostic Lab Results</span>
          </button>
        )}
      </div>
    );
  }

  // Chart Dimensions & Calculations
  const chartWidth = 760;
  const chartHeight = 280;
  const padding = { top: 30, right: 35, bottom: 45, left: 55 };
  const plotWidth = chartWidth - padding.left - padding.right;
  const plotHeight = chartHeight - padding.top - padding.bottom;

  // Determine Y-axis domain
  let yMin = primaryParam ? primaryParam.stats.min : 0;
  let yMax = primaryParam ? primaryParam.stats.max : 100;

  // Expand bounds to include reference range if defined
  if (primaryParam?.refMin !== null && primaryParam?.refMin !== undefined) {
    yMin = Math.min(yMin, primaryParam.refMin);
  }
  if (primaryParam?.refMax !== null && primaryParam?.refMax !== undefined) {
    yMax = Math.max(yMax, primaryParam.refMax);
  }

  // Include compare param bounds if present
  if (compareParam) {
    yMin = Math.min(yMin, compareParam.stats.min);
    yMax = Math.max(yMax, compareParam.stats.max);
    if (compareParam.refMin !== null) yMin = Math.min(yMin, compareParam.refMin);
    if (compareParam.refMax !== null) yMax = Math.max(yMax, compareParam.refMax);
  }

  // Add 15% breathing room top and bottom
  const ySpan = yMax - yMin === 0 ? 10 : yMax - yMin;
  const domainMin = Math.max(0, Math.floor((yMin - ySpan * 0.15) * 10) / 10);
  const domainMax = Math.ceil((yMax + ySpan * 0.15) * 10) / 10;
  const domainSpan = domainMax - domainMin || 1;

  // Coordinate mapping
  const getY = (val: number) => {
    const clamped = Math.max(domainMin, Math.min(domainMax, val));
    return padding.top + plotHeight - ((clamped - domainMin) / domainSpan) * plotHeight;
  };

  const getX = (index: number, total: number) => {
    if (total <= 1) return padding.left + plotWidth / 2;
    return padding.left + (index / (total - 1)) * plotWidth;
  };

  // Generate SVG Points
  const svgPoints = activePoints.map((p, idx) => ({
    x: getX(idx, activePoints.length),
    y: getY(p.value),
    point: p,
  }));

  const linePath = svgPoints.reduce((acc, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`), '');

  const areaPath =
    svgPoints.length > 0
      ? `${linePath} L ${svgPoints[svgPoints.length - 1].x} ${padding.top + plotHeight} L ${svgPoints[0].x} ${
          padding.top + plotHeight
        } Z`
      : '';

  // Generate Compare SVG Points
  const compareSvgPoints = comparePoints.map((p, idx) => ({
    x: getX(idx, comparePoints.length),
    y: getY(p.value),
    point: p,
  }));
  const compareLinePath = compareSvgPoints.reduce(
    (acc, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`),
    ''
  );

  // Y-axis tick intervals (5 evenly spaced ticks)
  const yTicks = [0, 0.25, 0.5, 0.75, 1.0].map((frac) => {
    const val = Math.round((domainMin + frac * domainSpan) * 10) / 10;
    return { val, y: getY(val) };
  });

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Header Bar */}
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-rose-600 flex items-center justify-center text-white shadow-xs">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-900 text-base">Longitudinal Parameter Trends & Timeline</h3>
              <span className="text-[11px] font-semibold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full">
                {parameters.length} Active Parameters
              </span>
              {anomalies.length > 0 && (
                <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full flex items-center gap-1 animate-pulse">
                  <AlertTriangle className="w-3 h-3 text-amber-600" />
                  {anomalies.length} Anomaly {anomalies.length === 1 ? 'Alert' : 'Alerts'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Serial trend curves of Hemoglobin (Hb), CBC, Renal, Liver, Glycemic, and vital indicators for{' '}
              <strong className="text-slate-700">{patientName}</strong>
            </p>
          </div>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center bg-slate-200/80 p-0.5 rounded-lg text-xs font-medium">
          <button
            onClick={() => setActiveView('chart')}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition ${
              activeView === 'chart' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-rose-600" />
            <span>Trend Graph</span>
          </button>
          <button
            onClick={() => setActiveView('flowsheet')}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition ${
              activeView === 'flowsheet'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TableIcon className="w-3.5 h-3.5 text-blue-600" />
            <span>Flowsheet Matrix</span>
          </button>
          {anomalies.length > 0 && (
            <button
              onClick={() => setActiveView('anomalies')}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition ${
                activeView === 'anomalies'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              <span>Anomalies ({anomalies.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Critical Anomaly Alert Banner (if any) */}
      {anomalies.length > 0 && activeView === 'chart' && (
        <div className="bg-amber-50 border-b border-amber-200 px-5 py-2.5 flex items-center justify-between text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Clinical Alert:</strong> {anomalies[0].title} — {anomalies[0].message}
            </span>
          </div>
          {anomalies.length > 1 && (
            <button
              onClick={() => setActiveView('anomalies')}
              className="font-semibold text-amber-800 underline hover:text-amber-900 shrink-0 ml-3"
            >
              View all {anomalies.length} alerts →
            </button>
          )}
        </div>
      )}

      {/* VIEW 1: INTERACTIVE TREND GRAPH */}
      {activeView === 'chart' && (
        <div className="p-5 space-y-4">
          {/* Quick Parameter Pills & Search Selector */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">
                  Quick Select:
                </span>
                {quickPillKeys.map((k) => {
                  const p = parameters.find((param) => param.key === k);
                  if (!p) return null;
                  const isSelected = selectedKey === k;
                  return (
                    <button
                      key={k}
                      onClick={() => {
                        setSelectedKey(k);
                        if (compareKey === k) setCompareKey('none');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-rose-50 border-rose-500 text-rose-700 shadow-xs font-semibold'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: isSelected ? p.color : '#94a3b8' }}
                      />
                      <span>{p.displayName}</span>
                      <span className="text-[10px] text-slate-400 font-mono">({p.points.length})</span>
                    </button>
                  );
                })}
              </div>

              {/* Time Window Buttons */}
              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-xs font-medium">
                {(['all', '1y', '6m', '30d'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTimeFilter(t)}
                    className={`px-2 py-0.5 rounded transition ${
                      timeFilter === t ? 'bg-white text-slate-900 font-semibold shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {t === 'all' ? 'All Time' : t === '1y' ? '1 Year' : t === '6m' ? '6 Months' : '30 Days'}
                  </button>
                ))}
              </div>
            </div>

            {/* Dropdown Selector for All Parameters & Multi-comparison */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {/* Primary Parameter Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 flex items-center gap-2 hover:bg-slate-50 shadow-2xs"
                >
                  <Filter className="w-3.5 h-3.5 text-slate-500" />
                  <span>Parameter: {primaryParam?.displayName || 'Select Parameter'}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {isDropdownOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-72 bg-white border border-slate-200 rounded-xl shadow-xl z-30 p-2 text-xs">
                    <div className="relative mb-2">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        placeholder="Search parameters..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:ring-1 focus:ring-rose-500"
                        autoFocus
                      />
                    </div>
                    <div className="max-h-60 overflow-y-auto space-y-1">
                      {filteredParameters.map((p) => (
                        <div
                          key={p.key}
                          onClick={() => {
                            setSelectedKey(p.key);
                            if (compareKey === p.key) setCompareKey('none');
                            setIsDropdownOpen(false);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg flex items-center justify-between cursor-pointer transition ${
                            selectedKey === p.key ? 'bg-rose-50 text-rose-700 font-semibold' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                            <span className="truncate">{p.displayName}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-mono shrink-0 ml-2">
                            {p.points.length} {p.points.length === 1 ? 'test' : 'tests'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Compare Secondary Parameter Dropdown */}
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className="text-slate-400 font-medium">Compare with:</span>
                <select
                  value={compareKey}
                  onChange={(e) => setCompareKey(e.target.value)}
                  className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 outline-none focus:ring-1 focus:ring-rose-500 shadow-2xs"
                >
                  <option value="none">None (Single Curve)</option>
                  {parameters
                    .filter((p) => p.key !== selectedKey)
                    .map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.displayName} ({p.standardUnit})
                      </option>
                    ))}
                </select>
              </div>

              {/* Current Reference Range Badge */}
              {primaryParam?.defaultRefRange && (
                <div className="ml-auto flex items-center gap-1 text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                  <Info className="w-3 h-3 text-slate-400" />
                  <span>Normal Reference Range:</span>
                  <strong className="text-slate-700">
                    {primaryParam.defaultRefRange} {primaryParam.standardUnit}
                  </strong>
                </div>
              )}
            </div>
          </div>

          {/* SVG Line & Area Chart Canvas */}
          <div className="relative bg-slate-900 rounded-xl p-4 overflow-hidden border border-slate-800 shadow-inner">
            {/* Subtle background glow */}
            <div
              className="absolute -top-10 -right-10 w-48 h-48 rounded-full opacity-10 blur-2xl pointer-events-none"
              style={{ backgroundColor: primaryParam?.color || '#e11d48' }}
            />

            {activePoints.length > 0 ? (
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-64 select-none">
                <defs>
                  {/* Primary Area Gradient */}
                  <linearGradient id="primaryAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={primaryParam?.color || '#e11d48'} stopOpacity="0.35" />
                    <stop offset="100%" stopColor={primaryParam?.color || '#e11d48'} stopOpacity="0.0" />
                  </linearGradient>

                  {/* Normal Reference Range Shaded Corridor (Emerald) */}
                  <linearGradient id="refRangeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.12" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.06" />
                  </linearGradient>
                </defs>

                {/* Shaded Reference Range Corridor (Safe normal corridor) */}
                {primaryParam?.refMin !== null &&
                  primaryParam?.refMax !== null &&
                  primaryParam?.refMin !== undefined &&
                  primaryParam?.refMax !== undefined && (
                    <g>
                      <rect
                        x={padding.left}
                        y={getY(primaryParam.refMax)}
                        width={plotWidth}
                        height={Math.max(2, getY(primaryParam.refMin) - getY(primaryParam.refMax))}
                        fill="url(#refRangeGrad)"
                      />
                      {/* Upper Ref Line */}
                      <line
                        x1={padding.left}
                        y1={getY(primaryParam.refMax)}
                        x2={chartWidth - padding.right}
                        y2={getY(primaryParam.refMax)}
                        stroke="#10b981"
                        strokeDasharray="4 3"
                        strokeWidth="1"
                        strokeOpacity="0.4"
                      />
                      {/* Lower Ref Line */}
                      <line
                        x1={padding.left}
                        y1={getY(primaryParam.refMin)}
                        x2={chartWidth - padding.right}
                        y2={getY(primaryParam.refMin)}
                        stroke="#10b981"
                        strokeDasharray="4 3"
                        strokeWidth="1"
                        strokeOpacity="0.4"
                      />
                      <text
                        x={chartWidth - padding.right + 4}
                        y={getY(primaryParam.refMax) + 3}
                        fill="#10b981"
                        fontSize="8.5"
                        fontWeight="semibold"
                        textAnchor="start"
                        opacity="0.8"
                      >
                        Max {primaryParam.refMax}
                      </text>
                      <text
                        x={chartWidth - padding.right + 4}
                        y={getY(primaryParam.refMin) + 3}
                        fill="#10b981"
                        fontSize="8.5"
                        fontWeight="semibold"
                        textAnchor="start"
                        opacity="0.8"
                      >
                        Min {primaryParam.refMin}
                      </text>
                    </g>
                  )}

                {/* Y-Axis Grid Lines & Tick Labels */}
                {yTicks.map((tick, i) => (
                  <g key={`ytick-${i}`}>
                    <line
                      x1={padding.left}
                      y1={tick.y}
                      x2={chartWidth - padding.right}
                      y2={tick.y}
                      stroke="#334155"
                      strokeDasharray="2 3"
                      strokeWidth="0.7"
                    />
                    <text
                      x={padding.left - 8}
                      y={tick.y + 3.5}
                      fontSize="9"
                      fill="#94a3b8"
                      textAnchor="end"
                      fontFamily="monospace"
                    >
                      {tick.val}
                    </text>
                  </g>
                ))}

                {/* X-Axis Dates & Vertical Guidelines */}
                {svgPoints.map((p, i) => (
                  <g key={`xtick-${i}`}>
                    <line
                      x1={p.x}
                      y1={padding.top}
                      x2={p.x}
                      y2={chartWidth - padding.bottom}
                      stroke="#1e293b"
                      strokeWidth="1"
                    />
                    <text
                      x={p.x}
                      y={chartHeight - 16}
                      fontSize="9"
                      fill="#94a3b8"
                      textAnchor="middle"
                      fontFamily="monospace"
                    >
                      {p.point.date}
                    </text>
                  </g>
                ))}

                {/* Secondary Compare Line Path */}
                {compareParam && compareSvgPoints.length > 1 && (
                  <path
                    d={compareLinePath}
                    fill="none"
                    stroke={compareParam.color}
                    strokeWidth="2"
                    strokeDasharray="5 3"
                    strokeLinecap="round"
                  />
                )}

                {/* Secondary Compare Points */}
                {compareParam &&
                  compareSvgPoints.map((p, i) => (
                    <circle
                      key={`compare-pt-${i}`}
                      cx={p.x}
                      cy={p.y}
                      r="4"
                      fill={compareParam.color}
                      stroke="#0f172a"
                      strokeWidth="1.5"
                    />
                  ))}

                {/* Primary Parameter Shaded Area */}
                {svgPoints.length > 1 && <path d={areaPath} fill="url(#primaryAreaGrad)" />}

                {/* Primary Parameter Line */}
                {svgPoints.length > 1 && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke={primaryParam?.color || '#e11d48'}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Interactive Points */}
                {svgPoints.map((p, i) => {
                  const isAbnormal = p.point.flag === 'HIGH' || p.point.flag === 'LOW' || p.point.flag === 'CRITICAL';
                  const isHovered = hoveredPoint?.timestamp === p.point.timestamp;

                  return (
                    <g
                      key={`pt-${i}`}
                      className="cursor-pointer transition-all"
                      onMouseEnter={() => setHoveredPoint(p.point)}
                      onMouseLeave={() => setHoveredPoint(null)}
                    >
                      {/* Pulse ring on abnormal points */}
                      {isAbnormal && (
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={isHovered ? 12 : 8}
                          fill={p.point.flag === 'CRITICAL' ? '#ef4444' : '#f59e0b'}
                          fillOpacity="0.25"
                          className="animate-ping"
                        />
                      )}

                      {/* Main node circle */}
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={isHovered ? 7 : 5}
                        fill={isAbnormal ? '#ef4444' : primaryParam?.color || '#e11d48'}
                        stroke="#ffffff"
                        strokeWidth={isHovered ? 2.5 : 2}
                      />

                      {/* Value label directly above point */}
                      <text
                        x={p.x}
                        y={p.y - 10}
                        fontSize="10"
                        fontWeight="bold"
                        fontFamily="monospace"
                        fill={isAbnormal ? '#f87171' : '#ffffff'}
                        textAnchor="middle"
                      >
                        {p.point.value}
                      </text>
                    </g>
                  );
                })}
              </svg>
            ) : (
              <div className="h-64 flex items-center justify-center text-slate-500 text-xs">
                No data points found for this parameter in the selected timeframe.
              </div>
            )}

            {/* Hover Tooltip Overlay Banner */}
            {hoveredPoint && (
              <div className="absolute top-4 right-4 bg-slate-950/90 border border-slate-700/80 rounded-xl p-3 text-xs text-white shadow-2xl backdrop-blur-md max-w-xs animate-in fade-in-50">
                <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5 mb-1.5">
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{hoveredPoint.date}</span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      hoveredPoint.flag === 'NORMAL'
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        : hoveredPoint.flag === 'CRITICAL'
                        ? 'bg-rose-950 text-rose-300 border border-rose-700 animate-pulse'
                        : 'bg-amber-950 text-amber-300 border border-amber-700'
                    }`}
                  >
                    {hoveredPoint.flag}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="text-base font-bold text-white font-mono">
                    {hoveredPoint.value} <span className="text-xs font-normal text-slate-400">{hoveredPoint.unit}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Reference: <span className="text-slate-300">{hoveredPoint.referenceRange}</span>
                  </div>
                  {hoveredPoint.testName && (
                    <div className="text-[11px] text-slate-400">
                      Study: <span className="text-slate-300">{hoveredPoint.testName}</span>
                    </div>
                  )}
                  {hoveredPoint.reportNo && (
                    <div className="text-[11px] text-slate-400">
                      Report ID: <span className="text-slate-300 font-mono">{hoveredPoint.reportNo}</span>
                    </div>
                  )}
                  {hoveredPoint.notes && (
                    <div className="text-[11px] text-slate-300 italic pt-1 border-t border-slate-800 mt-1">
                      "{hoveredPoint.notes}"
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Statistical Callouts & Delta Banner */}
          {primaryParam && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              {/* Latest Value & Trend */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="text-[11px] font-medium text-slate-500">Latest Recorded</div>
                <div className="text-lg font-bold text-slate-900 font-mono mt-0.5">
                  {primaryParam.latestPoint ? primaryParam.latestPoint.value : '—'}{' '}
                  <span className="text-xs font-normal text-slate-500">{primaryParam.standardUnit}</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {primaryParam.latestPoint ? primaryParam.latestPoint.date : 'No date'}
                </div>
              </div>

              {/* Delta Change from Previous */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="text-[11px] font-medium text-slate-500">Delta from Previous</div>
                {primaryParam.delta ? (
                  <div className="mt-0.5">
                    <div
                      className={`text-lg font-bold font-mono flex items-center gap-1 ${
                        primaryParam.delta.direction === 'RISING'
                          ? 'text-rose-600'
                          : primaryParam.delta.direction === 'FALLING'
                          ? 'text-sky-600'
                          : 'text-slate-700'
                      }`}
                    >
                      {primaryParam.delta.direction === 'RISING' && <TrendingUp className="w-4 h-4" />}
                      {primaryParam.delta.direction === 'FALLING' && <TrendingDown className="w-4 h-4" />}
                      {primaryParam.delta.direction === 'STABLE' && <Minus className="w-4 h-4" />}
                      <span>
                        {primaryParam.delta.absolute > 0 ? `+${primaryParam.delta.absolute}` : primaryParam.delta.absolute}{' '}
                        {primaryParam.standardUnit}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {primaryParam.delta.percent > 0 ? `+${primaryParam.delta.percent}%` : `${primaryParam.delta.percent}%`}{' '}
                      change
                    </div>
                  </div>
                ) : (
                  <div className="text-sm font-semibold text-slate-400 mt-1">Single test only</div>
                )}
              </div>

              {/* Range: Min / Max */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="text-[11px] font-medium text-slate-500">Historical Min — Max</div>
                <div className="text-lg font-bold text-slate-900 font-mono mt-0.5">
                  {primaryParam.stats.min} — {primaryParam.stats.max}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  Across {primaryParam.stats.count} serial recordings
                </div>
              </div>

              {/* Average */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="text-[11px] font-medium text-slate-500">Longitudinal Average</div>
                <div className="text-lg font-bold text-slate-900 font-mono mt-0.5">
                  {primaryParam.stats.avg}{' '}
                  <span className="text-xs font-normal text-slate-500">{primaryParam.standardUnit}</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">Mean physiological baseline</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: LONGITUDINAL FLOWSHEET MATRIX */}
      {activeView === 'flowsheet' && (
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Serial Flowsheet Matrix</h4>
              <p className="text-xs text-slate-500">
                Matrix overview of all clinical investigations and vitals aligned chronologically across visits.
              </p>
            </div>
            <button
              onClick={handleCopyFlowsheet}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
            >
              {copyFeedback ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copyFeedback ? 'Copied to Clipboard' : 'Copy Flowsheet Summary'}</span>
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/90 text-slate-700 border-b border-slate-200 font-semibold">
                  <th className="py-2.5 px-3 sticky left-0 bg-slate-100 z-10 min-w-[200px]">Parameter</th>
                  <th className="py-2.5 px-3 min-w-[100px]">Ref Range</th>
                  {allDates.map((d) => (
                    <th key={d} className="py-2.5 px-3 text-center min-w-[100px] font-mono text-[11px]">
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {Object.entries(categoryMap).map(([category, catParams]) => (
                  <React.Fragment key={category}>
                    <tr className="bg-slate-50/80 font-bold text-slate-600 uppercase tracking-wider text-[10px]">
                      <td colSpan={2 + allDates.length} className="py-1.5 px-3">
                        {category} ({catParams.length})
                      </td>
                    </tr>
                    {catParams.map((param) => (
                      <tr key={param.key} className="hover:bg-slate-50/50 transition">
                        <td className="py-2 px-3 sticky left-0 bg-white font-medium text-slate-800 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: param.color }} />
                          <span>{param.displayName}</span>
                        </td>
                        <td className="py-2 px-3 text-slate-500 text-[11px] font-mono">
                          {param.defaultRefRange} {param.standardUnit}
                        </td>
                        {allDates.map((d) => {
                          const point = param.points.find((pt) => pt.date === d);
                          if (!point) {
                            return (
                              <td key={d} className="py-2 px-3 text-center text-slate-300">
                                —
                              </td>
                            );
                          }
                          const isHigh = point.flag === 'HIGH';
                          const isLow = point.flag === 'LOW';
                          const isCritical = point.flag === 'CRITICAL';

                          return (
                            <td key={d} className="py-2 px-3 text-center">
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded font-mono font-semibold text-[11px] ${
                                  isCritical
                                    ? 'bg-rose-100 text-rose-700 border border-rose-300 animate-pulse'
                                    : isHigh
                                    ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                    : isLow
                                    ? 'bg-blue-100 text-blue-800 border border-blue-300'
                                    : 'text-slate-800'
                                }`}
                                title={`${point.value} ${point.unit} (${point.flag})`}
                              >
                                {point.value}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: CLINICAL ANOMALIES & ALERTS */}
      {activeView === 'anomalies' && (
        <div className="p-5 space-y-3">
          <div className="mb-2">
            <h4 className="text-sm font-bold text-slate-900">Clinical Anomaly & Delta Alerts</h4>
            <p className="text-xs text-slate-500">
              Automated high-assurance detection of significant longitudinal shifts, acute organ deterioration, or
              critical outliers.
            </p>
          </div>

          <div className="space-y-2.5">
            {anomalies.map((alert, idx) => (
              <div
                key={idx}
                className={`p-3.5 rounded-xl border flex items-start gap-3 transition ${
                  alert.severity === 'CRITICAL'
                    ? 'bg-rose-50/80 border-rose-200 text-rose-900'
                    : 'bg-amber-50/80 border-amber-200 text-amber-900'
                }`}
              >
                <div
                  className={`p-2 rounded-lg shrink-0 ${
                    alert.severity === 'CRITICAL' ? 'bg-rose-600 text-white' : 'bg-amber-500 text-white'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h5 className="font-bold text-xs">{alert.title}</h5>
                    <span className="text-[10px] font-mono opacity-75">{alert.date}</span>
                  </div>
                  <p className="text-xs mt-1 leading-relaxed opacity-90">{alert.message}</p>
                  <div className="mt-2 flex items-center gap-2 text-[11px]">
                    <span className="font-semibold">Recorded Value:</span>
                    <span className="font-mono font-bold bg-white/70 px-2 py-0.5 rounded border border-current">
                      {alert.currentValue}
                    </span>
                    {alert.previousValue && (
                      <span className="opacity-75">
                        (Previous: <span className="font-mono">{alert.previousValue}</span>)
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
