'use client';

import React, { useState } from 'react';
import {
  Printer,
  X,
  FileText,
  Download,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Sliders,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { printElement, usePrintShortcut } from '@/lib/print-service';

export interface ClinicalPrintStudioProps {
  isOpen: boolean;
  onClose: () => void;
  documentTitle: string;
  documentRefNumber?: string;
  documentCategory?: string;
  isAuthenticSeal?: boolean;
  children: React.ReactNode;
}

export function ClinicalPrintStudio({
  isOpen,
  onClose,
  documentTitle,
  documentRefNumber,
  documentCategory = 'Official Medical Record',
  isAuthenticSeal,
  children,
}: ClinicalPrintStudioProps) {
  const [pageSize, setPageSize] = useState<'A4' | 'A5'>('A4');
  const [marginMode, setMarginMode] = useState<'STANDARD' | 'PREPRINTED_PAD'>('STANDARD');
  const [zoomLevel, setZoomLevel] = useState<number>(100);

  const handlePrint = () => {
    printElement('clinical-print-studio-paper', {
      title: documentRefNumber ? `${documentTitle}_${documentRefNumber}` : documentTitle,
      pageSize,
      margin: marginMode === 'PREPRINTED_PAD' ? '35mm 12mm 10mm 12mm' : '10mm 12mm 10mm 12mm',
    });
  };

  usePrintShortcut(handlePrint, isOpen);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/95 backdrop-blur-md flex flex-col text-slate-100 overflow-hidden animate-in fade-in duration-150">
      {/* Studio Top Control Bar (Hidden on print) */}
      <header className="h-16 border-b border-slate-800 bg-slate-900/90 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 shadow-lg print:hidden">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/30">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold tracking-tight text-white">{documentTitle}</h2>
              {documentRefNumber && (
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-blue-900/60 text-blue-200 border border-blue-700/50">
                  {documentRefNumber}
                </span>
              )}
              {isAuthenticSeal && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded-full">
                  <ShieldCheck className="w-3.5 h-3.5" /> Authentic Digital Seal
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">{documentCategory} • Dedicated Clinical Print Studio</p>
          </div>
        </div>

        {/* Paper & Layout Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Paper Size Selector */}
          <div className="hidden md:flex items-center rounded-lg border border-slate-700 bg-slate-800/80 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setPageSize('A4')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                pageSize === 'A4' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
            >
              A4 Sheet
            </button>
            <button
              type="button"
              onClick={() => setPageSize('A5')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                pageSize === 'A5' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
            >
              A5 Slip
            </button>
          </div>

          {/* Letterhead Margin Selector */}
          <div className="hidden lg:flex items-center rounded-lg border border-slate-700 bg-slate-800/80 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMarginMode('STANDARD')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                marginMode === 'STANDARD' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Full Letterhead
            </button>
            <button
              type="button"
              onClick={() => setMarginMode('PREPRINTED_PAD')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                marginMode === 'PREPRINTED_PAD' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Pre-printed Pad (35mm)
            </button>
          </div>

          {/* Zoom Controls */}
          <div className="hidden xl:flex items-center gap-1 bg-slate-800/80 border border-slate-700 rounded-lg p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(70, z - 10))}
              className="p-1 hover:text-white text-slate-400"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] px-1 text-slate-300">{zoomLevel}%</span>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(130, z + 10))}
              className="p-1 hover:text-white text-slate-400"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Primary Print Button */}
          <Button
            size="sm"
            onClick={handlePrint}
            className="bg-blue-600 hover:bg-blue-500 text-white gap-1.5 text-xs font-semibold px-4 shadow-md"
          >
            <Printer className="w-4 h-4" />
            <span>Print Document</span>
          </Button>

          {/* Close Studio */}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ml-1"
            title="Close Print Studio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Studio Document Viewport */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-8 flex justify-center items-start bg-slate-900/60">
        <div
          style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center' }}
          className="transition-transform duration-100 ease-out w-full flex justify-center"
        >
          {/* Virtual Paper Sheet Container (Pure white, isolated from app UI) */}
          <div
            id="clinical-print-studio-paper"
            data-printable-document="true"
            className={`bg-white text-slate-900 shadow-2xl rounded-xs border border-slate-200 transition-all ${
              pageSize === 'A4' ? 'w-full max-w-[210mm] min-h-[297mm]' : 'w-full max-w-[148mm] min-h-[210mm]'
            } ${marginMode === 'PREPRINTED_PAD' ? 'pt-24' : 'pt-0'}`}
          >
            {children}
          </div>
        </div>
      </main>

      {/* Studio Bottom Status Footer */}
      <footer className="h-10 border-t border-slate-800/80 bg-slate-950 px-6 flex items-center justify-between text-xs text-slate-400 shrink-0 print:hidden">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-emerald-400 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" /> Zero Background Bleed Active
          </span>
          <span>•</span>
          <span>Format: {pageSize} Portrait</span>
          <span>•</span>
          <span>Target: Thermal / Inkjet / Laser Printer or Save as PDF</span>
        </div>
        <div className="font-mono text-[11px] text-slate-500">
          Shortcut: <kbd className="bg-slate-800 px-1.5 py-0.5 rounded text-slate-300 font-sans">Ctrl+P</kbd>
        </div>
      </footer>
    </div>
  );
}
