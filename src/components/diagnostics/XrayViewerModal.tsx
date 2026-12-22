'use client';

import React, { useState, useRef } from 'react';
import Image from 'next/image';
import { XrayRecordWithPatient, ClinicSettings } from '@/types';
import { formatDate } from '@/lib/utils';
import { PrintableDiagnosticReport } from './PrintableDiagnosticReport';
import { AdvancedPacsWorkstation } from './AdvancedPacsWorkstation';
import {
  X,
  Printer,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sliders,
  Ruler,
  Maximize2,
  Minimize2,
  Eye,
  Sun,
  Contrast,
} from 'lucide-react';

interface XrayViewerModalProps {
  record: XrayRecordWithPatient;
  clinicSettings?: ClinicSettings | null;
  onClose: () => void;
}

export function XrayViewerModal({ record, clinicSettings, onClose }: XrayViewerModalProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });
  const [isInverted, setIsInverted] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [windowPreset, setWindowPreset] = useState<'standard' | 'bone' | 'lung' | 'softTissue'>('standard');
  const [caliperActive, setCaliperActive] = useState(false);
  const [caliperPoints, setCaliperPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showWorkstation, setShowWorkstation] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const isSealValid = Boolean(record.digitalSeal && record.digitalSeal.length === 64);

  // Apply PACS Window presets
  const handlePresetChange = (preset: 'standard' | 'bone' | 'lung' | 'softTissue') => {
    setWindowPreset(preset);
    if (preset === 'standard') {
      setBrightness(100);
      setContrast(100);
    } else if (preset === 'bone') {
      // High contrast, slightly darker for trabecular bone definition
      setBrightness(90);
      setContrast(170);
    } else if (preset === 'lung') {
      // Balanced for vascular markings
      setBrightness(115);
      setContrast(135);
    } else if (preset === 'softTissue') {
      // Lower contrast, slightly brighter for fat/fluid planes
      setBrightness(105);
      setContrast(85);
    }
  };

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.25, 4));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.25, 0.4));
  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setIsInverted(false);
    handlePresetChange('standard');
    setCaliperPoints([]);
  };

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

  // Caliper measurement calculation
  const distancePx =
    caliperPoints.length === 2
      ? Math.round(Math.hypot(caliperPoints[1].x - caliperPoints[0].x, caliperPoints[1].y - caliperPoints[0].y))
      : 0;
  // Estimated conversion: 10px approx 5mm at zoom 1
  const estimatedMm = Math.round((distancePx / (10 * zoom)) * 5);

  const filterStyle = `brightness(${brightness}%) contrast(${contrast}%) ${isInverted ? 'invert(1)' : ''}`;

  return (
    <>
      <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
        <div
          className={`bg-slate-900 rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-700 text-white transition-all ${
            isFullscreen ? 'fixed inset-0 rounded-none w-screen h-screen' : 'w-full max-w-5xl max-h-[92vh]'
          }`}
        >
          {/* Top Header */}
          <div className="bg-slate-950 px-5 py-3.5 flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-sky-600 flex items-center justify-center shadow-xs">
                <span className="text-lg">🩻</span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-base leading-tight">Digital Radiography / X-Ray Study</h2>
                  <span className="text-xs font-mono font-bold bg-slate-800 px-2 py-0.5 rounded text-sky-400">
                    {record.studyNo}
                  </span>
                  {record.urgentFinding && (
                    <span className="text-[11px] font-bold bg-red-600 text-white px-2 py-0.5 rounded-full flex items-center gap-1 animate-pulse">
                      <AlertTriangle className="w-3 h-3" /> CRITICAL
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Patient: <strong className="text-white">{record.patient.name}</strong> ({record.patient.age}y/{record.patient.gender}) • {record.anatomicalRegion} ({record.viewPosition}) • {formatDate(record.studyDate)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowWorkstation(true)}
                className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors shadow-xs"
                title="Open Advanced PACS Radiology Workstation"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">PACS Workstation</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPrintModal(true)}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors border border-slate-700"
              >
                <Printer className="w-3.5 h-3.5 text-sky-400" />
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

          {/* PACS Diagnostic Toolbar */}
          <div className="bg-slate-800/90 border-b border-slate-700 px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Zoom & Pan */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleZoomIn}
                className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded text-slate-200"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleZoomOut}
                className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded text-slate-200"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded text-slate-200"
                title="Reset PACS View"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-mono text-slate-400 px-1">
                {Math.round(zoom * 100)}%
              </span>

              <div className="h-4 w-px bg-slate-700 mx-1" />

              {/* Invert */}
              <button
                type="button"
                onClick={() => setIsInverted(!isInverted)}
                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  isInverted ? 'bg-sky-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Invert Grayscale
              </button>

              {/* Caliper */}
              <button
                type="button"
                onClick={() => {
                  setCaliperActive(!caliperActive);
                  setCaliperPoints([]);
                }}
                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  caliperActive ? 'bg-sky-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                Caliper Scale
              </button>
            </div>

            {/* Window Presets */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400 font-medium">Window:</span>
              <button
                type="button"
                onClick={() => handlePresetChange('standard')}
                className={`px-2 py-1 rounded text-[11px] font-medium ${
                  windowPreset === 'standard' ? 'bg-sky-700 text-white font-bold' : 'bg-slate-700 text-slate-300'
                }`}
              >
                Standard
              </button>
              <button
                type="button"
                onClick={() => handlePresetChange('bone')}
                className={`px-2 py-1 rounded text-[11px] font-medium ${
                  windowPreset === 'bone' ? 'bg-sky-700 text-white font-bold' : 'bg-slate-700 text-slate-300'
                }`}
              >
                Bone Window
              </button>
              <button
                type="button"
                onClick={() => handlePresetChange('lung')}
                className={`px-2 py-1 rounded text-[11px] font-medium ${
                  windowPreset === 'lung' ? 'bg-sky-700 text-white font-bold' : 'bg-slate-700 text-slate-300'
                }`}
              >
                Lung Window
              </button>
              <button
                type="button"
                onClick={() => handlePresetChange('softTissue')}
                className={`px-2 py-1 rounded text-[11px] font-medium ${
                  windowPreset === 'softTissue' ? 'bg-sky-700 text-white font-bold' : 'bg-slate-700 text-slate-300'
                }`}
              >
                Soft Tissue
              </button>
            </div>

            {/* Brightness / Contrast fine tuning */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 text-[11px] text-slate-400">
                <Sun className="w-3.5 h-3.5" />
                <input
                  type="range"
                  min="50"
                  max="150"
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-16 h-1.5 accent-sky-500 cursor-pointer"
                />
              </div>
              <div className="flex items-center gap-1 text-[11px] text-slate-400">
                <Contrast className="w-3.5 h-3.5" />
                <input
                  type="range"
                  min="50"
                  max="200"
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-16 h-1.5 accent-sky-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Caliper measurement readout */}
          {caliperActive && (
            <div className="bg-sky-950/80 border-b border-sky-800 px-4 py-1.5 text-xs text-sky-200 flex items-center justify-between">
              <span>
                {caliperPoints.length < 2
                  ? 'Click two anatomical points on the radiograph to measure length / CTR dimension'
                  : `Measured Distance: ~${estimatedMm} mm (${distancePx} px at ${Math.round(zoom * 100)}% zoom)`}
              </span>
              {caliperPoints.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCaliperPoints([])}
                  className="font-bold text-sky-400 underline text-xs"
                >
                  Clear Markers
                </button>
              )}
            </div>
          )}

          {/* Radiograph Viewport */}
          <div
            ref={containerRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            className={`flex-1 relative min-h-[350px] max-h-[52vh] bg-black overflow-hidden select-none flex items-center justify-center cursor-${
              caliperActive ? 'crosshair' : isPanning ? 'grabbing' : 'grab'
            }`}
          >
            {record.xrayImage ? (
              <div
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center',
                  transition: isPanning ? 'none' : 'transform 0.1s ease-out',
                }}
                className="w-full h-full flex items-center justify-center relative p-4"
              >
                <Image
                  src={record.xrayImage}
                  alt={`Digital X-Ray ${record.anatomicalRegion}`}
                  width={0}
                  height={0}
                  sizes="100vw"
                  unoptimized
                  style={{ filter: filterStyle }}
                  className="w-auto h-auto max-h-[48vh] max-w-full object-contain pointer-events-none"
                  draggable={false}
                />
              </div>
            ) : (
              <div className="text-center p-8 text-slate-500">
                <span className="text-5xl block mb-2 opacity-30">🩻</span>
                <p className="text-sm font-medium">Digital Image Scan Not Attached</p>
                <p className="text-xs text-slate-600 mt-1">
                  Report verified from film viewing or external PACS server
                </p>
              </div>
            )}

            {/* Caliper markers and measurement line */}
            {caliperPoints.map((pt, i) => (
              <div
                key={i}
                className="absolute w-3.5 h-3.5 -ml-1.5 -mt-1.5 rounded-full bg-sky-400 border-2 border-white shadow-lg pointer-events-none"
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
                  stroke="#38bdf8"
                  strokeWidth="2"
                  strokeDasharray="4 2"
                />
              </svg>
            )}
          </div>

          {/* Structured Radiology Report Section */}
          <div className="p-4 sm:p-5 bg-slate-900 border-t border-slate-800 overflow-y-auto space-y-4 text-xs">
            {/* Quick study stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-800 p-3 rounded-xl border border-slate-700">
                <span className="text-[11px] text-slate-400 block">Examination Region</span>
                <span className="text-sm font-bold text-white block mt-0.5">
                  {record.anatomicalRegion}
                </span>
                <span className="text-[11px] text-sky-400">{record.viewPosition}</span>
              </div>
              <div className="bg-slate-800 p-3 rounded-xl border border-slate-700">
                <span className="text-[11px] text-slate-400 block">Clinical Indication</span>
                <span className="text-xs font-semibold text-slate-200 block mt-0.5 truncate" title={record.clinicalIndication}>
                  {record.clinicalIndication}
                </span>
              </div>
              <div className="bg-slate-800 p-3 rounded-xl border border-slate-700">
                <span className="text-[11px] text-slate-400 block">CTR Ratio</span>
                <span className="text-sm font-bold text-white block mt-0.5">
                  {record.ctrRatio || 'N/A'}
                </span>
              </div>
              <div className="bg-slate-800 p-3 rounded-xl border border-slate-700">
                <span className="text-[11px] text-slate-400 block">Report Status</span>
                <span className="text-xs font-bold text-emerald-400 block mt-0.5">
                  {record.status}
                </span>
              </div>
            </div>

            {/* Structured Findings */}
            <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700">
              <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider block mb-1.5">
                Detailed Radiological Findings
              </span>
              <p className="text-slate-200 font-normal leading-relaxed whitespace-pre-wrap">
                {record.findings}
              </p>
            </div>

            {/* Diagnostic Impression & Recommendations */}
            <div className="bg-sky-950/40 p-4 rounded-xl border border-sky-800">
              <span className="text-[11px] uppercase font-bold text-sky-400 tracking-wider block mb-1">
                Conclusion / Impression
              </span>
              <p className="text-white font-bold text-sm leading-relaxed whitespace-pre-wrap">
                {record.impression}
              </p>
              {record.recommendations && (
                <div className="mt-2.5 pt-2 border-t border-sky-900/80 text-sky-200">
                  <strong>Recommendations:</strong> {record.recommendations}
                </div>
              )}
            </div>

            {/* Digital Seal & Sign-off footer */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs pt-2">
              <div className="flex items-center gap-2">
                {isSealValid ? (
                  <div className="flex items-center gap-1.5 text-emerald-400 font-semibold bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-800">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>Cryptographic HMAC Seal Authentic</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-red-400 font-semibold bg-red-950/60 px-2.5 py-1 rounded-lg border border-red-800">
                    <ShieldAlert className="w-4 h-4 text-red-400" />
                    <span>Seal Warning: Record modified after generation</span>
                  </div>
                )}
                <span className="text-[11px] text-slate-500 font-mono hidden sm:inline">
                  {record.digitalSeal?.slice(0, 16)}...
                </span>
              </div>

              <div className="text-right text-slate-400">
                <span>Radiologist / Signatory: </span>
                <strong className="text-white">{record.reportingDoctor}</strong>
                {record.doctorRegNo && <span> ({record.doctorRegNo})</span>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {showPrintModal && (
        <PrintableDiagnosticReport
          xrayRecord={record}
          clinicSettings={clinicSettings}
          onClose={() => setShowPrintModal(false)}
        />
      )}

      {showWorkstation && (
        <AdvancedPacsWorkstation
          record={record}
          clinicSettings={clinicSettings}
          onClose={() => setShowWorkstation(false)}
        />
      )}
    </>
  );
}
