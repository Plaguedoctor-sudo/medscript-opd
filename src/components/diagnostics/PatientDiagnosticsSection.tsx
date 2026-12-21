'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  EcgRecordWithPatient,
  XrayRecordWithPatient,
  Patient,
  ClinicSettings,
  UserRole,
} from '@/types';
import { formatDate } from '@/lib/utils';
import { EcgViewerModal } from './EcgViewerModal';
import { XrayViewerModal } from './XrayViewerModal';
import { NewEcgModal } from './NewEcgModal';
import { NewXrayModal } from './NewXrayModal';
import { PrintableDiagnosticReport } from './PrintableDiagnosticReport';
import {
  Activity,
  PlusCircle,
  AlertTriangle,
  Eye,
  Printer,
  Heart,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface PatientDiagnosticsSectionProps {
  patient: Patient;
  ecgRecords: EcgRecordWithPatient[];
  xrayRecords: XrayRecordWithPatient[];
  clinicSettings?: ClinicSettings | null;
  userRole?: UserRole | string;
}

export function PatientDiagnosticsSection({
  patient,
  ecgRecords,
  xrayRecords,
  clinicSettings,
  userRole = 'doctor',
}: PatientDiagnosticsSectionProps) {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'all' | 'xray' | 'ecg'>('all');
  const [showNewEcg, setShowNewEcg] = useState(false);
  const [showNewXray, setShowNewXray] = useState(false);

  const [viewingEcg, setViewingEcg] = useState<EcgRecordWithPatient | null>(null);
  const [viewingXray, setViewingXray] = useState<XrayRecordWithPatient | null>(null);
  const [printingEcg, setPrintingEcg] = useState<EcgRecordWithPatient | null>(null);
  const [printingXray, setPrintingXray] = useState<XrayRecordWithPatient | null>(null);

  const canManage =
    userRole === 'admin_doctor' ||
    userRole === 'doctor' ||
    userRole === 'lab_technician';

  const totalStudies = ecgRecords.length + xrayRecords.length;

  return (
    <Card className="border-slate-200 shadow-xs">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <span className="text-lg">🩻</span>
            <span>Diagnostic Imaging &amp; 12-Lead ECG Records</span>
            <span className="text-xs bg-sky-100 text-sky-800 font-bold px-2 py-0.5 rounded-full">
              {totalStudies}
            </span>
          </CardTitle>
          <p className="text-xs text-slate-500 mt-0.5">
            PACS radiograph interpretations, cardiothoracic ratios, and 12-lead electrocardiograms
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canManage && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowNewXray(true)}
                className="gap-1.5 text-xs text-sky-700 border-sky-300 bg-sky-50 hover:bg-sky-100 font-semibold"
              >
                <span>🩻</span> New X-Ray
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowNewEcg(true)}
                className="gap-1.5 text-xs text-red-700 border-red-300 bg-red-50 hover:bg-red-100 font-semibold"
              >
                <Activity className="w-3.5 h-3.5 text-red-600" /> Record ECG
              </Button>
            </>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-4">
        {totalStudies === 0 ? (
          <div className="text-center py-8 text-slate-500 text-xs">
            <span className="text-3xl block mb-2 opacity-30">🩻</span>
            No ECG or X-Ray studies recorded yet for this patient.
            {canManage && (
              <div className="mt-3 flex justify-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowNewXray(true)}
                  className="text-xs"
                >
                  Order Digital X-Ray
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowNewEcg(true)}
                  className="text-xs"
                >
                  Record 12-Lead ECG
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Sub-tabs if both types exist */}
            <div className="flex items-center gap-1.5 border-b pb-2 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                  activeTab === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                All Studies ({totalStudies})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('xray')}
                className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                  activeTab === 'xray' ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                X-Rays ({xrayRecords.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ecg')}
                className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                  activeTab === 'ecg' ? 'bg-red-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                12-Lead ECGs ({ecgRecords.length})
              </button>
            </div>

            {/* List */}
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead className="text-xs font-bold text-slate-600">Modality</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600">Study Ref</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600">Anatomical Region / Rhythm</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600">Key Finding &amp; Impression</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600">Date</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {/* X-Rays */}
                  {(activeTab === 'all' || activeTab === 'xray') &&
                    xrayRecords.map((xray) => (
                      <TableRow key={`xray-${xray.id}`} className="hover:bg-slate-50/80">
                        <TableCell>
                          <span className="inline-flex items-center gap-1 font-bold text-[11px] bg-sky-50 text-sky-800 px-2 py-0.5 rounded border border-sky-200">
                            <span>🩻</span> X-Ray
                          </span>
                        </TableCell>
                        <TableCell className="font-mono text-xs font-bold text-sky-700">
                          {xray.studyNo}
                          {xray.urgentFinding && (
                            <span className="block text-[10px] text-red-600 font-bold flex items-center gap-0.5">
                              <AlertTriangle className="w-3 h-3" /> URGENT
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="font-semibold text-slate-900 text-xs">{xray.anatomicalRegion}</div>
                          <div className="text-[11px] text-slate-500">{xray.viewPosition}</div>
                        </TableCell>
                        <TableCell className="max-w-xs">
                          <div className="text-xs text-slate-900 font-semibold truncate" title={xray.impression}>
                            {xray.impression}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate" title={xray.findings}>
                            {xray.findings}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                          {formatDate(xray.studyDate)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingXray(xray)}
                              className="p-1.5 text-sky-700 hover:bg-sky-50 rounded-lg transition-colors"
                              title="Open PACS Viewer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPrintingXray(xray)}
                              className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                              title="Print Report"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}

                  {/* ECGs */}
                  {(activeTab === 'all' || activeTab === 'ecg') &&
                    ecgRecords.map((ecg) => (
                      <TableRow key={`ecg-${ecg.id}`} className="hover:bg-slate-50/80">
                        <TableCell>
                          <span className="inline-flex items-center gap-1 font-bold text-[11px] bg-red-50 text-red-800 px-2 py-0.5 rounded border border-red-200">
                            <Activity className="w-3 h-3 text-red-600" /> ECG
                          </span>
                        </TableCell>
                        <TableCell className="font-mono text-xs font-bold text-red-700">
                          {ecg.recordNo}
                          {ecg.urgentFinding && (
                            <span className="block text-[10px] text-red-600 font-bold flex items-center gap-0.5">
                              <AlertTriangle className="w-3 h-3" /> URGENT
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="font-bold text-slate-900 text-xs flex items-center gap-1">
                            <Heart className="w-3 h-3 text-red-500" />
                            <span>{ecg.heartRate} BPM • {ecg.rhythm}</span>
                          </div>
                          <div className="text-[11px] text-indigo-700 font-mono font-medium">
                            QTc: {ecg.qtcInterval ? `${ecg.qtcInterval} ms` : 'N/A'}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-xs">
                          <div className="text-xs text-slate-900 font-semibold truncate" title={ecg.interpretation}>
                            {ecg.interpretation}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                          {formatDate(ecg.testDate)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingEcg(ecg)}
                              className="p-1.5 text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                              title="Open ECG Viewer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPrintingEcg(ecg)}
                              className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                              title="Print Report"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </CardContent>

      {/* Creation Modals */}
      {showNewEcg && (
        <NewEcgModal
          preselectedPatientId={patient.id}
          initialPatients={[patient]}
          onClose={() => setShowNewEcg(false)}
          onSuccess={() => {
            setShowNewEcg(false);
            router.refresh();
          }}
        />
      )}

      {showNewXray && (
        <NewXrayModal
          preselectedPatientId={patient.id}
          initialPatients={[patient]}
          onClose={() => setShowNewXray(false)}
          onSuccess={() => {
            setShowNewXray(false);
            router.refresh();
          }}
        />
      )}

      {/* Viewers */}
      {viewingEcg && (
        <EcgViewerModal
          record={viewingEcg}
          clinicSettings={clinicSettings}
          onClose={() => setViewingEcg(null)}
        />
      )}

      {viewingXray && (
        <XrayViewerModal
          record={viewingXray}
          clinicSettings={clinicSettings}
          onClose={() => setViewingXray(null)}
        />
      )}

      {/* Print Reports */}
      {printingEcg && (
        <PrintableDiagnosticReport
          ecgRecord={printingEcg}
          clinicSettings={clinicSettings}
          onClose={() => setPrintingEcg(null)}
        />
      )}

      {printingXray && (
        <PrintableDiagnosticReport
          xrayRecord={printingXray}
          clinicSettings={clinicSettings}
          onClose={() => setPrintingXray(null)}
        />
      )}
    </Card>
  );
}
