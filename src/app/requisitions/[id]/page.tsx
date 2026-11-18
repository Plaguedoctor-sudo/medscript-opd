'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Printer,
  ArrowLeft,
  ShieldCheck,
  Building2,
  Calendar,
  AlertTriangle,
  Clock,
  Send,
  PackageCheck,
  CheckCircle2,
  Sliders,
  Copy,
  Check,
  FileSpreadsheet,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { printElement, usePrintShortcut } from '@/lib/print-service';
import { ClinicalPrintStudio } from '@/components/print/ClinicalPrintStudio';
import { HospitalMaterialRequisition, RequisitionMaterialItem } from '@/types';
import {
  getMaterialRequisitionById,
  approveAndIssueRequisition,
} from '@/app/actions/requisition-actions';
import { ReceiveMaterialModal } from '@/components/requisition/ReceiveMaterialModal';

interface RequisitionDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function RequisitionDetailPage({ params }: RequisitionDetailPageProps) {
  const { id } = use(params);
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requisition, setRequisition] = useState<HospitalMaterialRequisition | null>(null);
  const [clinicSettings, setClinicSettings] = useState<{
    clinicName: string;
    doctorName: string;
    qualifications: string;
    regNumber: string;
    address: string;
    contact: string;
    gstNumber?: string | null;
  } | null>(null);

  const [isStudioOpen, setIsStudioOpen] = useState(false);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [isIssuing, setIsIssuing] = useState(false);
  const [isReceiveModalOpen, setIsReceiveModalOpen] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadReq() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await getMaterialRequisitionById(id);
        if (!active) return;
        if (res.requisition) {
          setRequisition(res.requisition);
          setClinicSettings(res.clinicSettings);
        } else {
          setError('Hospital requirement indent not found.');
        }
      } catch (err: unknown) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to retrieve indent.');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadReq();
    return () => {
      active = false;
    };
  }, [id]);

  const items: RequisitionMaterialItem[] = requisition
    ? requisition.items || (() => {
        try {
          return JSON.parse(requisition.itemsJson || '[]');
        } catch {
          return [];
        }
      })()
    : [];

  const handlePrint = () => {
    if (!requisition) return;
    printElement('requisition-document-view', {
      title: `Requirement_Indent_${requisition.indentNo}`,
      pageSize: 'A4',
    });
  };

  usePrintShortcut(handlePrint, Boolean(requisition));

  const handleCopyWhatsApp = () => {
    if (!requisition) return;
    const lines = [
      `*OFFICIAL HOSPITAL REQUIREMENT INDENT*`,
      `*Indent No:* ${requisition.indentNo}`,
      `*Hospital:* ${clinicSettings?.clinicName || 'MedScript Hospital'}`,
      `*Date:* ${new Date(requisition.createdAt || Date.now()).toLocaleDateString('en-IN')}`,
      `*Priority:* ${requisition.priority}`,
      `*To Agency/Seller:* ${requisition.recipientName}`,
      `*Department:* ${requisition.department.replace('_', ' ')}`,
      requisition.requiredByDate ? `*Required By:* ${requisition.requiredByDate}` : '',
      `---------------------------------`,
      `*ITEMS REQUIRED:*`,
      ...items.map(
        (it, idx) =>
          `${idx + 1}. *${it.name}* (${it.category.replace('_', ' ')})\n   • Qty: *${it.quantityRequired} ${it.unit}*\n   • Preferred Brand: ${it.preferredBrand || 'Standard'}\n   • Pack: ${it.packSpecification || 'Standard'}${it.urgencyReason ? `\n   • Note: ${it.urgencyReason}` : ''}`
      ),
      `---------------------------------`,
      `*Est. Total Value:* ₹${Number(requisition.totalEstimatedAmount).toLocaleString('en-IN')}`,
      requisition.notesAndTerms ? `*Terms & Instructions:*\n${requisition.notesAndTerms}` : '',
      `*Authorized By:* ${requisition.approvedByName || requisition.requestedByName}`,
      `*Digital HMAC Seal:* ${requisition.digitalSealHash?.slice(0, 16)}...`,
    ].filter(Boolean);

    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedWhatsApp(true);
    setTimeout(() => setCopiedWhatsApp(false), 2500);
  };

  const handleExportCSV = () => {
    if (!requisition) return;
    const headers = [
      'S.No',
      'Item Name',
      'Category',
      'Preferred Brand',
      'Pack Specification',
      'Quantity Required',
      'Unit',
      'Est Unit Price',
      'Total Est Price',
      'Urgency / Remarks',
    ];
    const rows = items.map((it, idx) => [
      idx + 1,
      `"${it.name.replace(/"/g, '""')}"`,
      it.category,
      `"${(it.preferredBrand || '').replace(/"/g, '""')}"`,
      `"${(it.packSpecification || '').replace(/"/g, '""')}"`,
      it.quantityRequired,
      it.unit,
      it.estimatedUnitPrice || 0,
      it.totalEstimatedPrice || 0,
      `"${(it.urgencyReason || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${requisition.indentNo}_Requirement_Indent.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleIssue = async () => {
    if (!requisition) return;
    setIsIssuing(true);
    try {
      const res = await approveAndIssueRequisition(requisition.id, 'ISSUE');
      if (res.success) {
        const refreshed = await getMaterialRequisitionById(id);
        if (refreshed.requisition) {
          setRequisition(refreshed.requisition);
        }
      }
    } finally {
      setIsIssuing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6 text-slate-700">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-3" />
        <h2 className="text-sm font-semibold">Loading official requirement indent...</h2>
        <p className="text-xs text-slate-500 mt-1">Fetching verified digital ledger records</p>
      </div>
    );
  }

  if (error || !requisition) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-8 max-w-md w-full text-center">
          <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
          <h2 className="text-base font-bold text-slate-900">Indent Not Found</h2>
          <p className="text-xs text-slate-600 mt-2 mb-6">
            {error || 'Could not locate the requested material requisition record.'}
          </p>
          <Button variant="outline" size="sm" onClick={() => router.push('/requisitions')} className="gap-2 text-xs">
            <ArrowLeft className="w-3.5 h-3.5" /> Return to Requisitions List
          </Button>
        </div>
      </div>
    );
  }

  const priorityColor =
    {
      ROUTINE: 'bg-blue-100 text-blue-800 border-blue-200',
      URGENT: 'bg-amber-100 text-amber-800 border-amber-200',
      CRITICAL_EMERGENCY: 'bg-red-100 text-red-800 border-red-300 font-bold',
    }[requisition.priority] || 'bg-slate-100 text-slate-800 border-slate-200';

  const statusBadge =
    {
      DRAFT: 'bg-slate-100 text-slate-700 border-slate-300',
      PENDING_APPROVAL: 'bg-amber-100 text-amber-800 border-amber-300',
      APPROVED: 'bg-indigo-100 text-indigo-800 border-indigo-300',
      ISSUED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      SENT_TO_SELLER: 'bg-blue-100 text-blue-800 border-blue-300',
      PARTIALLY_RECEIVED: 'bg-purple-100 text-purple-800 border-purple-300',
      FULFILLED: 'bg-teal-100 text-teal-800 border-teal-300',
      CANCELLED: 'bg-rose-100 text-rose-800 border-rose-300',
    }[requisition.status] || 'bg-slate-100 text-slate-700';

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col print:bg-white print:min-h-0 print:h-auto">
      {/* Top Floating Control Bar (Hidden when printed) */}
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md text-white px-4 sm:px-6 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-md print:hidden">
        <div className="flex items-center gap-3">
          <Link href="/requisitions">
            <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white text-xs gap-1.5 h-8">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Indents
            </Button>
          </Link>
          <div className="h-4 w-px bg-slate-700" />
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-900/80 text-blue-200 border border-blue-700">
              {requisition.indentNo}
            </span>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${statusBadge}`}>
              {requisition.status.replace('_', ' ')}
            </span>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {requisition.status === 'DRAFT' && (
            <Button
              size="sm"
              onClick={handleIssue}
              disabled={isIssuing}
              className="bg-emerald-600 hover:bg-emerald-500 text-white gap-1.5 text-xs h-8 font-semibold shadow-xs"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isIssuing ? 'Issuing...' : 'Approve & Issue'}
            </Button>
          )}

          {(requisition.status === 'ISSUED' ||
            requisition.status === 'APPROVED' ||
            requisition.status === 'SENT_TO_SELLER' ||
            requisition.status === 'PARTIALLY_RECEIVED') && (
            <Button
              size="sm"
              onClick={() => setIsReceiveModalOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-500 text-white gap-1.5 text-xs h-8 font-semibold shadow-xs"
            >
              <PackageCheck className="w-3.5 h-3.5" />
              Receive Stock
            </Button>
          )}

          <Button
            size="sm"
            variant="outline"
            className="bg-slate-800 border-slate-700 text-white hover:bg-slate-700 gap-1.5 text-xs h-8"
            onClick={handleCopyWhatsApp}
          >
            {copiedWhatsApp ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedWhatsApp ? 'Copied Text' : 'WhatsApp'}
          </Button>

          <Button
            size="sm"
            variant="outline"
            className="bg-slate-800 border-slate-700 text-white hover:bg-slate-700 gap-1.5 text-xs h-8"
            onClick={handleExportCSV}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            CSV
          </Button>

          <Button
            size="sm"
            variant="outline"
            className="bg-slate-800 border-slate-700 text-white hover:bg-slate-700 gap-1.5 text-xs h-8"
            onClick={() => setIsStudioOpen(true)}
          >
            <Sliders className="w-3.5 h-3.5 text-blue-400" />
            Print Studio
          </Button>

          <Link href={`/print?type=indent&id=${requisition.indentNo}&autoprint=1`} target="_blank">
            <Button
              size="sm"
              variant="outline"
              className="bg-slate-800 border-slate-700 text-white hover:bg-slate-700 gap-1.5 text-xs h-8"
            >
              <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
              Print Tab
            </Button>
          </Link>

          <Button
            size="sm"
            onClick={handlePrint}
            className="bg-blue-600 hover:bg-blue-500 text-white gap-1.5 text-xs h-8 font-semibold shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Official A4
          </Button>
        </div>
      </header>

      {/* Main Printable Document Sheet Canvas */}
      <main className="flex-1 p-4 sm:p-8 flex justify-center items-start print:p-0">
        <div
          id="requisition-document-view"
          data-printable-document="true"
          className="bg-white rounded-xl shadow-lg border border-slate-200 w-full max-w-4xl p-8 sm:p-12 print:border-none print:shadow-none print:p-0 print:max-w-none text-slate-900 leading-normal font-sans"
        >
          {/* Hospital Letterhead Header */}
          <div className="border-b-2 border-slate-900 pb-5 mb-5 flex justify-between items-start">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 uppercase">
                {clinicSettings?.clinicName || 'MEDSCRIPT HOSPITAL & CLINICAL CENTER'}
              </h1>
              <p className="text-xs font-semibold text-slate-700">
                {clinicSettings?.doctorName} • {clinicSettings?.qualifications} (Reg No: {clinicSettings?.regNumber})
              </p>
              <p className="text-xs text-slate-600 max-w-lg leading-relaxed">{clinicSettings?.address}</p>
              <p className="text-xs text-slate-600">
                <span className="font-medium">Contact:</span> {clinicSettings?.contact}
                {clinicSettings?.gstNumber && (
                  <span className="ml-3 font-medium">GSTIN: {clinicSettings.gstNumber}</span>
                )}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-block px-3 py-1 bg-slate-900 text-white text-xs font-bold uppercase tracking-wider rounded">
                MATERIAL REQUISITION INDENT
              </span>
              <div className="mt-2 text-sm font-bold text-blue-900 font-mono">{requisition.indentNo}</div>
              <div className="text-xs text-slate-500 mt-0.5">
                Date:{' '}
                {requisition.createdAt
                  ? new Date(requisition.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : '—'}
              </div>
            </div>
          </div>

          {/* Requisition Meta Details */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-5 text-xs space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-3 border-b border-slate-200">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Target Supplier / Agency:
                </span>
                <p className="font-bold text-slate-900 text-sm mt-0.5">{requisition.recipientName}</p>
                <p className="text-slate-600 capitalize">
                  Type: {requisition.recipientType.replace('_', ' ').toLowerCase()}
                </p>
                {requisition.recipientContact && (
                  <p className="text-slate-600">Contact: {requisition.recipientContact}</p>
                )}
                {requisition.recipientAddress && (
                  <p className="text-slate-500 text-[11px] leading-tight mt-0.5">
                    {requisition.recipientAddress}
                  </p>
                )}
              </div>
              <div className="space-y-1.5 md:border-l md:border-slate-200 md:pl-4">
                <div className="flex justify-between">
                  <span className="text-slate-500">Category:</span>
                  <span className="font-semibold text-slate-800">{requisition.category.replace('_', ' ')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Department:</span>
                  <span className="font-semibold text-slate-800">{requisition.department.replace('_', ' ')}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Priority:</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] border font-bold ${priorityColor}`}>
                    {requisition.priority}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Required By:</span>
                  <span className="font-semibold text-slate-800">
                    {requisition.requiredByDate
                      ? new Date(requisition.requiredByDate).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                      : 'Immediate Supply'}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-xs">
              <span className="font-semibold text-slate-700">Subject: </span>
              <span className="font-medium text-slate-900">{requisition.title}</span>
            </div>
          </div>

          {/* Items Table */}
          <div className="mb-6 border border-slate-300 rounded-lg overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-700">
                  <th className="p-2.5 w-10 text-center">#</th>
                  <th className="p-2.5">Item Name & Category</th>
                  <th className="p-2.5">Brand / Specification</th>
                  <th className="p-2.5 text-right">Required Qty</th>
                  <th className="p-2.5 text-right">Est. Unit Price</th>
                  <th className="p-2.5 text-right">Total Est. Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((it, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="p-2.5 text-center font-mono text-slate-500">{idx + 1}</td>
                    <td className="p-2.5">
                      <div className="font-bold text-slate-900">{it.name}</div>
                      <div className="text-[10px] text-slate-500 uppercase tracking-wider">
                        {it.category.replace('_', ' ')}
                      </div>
                      {it.urgencyReason && (
                        <div className="text-[10px] text-amber-700 mt-0.5 font-medium">
                          Note: {it.urgencyReason}
                        </div>
                      )}
                    </td>
                    <td className="p-2.5 text-slate-600">
                      <div>{it.preferredBrand || 'Standard'}</div>
                      {it.packSpecification && (
                        <div className="text-[10px] text-slate-400">Pack: {it.packSpecification}</div>
                      )}
                    </td>
                    <td className="p-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                      {it.quantityRequired} {it.unit}
                    </td>
                    <td className="p-2.5 text-right font-mono text-slate-700 whitespace-nowrap">
                      ₹{Number(it.estimatedUnitPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="p-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                      ₹{Number(it.totalEstimatedPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100/90 font-bold text-slate-900 border-t-2 border-slate-300">
                  <td colSpan={4} className="p-2.5 text-right uppercase tracking-wider text-[11px] text-slate-600">
                    Total Estimated Requisition Value:
                  </td>
                  <td colSpan={2} className="p-2.5 text-right font-mono text-sm text-blue-900">
                    ₹{Number(requisition.totalEstimatedAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Terms & Instructions */}
          {requisition.notesAndTerms && (
            <div className="mb-6 p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Special Procurement Terms & Delivery Instructions:
              </span>
              <p className="whitespace-pre-line text-slate-700 font-sans leading-relaxed text-[11px]">
                {requisition.notesAndTerms}
              </p>
            </div>
          )}

          {/* Signatures & Authorizations */}
          <div className="pt-6 grid grid-cols-2 gap-12 border-t-2 border-slate-300 font-sans text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Prepared & Indented By:</p>
              <p className="font-bold text-slate-900 text-sm mt-1">{requisition.requestedByName}</p>
              <p className="text-[11px] text-slate-600 capitalize">
                Role: {requisition.requestedByRole.replace('_', ' ')}
              </p>
              <div className="mt-8 border-b border-dashed border-slate-400 w-48" />
              <p className="text-[10px] text-slate-400 mt-1">Signature of Indenting Officer</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Authorized Superintendent / Medical Director:
              </p>
              <p className="font-bold text-slate-900 text-sm mt-1">
                {requisition.approvedByName || clinicSettings?.doctorName || 'Medical Superintendent'}
              </p>
              <p className="text-[11px] text-slate-600">Hospital Medical Director</p>
              <div className="mt-8 border-b border-dashed border-slate-400 w-48 ml-auto" />
              <p className="text-[10px] text-slate-400 mt-1">Authorized Digital Seal & Signature</p>
            </div>
          </div>

          {/* Cryptographic Seal Hash */}
          {requisition.digitalSealHash && (
            <div className="mt-6 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between text-[10px] text-slate-500 font-mono">
              <span className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                HMAC-SHA256 Digital Seal: {requisition.digitalSealHash.slice(0, 32)}...
              </span>
              <span>MedScript Hospital Sovereign Ledger</span>
            </div>
          )}
        </div>
      </main>

      {/* Standalone Clinical Print Studio for Requirement Indent */}
      <ClinicalPrintStudio
        isOpen={isStudioOpen}
        onClose={() => setIsStudioOpen(false)}
        documentTitle="Official Material Requisition Indent"
        documentRefNumber={requisition.indentNo}
        documentCategory="Procurement Document"
        isAuthenticSeal={Boolean(requisition.digitalSealHash)}
      >
        <div className="space-y-6 font-sans">
          {/* Hospital Letterhead Header */}
          <div className="border-b-2 border-slate-900 pb-5 mb-5 flex justify-between items-start">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 uppercase">
                {clinicSettings?.clinicName || 'MEDSCRIPT HOSPITAL & CLINICAL CENTER'}
              </h1>
              <p className="text-xs font-semibold text-slate-700">
                {clinicSettings?.doctorName} • {clinicSettings?.qualifications} (Reg No: {clinicSettings?.regNumber})
              </p>
              <p className="text-xs text-slate-600 max-w-lg leading-relaxed">{clinicSettings?.address}</p>
              <p className="text-xs text-slate-600">
                <span className="font-medium">Contact:</span> {clinicSettings?.contact}
                {clinicSettings?.gstNumber && (
                  <span className="ml-3 font-medium">GSTIN: {clinicSettings.gstNumber}</span>
                )}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-block px-3 py-1 bg-slate-900 text-white text-xs font-bold uppercase tracking-wider rounded">
                MATERIAL REQUISITION INDENT
              </span>
              <div className="mt-2 text-sm font-bold text-blue-900 font-mono">{requisition.indentNo}</div>
              <div className="text-xs text-slate-500 mt-0.5">
                Date:{' '}
                {requisition.createdAt
                  ? new Date(requisition.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : '—'}
              </div>
            </div>
          </div>

          {/* Supplier Grid */}
          <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Target Agency / Seller:</span>
              <div className="font-bold text-sm text-slate-900 mt-0.5">{requisition.recipientName}</div>
              <div className="text-slate-600 font-medium">Type: {requisition.recipientType.replace('_', ' ')}</div>
              {requisition.recipientContact && <div className="text-slate-600">{requisition.recipientContact}</div>}
              {requisition.recipientAddress && <div className="text-slate-500 text-[11px] leading-tight">{requisition.recipientAddress}</div>}
            </div>
            <div className="border-l border-slate-200 pl-4 space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Category:</span>
                <span className="font-semibold text-slate-800">{requisition.category.replace('_', ' ')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Department:</span>
                <span className="font-semibold text-slate-800">{requisition.department.replace('_', ' ')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Priority:</span>
                <span className="font-bold text-slate-800">{requisition.priority}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Required By:</span>
                <span className="font-semibold text-slate-800">
                  {requisition.requiredByDate
                    ? new Date(requisition.requiredByDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'Immediate Delivery'}
                </span>
              </div>
            </div>
          </div>

          {/* Items */}
          <div className="border border-slate-300 rounded-lg overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-700">
                  <th className="p-2 text-center w-8">#</th>
                  <th className="p-2">Item Description</th>
                  <th className="p-2">Brand / Specification</th>
                  <th className="p-2 text-right">Required Qty</th>
                  <th className="p-2 text-right">Est Unit Price</th>
                  <th className="p-2 text-right">Total Est Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((it, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="p-2 text-center font-mono text-slate-500">{idx + 1}</td>
                    <td className="p-2">
                      <div className="font-bold text-slate-900">{it.name}</div>
                      <div className="text-[10px] text-slate-500">{it.category.replace('_', ' ')}</div>
                    </td>
                    <td className="p-2 text-slate-600">
                      <div>{it.preferredBrand || 'Standard'}</div>
                      {it.packSpecification && (
                        <div className="text-[10px] text-slate-400">{it.packSpecification}</div>
                      )}
                    </td>
                    <td className="p-2 text-right font-mono font-bold text-slate-900">
                      {it.quantityRequired} {it.unit}
                    </td>
                    <td className="p-2 text-right font-mono text-slate-700">
                      ₹{Number(it.estimatedUnitPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="p-2 text-right font-mono font-bold text-slate-900">
                      ₹{Number(it.totalEstimatedPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300">
                  <td colSpan={4} className="p-2 text-right uppercase tracking-wider text-[11px] text-slate-600">
                    Total Estimated Amount:
                  </td>
                  <td colSpan={2} className="p-2 text-right font-mono text-sm text-blue-900">
                    ₹{Number(requisition.totalEstimatedAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Notes */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Terms & Dispatch:</span>
            <p className="text-[11px] leading-relaxed italic text-slate-700">
              {requisition.notesAndTerms ||
                'Standard hospital supply terms apply. All consignments must include manufacturer batch test certificates and possess minimum 75% remaining shelf life.'}
            </p>
          </div>

          {/* Seal */}
          {requisition.digitalSealHash && (
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] font-mono text-slate-500">
              <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                HMAC-SHA256 Seal: {requisition.digitalSealHash.slice(0, 32)}...
              </span>
              <span>MedScript Sovereign Ledger</span>
            </div>
          )}
        </div>
      </ClinicalPrintStudio>

      {/* Receive Consignment Modal */}
      <ReceiveMaterialModal
        isOpen={isReceiveModalOpen}
        onClose={() => setIsReceiveModalOpen(false)}
        requisition={requisition}
        onSuccess={async () => {
          setIsReceiveModalOpen(false);
          const res = await getMaterialRequisitionById(id);
          if (res.requisition) {
            setRequisition(res.requisition);
          }
        }}
      />
    </div>
  );
}
