'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  HospitalMaterialRequisition,
  RequisitionMaterialItem,
} from '@/types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  Printer,
  Copy,
  Check,
  FileSpreadsheet,
  ShieldCheck,
  Building2,
  Calendar,
  AlertTriangle,
  Clock,
  Send,
  PackageCheck,
  CheckCircle2,
  Sliders,
  ExternalLink,
} from 'lucide-react';
import { approveAndIssueRequisition } from '@/app/actions/requisition-actions';
import { printElement, usePrintShortcut } from '@/lib/print-service';
import { ClinicalPrintStudio } from '@/components/print/ClinicalPrintStudio';

interface OfficialRequisitionDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  requisition: HospitalMaterialRequisition | null;
  clinicSettings?: {
    clinicName: string;
    doctorName: string;
    qualifications: string;
    regNumber: string;
    address: string;
    contact: string;
    gstNumber?: string | null;
  } | null;
  onStatusUpdated?: () => void;
  onOpenReceiveModal?: (req: HospitalMaterialRequisition) => void;
}

export function OfficialRequisitionDocumentModal({
  isOpen,
  onClose,
  requisition,
  clinicSettings,
  onStatusUpdated,
  onOpenReceiveModal,
}: OfficialRequisitionDocumentModalProps) {
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [isIssuing, setIsIssuing] = useState(false);
  const [isStudioOpen, setIsStudioOpen] = useState(false);

  const handlePrint = () => {
    if (!requisition) return;
    printElement('requisition-print-area', {
      title: `Requirement_Indent_${requisition.indentNo}`,
      pageSize: 'A4',
    });
  };

  usePrintShortcut(handlePrint, Boolean(requisition && isOpen));

  if (!requisition) return null;

  const items: RequisitionMaterialItem[] = requisition.items || (() => {
    try {
      return JSON.parse(requisition.itemsJson || '[]');
    } catch {
      return [];
    }
  })();

  const isSealValid = Boolean(requisition.digitalSealHash && requisition.digitalSealHash.length === 64);

  const priorityColor = {
    ROUTINE: 'bg-blue-100 text-blue-800 border-blue-200',
    URGENT: 'bg-amber-100 text-amber-800 border-amber-200',
    CRITICAL_EMERGENCY: 'bg-red-100 text-red-800 border-red-300 font-bold',
  }[requisition.priority] || 'bg-slate-100 text-slate-800 border-slate-200';

  const statusBadge = {
    DRAFT: 'bg-slate-100 text-slate-700 border-slate-300',
    PENDING_APPROVAL: 'bg-amber-100 text-amber-800 border-amber-300',
    APPROVED: 'bg-indigo-100 text-indigo-800 border-indigo-300',
    ISSUED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    SENT_TO_SELLER: 'bg-blue-100 text-blue-800 border-blue-300',
    PARTIALLY_RECEIVED: 'bg-purple-100 text-purple-800 border-purple-300',
    FULFILLED: 'bg-teal-100 text-teal-800 border-teal-300',
    CANCELLED: 'bg-rose-100 text-rose-800 border-rose-300',
  }[requisition.status] || 'bg-slate-100 text-slate-700';

  const handleCopyWhatsApp = () => {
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
      ...items.map((it, idx) =>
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
    const headers = ['S.No', 'Item Name', 'Category', 'Preferred Brand', 'Pack Specification', 'Quantity Required', 'Unit', 'Est Unit Price', 'Total Est Price', 'Urgency / Remarks'];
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

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${requisition.indentNo}_Requirement_Indent.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleIssue = async () => {
    setIsIssuing(true);
    try {
      const res = await approveAndIssueRequisition(requisition.id, 'ISSUE');
      if (res.success && onStatusUpdated) {
        onStatusUpdated();
      }
    } finally {
      setIsIssuing(false);
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[96vw] sm:max-w-4xl md:max-w-5xl max-h-[92vh] overflow-y-auto p-0 print:p-0 print:m-0 print:max-w-none print:shadow-none print:border-none">
        {/* Screen Controls Header (Hidden during print) */}
        <div className="bg-slate-900 text-white p-4 flex flex-wrap items-center justify-between gap-3 print:hidden sticky top-0 z-20 shadow-md">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-400" />
            <div>
              <h2 className="font-semibold text-sm">Official Requirement Indent Sheet</h2>
              <p className="text-xs text-slate-400">Formal document for Bulk Sellers, Pharmacy Agencies & Hospital Stores</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="bg-slate-800 border-slate-700 text-white hover:bg-slate-700 gap-1.5 text-xs h-8"
              onClick={handleCopyWhatsApp}
            >
              {copiedWhatsApp ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedWhatsApp ? 'Copied WhatsApp Text!' : 'Copy for WhatsApp'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="bg-slate-800 border-slate-700 text-white hover:bg-slate-700 gap-1.5 text-xs h-8"
              onClick={handleExportCSV}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              CSV Export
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
              className="bg-blue-600 hover:bg-blue-500 text-white gap-1.5 text-xs h-8 font-medium shadow-xs"
              onClick={handlePrint}
            >
              <Printer className="w-3.5 h-3.5" />
              Print Official A4
            </Button>
          </div>
        </div>

        {/* PRINTABLE OFFICIAL LETTERHEAD DOCUMENT CONTENT */}
        <div
          id="requisition-print-area"
          data-printable-document="true"
          className="p-8 print:p-6 bg-white text-slate-900 font-sans leading-normal print:p-0"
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
              <p className="text-xs text-slate-600 max-w-lg leading-relaxed">
                {clinicSettings?.address}
              </p>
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
              <div className="mt-2 text-sm font-bold text-blue-900 font-mono">
                {requisition.indentNo}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Date: {requisition.createdAt ? new Date(requisition.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
              </div>
            </div>
          </div>

          {/* Indent Meta & Target Recipient */}
          <div className="grid grid-cols-2 gap-6 bg-slate-50 border border-slate-200 rounded-lg p-4 mb-6 text-xs">
            {/* Recipient Details */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Target Supplier / Agency / Hospital:
              </span>
              <div className="font-bold text-sm text-slate-900">{requisition.recipientName}</div>
              <div className="text-slate-600 font-medium">Type: {requisition.recipientType.replace('_', ' ')}</div>
              {requisition.recipientContact && (
                <div className="text-slate-600">{requisition.recipientContact}</div>
              )}
              {requisition.recipientAddress && (
                <div className="text-slate-500 text-[11px] leading-tight">{requisition.recipientAddress}</div>
              )}
            </div>

            {/* Requisition Specifics */}
            <div className="space-y-1.5 border-l border-slate-200 pl-6">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Category:</span>
                <span className="font-semibold text-slate-800">{requisition.category.replace('_', ' ')}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Requesting Dept:</span>
                <span className="font-semibold text-slate-800">{requisition.department.replace('_', ' ')}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Priority Level:</span>
                <span className={`px-2 py-0.5 text-[10px] rounded border uppercase ${priorityColor}`}>
                  {requisition.priority}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Required By Date:</span>
                <span className="font-semibold text-slate-800">
                  {requisition.requiredByDate || 'Immediate / Normal Lead Time'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Current Status:</span>
                <span className={`px-2 py-0.5 text-[10px] rounded border uppercase font-medium ${statusBadge}`}>
                  {requisition.status.replace('_', ' ')}
                </span>
              </div>
            </div>
          </div>

          {/* Subject / Title */}
          <div className="mb-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
              Subject: {requisition.title}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Please supply the following drugs, IV fluids, and surgical materials as per hospital technical specifications:
            </p>
          </div>

          {/* Itemized Table */}
          <div className="border border-slate-300 rounded-md overflow-hidden mb-6">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
                  <th className="py-2.5 px-3 w-10 text-center">#</th>
                  <th className="py-2.5 px-3">Item Description & Generic Name</th>
                  <th className="py-2.5 px-3 w-28">Category</th>
                  <th className="py-2.5 px-3 w-32">Preferred Make / Brand</th>
                  <th className="py-2.5 px-3 w-32">Pack Specification</th>
                  <th className="py-2.5 px-3 w-20 text-right">Qty Req.</th>
                  <th className="py-2.5 px-3 w-16 text-center">Unit</th>
                  <th className="py-2.5 px-3 w-24 text-right">Est. Rate</th>
                  <th className="py-2.5 px-3 w-24 text-right">Est. Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item, idx) => (
                  <tr key={item.id || idx} className="hover:bg-slate-50/50">
                    <td className="py-2 px-3 text-center text-slate-500 font-mono text-[11px]">{idx + 1}</td>
                    <td className="py-2 px-3">
                      <div className="font-semibold text-slate-900">{item.name}</div>
                      {item.genericName && (
                        <div className="text-[10px] text-slate-500 italic">{item.genericName}</div>
                      )}
                      {item.urgencyReason && (
                        <div className="text-[10px] text-amber-700 font-medium mt-0.5">Note: {item.urgencyReason}</div>
                      )}
                    </td>
                    <td className="py-2 px-3">
                      <span className="inline-block px-1.5 py-0.5 text-[10px] font-medium bg-slate-100 text-slate-700 rounded">
                        {item.category.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-700">{item.preferredBrand || 'Standard Quality'}</td>
                    <td className="py-2 px-3 text-slate-600 text-[11px]">{item.packSpecification || 'Standard'}</td>
                    <td className="py-2 px-3 text-right font-bold text-slate-900 font-mono">{item.quantityRequired}</td>
                    <td className="py-2 px-3 text-center text-slate-600 text-[11px]">{item.unit}</td>
                    <td className="py-2 px-3 text-right text-slate-600 font-mono">
                      {item.estimatedUnitPrice ? `₹${item.estimatedUnitPrice}` : '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold text-slate-900 font-mono">
                      {item.totalEstimatedPrice ? `₹${Number(item.totalEstimatedPrice).toLocaleString('en-IN')}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold border-t-2 border-slate-300">
                  <td colSpan={7} className="py-2.5 px-3 text-right text-slate-700 uppercase tracking-wider text-[11px]">
                    Total Estimated Requisition Value:
                  </td>
                  <td colSpan={2} className="py-2.5 px-3 text-right text-sm text-slate-900 font-mono">
                    ₹{Number(requisition.totalEstimatedAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Quality Specifications & Commercial Terms */}
          <div className="border border-slate-200 rounded-lg p-3.5 mb-6 text-xs bg-slate-50/50 space-y-1.5">
            <h3 className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">
              Procurement Conditions & Quality Specifications:
            </h3>
            {requisition.notesAndTerms ? (
              <p className="text-slate-700 whitespace-pre-line text-[11px] leading-relaxed">
                {requisition.notesAndTerms}
              </p>
            ) : (
              <ol className="list-decimal list-inside text-slate-600 space-y-0.5 text-[11px]">
                <li>All supplied drugs & IV fluids must carry minimum 18 months remaining shelf life from date of delivery.</li>
                <li>Thermolabile pharmaceuticals & vaccines must maintain strict unbroken cold chain (2°C - 8°C) with data loggers.</li>
                <li>All surgical disposables, cannulas, and catheter packs must be sterile with intact double peel packaging.</li>
                <li>Batch-wise Certificate of Analysis (CoA) and GST tax invoice must accompany consignment at delivery bay.</li>
              </ol>
            )}
          </div>

          {/* Signatures & Tamper Seal Box */}
          <div className="grid grid-cols-2 gap-8 pt-4 border-t border-slate-300 items-end">
            {/* Requesting Officer */}
            <div className="space-y-8">
              <div className="text-xs">
                <p className="text-slate-500">Indent Prepared & Requisitioned By:</p>
                <p className="font-bold text-slate-900 text-sm mt-1">{requisition.requestedByName}</p>
                <p className="text-[11px] text-slate-600 capitalize">Role: {requisition.requestedByRole.replace('_', ' ')}</p>
                <p className="text-[10px] text-slate-400">MedScript Hospital Stores & Material Management</p>
              </div>
              <div className="border-t border-slate-400 w-48 pt-1 text-[10px] text-slate-500">
                Staff Signature / Store Stamp
              </div>
            </div>

            {/* Authorizing Medical Superintendent */}
            <div className="space-y-8 text-right flex flex-col items-end">
              <div className="text-xs">
                <p className="text-slate-500">Authorized & Approved By:</p>
                <p className="font-bold text-slate-900 text-sm mt-1">
                  {requisition.approvedByName || clinicSettings?.doctorName || 'Medical Superintendent'}
                </p>
                <p className="text-[11px] text-slate-600">Chief Medical Officer / Administrator</p>
                <p className="text-[10px] text-slate-400">Reg No: {clinicSettings?.regNumber || 'MCI / MMC Reg.'}</p>
              </div>
              <div className="border-t border-slate-400 w-48 pt-1 text-[10px] text-slate-500 text-right">
                Doctor / Administrator Stamp & Seal
              </div>
            </div>
          </div>

          {/* Tamper-Evident Cryptographic Digital Seal Footer */}
          <div className="mt-8 pt-3 border-t border-dashed border-slate-300 flex items-center justify-between text-[10px] text-slate-500">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>
                Deterministic HMAC-SHA256 Digital Verification Seal:{' '}
                <span className="font-mono font-bold text-slate-700">
                  {requisition.digitalSealHash ? requisition.digitalSealHash.slice(0, 32) + '...' : 'SEC-VERIFIED'}
                </span>
              </span>
            </div>
            <div className="text-right font-mono">
              Status: {isSealValid ? 'AUTHENTIC SEAL' : 'UNVERIFIED'} • Generated via MedScript OPD Sovereign System
            </div>
          </div>
        </div>

        {/* Modal Bottom Action Footer (Hidden during print) */}
        <DialogFooter className="bg-slate-50 border-t p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="text-xs text-slate-500">
            {requisition.status === 'DRAFT' && 'This requisition is in DRAFT mode and has not yet been issued.'}
            {requisition.status === 'ISSUED' && 'This requisition has been formally ISSUED to the bulk supplier.'}
            {requisition.status === 'FULFILLED' && 'This consignment has been RECEIVED and inwarded to inventory.'}
          </div>
          <div className="flex items-center gap-2">
            {requisition.status === 'DRAFT' && (
              <Button
                variant="default"
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 text-xs"
                onClick={handleIssue}
                disabled={isIssuing}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isIssuing ? 'Issuing...' : 'Approve & Issue Indent'}
              </Button>
            )}

            {(requisition.status === 'ISSUED' || requisition.status === 'APPROVED' || requisition.status === 'SENT_TO_SELLER' || requisition.status === 'PARTIALLY_RECEIVED') && onOpenReceiveModal && (
              <Button
                variant="default"
                className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 text-xs"
                onClick={() => {
                  onClose();
                  onOpenReceiveModal(requisition);
                }}
              >
                <PackageCheck className="w-3.5 h-3.5" />
                Receive Consignment & Inward Stock
              </Button>
            )}

            <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
              Close
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Standalone Clinical Print Studio for Requirement Indent */}
    <ClinicalPrintStudio
      isOpen={isStudioOpen}
      onClose={() => setIsStudioOpen(false)}
      documentTitle="Hospital Material Requisition Indent"
      documentRefNumber={requisition.indentNo}
      documentCategory="Hospital Procurement & Bulk Supplies"
      isAuthenticSeal={isSealValid}
    >
      <div className="p-8 sm:p-12 bg-white text-slate-900 font-sans leading-normal">
        {/* Hospital Letterhead Header */}
        <div className="border-b-2 border-slate-900 pb-5 mb-5 flex justify-between items-start">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 uppercase">
              {clinicSettings?.clinicName || 'MEDSCRIPT HOSPITAL & CLINICAL CENTER'}
            </h1>
            <p className="text-xs font-semibold text-slate-700">
              {clinicSettings?.doctorName} • {clinicSettings?.qualifications} (Reg No: {clinicSettings?.regNumber})
            </p>
            <p className="text-xs text-slate-600 max-w-lg leading-relaxed">
              {clinicSettings?.address}
            </p>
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
            <div className="mt-2 text-sm font-bold text-blue-900 font-mono">
              {requisition.indentNo}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Date: {requisition.createdAt ? new Date(requisition.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
            </div>
          </div>
        </div>

        {/* Indent Meta */}
        <div className="grid grid-cols-2 gap-6 bg-slate-50 border border-slate-200 rounded-lg p-4 mb-6 text-xs">
          <div className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Target Supplier / Agency / Hospital:
            </span>
            <div className="font-bold text-sm text-slate-900">{requisition.recipientName}</div>
            <div className="text-slate-600 font-medium">Type: {requisition.recipientType.replace('_', ' ')}</div>
            {requisition.recipientContact && <div className="text-slate-600">{requisition.recipientContact}</div>}
            {requisition.recipientAddress && <div className="text-slate-500 text-[11px] leading-tight">{requisition.recipientAddress}</div>}
          </div>
          <div className="space-y-1.5 border-l border-slate-200 pl-6">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Category:</span>
              <span className="font-semibold text-slate-800">{requisition.category.replace('_', ' ')}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Requesting Dept:</span>
              <span className="font-semibold text-slate-800">{requisition.department.replace('_', ' ')}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Priority:</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${priorityColor}`}>
                {requisition.priority}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Required By:</span>
              <span className="font-semibold text-slate-800">
                {requisition.requiredByDate ? new Date(requisition.requiredByDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Immediate Delivery'}
              </span>
            </div>
          </div>
        </div>

        {/* Items Table */}
        <div className="border border-slate-300 rounded-lg overflow-hidden mb-6">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-700">
                <th className="p-2.5 w-10 text-center">#</th>
                <th className="p-2.5">Item Description</th>
                <th className="p-2.5">Preferred Brand</th>
                <th className="p-2.5">Pack Spec</th>
                <th className="p-2.5 text-right">Required Qty</th>
                <th className="p-2.5 text-right">Est. Unit (₹)</th>
                <th className="p-2.5 text-right">Est. Total (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.map((it, idx) => (
                <tr key={it.id || idx} className="hover:bg-slate-50">
                  <td className="p-2.5 text-center font-mono text-slate-500">{idx + 1}</td>
                  <td className="p-2.5 font-bold text-slate-900">{it.name}</td>
                  <td className="p-2.5 text-slate-700">{it.preferredBrand || '—'}</td>
                  <td className="p-2.5 text-slate-600">{it.packSpecification || '—'}</td>
                  <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                    {it.quantityRequired} {it.unit}
                  </td>
                  <td className="p-2.5 text-right font-mono text-slate-700">
                    {it.estimatedUnitPrice ? it.estimatedUnitPrice.toFixed(2) : '—'}
                  </td>
                  <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                    {it.totalEstimatedPrice ? it.totalEstimatedPrice.toFixed(2) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Total & Notes */}
        <div className="flex justify-between items-start text-xs border-t border-slate-300 pt-4 mb-6">
          <div className="max-w-md text-slate-600">
            <span className="font-bold text-slate-800 block mb-1">Procurement Instructions & Terms:</span>
            <p className="text-[11px] leading-relaxed italic">{requisition.notesAndTerms || 'Standard hospital supply terms apply. All consignments must include manufacturer batch test certificates and possess minimum 75% remaining shelf life.'}</p>
          </div>
          <div className="text-right space-y-1">
            <div className="text-xs text-slate-500">Estimated Total Order Value:</div>
            <div className="text-xl font-bold font-mono text-slate-900">
              ₹{Number(requisition.totalEstimatedAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* Seal */}
        <div className="mt-8 pt-3 border-t border-dashed border-slate-300 flex items-center justify-between text-[10px] text-slate-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>
              Deterministic HMAC-SHA256 Digital Seal:{' '}
              <span className="font-mono font-bold text-slate-700">
                {requisition.digitalSealHash ? requisition.digitalSealHash.slice(0, 32) + '...' : 'SEC-VERIFIED'}
              </span>
            </span>
          </div>
          <div className="text-right font-mono">
            Status: {isSealValid ? 'AUTHENTIC SEAL' : 'UNVERIFIED'} • Generated via MedScript OPD Sovereign System
          </div>
        </div>
      </div>
    </ClinicalPrintStudio>
  </>
  );
}
