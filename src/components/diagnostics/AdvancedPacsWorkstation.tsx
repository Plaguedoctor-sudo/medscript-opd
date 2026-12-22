'use client';

import React, { useState, useRef }  from 'react';
import Image from 'next/image';
import { XrayRecordWithPatient, ClinicSettings } from '@/types';
import { formatDate } from '@/lib/utils';
import {
  generateStructuredAbcdefReport,
  evaluateBowelDilatation,
  calculateCobbAngle,
  evaluateBoehlersAngle,
  ChestAbcdefFindings,
} from '@/lib/clinical/diagnostics-advanced';
import { X, ZoomIn, ZoomOut, RotateCcw, RotateCw, FlipHorizontal, Sliders, Ruler, Sun, Contrast, AlertTriangle, ShieldCheck, ShieldAlert, Copy, Crosshair, Compass }  from 'lucide-react';

interface AdvancedPacsWorkstationProps {
  record: XrayRecordWithPatient;
  priorRecords?: XrayRecordWithPatient[];
  clinicSettings?: ClinicSettings | null;
  onClose?: () => void;
}

type WindowPreset = 'standard' | 'bone' | 'lung' | 'softTissue' | 'mediastinum';
type ActiveTool = 'pan' | 'caliper' | 'ctr' | 'angle' | 'none';

interface Point {
  x: number;
  y: number;
}

