'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  EcgRecordWithPatient,
  XrayRecordWithPatient,
  DiagnosticsSummaryStats,
  ClinicSettings,
  UserRole,
} from '@/types';
import { formatDate } from '@/lib/utils';
import { deleteEcgRecordAction, deleteXrayRecordAction } from './actions';
import { EcgViewerModal } from '@/components/diagnostics/EcgViewerModal';
import { XrayViewerModal } from '@/components/diagnostics/XrayViewerModal';
import { NewEcgModal } from '@/components/diagnostics/NewEcgModal';
import { NewXrayModal } from '@/components/diagnostics/NewXrayModal';
import { PrintableDiagnosticReport } from '@/components/diagnostics/PrintableDiagnosticReport';
import {
  Activity,
  Search,
  PlusCircle,
  AlertTriangle,
  Eye,
  Trash2,
  Printer,
  Calendar,
  Heart,
  Layers,
  CheckCircle2,
  Filter,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface DiagnosticsDashboardProps {
  initialTab?: 'xray' | 'ecg';
  ecgRecords: EcgRecordWithPatient[];
  xrayRecords: XrayRecordWithPatient[];
  stats: DiagnosticsSummaryStats;
  clinicSettings?: ClinicSettings | null;
  userRole?: UserRole | string;
  initialQuery?: string;
  initialUrgency?: string;
}

export function DiagnosticsDashboard({
  initialTab = 'xray',
  ecgRecords,
  xrayRecords,
  stats,
  clinicSettings,
  userRole = 'doctor',
  initialQuery = '',
  initialUrgency = 'ALL',
}: DiagnosticsDashboardProps) {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'xray' | 'ecg'>(initialTab);
  const [query, setQuery] = useState(initialQuery);
  const [urgencyFilter, setUrgencyFilter] = useState(initialUrgency);

  // Modals state
  const [showNewEcgModal, setShowNewEcgModal] = useState(false);
  const [showNewXrayModal, setShowNewXrayModal] = useState(false);
  const [viewingEcg, setViewingEcg] = useState<EcgRecordWithPatient | null>(null);
  const [viewingXray, setViewingXray] = useState<XrayRecordWithPatient | null>(null);
  const [printingEcg, setPrintingEcg] = useState<EcgRecordWithPatient | null>(null);
  const [printingXray, setPrintingXray] = useState<XrayRecordWithPatient | null>(null);

  const canManage =
    userRole === 'admin_doctor' ||
    userRole === 'doctor' ||
    userRole === 'lab_technician';
  const isDoctorUser = userRole === 'admin_doctor' || userRole === 'doctor';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    params.set('tab', activeTab);
    if (query.trim()) params.set('q', query.trim());
    if (urgencyFilter !== 'ALL') params.set('urgency', urgencyFilter);
    router.push(`/diagnostics?${params.toString()}`);
  };

  const handleUrgencyChange = (newUrgency: string) => {
    setUrgencyFilter(newUrgency);
    const params = new URLSearchParams();
    params.set('tab', activeTab);
    if (query.trim()) params.set('q', query.trim());
    if (newUrgency !== 'ALL') params.set('urgency', newUrgency);
    router.push(`/diagnostics?${params.toString()}`);
  };

  const handleTabChange = (tab: 'xray' | 'ecg') => {
    setActiveTab(tab);
    const params = new URLSearchParams();
    params.set('tab', tab);
    if (query.trim()) params.set('q', query.trim());
    if (urgencyFilter !== 'ALL') params.set('urgency', urgencyFilter);
    router.push(`/diagnostics?${params.toString()}`);
  };

  const handleDeleteEcg = async (id: number) => {
    if (!confirm('Are you sure you want to permanently delete this ECG record?')) return;
    const res = await deleteEcgRecordAction(id);
    if (res.success) {
      router.refresh();
    } else {
      alert(res.error || 'Failed to delete ECG record.');
    }
  };

  const handleDeleteXray = async (id: number) => {
    if (!confirm('Are you sure you want to permanently delete this X-Ray study?')) return;
    const res = await deleteXrayRecordAction(id);
    if (res.success) {
      router.refresh();
    } else {
      alert(res.error || 'Failed to delete X-Ray study.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-slate-200">
          <CardContent className="pt-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Digital X-Rays</p>
              <h3 className="text-2xl font-bold text-sky-600 mt-0.5">{stats.totalXray}</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Radiographs archived</p>
            </div>
            <div className="p-3 bg-sky-50 text-sky-600 rounded-xl text-xl">
              🩻
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="pt-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">12-Lead ECGs</p>
              <h3 className="text-2xl font-bold text-red-600 mt-0.5">{stats.totalEcg}</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Cardiology tracings</p>
            </div>
            <div className="p-3 bg-red-50 text-red-600 rounded-xl">
              <Activity className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="pt-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Urgent Alerts</p>
              <h3 className="text-2xl font-bold text-amber-600 mt-0.5">
                {stats.urgentEcg + stats.urgentXray}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">STEMI &amp; acute findings</p>
            </div>
            <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="pt-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Today&apos;s Studies</p>
              <h3 className="text-2xl font-bold text-emerald-600 mt-0.5">{stats.todayCount}</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Diagnosed today</p>
            </div>
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
              <Calendar className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs and Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        {/* Module Sub-tabs */}
        <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => handleTabChange('xray')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'xray'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>🩻</span>
            <span>Digital X-Ray / Radiology</span>
            <span className="bg-sky-100 text-sky-800 text-[10px] px-1.5 py-0.2 rounded-full font-bold ml-1">
              {stats.totalXray}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('ecg')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'ecg'
                ? 'bg-white text-red-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity className="w-4 h-4 text-red-600" />
            <span>12-Lead ECG Tracing</span>
            <span className="bg-red-100 text-red-800 text-[10px] px-1.5 py-0.2 rounded-full font-bold ml-1">
              {stats.totalEcg}
            </span>
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          {canManage && (
            <>
              {activeTab === 'xray' ? (
                <Button
                  onClick={() => setShowNewXrayModal(true)}
                  className="gap-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-2xs"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>New X-Ray Study</span>
                </Button>
              ) : (
                <Button
                  onClick={() => setShowNewEcgModal(true)}
                  className="gap-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-2xs"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Record 12-Lead ECG</span>
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Search & Urgency Filters */}
      <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              activeTab === 'xray'
                ? 'Search X-rays by patient, study ID, region (Chest, Knee, Abdomen), or findings...'
                : 'Search ECGs by patient, record ID, rhythm (Sinus, STEMI, Afib), or notes...'
            }
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center bg-white border border-slate-300 rounded-xl px-2 py-1 gap-1 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={urgencyFilter}
              onChange={(e) => handleUrgencyChange(e.target.value)}
              className="bg-transparent border-none text-xs text-slate-700 font-semibold focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Urgencies</option>
              <option value="URGENT">Critical / Urgent Alerts</option>
              <option value="ROUTINE">Routine Studies</option>
            </select>
          </div>

          <Button type="submit" size="sm" variant="outline" className="text-xs h-9">
            Search
          </Button>
        </div>
      </form>

      {/* Tab 1: X-Ray Studies Table */}
      {activeTab === 'xray' && (
        <Card className="border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="text-xs font-bold text-slate-600">Study Ref</TableHead>
                  <TableHead className="text-xs font-bold text-slate-600">Patient</TableHead>
                  <TableHead className="text-xs font-bold text-slate-600">Region &amp; View</TableHead>
                  <TableHead className="text-xs font-bold text-slate-600">Impression / Conclusion</TableHead>
                  <TableHead className="text-xs font-bold text-slate-600">Date</TableHead>
                  <TableHead className="text-xs font-bold text-slate-600">Status</TableHead>
                  <TableHead className="text-xs font-bold text-slate-600 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {xrayRecords.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-slate-500 text-xs">
                      <span className="text-3xl block mb-2 opacity-30">🩻</span>
                      No digital X-ray records found matching your filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  xrayRecords.map((xray) => (
                    <TableRow key={xray.id} className="hover:bg-slate-50/80 transition-colors">
                      <TableCell className="font-mono text-xs font-bold text-sky-700">
                        {xray.studyNo}
                        {xray.urgentFinding && (
                          <span className="block mt-0.5 text-[10px] font-bold text-red-600 flex items-center gap-0.5">
                            <AlertTriangle className="w-3 h-3" /> URGENT
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="font-bold text-slate-900 text-xs">{xray.patient?.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {xray.patient?.age}y / {xray.patient?.gender} • {xray.patient?.regNo || xray.patient?.phone}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-slate-800 text-xs">{xray.anatomicalRegion}</div>
                        <div className="text-[11px] text-slate-500">{xray.viewPosition}</div>
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <div className="text-xs text-slate-800 truncate font-medium" title={xray.impression}>
                          {xray.impression}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate" title={xray.findings}>
                          {xray.findings}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(xray.studyDate)}
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> {xray.status}
                        </span>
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
                          {isDoctorUser && (
                            <button
                              type="button"
                              onClick={() => handleDeleteXray(xray.id)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete Record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Tab 2: ECG Records Table */}
      {activeTab === 'ecg' && (
        <Card className="border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="text-xs font-bold text-slate-600">Record Ref</TableHead>
                  <TableHead className="text-xs font-bold text-slate-600">Patient</TableHead>
                  <TableHead className="text-xs font-bold text-slate-600">Rate &amp; Rhythm</TableHead>
                  <TableHead className="text-xs font-bold text-slate-600">Intervals (QT / QTc)</TableHead>
                  <TableHead className="text-xs font-bold text-slate-600">Interpretation</TableHead>
                  <TableHead className="text-xs font-bold text-slate-600">Date</TableHead>
                  <TableHead className="text-xs font-bold text-slate-600 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ecgRecords.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-slate-500 text-xs">
                      <Activity className="w-8 h-8 mx-auto mb-2 opacity-30 text-red-600" />
                      No 12-lead ECG records found matching your filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  ecgRecords.map((ecg) => (
                    <TableRow key={ecg.id} className="hover:bg-slate-50/80 transition-colors">
                      <TableCell className="font-mono text-xs font-bold text-red-700">
                        {ecg.recordNo}
                        {ecg.urgentFinding && (
                          <span className="block mt-0.5 text-[10px] font-bold text-red-600 flex items-center gap-0.5">
                            <AlertTriangle className="w-3 h-3" /> URGENT
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="font-bold text-slate-900 text-xs">{ecg.patient?.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {ecg.patient?.age}y / {ecg.patient?.gender} • {ecg.patient?.regNo || ecg.patient?.phone}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-bold text-slate-900 text-xs flex items-center gap-1">
                          <Heart className="w-3.5 h-3.5 text-red-500" />
                          <span>{ecg.heartRate} BPM</span>
                        </div>
                        <div className="text-[11px] text-slate-600 truncate max-w-[140px]" title={ecg.rhythm}>
                          {ecg.rhythm}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-xs font-mono font-bold text-indigo-700">
                          QTc: {ecg.qtcInterval ? `${ecg.qtcInterval} ms` : 'N/A'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          PR: {ecg.prInterval || '—'} | QRS: {ecg.qrsDuration || '—'}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <div className="text-xs text-slate-800 truncate font-semibold" title={ecg.interpretation}>
                          {ecg.interpretation}
                        </div>
                        {ecg.stSegment && ecg.stSegment !== 'Normal Isoelectric' && (
                          <div className="text-[11px] text-amber-700 font-medium">
                            {ecg.stSegment} {ecg.stTerritory ? `(${ecg.stTerritory})` : ''}
                          </div>
                        )}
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
                          {isDoctorUser && (
                            <button
                              type="button"
                              onClick={() => handleDeleteEcg(ecg.id)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete Record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Creation Modals */}
      {showNewEcgModal && (
        <NewEcgModal
          onClose={() => setShowNewEcgModal(false)}
          onSuccess={() => {
            setShowNewEcgModal(false);
            router.refresh();
          }}
        />
      )}

      {showNewXrayModal && (
        <NewXrayModal
          onClose={() => setShowNewXrayModal(false)}
          onSuccess={() => {
            setShowNewXrayModal(false);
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

      {/* Print Modals */}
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
    </div>
  );
}
