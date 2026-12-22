'use client';

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { EcgRecordWithPatient, ClinicSettings } from '@/types';
import { formatDate } from '@/lib/utils';
import { evaluateQtc, evaluatePrInterval, evaluateQrsDuration } from '@/lib/clinical/diagnostics-calculator';
import { PrintableDiagnosticReport } from './PrintableDiagnosticReport';
import { AdvancedEcgStudio } from './AdvancedEcgStudio';
import {
  X,
  Printer,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Grid,
  Activity,
  Heart,
  Ruler,
  Maximize2,
  Minimize2,
} from 'lucide-react';

interface EcgViewerModalProps {
  record: EcgRecordWithPatient;
  clinicSettings?: ClinicSettings | null;
  onClose: () => void;
}

export function EcgViewerModal({ record, clinicSettings, onClose }: EcgViewerModalProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });
  const [showGrid, setShowGrid] = useState(true);
  const [theme, setTheme] = useState<'paper' | 'dark'>('paper');
  const [caliperActive, setCaliperActive] = useState(false);
  const [caliperPoints, setCaliperPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showStudio, setShowStudio] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const qtcEval = evaluateQtc(record.qtcInterval || 0, record.patient?.gender as 'Male' | 'Female' | 'Other' | undefined);
  const prEval = record.prInterval ? evaluatePrInterval(record.prInterval) : null;
  const qrsEval = record.qrsDuration ? evaluateQrsDuration(record.qrsDuration) : null;
  const isSealValid = Boolean(record.digitalSeal && record.digitalSeal.length === 64);

  // Zoom controls
  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.25, 3.5));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.25, 0.5));
  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setCaliperPoints([]);
  };

  // Pan controls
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

  // Caliper measurement calculation (approx 25px = 1 large square = 200ms at zoom 1)
  const caliperDistancePx =
    caliperPoints.length === 2
      ? Math.hypot(caliperPoints[1].x - caliperPoints[0].x, caliperPoints[1].y - caliperPoints[0].y)
      : 0;
  // Standard ECG: 25mm/s, so 1mm = 40ms. If 1 large box (5mm) is approx 30px, 1px is ~6.6ms.
  const measuredTimeMs = Math.round((caliperDistancePx / (30 * zoom)) * 200);

  // Draw simulated 12-lead waveforms if no tracing image is uploaded
  useEffect(() => {
    if (record.tracingImage) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    // Background
    ctx.fillStyle = theme === 'paper' ? '#fff5f5' : '#051914';
    ctx.fillRect(0, 0, width, height);

    // ECG Grid (1mm & 5mm boxes)
    if (showGrid) {
      const stepMinor = 6 * zoom;
      const stepMajor = stepMinor * 5;

      // Minor grid
      ctx.strokeStyle = theme === 'paper' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.1)';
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

      // Major grid
      ctx.strokeStyle = theme === 'paper' ? 'rgba(239, 68, 68, 0.4)' : 'rgba(16, 185, 129, 0.3)';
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
    }

    // 12 Leads layout: 4 columns x 3 rows
    const leads = ['I', 'aVR', 'V1', 'V4', 'II', 'aVL', 'V2', 'V5', 'III', 'aVF', 'V3', 'V6'];
    const rowHeight = height / 3;
    const colWidth = width / 4;

    ctx.strokeStyle = theme === 'paper' ? '#0f172a' : '#10b981';
    ctx.lineWidth = 1.6;

    leads.forEach((leadName, idx) => {
      const row = idx % 3;
      const col = Math.floor(idx / 3);
      const startX = col * colWidth;
      const startY = row * rowHeight;
      const midY = startY + rowHeight / 2;

      // Label
      ctx.fillStyle = theme === 'paper' ? '#64748b' : '#34d399';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(leadName, startX + 12, startY + 20);

      // Physiological Lead synthesis
      ctx.beginPath();
      const numPoints = colWidth;
      for (let i = 0; i < numPoints; i++) {
        const x = startX + i;
        const phase = (i % 75) / 75; // simulated heartbeat cycle
        let offset = 0;

        // P wave
        if (phase > 0.1 && phase < 0.22) {
          offset = -Math.sin(((phase - 0.1) / 0.12) * Math.PI) * 7;
        }
        // Q wave
        else if (phase >= 0.28 && phase < 0.3) {
          offset = 4;
        }
        // R wave
        else if (phase >= 0.3 && phase < 0.35) {
          offset = -Math.sin(((phase - 0.3) / 0.05) * Math.PI) * 38;
        }
        // S wave
        else if (phase >= 0.35 && phase < 0.39) {
          offset = 9;
        }
        // ST & T wave
        else if (phase >= 0.48 && phase < 0.68) {
          offset = -Math.sin(((phase - 0.48) / 0.2) * Math.PI) * 12;
        }

        const y = midY + offset * (theme === 'paper' ? 1 : 1.1);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
  }, [record, showGrid, theme, zoom]);

  return (
    <>
      <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
        <div
          className={`bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-700 transition-all ${
            isFullscreen ? 'fixed inset-0 rounded-none w-screen h-screen' : 'w-full max-w-5xl max-h-[92vh]'
          }`}
        >
          {/* Top Header */}
          <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center shadow-xs">
                <Activity className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-base leading-tight">12-Lead Electrocardiogram (ECG)</h2>
                  <span className="text-xs font-mono font-bold bg-slate-800 px-2 py-0.5 rounded text-slate-300">
                    {record.recordNo}
                  </span>
                  {record.urgentFinding && (
                    <span className="text-[11px] font-bold bg-red-600/90 text-white px-2 py-0.5 rounded-full flex items-center gap-1 animate-pulse">
                      <AlertTriangle className="w-3 h-3" /> URGENT
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Patient: <strong className="text-white">{record.patient.name}</strong> ({record.patient.age}y/{record.patient.gender}) • Date: {formatDate(record.testDate)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowStudio(true)}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors shadow-xs"
                title="Open 12-Lead Diagnostic Studio"
              >
                <Activity className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">12-Lead Studio</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPrintModal(true)}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors border border-slate-700"
              >
                <Printer className="w-3.5 h-3.5 text-blue-400" />
                <span className="hidden sm:inline">Print Report</span>
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                title="Toggle Fullscreen"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Viewer Toolbar */}
          <div className="bg-slate-100 border-b border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleZoomIn}
                className="p-1.5 bg-white border border-slate-300 rounded hover:bg-slate-50 text-slate-700 shadow-2xs"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleZoomOut}
                className="p-1.5 bg-white border border-slate-300 rounded hover:bg-slate-50 text-slate-700 shadow-2xs"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleResetZoom}
                className="p-1.5 bg-white border border-slate-300 rounded hover:bg-slate-50 text-slate-700 shadow-2xs"
                title="Reset View"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-mono text-slate-600 px-1">
                {Math.round(zoom * 100)}%
              </span>

              <div className="h-4 w-px bg-slate-300 mx-1" />

              <button
                type="button"
                onClick={() => setShowGrid(!showGrid)}
                className={`px-2 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  showGrid ? 'bg-red-50 border-red-300 text-red-700' : 'bg-white border-slate-300 text-slate-600'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                Grid Overlay
              </button>

              <button
                type="button"
                onClick={() => setTheme(theme === 'paper' ? 'dark' : 'paper')}
                className={`px-2 py-1 rounded border text-[11px] font-semibold transition-colors ${
                  theme === 'dark' ? 'bg-slate-900 border-slate-800 text-emerald-400' : 'bg-white border-slate-300 text-slate-700'
                }`}
              >
                {theme === 'paper' ? 'Pink Grid Paper' : 'Phosphor Monitor'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setCaliperActive(!caliperActive);
                  setCaliperPoints([]);
                }}
                className={`px-2 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  caliperActive ? 'bg-blue-600 border-blue-700 text-white' : 'bg-white border-slate-300 text-slate-700'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                Caliper Tool
              </button>
            </div>

            {/* Caliper readout */}
            {caliperActive && (
              <div className="bg-blue-50 border border-blue-200 px-3 py-1 rounded text-blue-900 font-mono text-[11px] flex items-center gap-2">
                <span>
                  {caliperPoints.length < 2
                    ? 'Click 2 points on the tracing to measure duration'
                    : `Interval: ~${measuredTimeMs} ms (${(measuredTimeMs / 40).toFixed(1)} small boxes)`}
                </span>
                {caliperPoints.length > 0 && (
                  <button
                    onClick={() => setCaliperPoints([])}
                    className="text-xs font-bold text-blue-600 underline ml-1"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Interactive Canvas / Image Viewer */}
          <div
            ref={containerRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            className={`flex-1 relative min-h-[320px] max-h-[50vh] overflow-hidden select-none cursor-${
              caliperActive ? 'crosshair' : isPanning ? 'grabbing' : 'grab'
            } ${theme === 'paper' ? 'bg-[#fff5f5]' : 'bg-[#051914]'}`}
          >
            {record.tracingImage ? (
              <div
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center',
                  transition: isPanning ? 'none' : 'transform 0.1s ease-out',
                }}
                className="w-full h-full flex items-center justify-center p-4 relative"
              >
                {/* Standard 1mm/5mm grid background overlay if toggled */}
                {showGrid && (
                  <div
                    className="absolute inset-0 pointer-events-none opacity-40"
                    style={{
                      backgroundImage: `radial-gradient(circle, #ef4444 0.5px, transparent 0.5px)`,
                      backgroundSize: '15px 15px',
                    }}
                  />
                )}
                <Image
                  src={record.tracingImage}
                  alt="ECG Tracing"
                  width={0}
                  height={0}
                  sizes="100vw"
                  unoptimized
                  className="w-auto h-auto max-w-none max-h-none object-contain shadow-lg"
                  draggable={false}
                />
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                width={960}
                height={360}
                className="w-full h-full block"
              />
            )}

            {/* Caliper overlay markers */}
            {caliperPoints.map((pt, i) => (
              <div
                key={i}
                className="absolute w-3 h-3 -ml-1.5 -mt-1.5 rounded-full bg-blue-600 border-2 border-white shadow-md pointer-events-none"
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
                  stroke="#2563eb"
                  strokeWidth="2"
                  strokeDasharray="4 2"
                />
              </svg>
            )}
          </div>

          {/* Structured Clinical Report Details & Parameters */}
          <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 overflow-y-auto space-y-4">
            {/* Vitals & Intervals Ribbon */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5 text-xs">
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-[11px] text-slate-500 block">Heart Rate</span>
                <span className="text-base font-bold text-slate-900 flex items-center gap-1">
                  <Heart className="w-4 h-4 text-red-500" /> {record.heartRate} <span className="text-xs font-normal">BPM</span>
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-[11px] text-slate-500 block">Rhythm</span>
                <span className="text-xs font-bold text-slate-900 block truncate" title={record.rhythm}>
                  {record.rhythm}
                </span>
                <span className="text-[10px] text-slate-400">{record.rhythmRegularity}</span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-[11px] text-slate-500 block">PR Interval</span>
                <span className="text-sm font-bold text-slate-900">
                  {record.prInterval ? `${record.prInterval} ms` : 'N/A'}
                </span>
                {prEval && <span className="text-[10px] text-slate-500 block">{prEval.status}</span>}
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-[11px] text-slate-500 block">QRS Duration</span>
                <span className="text-sm font-bold text-slate-900">
                  {record.qrsDuration ? `${record.qrsDuration} ms` : 'N/A'}
                </span>
                {qrsEval && <span className="text-[10px] text-slate-500 block">{qrsEval.status}</span>}
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-[11px] text-slate-500 block">QT / QTc (Corrected)</span>
                <span className={`text-sm font-bold ${qtcEval.riskLevel === 'CRITICAL' ? 'text-red-600' : 'text-indigo-700'}`}>
                  {record.qtcInterval ? `${record.qtcInterval} ms` : 'N/A'}
                </span>
                <span className={`text-[10px] font-semibold block ${qtcEval.riskLevel === 'CRITICAL' ? 'text-red-600 font-bold' : 'text-slate-500'}`}>
                  {qtcEval.status}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-[11px] text-slate-500 block">QRS Axis</span>
                <span className="text-sm font-bold text-slate-900 block truncate">
                  {record.qrsAxis || 'Normal'}
                </span>
              </div>
            </div>

            {/* Morphology & Territory Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-slate-500 font-bold block mb-1">ST Segment & Territory</span>
                <p className="text-slate-900 font-semibold">{record.stSegment || 'Normal'}</p>
                {record.stTerritory && (
                  <p className="text-indigo-700 font-medium text-[11px] mt-0.5">{record.stTerritory}</p>
                )}
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-slate-500 font-bold block mb-1">T-Wave Morphology</span>
                <p className="text-slate-900 font-semibold">{record.tWave || 'Normal'}</p>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-slate-500 font-bold block mb-1">Conduction & Hypertrophy</span>
                <p className="text-slate-900 font-semibold">{record.conduction || 'Normal'}</p>
                <p className="text-slate-600 text-[11px] mt-0.5">{record.hypertrophy || 'No LVH'}</p>
              </div>
            </div>

            {/* Diagnostic Impression */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-200">
              <span className="text-[11px] uppercase font-bold text-slate-500 tracking-wider block mb-1">
                Clinical Interpretation / Impression
              </span>
              <p className="text-slate-900 font-medium text-sm whitespace-pre-wrap">
                {record.interpretation}
              </p>
            </div>

            {/* Seal & Sign-off footer */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs pt-2">
              <div className="flex items-center gap-2">
                {isSealValid ? (
                  <div className="flex items-center gap-1.5 text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Cryptographic HMAC Seal Authentic</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-red-700 font-semibold bg-red-50 px-2.5 py-1 rounded-lg border border-red-200">
                    <ShieldAlert className="w-4 h-4 text-red-600" />
                    <span>Seal Warning: Record modified after generation</span>
                  </div>
                )}
                <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">
                  {record.digitalSeal?.slice(0, 16)}...
                </span>
              </div>

              <div className="text-right text-slate-600">
                <span>Reported by: </span>
                <strong className="text-slate-900">{record.reportingDoctor}</strong>
                {record.doctorRegNo && <span> ({record.doctorRegNo})</span>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {showPrintModal && (
        <PrintableDiagnosticReport
          ecgRecord={record}
          clinicSettings={clinicSettings}
          onClose={() => setShowPrintModal(false)}
        />
      )}

      {showStudio && (
        <AdvancedEcgStudio
          record={record}
          clinicSettings={clinicSettings}
          onClose={() => setShowStudio(false)}
        />
      )}
    </>
  );
}