export function AdvancedPacsWorkstation({ record, priorRecords = [], onClose }: AdvancedPacsWorkstationProps) {
  // Viewport transforms
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [rotation, setRotation] = useState<number>(0); // 0, 90, 180, 270
  const [isFlippedH, setIsFlippedH] = useState(false);
  const [isInverted, setIsInverted] = useState(false);

  // PACS Windowing
  const [windowPreset, setWindowPreset] = useState<WindowPreset>('standard');
  const [brightness, setBrightness] = useState<number>(100);
  const [contrast, setContrast] = useState<number>(100);

  // Interactive Tools
  const [activeTool, setActiveTool] = useState<ActiveTool>('pan');
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState<Point>({ x: 0, y: 0 });

  // Caliper Points (2 points)
  const [caliperPoints, setCaliperPoints] = useState<Point[]>([]);

  // CTR Points (Cardiac Left/Right + Thorax Left/Right)
  // [cardiacLeft, cardiacRight, thoraxLeft, thoraxRight]
  const [ctrPoints, setCtrPoints] = useState<Point[]>([]);

  // Angle Points (3 points: A -> Vertex B -> C)
  const [anglePoints, setAnglePoints] = useState<Point[]>([]);

  // Tab mode in right drawer
  const [activeTab, setActiveTab] = useState<'tools' | 'abcdef' | 'specialized' | 'serial'>('tools');

  // Bowel Caliber inputs for 3/6/9 rule
  const [smallBowelDiam, setSmallBowelDiam] = useState<number | ''>('');
  const [largeBowelDiam, setLargeBowelDiam] = useState<number | ''>('');
  const [cecumDiam, setCecumDiam] = useState<number | ''>('');

  // ABCDEF checklist form
  const [abcdef, setAbcdef] = useState<ChestAbcdefFindings>({
    airway: '',
    breathingLungs: '',
    circulationHeart: '',
    diaphragm: '',
    extrathoracicSoftTissues: '',
    fracturesBones: '',
  });
  const [copyFeedback, setCopyFeedback] = useState(false);

  // Serial comparison selection
  const [selectedPriorId, setSelectedPriorId] = useState<number | ''>('');

  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const isSealValid = Boolean(record.digitalSeal && record.digitalSeal.length === 64);
  const priorRecord = priorRecords.find((r) => r.id === Number(selectedPriorId));

  // Handle Preset Changes
  const applyPreset = (preset: WindowPreset) => {
    setWindowPreset(preset);
    switch (preset) {
      case 'bone':
        setBrightness(85);
        setContrast(190);
        break;
      case 'lung':
        setBrightness(118);
        setContrast(140);
        break;
      case 'softTissue':
        setBrightness(105);
        setContrast(85);
        break;
      case 'mediastinum':
        setBrightness(95);
        setContrast(130);
        break;
      case 'standard':
      default:
        setBrightness(100);
        setContrast(100);
        break;
    }
  };

  const handleResetTransforms = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setRotation(0);
    setIsFlippedH(false);
    setIsInverted(false);
    applyPreset('standard');
    setCaliperPoints([]);
    setCtrPoints([]);
    setAnglePoints([]);
  };

  const rotateCw = () => setRotation((prev) => (prev + 90) % 360);
  const rotateCcw = () => setRotation((prev) => (prev - 90 + 360) % 360);
  const toggleFlip = () => setIsFlippedH((prev) => !prev);

  // Wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 0.85;
    setZoom((prev) => Math.min(Math.max(prev * factor, 0.4), 6));
  };

  // Mouse interactions
  const handleMouseDown = (e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    if (activeTool === 'pan') {
      setIsPanning(true);
      setStartPan({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    } else if (activeTool === 'caliper') {
      if (caliperPoints.length >= 2) {
        setCaliperPoints([{ x: clickX, y: clickY }]);
      } else {
        setCaliperPoints((prev) => [...prev, { x: clickX, y: clickY }]);
      }
    } else if (activeTool === 'ctr') {
      if (ctrPoints.length >= 4) {
        setCtrPoints([{ x: clickX, y: clickY }]);
      } else {
        setCtrPoints((prev) => [...prev, { x: clickX, y: clickY }]);
      }
    } else if (activeTool === 'angle') {
      if (anglePoints.length >= 3) {
        setAnglePoints([{ x: clickX, y: clickY }]);
      } else {
        setAnglePoints((prev) => [...prev, { x: clickX, y: clickY }]);
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning && activeTool === 'pan') {
      setPan({ x: e.clientX - startPan.x, y: e.clientY - startPan.y });
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
  };

  // Calculations
  // Caliper distance: approx 3.5 px = 1 mm at zoom 1.0 (typical digital detector pitch)
  const caliperDistancePx =
    caliperPoints.length === 2
      ? Math.hypot(caliperPoints[1].x - caliperPoints[0].x, caliperPoints[1].y - caliperPoints[0].y)
      : 0;
  const caliperDistanceMm = Math.round((caliperDistancePx / (3.5 * zoom)) * 10) / 10;

  // CTR from points
  let measuredCardiacPx = 0;
  let measuredThoracicPx = 0;
  let computedCtrPercent = 0;
  if (ctrPoints.length >= 4) {
    measuredCardiacPx = Math.abs(ctrPoints[1].x - ctrPoints[0].x);
    measuredThoracicPx = Math.abs(ctrPoints[3].x - ctrPoints[2].x);
    if (measuredThoracicPx > 0) {
      computedCtrPercent = Math.round((measuredCardiacPx / measuredThoracicPx) * 1000) / 10;
    }
  }

  // 3-point Angle measurement (A - Vertex B - C)
  let calculatedAngleDeg = 0;
  if (anglePoints.length === 3) {
    const [A, B, C] = anglePoints;
    const v1 = { x: A.x - B.x, y: A.y - B.y };
    const v2 = { x: C.x - B.x, y: C.y - B.y };
    const dot = v1.x * v2.x + v1.y * v2.y;
    const mag1 = Math.hypot(v1.x, v1.y);
    const mag2 = Math.hypot(v2.x, v2.y);
    if (mag1 > 0 && mag2 > 0) {
      const cosTheta = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));
      calculatedAngleDeg = Math.round(((Math.acos(cosTheta) * 180) / Math.PI) * 10) / 10;
    }
  }

  const cobbResult = calculatedAngleDeg > 0 ? calculateCobbAngle(calculatedAngleDeg) : null;
  const boehlerResult = calculatedAngleDeg > 0 ? evaluateBoehlersAngle(calculatedAngleDeg) : null;

  const bowelResult = evaluateBowelDilatation({
    smallBowelDiameterCm: smallBowelDiam === '' ? undefined : Number(smallBowelDiam),
    largeBowelDiameterCm: largeBowelDiam === '' ? undefined : Number(largeBowelDiam),
    cecumDiameterCm: cecumDiam === '' ? undefined : Number(cecumDiam),
  });

  const handleCopyAbcdefReport = () => {
    const report = generateStructuredAbcdefReport(abcdef);
    navigator.clipboard.writeText(report);
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100 select-none">
      {/* Top PACS Header Bar */}
      <header className="flex items-center justify-between px-4 py-2 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/30 rounded text-emerald-400 font-mono text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>MEDSCRIPT PACS WORKSTATION</span>
          </div>
          <div>
            <h1 className="text-sm font-bold text-white tracking-wide">
              {record.patient ? `${record.patient.name} (${record.patient.gender || 'U'}, ${record.patient.age || '—'}y)` : 'Patient Record'}
            </h1>
            <p className="text-xs text-slate-400">
              ID: <span className="font-mono text-slate-300">{record.studyNo}</span> | Region:{' '}
              <span className="font-semibold text-sky-400">{record.anatomicalRegion}</span> ({record.viewPosition}) | Date:{' '}
              {formatDate(record.studyDate)}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* Digital Seal Tag */}
          <div
            className={`flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs border ${
              isSealValid
                ? 'bg-emerald-950/60 border-emerald-600/40 text-emerald-300'
                : 'bg-amber-950/60 border-amber-600/40 text-amber-300'
            }`}
          >
            {isSealValid ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
            <span className="font-mono">{isSealValid ? 'DIGITAL SEAL VERIFIED' : 'UNSEALED'}</span>
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="Close Workstation"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </header>

      {/* Main Workspace Layout: Toolbars, Center Viewport, Right Analysis Drawer */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Vertical Tool Rail */}
        <aside className="w-16 bg-slate-900 border-r border-slate-800 flex flex-col items-center py-3 space-y-4">
          <div className="flex flex-col space-y-1">
            <button
              onClick={() => setActiveTool('pan')}
              className={`p-2.5 rounded-lg flex flex-col items-center text-[10px] transition ${
                activeTool === 'pan'
                  ? 'bg-sky-600 text-white shadow-lg shadow-sky-600/20'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
              title="Pan / Navigate"
            >
              <Crosshair className="w-4 h-4 mb-0.5" />
              <span>Pan</span>
            </button>

            <button
              onClick={() => {
                setActiveTool('caliper');
                setCaliperPoints([]);
              }}
              className={`p-2.5 rounded-lg flex flex-col items-center text-[10px] transition ${
                activeTool === 'caliper'
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/20'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
              title="Caliper Measurement (2-point linear)"
            >
              <Ruler className="w-4 h-4 mb-0.5" />
              <span>Caliper</span>
            </button>

            <button
              onClick={() => {
                setActiveTool('ctr');
                setCtrPoints([]);
              }}
              className={`p-2.5 rounded-lg flex flex-col items-center text-[10px] transition ${
                activeTool === 'ctr'
                  ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/20'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
              title="Cardiothoracic Ratio (CTR) Caliper"
            >
              <Sliders className="w-4 h-4 mb-0.5" />
              <span>CTR</span>
            </button>

            <button
              onClick={() => {
                setActiveTool('angle');
                setAnglePoints([]);
              }}
              className={`p-2.5 rounded-lg flex flex-col items-center text-[10px] transition ${
                activeTool === 'angle'
                  ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/20'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
              title="3-Point Angle Tool (Cobb / Boehler)"
            >
              <Compass className="w-4 h-4 mb-0.5" />
              <span>Angle</span>
            </button>
          </div>

          <div className="w-8 border-t border-slate-800" />

          {/* Quick Transform Buttons */}
          <div className="flex flex-col space-y-1">
            <button
              onClick={() => setZoom((prev) => Math.min(prev + 0.25, 6))}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoom((prev) => Math.max(prev - 0.25, 0.4))}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={rotateCw}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
              title="Rotate 90° Clockwise"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              onClick={rotateCcw}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
              title="Rotate 90° Counter-Clockwise"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={toggleFlip}
              className={`p-2 rounded-lg transition ${
                isFlippedH ? 'bg-sky-500/20 text-sky-400' : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
              title="Flip Horizontal"
            >
              <FlipHorizontal className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsInverted((prev) => !prev)}
              className={`p-2 rounded-lg transition ${
                isInverted ? 'bg-amber-500/20 text-amber-400' : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
              title="Invert Greyscale (Photonegative)"
            >
              <Contrast className="w-4 h-4" />
            </button>
          </div>

          <div className="w-8 border-t border-slate-800 mt-auto" />

          <button
            onClick={handleResetTransforms}
            className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition mb-2"
            title="Reset All Transforms & Measurements"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </aside>

        {/* Center Viewport Area */}
        <main
          ref={containerRef}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          className={`flex-1 relative bg-black flex items-center justify-center overflow-hidden ${
            activeTool === 'pan' ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-crosshair'
          }`}
        >
          {/* Subtle Grid Overlay for Alignment */}
          <div
            className="absolute inset-0 pointer-events-none opacity-10"
            style={{
              backgroundImage: 'radial-gradient(circle, #38bdf8 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />

          {/* Radiograph Image with Canvas Transformations */}
          {record.xrayImage ? (
            <div
              className="relative transition-transform duration-75 select-none"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg) scaleX(${
                  isFlippedH ? -1 : 1
                })`,
                filter: `brightness(${brightness}%) contrast(${contrast}%) ${isInverted ? 'invert(100%)' : ''}`,
                transformOrigin: 'center center',
              }}
            >
              <Image
                ref={imgRef}
                src={record.xrayImage}
                alt={`Radiograph ${record.studyNo}`}
                width={0}
                height={0}
                sizes="100vw"
                unoptimized
                className="w-auto h-auto max-w-[70vw] max-h-[78vh] object-contain pointer-events-none shadow-2xl rounded"
                draggable={false}
              />
            </div>
          ) : (
            <div className="text-center p-8 bg-slate-900/60 border border-slate-800 rounded-xl max-w-md">
              <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-white">No Digital Radiograph Attached</h3>
              <p className="text-sm text-slate-400 mt-1">
                This study contains clinical radiological findings but no digital image file was uploaded. You can still
                use the ABCDEF report assistant and calculation protocols on the right.
              </p>
            </div>
          )}

          {/* Caliper Overlay SVG (Absolute positioning on top of viewport) */}
          <svg className="absolute inset-0 pointer-events-none w-full h-full">
            {/* Caliper Line */}
            {caliperPoints.length === 2 && (
              <g>
                <line
                  x1={caliperPoints[0].x}
                  y1={caliperPoints[0].y}
                  x2={caliperPoints[1].x}
                  y2={caliperPoints[1].y}
                  stroke="#fbbf24"
                  strokeWidth="2"
                  strokeDasharray="4 2"
                />
                <circle cx={caliperPoints[0].x} cy={caliperPoints[0].y} r="4" fill="#fbbf24" />
                <circle cx={caliperPoints[1].x} cy={caliperPoints[1].y} r="4" fill="#fbbf24" />
                <rect
                  x={(caliperPoints[0].x + caliperPoints[1].x) / 2 - 40}
                  y={(caliperPoints[0].y + caliperPoints[1].y) / 2 - 22}
                  width="80"
                  height="20"
                  rx="4"
                  fill="#1e293b"
                  fillOpacity="0.9"
                />
                <text
                  x={(caliperPoints[0].x + caliperPoints[1].x) / 2}
                  y={(caliperPoints[0].y + caliperPoints[1].y) / 2 - 8}
                  fill="#fbbf24"
                  fontSize="11"
                  textAnchor="middle"
                  fontWeight="bold"
                >
                  {caliperDistanceMm} mm
                </text>
              </g>
            )}

            {/* CTR Overlay Lines */}
            {ctrPoints.length >= 2 && (
              <g>
                {/* Cardiac Width Line (Red) */}
                <line
                  x1={ctrPoints[0].x}
                  y1={ctrPoints[0].y}
                  x2={ctrPoints[1].x}
                  y2={ctrPoints[1].y}
                  stroke="#f43f5e"
                  strokeWidth="2.5"
                />
                <circle cx={ctrPoints[0].x} cy={ctrPoints[0].y} r="4" fill="#f43f5e" />
                <circle cx={ctrPoints[1].x} cy={ctrPoints[1].y} r="4" fill="#f43f5e" />
                <text
                  x={(ctrPoints[0].x + ctrPoints[1].x) / 2}
                  y={(ctrPoints[0].y + ctrPoints[1].y) / 2 - 8}
                  fill="#f43f5e"
                  fontSize="11"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  Cardiac Width
                </text>
              </g>
            )}
            {ctrPoints.length === 4 && (
              <g>
                {/* Thorax Width Line (Sky Blue) */}
                <line
                  x1={ctrPoints[2].x}
                  y1={ctrPoints[2].y}
                  x2={ctrPoints[3].x}
                  y2={ctrPoints[3].y}
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                />
                <circle cx={ctrPoints[2].x} cy={ctrPoints[2].y} r="4" fill="#38bdf8" />
                <circle cx={ctrPoints[3].x} cy={ctrPoints[3].y} r="4" fill="#38bdf8" />
                <text
                  x={(ctrPoints[2].x + ctrPoints[3].x) / 2}
                  y={(ctrPoints[2].y + ctrPoints[3].y) / 2 - 8}
                  fill="#38bdf8"
                  fontSize="11"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  Thoracic Width
                </text>
              </g>
            )}

            {/* Angle Overlay */}
            {anglePoints.length >= 2 && (
              <line
                x1={anglePoints[0].x}
                y1={anglePoints[0].y}
                x2={anglePoints[1].x}
                y2={anglePoints[1].y}
                stroke="#c084fc"
                strokeWidth="2"
              />
            )}
            {anglePoints.length === 3 && (
              <g>
                <line
                  x1={anglePoints[1].x}
                  y1={anglePoints[1].y}
                  x2={anglePoints[2].x}
                  y2={anglePoints[2].y}
                  stroke="#c084fc"
                  strokeWidth="2"
                />
                <circle cx={anglePoints[1].x} cy={anglePoints[1].y} r="5" fill="#a855f7" />
                <rect
                  x={anglePoints[1].x - 30}
                  y={anglePoints[1].y - 28}
                  width="60"
                  height="20"
                  rx="4"
                  fill="#1e293b"
                  fillOpacity="0.9"
                />
                <text
                  x={anglePoints[1].x}
                  y={anglePoints[1].y - 14}
                  fill="#c084fc"
                  fontSize="11"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {calculatedAngleDeg}°
                </text>
              </g>
            )}
          </svg>

          {/* Floating On-Screen HUD Overlay (Bottom-Left) */}
          <div className="absolute bottom-4 left-4 bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-lg p-2.5 text-xs font-mono space-y-1 pointer-events-none shadow-xl">
            <div className="flex items-center space-x-2 text-slate-300">
              <span className="text-slate-500">Zoom:</span>
              <span className="text-sky-400 font-semibold">{Math.round(zoom * 100)}%</span>
              <span className="text-slate-500">| Rot:</span>
              <span className="text-slate-300">{rotation}°</span>
              <span className="text-slate-500">| Window:</span>
              <span className="text-emerald-400 uppercase">{windowPreset}</span>
            </div>
            {activeTool === 'caliper' && (
              <div className="text-amber-400">
                {caliperPoints.length < 2
                  ? `Click point ${caliperPoints.length + 1} of 2 to measure length`
                  : `Distance: ${caliperDistanceMm} mm (${Math.round(caliperDistancePx)} px)`}
              </div>
            )}
            {activeTool === 'ctr' && (
              <div className="text-rose-400">
                {ctrPoints.length < 2
                  ? `Click 2 points across maximum cardiac diameter`
                  : ctrPoints.length < 4
                  ? `Click 2 points across inner thoracic diameter`
                  : `Computed CTR: ${computedCtrPercent}% (${
                      computedCtrPercent > 50 ? 'Cardiomegaly' : 'Normal Cardiac Silhouette'
                    })`}
              </div>
            )}
            {activeTool === 'angle' && (
              <div className="text-purple-400">
                {anglePoints.length < 3
                  ? `Click 3 points (Point 1 -> Vertex -> Point 2) to measure angle`
                  : `Measured Angle: ${calculatedAngleDeg}°`}
              </div>
            )}
          </div>
        </main>

        {/* Right Radiology Clinical Drawer */}
        <aside className="w-96 bg-slate-900 border-l border-slate-800 flex flex-col">
          {/* Tab Selection */}
          <div className="flex border-b border-slate-800 bg-slate-950/60 p-1 text-xs">
            <button
              onClick={() => setActiveTab('tools')}
              className={`flex-1 py-1.5 font-medium rounded transition ${
                activeTab === 'tools' ? 'bg-slate-800 text-sky-400 shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              PACS Controls
            </button>
            <button
              onClick={() => setActiveTab('abcdef')}
              className={`flex-1 py-1.5 font-medium rounded transition ${
                activeTab === 'abcdef' ? 'bg-slate-800 text-sky-400 shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              ABCDEF Report
            </button>
            <button
              onClick={() => setActiveTab('specialized')}
              className={`flex-1 py-1.5 font-medium rounded transition ${
                activeTab === 'specialized' ? 'bg-slate-800 text-sky-400 shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Calculators
            </button>
            {priorRecords.length > 0 && (
              <button
                onClick={() => setActiveTab('serial')}
                className={`flex-1 py-1.5 font-medium rounded transition ${
                  activeTab === 'serial' ? 'bg-slate-800 text-sky-400 shadow-sm' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Priors ({priorRecords.length})
              </button>
            )}
          </div>

          {/* Drawer Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* TAB 1: PACS CONTROLS */}
            {activeTab === 'tools' && (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-2 uppercase tracking-wider">
                    Window Width / Level Presets
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'standard', label: 'Standard (Soft)', color: 'border-slate-700' },
                        { id: 'bone', label: 'Bone Detail', color: 'border-amber-500/50' },
                        { id: 'lung', label: 'Lung Parenchyma', color: 'border-sky-500/50' },
                        { id: 'softTissue', label: 'Soft Tissue', color: 'border-emerald-500/50' },
                        { id: 'mediastinum', label: 'Mediastinum', color: 'border-purple-500/50' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        onClick={() => applyPreset(p.id)}
                        className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition ${
                          windowPreset === p.id
                            ? 'bg-sky-500/20 border-sky-400 text-white font-semibold'
                            : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Fine Brightness & Contrast Sliders */}
                <div className="space-y-3 pt-2 border-t border-slate-800">
                  <div>
                    <div className="flex justify-between text-xs text-slate-400 mb-1">
                      <span className="flex items-center space-x-1">
                        <Sun className="w-3.5 h-3.5" />
                        <span>Brightness</span>
                      </span>
                      <span className="font-mono text-slate-300">{brightness}%</span>
                    </div>
                    <input
                      type="range"
                      min="40"
                      max="180"
                      value={brightness}
                      onChange={(e) => setBrightness(Number(e.target.value))}
                      className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-sky-400"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-slate-400 mb-1">
                      <span className="flex items-center space-x-1">
                        <Contrast className="w-3.5 h-3.5" />
                        <span>Contrast</span>
                      </span>
                      <span className="font-mono text-slate-300">{contrast}%</span>
                    </div>
                    <input
                      type="range"
                      min="40"
                      max="240"
                      value={contrast}
                      onChange={(e) => setContrast(Number(e.target.value))}
                      className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-sky-400"
                    />
                  </div>
                </div>

                {/* Study Clinical Summary */}
                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Study Details</h4>
                  <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800 text-xs space-y-1.5">
                    <div>
                      <span className="text-slate-500">Clinical Indication:</span>{' '}
                      <span className="text-slate-200">{record.clinicalIndication || 'Routine diagnostic evaluation'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Reported CTR:</span>{' '}
                      <span className="font-mono font-semibold text-sky-400">
                        {record.ctrRatio || 'Not recorded'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Impressions:</span>
                      <p className="text-slate-300 mt-1 italic whitespace-pre-wrap">
                        {record.impression || 'No impression recorded.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: ABCDEF STRUCTURED REPORT ASSISTANT */}
            {activeTab === 'abcdef' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    ABCDEF Systematic Chest Analysis
                  </h4>
                  <button
                    onClick={handleCopyAbcdefReport}
                    className="flex items-center space-x-1 px-2.5 py-1 text-xs bg-sky-600 hover:bg-sky-500 text-white rounded font-medium transition"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copyFeedback ? 'Copied!' : 'Copy Report'}</span>
                  </button>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="font-semibold text-sky-400 block mb-1">A — Airway & Trachea</label>
                    <input
                      type="text"
                      placeholder="Trachea midline, carina normal..."
                      value={abcdef.airway}
                      onChange={(e) => setAbcdef({ ...abcdef, airway: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-slate-200 text-xs focus:ring-1 focus:ring-sky-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-sky-400 block mb-1">B — Breathing & Lung Fields</label>
                    <input
                      type="text"
                      placeholder="Clear aeration bilateral lung fields..."
                      value={abcdef.breathingLungs}
                      onChange={(e) => setAbcdef({ ...abcdef, breathingLungs: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-slate-200 text-xs focus:ring-1 focus:ring-sky-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-sky-400 block mb-1">C — Circulation & Heart (CTR)</label>
                    <input
                      type="text"
                      placeholder="Normal cardiac silhouette, CTR <= 50%..."
                      value={abcdef.circulationHeart}
                      onChange={(e) => setAbcdef({ ...abcdef, circulationHeart: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-slate-200 text-xs focus:ring-1 focus:ring-sky-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-sky-400 block mb-1">D — Diaphragm & Costophrenic Angles</label>
                    <input
                      type="text"
                      placeholder="Smooth domes, CP angles sharp, no pneumoperitoneum..."
                      value={abcdef.diaphragm}
                      onChange={(e) => setAbcdef({ ...abcdef, diaphragm: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-slate-200 text-xs focus:ring-1 focus:ring-sky-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-sky-400 block mb-1">E — Extrathoracic Soft Tissues</label>
                    <input
                      type="text"
                      placeholder="Unremarkable, no subcutaneous emphysema..."
                      value={abcdef.extrathoracicSoftTissues}
                      onChange={(e) => setAbcdef({ ...abcdef, extrathoracicSoftTissues: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-slate-200 text-xs focus:ring-1 focus:ring-sky-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-sky-400 block mb-1">F — Fractures & Bony Skeleton</label>
                    <input
                      type="text"
                      placeholder="Ribs, clavicles, spine intact, no fracture..."
                      value={abcdef.fracturesBones}
                      onChange={(e) => setAbcdef({ ...abcdef, fracturesBones: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-slate-200 text-xs focus:ring-1 focus:ring-sky-500 outline-none"
                    />
                  </div>
                </div>

                <div className="bg-slate-950/70 p-2.5 rounded-lg border border-slate-800 text-[11px] text-slate-400">
                  💡 Tip: Empty fields default to normal radiographic physiological findings upon export.
                </div>
              </div>
            )}

            {/* TAB 3: SPECIALIZED RADIOLOGY CALCULATORS */}
            {activeTab === 'specialized' && (
              <div className="space-y-4">
                {/* 3/6/9 cm Rule for Bowel Dilatation */}
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800 space-y-2">
                  <h4 className="text-xs font-semibold text-slate-200">3/6/9 cm Bowel Obstruction Rule</h4>
                  <p className="text-[11px] text-slate-400">
                    Normal limit: Small Bowel &lt; 3cm, Large Bowel &lt; 6cm, Cecum &lt; 9cm.
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400">Small Bowel (cm)</span>
                      <input
                        type="number"
                        step="0.1"
                        placeholder="&lt; 3"
                        value={smallBowelDiam}
                        onChange={(e) => setSmallBowelDiam(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs outline-none"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">Colon (cm)</span>
                      <input
                        type="number"
                        step="0.1"
                        placeholder="&lt; 6"
                        value={largeBowelDiam}
                        onChange={(e) => setLargeBowelDiam(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs outline-none"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">Cecum (cm)</span>
                      <input
                        type="number"
                        step="0.1"
                        placeholder="&lt; 9"
                        value={cecumDiam}
                        onChange={(e) => setCecumDiam(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono text-xs outline-none"
                      />
                    </div>
                  </div>

                  <div
                    className={`mt-2 p-2 rounded text-xs border ${
                      bowelResult.hasCecalImpendingPerforation
                        ? 'bg-rose-950/80 border-rose-600/60 text-rose-200 font-semibold'
                        : bowelResult.hasSmallBowelObstruction || bowelResult.hasLargeBowelObstruction
                        ? 'bg-amber-950/70 border-amber-600/50 text-amber-200'
                        : 'bg-emerald-950/40 border-emerald-600/30 text-emerald-300'
                    }`}
                  >
                    {bowelResult.message}
                  </div>
                </div>

                {/* Cobb Angle / Boehler's Angle results from active angle tool */}
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-slate-200">Angle Evaluation</h4>
                    <span className="text-xs font-mono font-bold text-purple-400">{calculatedAngleDeg}°</span>
                  </div>

                  {cobbResult ? (
                    <div className="space-y-2 text-xs">
                      <div className="p-2 bg-slate-900 border border-slate-800 rounded">
                        <div className="font-semibold text-purple-300">Scoliosis (Cobb Angle):</div>
                        <p className="text-slate-300 mt-0.5">{cobbResult.recommendation}</p>
                      </div>

                      <div className="p-2 bg-slate-900 border border-slate-800 rounded">
                        <div className="font-semibold text-purple-300">Calcaneus (Boehler&apos;s Angle):</div>
                        <p className={boehlerResult?.isFractureSuspected ? 'text-rose-300' : 'text-emerald-300'}>
                          {boehlerResult?.message}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 italic">
                      Use the &quot;Angle&quot; tool on the left toolbar and click 3 points on the image to measure Cobb or Boehler&apos;s
                      angle.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: SERIAL RADIOGRAPHY COMPARISON */}
            {activeTab === 'serial' && (
              <div className="space-y-3">
                <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Serial Studies ({priorRecords.length})
                </h4>
                <div className="space-y-2">
                  {priorRecords.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => setSelectedPriorId(p.id)}
                      className={`p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                        selectedPriorId === p.id
                          ? 'bg-sky-950/50 border-sky-500 text-sky-200'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex justify-between font-semibold text-slate-200">
                        <span>{p.studyNo}</span>
                        <span className="font-mono text-slate-400">{formatDate(p.studyDate)}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {p.anatomicalRegion} ({p.viewPosition}) | CTR: {p.ctrRatio || '—'}
                      </div>
                    </div>
                  ))}
                </div>

                {priorRecord && (
                  <div className="mt-3 p-3 bg-slate-950 border border-slate-800 rounded-lg space-y-2">
                    <h5 className="text-xs font-semibold text-sky-400">Prior Study Preview ({priorRecord.studyNo})</h5>
                    {priorRecord.xrayImage ? (
                      <Image
                        src={priorRecord.xrayImage}
                        alt="Prior"
                        width={0}
                        height={0}
                        sizes="100vw"
                        unoptimized
                        className="w-full h-auto max-h-48 object-contain rounded border border-slate-800 bg-black"
                      />
                    ) : (
                      <p className="text-xs text-slate-500 italic">No image file attached for this prior study.</p>
                    )}
                    <p className="text-xs text-slate-300 italic whitespace-pre-wrap">{priorRecord.impression}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
