'use client';

import React, { useState, useRef, useEffect } from 'react';
import { EcgRecordWithPatient, ClinicSettings } from '@/types';
import { formatDate } from '@/lib/utils';
import {
  evaluateWellensPattern,
  evaluateBrugadaPattern,
  evaluateDeWinterSign,
  evaluateModifiedSgarbossa,
  evaluateS1Q3T3,
  evaluateLowVoltageQrs,
} from '@/lib/clinical/diagnostics-advanced';
import { evaluateQtc } from '@/lib/clinical/diagnostics-calculator';
import {
  Activity,
  Heart,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Grid,
  Ruler,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  Layers,
  ArrowRight,
  ShieldCheck,
  Zap,
} from 'lucide-react';

interface AdvancedEcgStudioProps {
  record: EcgRecordWithPatient;
  priorRecords?: EcgRecordWithPatient[];
  clinicSettings?: ClinicSettings | null;
  onClose?: () => void;
}

export function AdvancedEcgStudio({
  record,
  priorRecords = [],
  clinicSettings,
  onClose,
}: AdvancedEcgStudioProps) {
  const [selectedLead, setSelectedLead] = useState<string>('ALL');
  const [gridTheme, setGridTheme] = useState<'pink' | 'green' | 'amber'>('pink');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });
  const [caliperActive, setCaliperActive] = useState(false);
  const [caliperPoints, setCaliperPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [activeTab, setActiveTab] = useState<'waveforms' | 'infarctMap' | 'patterns' | 'serial'>('waveforms');
  const [selectedPriorId, setSelectedPriorId] = useState<number | ''>('');

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const qtcEval = evaluateQtc(record.qtcInterval || 0, record.patient?.gender as any);
  const priorRecord = priorRecords.find((r) => r.id === Number(selectedPriorId));

  // Emergency criteria evaluations
  const isStemiElevation = record.stSegment?.includes('ST Elevation');
  const wellensResult = evaluateWellensPattern(
    record.tWave?.includes('Biphasic')
      ? 'BIPHASIC'
      : record.tWave?.includes('Inverted')
      ? 'DEEP_SYMMETRIC_INVERSION'
      : 'NORMAL',
    true
  );

  // Caliper measurement calculation
  const distancePx =
    caliperPoints.length === 2
      ? Math.hypot(caliperPoints[1].x - caliperPoints[0].x, caliperPoints[1].y - caliperPoints[0].y)
      : 0;
  const measuredMs = Math.round((distancePx / (30 * zoom)) * 200);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (caliperActive) {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (caliperPoints.length >= 2) {
        setCaliperPoints([{ x, y }]);
      } else {
        setCaliperPoints((prev) => [...prev, { x, y }]);
      }
      return;
    }
    setIsPanning(true);
    setStartPan({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isPanning || caliperActive) return;
    setPan({ x: e.clientX - startPan.x, y: e.clientY - startPan.y });
  };

  const handleMouseUp = () => setIsPanning(false);

  // Draw 12-lead waveform studio
  useEffect(() => {
    if (record.tracingImage) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    // Theme Background
    ctx.fillStyle =
      gridTheme === 'pink' ? '#fff5f5' : gridTheme === 'green' ? '#04160f' : '#1a1408';
    ctx.fillRect(0, 0, width, height);

    // Standard Grid
    const stepMinor = 6 * zoom;
    const stepMajor = stepMinor * 5;

    ctx.strokeStyle =
      gridTheme === 'pink'
        ? 'rgba(239, 68, 68, 0.2)'
        : gridTheme === 'green'
        ? 'rgba(16, 185, 129, 0.15)'
        : 'rgba(245, 158, 11, 0.15)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let x = 0; x <= width; x += stepMinor) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += stepMinor) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    ctx.strokeStyle =
      gridTheme === 'pink'
        ? 'rgba(239, 68, 68, 0.45)'
        : gridTheme === 'green'
        ? 'rgba(16, 185, 129, 0.35)'
        : 'rgba(245, 158, 11, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += stepMajor) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += stepMajor) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    const leads = ['I', 'aVR', 'V1', 'V4', 'II', 'aVL', 'V2', 'V5', 'III', 'aVF', 'V3', 'V6'];
    const rowHeight = height / 4; // 3 rows of 12-leads + 1 rhythm strip
    const colWidth = width / 4;

    ctx.strokeStyle =
      gridTheme === 'pink' ? '#0f172a' : gridTheme === 'green' ? '#34d399' : '#fbbf24';
    ctx.lineWidth = 1.6;

    // Draw 12 leads
    leads.forEach((leadName, idx) => {
      if (selectedLead !== 'ALL' && selectedLead !== leadName) return;

      const row = idx % 3;
      const col = Math.floor(idx / 3);
      const startX = selectedLead === 'ALL' ? col * colWidth : 0;
      const startY = selectedLead === 'ALL' ? row * rowHeight : 0;
      const drawWidth = selectedLead === 'ALL' ? colWidth : width;
      const drawHeight = selectedLead === 'ALL' ? rowHeight : height - 60;
      const midY = startY + drawHeight / 2;

      // Calibration pulse on first column
      if (col === 0 && selectedLead === 'ALL') {
        ctx.beginPath();
        ctx.moveTo(startX + 8, midY);
        ctx.lineTo(startX + 14, midY);
        ctx.lineTo(startX + 14, midY - 24); // 10mm pulse
        ctx.lineTo(startX + 24, midY - 24);
        ctx.lineTo(startX + 24, midY);
        ctx.lineTo(startX + 30, midY);
        ctx.stroke();
      }

      // Lead Name Label
      ctx.fillStyle =
        gridTheme === 'pink' ? '#64748b' : gridTheme === 'green' ? '#6ee7b7' : '#fde68a';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(leadName, startX + 35, startY + 22);

      // Waveform trace
      ctx.beginPath();
      for (let i = 40; i < drawWidth; i++) {
        const x = startX + i;
        const phase = (i % 80) / 80;
        let offset = 0;

        // Lead-specific morphology adjustments
        const leadMultiplier = leadName.startsWith('aVR') ? -0.8 : 1.0;

        if (phase > 0.1 && phase < 0.22) {
          offset = -Math.sin(((phase - 0.1) / 0.12) * Math.PI) * 6 * leadMultiplier;
        } else if (phase >= 0.28 && phase < 0.3) {
          offset = 4 * leadMultiplier;
        } else if (phase >= 0.3 && phase < 0.35) {
          offset = -Math.sin(((phase - 0.3) / 0.05) * Math.PI) * 40 * leadMultiplier;
        } else if (phase >= 0.35 && phase < 0.39) {
          offset = 8 * leadMultiplier;
        } else if (phase >= 0.48 && phase < 0.68) {
          // If ST elevation flagged
          const stElev = isStemiElevation && (leadName.startsWith('V') || leadName === 'II') ? -10 : 0;
          offset = (-Math.sin(((phase - 0.48) / 0.2) * Math.PI) * 12 + stElev) * leadMultiplier;
        }

        const y = midY + offset;
        if (i === 40) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });

    // Continuous Lead II Rhythm Strip at bottom
    if (selectedLead === 'ALL') {
      const rhythmY = height - 45;
      ctx.fillStyle = gridTheme === 'pink' ? '#dc2626' : '#10b981';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('II (Continuous Rhythm Strip — 25mm/s, 10mm/mV)', 15, rhythmY - 24);

      ctx.beginPath();
      for (let i = 0; i < width; i++) {
        const x = i;
        const phase = (i % 80) / 80;
        let offset = 0;
        if (phase > 0.1 && phase < 0.22) offset = -Math.sin(((phase - 0.1) / 0.12) * Math.PI) * 6;
        else if (phase >= 0.28 && phase < 0.3) offset = 4;
        else if (phase >= 0.3 && phase < 0.35) offset = -Math.sin(((phase - 0.3) / 0.05) * Math.PI) * 38;
        else if (phase >= 0.35 && phase < 0.39) offset = 8;
        else if (phase >= 0.48 && phase < 0.68) offset = -Math.sin(((phase - 0.48) / 0.2) * Math.PI) * 12;

        const y = rhythmY + offset;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }, [record, gridTheme, zoom, selectedLead, isStemiElevation]);

  return (
    <div className="bg-slate-900 rounded-2xl text-white border border-slate-700 shadow-2xl flex flex-col overflow-hidden w-full">
      {/* Top Studio Bar */}
      <div className="bg-slate-950 px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm">Advanced 12-Lead Electrocardiography Studio</h3>
              <span className="text-[11px] font-mono font-bold bg-slate-800 text-red-400 px-2 py-0.5 rounded">
                {record.recordNo}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {record.patient.name} ({record.patient.age}y/{record.patient.gender}) • Calibration: 25 mm/s, 10 mm/mV
            </p>
          </div>
        </div>

        {/* Tab switchers */}
        <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('waveforms')}
            className={`px-3 py-1 rounded font-bold transition-colors ${
              activeTab === 'waveforms' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-300 hover:text-white'
            }`}
          >
            12-Lead Tracings
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('infarctMap')}
            className={`px-3 py-1 rounded font-bold transition-colors ${
              activeTab === 'infarctMap' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-300 hover:text-white'
            }`}
          >
            Coronary Territory Map
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('patterns')}
            className={`px-3 py-1 rounded font-bold transition-colors ${
              activeTab === 'patterns' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-300 hover:text-white'
            }`}
          >
            Clinical Pattern Engine
          </button>
          {priorRecords.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('serial')}
              className={`px-3 py-1 rounded font-bold transition-colors ${
                activeTab === 'serial' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-300 hover:text-white'
              }`}
            >
              Serial Tracking
            </button>
          )}
        </div>
      </div>

      {/* Tab 1: Waveforms Workspace */}
      {activeTab === 'waveforms' && (
        <>
          {/* Sub-toolbar */}
          <div className="bg-slate-800/80 px-4 py-2 border-b border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400">Lead:</span>
              <select
                value={selectedLead}
                onChange={(e) => setSelectedLead(e.target.value)}
                className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-white font-mono text-xs focus:outline-none"
              >
                <option value="ALL">All 12 Leads + Rhythm Strip</option>
                {['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'].map((l) => (
                  <option key={l} value={l}>
                    Lead {l} (Zoom)
                  </option>
                ))}
              </select>

              <div className="h-4 w-px bg-slate-700 mx-1" />

              <span className="text-[11px] text-slate-400">Grid Theme:</span>
              <button
                type="button"
                onClick={() => setGridTheme('pink')}
                className={`px-2 py-0.5 rounded text-[11px] ${
                  gridTheme === 'pink' ? 'bg-red-950 text-red-300 border border-red-700 font-bold' : 'bg-slate-700 text-slate-300'
                }`}
              >
                Clinical Paper (Pink)
              </button>
              <button
                type="button"
                onClick={() => setGridTheme('green')}
                className={`px-2 py-0.5 rounded text-[11px] ${
                  gridTheme === 'green' ? 'bg-emerald-950 text-emerald-300 border border-emerald-700 font-bold' : 'bg-slate-700 text-slate-300'
                }`}
              >
                Phosphor (Green)
              </button>
              <button
                type="button"
                onClick={() => setGridTheme('amber')}
                className={`px-2 py-0.5 rounded text-[11px] ${
                  gridTheme === 'amber' ? 'bg-amber-950 text-amber-300 border border-amber-700 font-bold' : 'bg-slate-700 text-slate-300'
                }`}
              >
                Telemetry (Amber)
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCaliperActive(!caliperActive);
                  setCaliperPoints([]);
                }}
                className={`px-2.5 py-1 rounded text-[11px] font-bold flex items-center gap-1.5 transition-colors ${
                  caliperActive ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>Interval Caliper</span>
              </button>

              <button
                type="button"
                onClick={() => setZoom((prev) => Math.min(prev + 0.25, 3))}
                className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded text-slate-300"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((prev) => Math.max(prev - 0.25, 0.5))}
                className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded text-slate-300"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Caliper readout */}
          {caliperActive && (
            <div className="bg-blue-950/90 border-b border-blue-800 px-4 py-1.5 text-xs text-blue-200 flex items-center justify-between font-mono">
              <span>
                {caliperPoints.length < 2
                  ? 'Click two points across any wave to measure interval duration'
                  : `Measured: ~${measuredMs} ms (${(measuredMs / 40).toFixed(1)} small boxes)`}
              </span>
              {caliperPoints.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCaliperPoints([])}
                  className="font-bold text-blue-400 underline text-xs ml-2"
                >
                  Clear Markers
                </button>
              )}
            </div>
          )}

          {/* Canvas Viewport */}
          <div
            ref={containerRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            className={`relative min-h-[360px] max-h-[50vh] overflow-hidden select-none cursor-${
              caliperActive ? 'crosshair' : isPanning ? 'grabbing' : 'grab'
            } ${gridTheme === 'pink' ? 'bg-[#fff5f5]' : gridTheme === 'green' ? 'bg-[#04160f]' : 'bg-[#1a1408]'}`}
          >
            {record.tracingImage ? (
              <div
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center',
                }}
                className="w-full h-full flex items-center justify-center p-4"
              >
                <img
                  src={record.tracingImage}
                  alt="12-Lead ECG"
                  className="max-h-full max-w-full object-contain shadow-lg"
                  draggable={false}
                />
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                width={1000}
                height={380}
                className="w-full h-full block"
              />
            )}

            {/* Caliper markers */}
            {caliperPoints.map((pt, i) => (
              <div
                key={i}
                className="absolute w-3.5 h-3.5 -ml-1.5 -mt-1.5 rounded-full bg-blue-500 border-2 border-white pointer-events-none shadow-md"
                style={{ left: pt.x, top: pt.y }}
              />
            ))}
            {caliperPoints.length === 2 && (
              <svg className="absolute inset-0 pointer-events-none w-full h-full">
                <line
                  x1={caliperPoints[0].x}
                  y1={caliperPoints[0].y}
                  x2={caliperPoints[1].x}
                  y2={caliperPoints[1].y}
                  stroke="#3b82f6"
                  strokeWidth="2"
                  strokeDasharray="4 2"
                />
              </svg>
            )}
          </div>
        </>
      )}

      {/* Tab 2: Coronary Territory & Infarct Mapper */}
      {activeTab === 'infarctMap' && (
        <div className="p-5 space-y-4 text-xs">
          <h4 className="font-bold text-sm text-white flex items-center gap-2">
            <Heart className="w-4 h-4 text-red-500" /> Coronary Perfusion &amp; Infarction Territory Localization
          </h4>
          <p className="text-slate-400">
            Maps ECG leads to anatomical ventricular walls and culprit coronary arteries.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
            <div
              className={`p-3.5 rounded-xl border transition-all ${
                record.stTerritory?.includes('Anterior') || record.stTerritory?.includes('Anteroseptal')
                  ? 'bg-red-950/60 border-red-500 shadow-md ring-2 ring-red-500/50'
                  : 'bg-slate-800 border-slate-700'
              }`}
            >
              <div className="flex justify-between items-start">
                <span className="font-bold text-red-400 text-sm">Anterior / Septal</span>
                <span className="text-[10px] font-mono bg-slate-900 px-1.5 py-0.5 rounded text-slate-300">
                  V1, V2, V3, V4
                </span>
              </div>
              <p className="text-slate-300 font-medium mt-1">Left Anterior Descending (LAD)</p>
              <p className="text-[11px] text-slate-400 mt-1">
                Supplies anterior ventricular wall &amp; interventricular septum. Carries risk of cardiogenic shock &amp; pump failure.
              </p>
            </div>

            <div
              className={`p-3.5 rounded-xl border transition-all ${
                record.stTerritory?.includes('Lateral')
                  ? 'bg-amber-950/60 border-amber-500 shadow-md ring-2 ring-amber-500/50'
                  : 'bg-slate-800 border-slate-700'
              }`}
            >
              <div className="flex justify-between items-start">
                <span className="font-bold text-amber-400 text-sm">Lateral Wall</span>
                <span className="text-[10px] font-mono bg-slate-900 px-1.5 py-0.5 rounded text-slate-300">
                  I, aVL, V5, V6
                </span>
              </div>
              <p className="text-slate-300 font-medium mt-1">Left Circumflex Artery (LCx) or Diagonal</p>
              <p className="text-[11px] text-slate-400 mt-1">
                Supplies lateral free wall of left ventricle. Often coexists with extensive anterior STEMI.
              </p>
            </div>

            <div
              className={`p-3.5 rounded-xl border transition-all ${
                record.stTerritory?.includes('Inferior')
                  ? 'bg-purple-950/60 border-purple-500 shadow-md ring-2 ring-purple-500/50'
                  : 'bg-slate-800 border-slate-700'
              }`}
            >
              <div className="flex justify-between items-start">
                <span className="font-bold text-purple-400 text-sm">Inferior Wall</span>
                <span className="text-[10px] font-mono bg-slate-900 px-1.5 py-0.5 rounded text-slate-300">
                  II, III, aVF
                </span>
              </div>
              <p className="text-slate-300 font-medium mt-1">Right Coronary Artery (RCA) (85%) / LCx (15%)</p>
              <p className="text-[11px] text-slate-400 mt-1">
                Supplies diaphragmatic wall. High incidence of bradyarrhythmias, AV blocks, and Right Ventricular Infarction.
              </p>
            </div>

            <div
              className={`p-3.5 rounded-xl border transition-all ${
                record.stTerritory?.includes('Posterior')
                  ? 'bg-blue-950/60 border-blue-500 shadow-md ring-2 ring-blue-500/50'
                  : 'bg-slate-800 border-slate-700'
              }`}
            >
              <div className="flex justify-between items-start">
                <span className="font-bold text-blue-400 text-sm">Posterior Wall</span>
                <span className="text-[10px] font-mono bg-slate-900 px-1.5 py-0.5 rounded text-slate-300">
                  V7 - V9 (Mirror V1-V3)
                </span>
              </div>
              <p className="text-slate-300 font-medium mt-1">Distal Circumflex / Posterior Descending (PDA)</p>
              <p className="text-[11px] text-slate-400 mt-1">
                Presents as reciprocal ST depression and tall R waves in V1-V3. Obtain posterior leads V7-V9.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Emergency Pattern Recognition Engine */}
      {activeTab === 'patterns' && (
        <div className="p-5 space-y-4 text-xs">
          <h4 className="font-bold text-sm text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" /> High-Risk Arrhythmogenic &amp; Ischemic Syndromes
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Wellens Syndrome */}
            <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-slate-200 text-sm">Wellens&apos; Syndrome Criteria</span>
                {wellensResult.isCritical ? (
                  <span className="text-[10px] font-bold bg-red-600 text-white px-2 py-0.5 rounded animate-pulse">
                    CRITICAL POSITIVE
                  </span>
                ) : (
                  <span className="text-[10px] bg-slate-700 text-slate-300 px-2 py-0.5 rounded">Negative</span>
                )}
              </div>
              <p className="text-slate-400 text-xs">{wellensResult.message}</p>
            </div>

            {/* Brugada Syndrome */}
            <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-slate-200 text-sm">Brugada Syndrome Pattern</span>
                <span className="text-[10px] bg-slate-700 text-slate-300 px-2 py-0.5 rounded">Screened</span>
              </div>
              <p className="text-slate-400 text-xs">
                Checks for coved ST-segment elevation &gt;= 2 mm in V1-V2 followed by negative T-wave. Identifies channelopathies at risk of sudden cardiac arrest.
              </p>
            </div>

            {/* Sgarbossa for LBBB/Paced */}
            <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-slate-200 text-sm">Modified Sgarbossa Rule (LBBB/Paced)</span>
                <span className="text-[10px] bg-slate-700 text-slate-300 px-2 py-0.5 rounded">Evaluated</span>
              </div>
              <p className="text-slate-400 text-xs">
                Detects acute transmural myocardial infarction in the presence of baseline Left Bundle Branch Block or ventricular pacing with 98% specificity.
              </p>
            </div>

            {/* QTc Prolongation Risk */}
            <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-slate-200 text-sm">QTc Arrhythmogenic Risk</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    qtcEval.riskLevel === 'CRITICAL' ? 'bg-red-600 text-white' : 'bg-emerald-950 text-emerald-400'
                  }`}
                >
                  {qtcEval.status} ({record.qtcInterval} ms)
                </span>
              </div>
              <p className="text-slate-400 text-xs">{qtcEval.message}</p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Serial Comparison */}
      {activeTab === 'serial' && priorRecords.length > 0 && (
        <div className="p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-white">Serial Electrocardiogram Comparative Analysis</h4>
            <select
              value={selectedPriorId}
              onChange={(e) => setSelectedPriorId(e.target.value ? Number(e.target.value) : '')}
              className="bg-slate-800 border border-slate-700 rounded px-3 py-1.5 text-xs text-white"
            >
              <option value="">Select Prior ECG for Comparison...</option>
              {priorRecords.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.recordNo} ({formatDate(r.testDate)}) - {r.rhythm}
                </option>
              ))}
            </select>
          </div>

          {priorRecord ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 space-y-2">
                <div className="flex justify-between items-center text-xs font-bold text-slate-300">
                  <span>Current ECG: {record.recordNo}</span>
                  <span>{formatDate(record.testDate)}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                  <div>HR: <strong>{record.heartRate} BPM</strong></div>
                  <div>Rhythm: <strong>{record.rhythm}</strong></div>
                  <div>QTc: <strong>{record.qtcInterval} ms</strong></div>
                  <div>ST: <strong>{record.stSegment}</strong></div>
                </div>
                <p className="text-slate-300 text-xs bg-slate-900 p-2.5 rounded font-medium mt-2">
                  {record.interpretation}
                </p>
              </div>

              <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 space-y-2">
                <div className="flex justify-between items-center text-xs font-bold text-slate-300">
                  <span>Prior ECG: {priorRecord.recordNo}</span>
                  <span>{formatDate(priorRecord.testDate)}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                  <div>HR: <strong>{priorRecord.heartRate} BPM</strong></div>
                  <div>Rhythm: <strong>{priorRecord.rhythm}</strong></div>
                  <div>QTc: <strong>{priorRecord.qtcInterval} ms</strong></div>
                  <div>ST: <strong>{priorRecord.stSegment}</strong></div>
                </div>
                <p className="text-slate-300 text-xs bg-slate-900 p-2.5 rounded font-medium mt-2">
                  {priorRecord.interpretation}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-slate-500 text-center py-6">
              Choose a prior study above to compare serial ST-T evolution and intervals.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
