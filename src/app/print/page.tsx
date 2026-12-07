'use client';

import React, { useEffect, useState, use, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Printer, ArrowLeft, ShieldCheck, Download, AlertCircle, Loader2 } from 'lucide-react';
import { printElement } from '@/lib/print-service';
import { MedicalCertificate, HospitalMaterialRequisition, SafeClinicSettings, ClinicSettings } from '@/types';
import { verifyCertificateDigitalSealAction, getCertificateByAnyIdAction } from '@/app/actions/certificate-actions';
import { getMaterialRequisitionById } from '@/app/actions/requisition-actions';

export default function StandalonePrintPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const rawType = searchParams.get('type'); // 'certificate' | 'indent' | 'requisition'
  const certNo = searchParams.get('no') || searchParams.get('certificate') || searchParams.get('cert') || searchParams.get('id');
  const indentId =
    searchParams.get('indent') ||
    searchParams.get('indentNo') ||
    searchParams.get('requisition') ||
    searchParams.get('requisitionId') ||
    searchParams.get('id') ||
    searchParams.get('no');
  const autoPrint = searchParams.get('autoprint') === '1' || searchParams.get('autoprint') === 'true';

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [certificate, setCertificate] = useState<MedicalCertificate | null>(null);
  const [requisition, setRequisition] = useState<HospitalMaterialRequisition | null>(null);
  const [fallbackRenderTs] = useState(() => Date.now());
  const [settings, setSettings] = useState<SafeClinicSettings | null>(null);
  const [type, setType] = useState<string | null>(rawType);

  useEffect(() => {
    let active = true;

    async function loadDocument() {
      setIsLoading(true);
      setError(null);

      try {
        const isExplicitIndent =
          rawType === 'indent' ||
          rawType === 'requisition' ||
          (typeof indentId === 'string' && indentId.toUpperCase().startsWith('REQ'));

        // 1. If explicit indent or looks like an indent identifier, try indent first
        if (isExplicitIndent && indentId) {
          const res = await getMaterialRequisitionById(indentId);
          if (!active) return;
          if (res.requisition) {
            setRequisition(res.requisition);
            setType('indent');
            if (res.clinicSettings) {
              setSettings(res.clinicSettings as SafeClinicSettings);
            }
            return;
          }
        }

        // 2. Try certificate if type is certificate OR if certNo is provided
        if (rawType === 'certificate' || (!rawType && certNo)) {
          const res = await getCertificateByAnyIdAction(certNo || '');
          if (!active) return;
          if (res.success && res.certificate) {
            setCertificate(res.certificate);
            setType('certificate');
            if (res.settings) {
              setSettings(res.settings as SafeClinicSettings);
            }
            return;
          }
        }

        // 3. Fallback try indent if not yet found
        if (indentId) {
          const res = await getMaterialRequisitionById(indentId);
          if (!active) return;
          if (res.requisition) {
            setRequisition(res.requisition);
            setType('indent');
            if (res.clinicSettings) {
              setSettings(res.clinicSettings as SafeClinicSettings);
            }
            return;
          }
        }

        setError('Document not found. Please provide a valid certificate number or requisition indent ID.');
      } catch (err: unknown) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load document');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadDocument();
    return () => {
      active = false;
    };
  }, [rawType, certNo, indentId]);

  const handlePrint = useCallback(() => {
    printElement('standalone-print-document', {
      title: certificate ? `Certificate_${certificate.certificateNo}` : requisition ? `Indent_${requisition.indentNo}` : 'Document',
      pageSize: 'A4',
    });
  }, [certificate, requisition]);

  // Handle auto-print after document is ready
  useEffect(() => {
    if (!isLoading && !error && (certificate || requisition) && autoPrint) {
      const timer = setTimeout(() => {
        handlePrint();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [isLoading, error, certificate, requisition, autoPrint, handlePrint]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6 text-slate-700">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-3" />
        <h2 className="text-sm font-semibold">Loading official printable document...</h2>
        <p className="text-xs text-slate-500 mt-1">Preparing high-resolution clinical letterhead</p>
      </div>
    );
  }

  if (error || (!certificate && !requisition)) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-8 max-w-md w-full text-center">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
          <h2 className="text-base font-bold text-slate-900">Document Unavailable</h2>
          <p className="text-xs text-slate-600 mt-2 mb-6">{error || 'Could not locate the requested clinical document.'}</p>
          <Button variant="outline" size="sm" onClick={() => router.back()} className="gap-2 text-xs">
            <ArrowLeft className="w-3.5 h-3.5" /> Return to Previous Screen
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col print:bg-white print:min-h-0 print:h-auto">
      {/* Floating Action Controls (Hidden when printed) */}
      <header className="sticky top-0 z-30 bg-slate-900/90 backdrop-blur-md text-white px-6 py-3 border-b border-slate-800 flex items-center justify-between shadow-md print:hidden">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.back()}
            className="text-slate-300 hover:text-white text-xs gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </Button>
          <div className="h-4 w-px bg-slate-700" />
          <div>
            <h1 className="text-xs font-bold text-white uppercase tracking-wider">
              {type === 'certificate' ? 'Medical Certificate Print View' : 'Material Requirement Indent Print View'}
            </h1>
            <p className="text-[10px] text-slate-400 font-mono">
              {certificate ? certificate.certificateNo : requisition ? requisition.indentNo : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={handlePrint}
            className="bg-blue-600 hover:bg-blue-500 text-white text-xs gap-1.5 font-semibold px-4 shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" /> Print Official A4
          </Button>
        </div>
      </header>

      {/* Main Printable Document Canvas */}
      <main className="flex-1 p-4 sm:p-8 flex justify-center items-start print:p-0">
        <div
          id="standalone-print-document"
          data-printable-document="true"
          className="bg-white rounded-xl shadow-lg border border-slate-200 w-full max-w-4xl p-8 sm:p-12 print:border-none print:shadow-none print:p-0 print:max-w-none text-slate-900 leading-normal"
        >
          {certificate && (
            <div className="space-y-6 font-serif">
              {/* Header Letterhead */}
              <div className="text-center border-b-2 border-amber-600 pb-4">
                <h2 className="text-2xl font-bold font-sans text-slate-900 tracking-tight uppercase">
                  MEDSCRIPT OUTPATIENT &amp; SURGICAL CLINIC
                </h2>
                <p className="text-xs text-slate-600 font-sans mt-1">
                  Healthcare Facilities &amp; Clinical Diagnostic Center
                </p>
                <div className="mt-1 flex items-center justify-center gap-3 text-xs font-semibold text-slate-700 font-sans">
                  <span>{certificate.doctorName}</span>
                  <span>•</span>
                  <span>Registration No: {certificate.doctorRegNo || 'MCI/SMC-REGISTERED'}</span>
                </div>
              </div>

              {/* Title */}
              <div className="text-center my-4 space-y-1">
                <h3 className="text-lg font-bold uppercase tracking-wider text-slate-900 border-b-2 border-dashed border-amber-700 inline-block pb-1">
                  {certificate.type} CERTIFICATE
                </h3>
                <div className="text-xs font-sans text-slate-500 flex items-center justify-center gap-4 mt-2">
                  <span>
                    Ref No: <strong className="font-mono text-slate-800">{certificate.certificateNo}</strong>
                  </span>
                  <span>|</span>
                  <span>
                    Date:{' '}
                    <strong className="text-slate-800">
                      {new Date(certificate.issuedAt || fallbackRenderTs).toLocaleDateString('en-IN')}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Body */}
              <div className="text-sm leading-relaxed space-y-4">
                <p>
                  This is to formally certify that the patient under Medical Record (Patient ID: #{certificate.patientId}) has been under direct clinical examination and professional care.
                </p>
                {certificate.diagnosis && (
                  <p>
                    <strong>Clinical Diagnosis / Finding:</strong> {certificate.diagnosis}
                  </p>
                )}
                {certificate.remarks && (
                  <p>
                    <strong>Physician Advice &amp; Remarks:</strong> {certificate.remarks}
                  </p>
                )}
              </div>

              {/* Signature block */}
              <div className="pt-8 flex justify-between items-end border-t-2 border-slate-300 font-sans mt-8">
                <div>
                  <div className="text-xs text-slate-500">Signature / Left Thumb of Patient</div>
                  <div className="mt-12 border-t border-slate-400 w-44" />
                </div>
                <div className="text-right space-y-0.5">
                  <div className="text-sm font-bold text-slate-900">{certificate.doctorName}</div>
                  <div className="text-xs text-slate-600 font-medium">Reg. No: {certificate.doctorRegNo}</div>
                  <div className="text-xs text-slate-400">Authorised Medical Officer &amp; Stamp</div>
                </div>
              </div>

              {/* Cryptographic Seal */}
              {certificate.digitalSealHash && (
                <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] font-mono text-slate-500 font-sans">
                  <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Cryptographic Seal: {certificate.digitalSealHash.slice(0, 32)}...
                  </span>
                  <span>MedScript Tamper-Evident Ledger</span>
                </div>
              )}
            </div>
          )}

          {requisition && (
            <div className="space-y-6 font-sans">
              {/* Indent Letterhead Header */}
              <div className="border-b-2 border-slate-900 pb-5 mb-5 flex justify-between items-start">
                <div className="space-y-1">
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900 uppercase">
                    {settings?.clinicName || 'MEDSCRIPT HOSPITAL & CLINICAL CENTER'}
                  </h2>
                  <p className="text-xs font-semibold text-slate-700">
                    {settings?.doctorName} • {settings?.qualifications} (Reg No: {settings?.regNumber})
                  </p>
                  <p className="text-xs text-slate-600 max-w-lg leading-relaxed">{settings?.address}</p>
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

              {/* Subject Banner */}
              <div className="bg-slate-100/70 border border-slate-200 rounded-lg p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Requisition Subject:</span>
                <span className="text-sm font-bold text-slate-900 block mt-0.5">{requisition.title}</span>
                {requisition.requiredByDate && (
                  <span className="text-xs text-amber-700 font-medium block mt-1">
                    Deliver Before: {new Date(requisition.requiredByDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                )}
              </div>

              {/* Recipient & Dispatch Details */}
              <div className="grid grid-cols-2 gap-6 bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Target Agency / Bulk Seller:</span>
                  <div className="font-bold text-sm text-slate-900 mt-0.5">{requisition.recipientName}</div>
                  <div className="text-slate-600 font-medium">Type: {requisition.recipientType.replace('_', ' ')}</div>
                  {requisition.recipientContact && <div className="text-slate-600">Contact: {requisition.recipientContact}</div>}
                  {requisition.recipientAddress && <div className="text-slate-500 mt-0.5 text-[11px] leading-tight">{requisition.recipientAddress}</div>}
                </div>
                <div className="border-l border-slate-200 pl-6 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Procurement Category:</span>
                    <span className="font-semibold text-slate-800">{requisition.category.replace('_', ' ')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Target Department:</span>
                    <span className="font-semibold text-slate-800">{requisition.department.replace('_', ' ')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Priority:</span>
                    <span className="font-bold text-slate-800">{requisition.priority}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Current Status:</span>
                    <span className="font-bold text-blue-700">{requisition.status.replace('_', ' ')}</span>
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <div className="border border-slate-300 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-700">
                      <th className="p-2.5 w-12 text-center">#</th>
                      <th className="p-2.5">Item Name & Category</th>
                      <th className="p-2.5">Brand / Specification</th>
                      <th className="p-2.5 text-right">Required Qty</th>
                      <th className="p-2.5 text-right">Est. Unit Price</th>
                      <th className="p-2.5 text-right">Total Est.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {((requisition.items as unknown as Array<{
                      name: string;
                      category?: string;
                      preferredBrand?: string;
                      packSpecification?: string;
                      quantityRequired: number;
                      unit: string;
                      estimatedUnitPrice?: number;
                      totalEstimatedPrice?: number;
                    }>) || []).map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-2.5 text-center font-mono text-slate-500">{idx + 1}</td>
                        <td className="p-2.5">
                          <span className="font-bold text-slate-900 block">{item.name}</span>
                          {item.category && (
                            <span className="text-[10px] text-slate-500 uppercase">{item.category.replace('_', ' ')}</span>
                          )}
                        </td>
                        <td className="p-2.5 text-slate-600">
                          {item.preferredBrand || '—'} {item.packSpecification ? `(${item.packSpecification})` : ''}
                        </td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                          {item.quantityRequired} {item.unit}
                        </td>
                        <td className="p-2.5 text-right font-mono text-slate-700">
                          ₹{Number(item.estimatedUnitPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                          ₹{Number(item.totalEstimatedPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100/90 font-bold text-slate-900 border-t-2 border-slate-300">
                      <td colSpan={4} className="p-2.5 text-right uppercase tracking-wider text-[11px] text-slate-600">
                        Total Estimated Valuation:
                      </td>
                      <td colSpan={2} className="p-2.5 text-right font-mono text-sm text-blue-900">
                        ₹{Number(requisition.totalEstimatedAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Special Instructions & Terms */}
              {requisition.notesAndTerms && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Terms & Dispatch Instructions:</span>
                  <p className="whitespace-pre-line leading-relaxed text-[11px] text-slate-600 font-sans">
                    {requisition.notesAndTerms}
                  </p>
                </div>
              )}

              {/* Signatures & Approvals */}
              <div className="pt-6 grid grid-cols-2 gap-12 border-t-2 border-slate-300 font-sans text-xs">
                <div>
                  <div className="text-[11px] text-slate-500 font-medium">Requisition Prepared By</div>
                  <div className="mt-10 border-t border-slate-400 pt-1">
                    <p className="font-bold text-slate-900">{requisition.requestedByName}</p>
                    <p className="text-[10px] text-slate-500 capitalize">Role: {requisition.requestedByRole?.replace('_', ' ')}</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-500 font-medium">Authorized Hospital Officer / Superintendent</div>
                  <div className="mt-10 border-t border-slate-400 pt-1">
                    <p className="font-bold text-slate-900">
                      {requisition.approvedByName || settings?.doctorName || 'Medical Director / Superintendent'}
                    </p>
                    <p className="text-[10px] text-slate-500">Official Stamp & Signature</p>
                  </div>
                </div>
              </div>

              {/* Footer Cryptographic Seal */}
              {requisition.digitalSealHash && (
                <div className="pt-3 border-t border-dashed border-slate-300 flex items-center justify-between text-[10px] text-slate-500">
                  <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    HMAC-SHA256 Seal: {requisition.digitalSealHash.slice(0, 32)}...
                  </div>
                  <span>MedScript Sovereign Inventory System</span>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
