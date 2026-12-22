'use client';

import React from 'react';
import Image from 'next/image';
import { EcgRecordWithPatient, XrayRecordWithPatient, ClinicSettings } from '@/types';
import { formatDate } from '@/lib/utils';
import { ShieldCheck, AlertTriangle } from 'lucide-react';
import { printElement, usePrintShortcut } from '@/lib/print-service';

interface PrintableDiagnosticReportProps {
  ecgRecord?: EcgRecordWithPatient;
  xrayRecord?: XrayRecordWithPatient;
  clinicSettings?: ClinicSettings | null;
  onClose?: () => void;
}

export function PrintableDiagnosticReport({
  ecgRecord,
  xrayRecord,
  clinicSettings,
  onClose,
}: PrintableDiagnosticReportProps) {
  const isEcg = Boolean(ecgRecord);
  const patient = isEcg ? ecgRecord?.patient : xrayRecord?.patient;
  const studyNo = isEcg ? ecgRecord?.recordNo : xrayRecord?.studyNo;
  const studyDate = isEcg ? ecgRecord?.testDate : xrayRecord?.studyDate;
  const reportingDoctor = isEcg ? ecgRecord?.reportingDoctor : xrayRecord?.reportingDoctor;
  const doctorRegNo = isEcg ? ecgRecord?.doctorRegNo : xrayRecord?.doctorRegNo;
  const digitalSeal = isEcg ? ecgRecord?.digitalSeal : xrayRecord?.digitalSeal;
  const isUrgent = isEcg ? ecgRecord?.urgentFinding : xrayRecord?.urgentFinding;

  const handlePrint = () => {
    printElement('diagnostic-report-print-area', {
      title: `Diagnostic_Report_${studyNo}`,
      pageSize: 'A4',
    });
  };

  usePrintShortcut(handlePrint, true);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 print:p-0 print:bg-white print:fixed-none printable-modal-wrapper">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full p-8 print:p-0 print:shadow-none print:max-w-none text-slate-900 border border-slate-200">
        {/* Screen Action Bar (Hidden in Print) */}
        <div className="flex items-center justify-between pb-6 mb-6 border-b border-slate-200 print:hidden">
          <div className="flex items-center gap-2">
            <span className="font-bold text-lg text-slate-900">
              {isEcg ? '12-Lead ECG Diagnostic Report' : 'Digital Radiology / X-Ray Report'}
            </span>
            <span className="text-xs px-2 py-0.5 rounded font-mono font-bold bg-slate-100 text-slate-700">
              {studyNo}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              type="button"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-lg shadow-xs flex items-center gap-2"
            >
              Print / Save as PDF
            </button>
            {onClose && (
              <button
                onClick={onClose}
                type="button"
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-sm rounded-lg"
              >
                Close
              </button>
            )}
          </div>
        </div>

        {/* Printable Report Content */}
        <div id="diagnostic-report-print-area" data-printable-document="true">

        {/* Printable Report Header */}
        <div className="border-b-2 border-slate-800 pb-4 mb-6">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tight">
                {clinicSettings?.clinicName || 'MedScript Healthcare Center'}
              </h1>
              <p className="text-xs text-slate-600 mt-1 max-w-md">
                {clinicSettings?.address || 'Hospital & Clinical Diagnostic Complex'}
                {clinicSettings?.contact ? ` • Tel: ${clinicSettings.contact}` : ''}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-block px-3 py-1 bg-slate-900 text-white text-xs font-bold uppercase tracking-wider rounded">
                {isEcg ? 'Electrocardiography (ECG)' : 'Department of Radiology & Imaging'}
              </span>
              <p className="text-xs text-slate-500 font-mono mt-1.5">
                Report Ref: <strong className="text-slate-800">{studyNo}</strong>
              </p>
              <p className="text-xs text-slate-500">
                Date: {studyDate ? formatDate(studyDate) : 'Today'}
              </p>
            </div>
          </div>
        </div>

        {/* Urgent Finding Alert Banner */}
        {isUrgent && (
          <div className="mb-5 p-3 rounded-lg border-2 border-red-500 bg-red-50 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-xs uppercase text-red-700 tracking-wider">
                Critical Diagnostic Alert / Urgent Finding
              </div>
              <div className="text-xs text-red-800 font-medium mt-0.5">
                {isEcg ? ecgRecord?.urgentNotes || 'Critical cardiac finding identified. Immediate clinical correlation required.' : xrayRecord?.urgentNotes || 'Critical radiological abnormality identified. Immediate clinical intervention indicated.'}
              </div>
            </div>
          </div>
        )}

        {/* Patient Demographic Box */}
        <div className="bg-slate-50 rounded-lg p-4 border border-slate-200 mb-6 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-slate-500 block">Patient Name</span>
            <span className="font-bold text-sm text-slate-900">{patient?.name || 'Unknown Patient'}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Age / Gender</span>
            <span className="font-semibold text-slate-800">
              {patient?.age} Yrs / {patient?.gender}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Hospital Reg. No.</span>
            <span className="font-semibold text-slate-800">{patient?.regNo || 'OPD-WALKIN'}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Contact Phone</span>
            <span className="font-semibold text-slate-800">{patient?.phone || 'N/A'}</span>
          </div>
        </div>

        {/* Clinical Content: ECG Details */}
        {isEcg && ecgRecord && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-indigo-50/50 p-4 rounded-lg border border-indigo-100">
              <div>
                <span className="text-slate-500 block">Clinical Indication</span>
                <span className="font-bold text-slate-900">{ecgRecord.clinicalIndication}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Heart Rate & Rhythm</span>
                <span className="font-bold text-slate-900">
                  {ecgRecord.heartRate} BPM • {ecgRecord.rhythm} ({ecgRecord.rhythmRegularity})
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">QRS Axis</span>
                <span className="font-bold text-slate-900">{ecgRecord.qrsAxis || 'Normal'}</span>
              </div>
              <div>
                <span className="text-slate-500 block">PR Interval</span>
                <span className="font-bold text-slate-900">
                  {ecgRecord.prInterval ? `${ecgRecord.prInterval} ms` : 'Normal'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">QRS Duration</span>
                <span className="font-bold text-slate-900">
                  {ecgRecord.qrsDuration ? `${ecgRecord.qrsDuration} ms` : 'Narrow'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">QT / QTc (Corrected)</span>
                <span className="font-bold text-indigo-700">
                  {ecgRecord.qtInterval ? `${ecgRecord.qtInterval} ms` : 'N/A'} / {ecgRecord.qtcInterval ? `${ecgRecord.qtcInterval} ms` : 'N/A'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 border rounded-lg">
                <span className="text-slate-500 font-semibold block mb-1">ST-T Wave Morphology</span>
                <p className="text-slate-800">
                  <strong>ST Segment:</strong> {ecgRecord.stSegment || 'Normal'}
                  {ecgRecord.stTerritory ? ` (${ecgRecord.stTerritory})` : ''}
                </p>
                <p className="text-slate-800 mt-1">
                  <strong>T-Wave:</strong> {ecgRecord.tWave || 'Normal'}
                </p>
              </div>
              <div className="p-3 border rounded-lg">
                <span className="text-slate-500 font-semibold block mb-1">Conduction & Hypertrophy</span>
                <p className="text-slate-800">
                  <strong>Conduction:</strong> {ecgRecord.conduction || 'Normal'}
                </p>
                <p className="text-slate-800 mt-1">
                  <strong>Chamber:</strong> {ecgRecord.hypertrophy || 'None'}
                </p>
              </div>
            </div>

            {/* Tracing Image Preview if present */}
            {ecgRecord.tracingImage && (
              <div className="border border-slate-300 rounded-lg p-2 bg-slate-900 text-center">
                <p className="text-[11px] text-slate-400 font-mono mb-1">ECG Rhythm Strip &amp; 12-Lead Recording</p>
                <Image
                  src={ecgRecord.tracingImage}
                  alt="12-Lead ECG Strip"
                  width={0}
                  height={0}
                  sizes="100vw"
                  unoptimized
                  className="w-auto h-auto max-h-72 mx-auto rounded object-contain"
                />
              </div>
            )}

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <h3 className="text-xs uppercase font-bold text-slate-500 tracking-wider mb-2">
                Clinical Interpretation / Conclusion
              </h3>
              <p className="text-sm font-semibold text-slate-900 whitespace-pre-wrap leading-relaxed">
                {ecgRecord.interpretation}
              </p>
            </div>
          </div>
        )}

        {/* Clinical Content: X-Ray Details */}
        {!isEcg && xrayRecord && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-sky-50/50 p-4 rounded-lg border border-sky-100">
              <div>
                <span className="text-slate-500 block">Examination & Region</span>
                <span className="font-bold text-slate-900 text-sm">
                  {xrayRecord.anatomicalRegion}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Projection / View</span>
                <span className="font-bold text-slate-900">{xrayRecord.viewPosition}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Cardiothoracic Ratio (CTR)</span>
                <span className="font-bold text-sky-800">{xrayRecord.ctrRatio || 'Not specified'}</span>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <span className="text-slate-500 block">Clinical Indication</span>
                <span className="font-semibold text-slate-800">{xrayRecord.clinicalIndication}</span>
              </div>
            </div>

            {/* X-Ray Image Preview if present */}
            {xrayRecord.xrayImage && (
              <div className="border border-slate-300 rounded-lg p-2 bg-black text-center">
                <Image
                  src={xrayRecord.xrayImage}
                  alt="Digital X-Ray"
                  width={0}
                  height={0}
                  sizes="100vw"
                  unoptimized
                  className="w-auto h-auto max-h-80 mx-auto rounded object-contain"
                />
              </div>
            )}

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <h3 className="text-xs uppercase font-bold text-slate-500 tracking-wider mb-2">
                Radiological Findings
              </h3>
              <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                {xrayRecord.findings}
              </p>
            </div>

            <div className="p-4 bg-blue-50/50 border border-blue-200 rounded-lg">
              <h3 className="text-xs uppercase font-bold text-blue-900 tracking-wider mb-1">
                Impression / Diagnostic Opinion
              </h3>
              <p className="text-sm font-bold text-slate-900 whitespace-pre-wrap leading-relaxed">
                {xrayRecord.impression}
              </p>
              {xrayRecord.recommendations && (
                <div className="mt-3 pt-2 border-t border-blue-100 text-xs text-blue-950">
                  <strong>Recommendations:</strong> {xrayRecord.recommendations}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Doctor Signature & Cryptographic Verification Seal */}
        <div className="mt-10 pt-6 border-t-2 border-slate-800 flex flex-col sm:flex-row justify-between items-end gap-6 text-xs">
          <div>
            <div className="flex items-center gap-1.5 text-emerald-700 font-bold mb-1">
              <ShieldCheck className="w-4 h-4" />
              <span>Cryptographic Tamper-Evident HMAC-SHA256 Seal</span>
            </div>
            <p className="font-mono text-[10px] text-slate-500 break-all max-w-md">
              {digitalSeal}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              Verified clinical record generated by MedScript OPD Sovereign System
            </p>
          </div>

          <div className="text-right sm:min-w-56">
            <div className="h-12 border-b border-dashed border-slate-400 mb-2"></div>
            <p className="font-bold text-slate-900 text-sm">{reportingDoctor}</p>
            {doctorRegNo && <p className="text-slate-600">Reg. No: {doctorRegNo}</p>}
            <p className="text-slate-500 text-[11px]">Authorized Medical Signatory</p>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
