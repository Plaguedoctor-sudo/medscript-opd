'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { createEcgRecordAction } from '@/app/diagnostics/actions';
import {
  calculateBazettQtc,
  calculateFridericiaQtc,
  evaluateQtc,
  ECG_RHYTHMS,
  ECG_AXIS_OPTIONS,
  ECG_ST_SEGMENTS,
  ECG_TERRITORIES,
  ECG_T_WAVES,
  ECG_CONDUCTION_OPTIONS,
  ECG_HYPERTROPHY_OPTIONS,
  ECG_INDICATIONS,
} from '@/lib/clinical/diagnostics-calculator';
import { Patient } from '@/types';
import { X, Activity, Upload, AlertTriangle, Search, Heart, Sparkles }  from 'lucide-react';
import { Button } from '@/components/ui/button';

interface NewEcgModalProps {
  preselectedPatientId?: number;
  initialPatients?: Patient[];
  onClose: () => void;
  onSuccess?: () => void;
}

export function NewEcgModal({
  preselectedPatientId,
  initialPatients = [],
  onClose,
  onSuccess,
}: NewEcgModalProps) {
  const router = useRouter();

  const [patientId, setPatientId] = useState<number | ''>(preselectedPatientId || '');
  const [patientSearch, setPatientSearch] = useState('');
  const [patientList, setPatientList] = useState<Patient[]>(initialPatients);
  const selectedPatient = patientId
    ? patientList.find((item) => item.id === Number(patientId)) ?? null
    : null;

  const [clinicalIndication, setClinicalIndication] = useState<string>(ECG_INDICATIONS[0]);
  const [heartRate, setHeartRate] = useState<number>(72);
  const [rhythm, setRhythm] = useState<string>('Normal Sinus Rhythm');
  const [rhythmRegularity, setRhythmRegularity] = useState<'REGULAR' | 'IRREGULAR' | 'REGULARLY_IRREGULAR'>('REGULAR');
  const [prInterval, setPrInterval] = useState<number | ''>(160);
  const [qrsDuration, setQrsDuration] = useState<number | ''>(88);
  const [qtInterval, setQtInterval] = useState<number | ''>(380);
  const [qtcFormula, setQtcFormula] = useState<'bazett' | 'fridericia'>('bazett');

  const [qrsAxis, setQrsAxis] = useState<string>('Normal (-30° to +90°)');
  const [stSegment, setStSegment] = useState<string>('Normal Isoelectric');
  const [stTerritory, setStTerritory] = useState<string>('None / Diffuse');
  const [tWave, setTWave] = useState<string>('Normal Upright');
  const [conduction, setConduction] = useState<string>('Normal Conduction');
  const [hypertrophy, setHypertrophy] = useState<string>('None');

  const [interpretation, setInterpretation] = useState(
    'Normal sinus rhythm with normal axis and intervals. No acute ST-T elevation or reciprocal depression identified.'
  );
  const [urgentFinding, setUrgentFinding] = useState(false);
  const [urgentNotes, setUrgentNotes] = useState('');
  const [tracingImage, setTracingImage] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Compute calculated QTc in real time
  const numericQt = typeof qtInterval === 'number' ? qtInterval : 0;
  const calculatedQtc =
    numericQt > 0 && heartRate > 0
      ? qtcFormula === 'bazett'
        ? calculateBazettQtc(numericQt, heartRate)
        : calculateFridericiaQtc(numericQt, heartRate)
      : 0;

  const qtcEvaluation = evaluateQtc(calculatedQtc, selectedPatient?.gender as 'Male' | 'Female' | 'Other' | undefined);

  // Load patients if not supplied
  useEffect(() => {
    if (patientList.length === 0 && !preselectedPatientId) {
      import('@/app/prescription/new/actions')
        .then((mod) => mod.searchPatients(''))
        .then((res) => {
          if (Array.isArray(res)) setPatientList(res);
        })
        .catch(() => {});
    }
  }, [patientList.length, preselectedPatientId]);

  // Auto-detect urgent finding if STEMI or extreme QTc when rhythm/ST/QTc changes
  const urgentKey = `${stSegment}|${rhythm}|${calculatedQtc}`;
  const [prevUrgentKey, setPrevUrgentKey] = useState(urgentKey);
  if (urgentKey !== prevUrgentKey) {
    setPrevUrgentKey(urgentKey);
    if (stSegment.includes('ST Elevation') || rhythm.includes('Ventricular Tachycardia') || calculatedQtc > 500) {
      setUrgentFinding(true);
      if (stSegment.includes('ST Elevation')) {
        setUrgentNotes('STEMI alert: Acute ST elevation in leads indicated. Urgent catheterization triage required.');
      } else if (calculatedQtc > 500) {
        setUrgentNotes('Severe QTc prolongation (>500ms): High risk of Torsades de Pointes.');
      }
    }
  }

  // Quick Interpretation Templates
  const handleApplyTemplate = (type: 'normal' | 'stemi' | 'afib' | 'lvh' | 'brady') => {
    if (type === 'normal') {
      setHeartRate(72);
      setRhythm('Normal Sinus Rhythm');
      setRhythmRegularity('REGULAR');
      setPrInterval(160);
      setQrsDuration(86);
      setQtInterval(380);
      setStSegment('Normal Isoelectric');
      setStTerritory('None / Diffuse');
      setTWave('Normal Upright');
      setConduction('Normal Conduction');
      setHypertrophy('None');
      setUrgentFinding(false);
      setInterpretation(
        'Normal 12-lead ECG. Normal sinus rhythm (72 bpm), normal cardiac axis, normal PR and QTc intervals. No pathological Q waves, ST deviation, or T-wave inversion.'
      );
    } else if (type === 'stemi') {
      setHeartRate(94);
      setRhythm('Sinus Tachycardia');
      setStSegment('ST Elevation (STEMI / Injury Pattern)');
      setStTerritory('Anterior (V1 - V4)');
      setTWave('Hyperacute / Peaked T-Waves (Hyperkalemia / Early MI)');
      setUrgentFinding(true);
      setUrgentNotes('Acute Anterior Wall Myocardial Infarction (STEMI). Code STEMI alert.');
      setInterpretation(
        'Acute Anterior Wall STEMI. Marked ST-segment elevation in leads V1-V4 with hyperacute T waves and reciprocal ST depressions in inferior leads (II, III, aVF). Immediate cardiology consult and primary PCI recommended.'
      );
    } else if (type === 'afib') {
      setHeartRate(118);
      setRhythm('Atrial Fibrillation');
      setRhythmRegularity('IRREGULAR');
      setPrInterval('');
      setInterpretation(
        'Atrial Fibrillation with Rapid Ventricular Response (RVR). Absent discrete P waves, irregular baseline fibrillatory waves, and irregularly irregular QRS complexes. Rate control and thromboembolic stroke risk (CHA2DS2-VASc) assessment advised.'
      );
    } else if (type === 'lvh') {
      setHeartRate(76);
      setHypertrophy('Left Ventricular Hypertrophy (LVH by Sokolow-Lyon)');
      setInterpretation(
        'Sinus rhythm with Left Ventricular Hypertrophy (LVH) meeting Sokolow-Lyon voltage criteria (SV1 + RV5/6 >= 35 mm). Secondary ST-T repolarization strain pattern noted in lateral leads.'
      );
    } else if (type === 'brady') {
      setHeartRate(48);
      setRhythm('Sinus Bradycardia');
      setInterpretation(
        'Sinus Bradycardia (48 bpm) with normal P wave morphology and 1:1 AV conduction. Review nodal-blocking medications and thyroid profile.'
      );
    }
  };

  // Image Upload handler
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setError('Image file exceeds the 5MB size limit.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      setTracingImage(dataUrl);
      setImagePreview(dataUrl);
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) {
      setError('Please select a patient.');
      return;
    }
    if (!interpretation.trim()) {
      setError('Please provide clinical interpretation notes.');
      return;
    }

    setLoading(true);
    setError(null);

    const res = await createEcgRecordAction({
      patientId: Number(patientId),
      clinicalIndication,
      heartRate: Number(heartRate),
      rhythm,
      rhythmRegularity,
      prInterval: prInterval ? Number(prInterval) : null,
      qrsDuration: qrsDuration ? Number(qrsDuration) : null,
      qtInterval: qtInterval ? Number(qtInterval) : null,
      qtcInterval: calculatedQtc || null,
      qrsAxis,
      stSegment,
      stTerritory,
      tWave,
      conduction,
      hypertrophy,
      interpretation,
      urgentFinding,
      urgentNotes: urgentFinding ? urgentNotes : undefined,
      tracingImage,
      status: 'COMPLETED',
    });

    setLoading(false);

    if (res.success) {
      if (onSuccess) onSuccess();
      onClose();
      router.refresh();
    } else {
      setError(res.error || 'Failed to save ECG record.');
    }
  };

  const filteredPatients = patientList.filter(
    (p) =>
      p.name.toLowerCase().includes(patientSearch.toLowerCase()) ||
      p.phone?.includes(patientSearch) ||
      p.regNo?.toLowerCase().includes(patientSearch.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-600 flex items-center justify-center shadow-md">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-bold text-lg">Record 12-Lead Electrocardiogram (ECG)</h2>
              <p className="text-xs text-slate-400">
                Cardiology tracing, interval calibration, and clinical interpretation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-red-50 border-b border-red-200 px-6 py-2.5 text-xs text-red-700 flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
          {/* Patient Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Select Patient *
            </label>
            {preselectedPatientId ? (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                Patient ID: #{preselectedPatientId}{' '}
                {selectedPatient && `• ${selectedPatient.name} (${selectedPatient.age}y/${selectedPatient.gender})`}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={patientSearch}
                    onChange={(e) => setPatientSearch(e.target.value)}
                    placeholder="Search patient by name, phone, or reg number..."
                    className="w-full pl-9 pr-4 py-2 border rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                {patientSearch && (
                  <div className="max-h-36 overflow-y-auto border rounded-lg divide-y bg-white shadow-xs">
                    {filteredPatients.length > 0 ? (
                      filteredPatients.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setPatientId(p.id);
                            setPatientSearch('');
                          }}
                          className={`w-full text-left p-2.5 hover:bg-blue-50 transition-colors flex justify-between items-center ${
                            patientId === p.id ? 'bg-blue-50 font-bold' : ''
                          }`}
                        >
                          <div>
                            <span className="font-semibold text-slate-900">{p.name}</span>
                            <span className="text-slate-500 ml-2">
                              ({p.age}y / {p.gender})
                            </span>
                          </div>
                          <span className="text-slate-400 font-mono text-[11px]">{p.regNo || p.phone}</span>
                        </button>
                      ))
                    ) : (
                      <div className="p-3 text-slate-500 text-center">No patients found.</div>
                    )}
                  </div>
                )}
                {selectedPatient && !patientSearch && (
                  <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between text-blue-950 font-medium">
                    <span>
                      Selected: <strong>{selectedPatient.name}</strong> ({selectedPatient.age}y / {selectedPatient.gender})
                      {selectedPatient.regNo ? ` • Reg: ${selectedPatient.regNo}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPatientId('');
                      }}
                      className="text-xs text-blue-600 underline font-semibold"
                    >
                      Change
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Clinical Indication */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Clinical Indication *
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {ECG_INDICATIONS.slice(0, 5).map((ind) => (
                <button
                  key={ind}
                  type="button"
                  onClick={() => setClinicalIndication(ind)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors border ${
                    clinicalIndication === ind
                      ? 'bg-red-50 border-red-300 text-red-700 font-bold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {ind.split('/')[0].trim()}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={clinicalIndication}
              onChange={(e) => setClinicalIndication(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-xs"
              placeholder="e.g. Acute retrosternal chest pain radiating to left shoulder"
              required
            />
          </div>

          {/* Quick Presets / Templates */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" /> Quick Clinical Findings Templates
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleApplyTemplate('normal')}
                className="px-2.5 py-1 bg-white border border-slate-300 rounded hover:bg-slate-100 text-slate-700 font-semibold"
              >
                Normal 12-Lead ECG
              </button>
              <button
                type="button"
                onClick={() => handleApplyTemplate('stemi')}
                className="px-2.5 py-1 bg-red-50 border border-red-200 rounded hover:bg-red-100 text-red-700 font-bold"
              >
                Acute Anterior STEMI
              </button>
              <button
                type="button"
                onClick={() => handleApplyTemplate('afib')}
                className="px-2.5 py-1 bg-amber-50 border border-amber-200 rounded hover:bg-amber-100 text-amber-800 font-bold"
              >
                Atrial Fibrillation with RVR
              </button>
              <button
                type="button"
                onClick={() => handleApplyTemplate('lvh')}
                className="px-2.5 py-1 bg-indigo-50 border border-indigo-200 rounded hover:bg-indigo-100 text-indigo-700 font-semibold"
              >
                Left Ventricular Hypertrophy
              </button>
              <button
                type="button"
                onClick={() => handleApplyTemplate('brady')}
                className="px-2.5 py-1 bg-white border border-slate-300 rounded hover:bg-slate-100 text-slate-700 font-semibold"
              >
                Sinus Bradycardia
              </button>
            </div>
          </div>

          {/* Heart Rate, Rhythm, Intervals & Real-time QTc Calculator */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                Heart Rate (BPM) *
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="20"
                  max="300"
                  value={heartRate}
                  onChange={(e) => setHeartRate(Number(e.target.value))}
                  className="w-full px-3 py-1.5 border rounded-lg font-bold text-slate-900 pr-8"
                  required
                />
                <Heart className="w-4 h-4 text-red-500 absolute right-2.5 top-2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">Cardiac Rhythm</label>
              <select
                value={rhythm}
                onChange={(e) => setRhythm(e.target.value)}
                className="w-full px-2.5 py-1.5 border rounded-lg font-semibold"
              >
                {ECG_RHYTHMS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">Regularity</label>
              <select
                value={rhythmRegularity}
                onChange={(e) => setRhythmRegularity(e.target.value as Parameters<typeof setRhythmRegularity>[0])}
                className="w-full px-2.5 py-1.5 border rounded-lg"
              >
                <option value="REGULAR">Regular</option>
                <option value="IRREGULAR">Irregular</option>
                <option value="REGULARLY_IRREGULAR">Regularly Irregular</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">QRS Axis</label>
              <select
                value={qrsAxis}
                onChange={(e) => setQrsAxis(e.target.value)}
                className="w-full px-2.5 py-1.5 border rounded-lg"
              >
                {ECG_AXIS_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                PR Interval (ms)
              </label>
              <input
                type="number"
                min="60"
                max="500"
                value={prInterval}
                onChange={(e) => setPrInterval(e.target.value ? Number(e.target.value) : '')}
                placeholder="120 - 200 ms"
                className="w-full px-3 py-1.5 border rounded-lg"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                QRS Duration (ms)
              </label>
              <input
                type="number"
                min="40"
                max="300"
                value={qrsDuration}
                onChange={(e) => setQrsDuration(e.target.value ? Number(e.target.value) : '')}
                placeholder="80 - 120 ms"
                className="w-full px-3 py-1.5 border rounded-lg"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                QT Interval (ms)
              </label>
              <input
                type="number"
                min="200"
                max="700"
                value={qtInterval}
                onChange={(e) => setQtInterval(e.target.value ? Number(e.target.value) : '')}
                placeholder="e.g. 380 ms"
                className="w-full px-3 py-1.5 border rounded-lg"
              />
            </div>

            {/* Calculated QTc Box */}
            <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-2.5 flex flex-col justify-between">
              <div className="flex justify-between items-center">
                <span className="font-bold text-indigo-900 text-[11px]">Corrected QTc</span>
                <button
                  type="button"
                  onClick={() => setQtcFormula(qtcFormula === 'bazett' ? 'fridericia' : 'bazett')}
                  className="text-[10px] uppercase font-bold text-indigo-600 hover:underline"
                >
                  {qtcFormula}
                </button>
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-lg font-black text-indigo-700">
                  {calculatedQtc ? `${calculatedQtc} ms` : '—'}
                </span>
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                    qtcEvaluation.riskLevel === 'CRITICAL'
                      ? 'bg-red-600 text-white animate-pulse'
                      : qtcEvaluation.riskLevel === 'MODERATE'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {qtcEvaluation.status}
                </span>
              </div>
            </div>
          </div>

          {/* Morphological Segments */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">ST Segment</label>
              <select
                value={stSegment}
                onChange={(e) => setStSegment(e.target.value)}
                className="w-full px-2.5 py-1.5 border rounded-lg"
              >
                {ECG_ST_SEGMENTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">ST Territory</label>
              <select
                value={stTerritory}
                onChange={(e) => setStTerritory(e.target.value)}
                className="w-full px-2.5 py-1.5 border rounded-lg"
              >
                {ECG_TERRITORIES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">T-Wave Morphology</label>
              <select
                value={tWave}
                onChange={(e) => setTWave(e.target.value)}
                className="w-full px-2.5 py-1.5 border rounded-lg"
              >
                {ECG_T_WAVES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">Conduction Defect</label>
              <select
                value={conduction}
                onChange={(e) => setConduction(e.target.value)}
                className="w-full px-2.5 py-1.5 border rounded-lg"
              >
                {ECG_CONDUCTION_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Chamber Hypertrophy */}
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Chamber Hypertrophy</label>
            <select
              value={hypertrophy}
              onChange={(e) => setHypertrophy(e.target.value)}
              className="w-full px-2.5 py-1.5 border rounded-lg"
            >
              {ECG_HYPERTROPHY_OPTIONS.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </div>

          {/* Clinical Interpretation / Impression */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Clinical Interpretation / Impression *
            </label>
            <textarea
              rows={3}
              value={interpretation}
              onChange={(e) => setInterpretation(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-xs leading-relaxed"
              placeholder="Detailed ECG interpretation and clinical advice..."
              required
            />
          </div>

          {/* Critical / Urgent Alert Toggle */}
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer font-bold text-red-900">
                <input
                  type="checkbox"
                  checked={urgentFinding}
                  onChange={(e) => setUrgentFinding(e.target.checked)}
                  className="w-4 h-4 text-red-600 rounded accent-red-600"
                />
                <span>Critical Diagnostic Alert / Urgent Finding Flag</span>
              </label>
              {urgentFinding && (
                <span className="text-[10px] bg-red-600 text-white font-bold px-2 py-0.5 rounded uppercase">
                  Active Alert
                </span>
              )}
            </div>
            {urgentFinding && (
              <input
                type="text"
                value={urgentNotes}
                onChange={(e) => setUrgentNotes(e.target.value)}
                placeholder="Alert summary e.g. STEMI alert, Third-degree AV Block, VT..."
                className="w-full px-3 py-1.5 border border-red-300 rounded-lg text-xs bg-white text-red-950 font-medium"
              />
            )}
          </div>

          {/* ECG Strip / Tracing Image Attachment */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              ECG Tracing / Strip Scan (Optional)
            </label>
            <div className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center hover:bg-slate-50 transition-colors">
              {imagePreview ? (
                <div className="space-y-2">
                  <Image
                    src={imagePreview}
                    alt="ECG Scan Preview"
                    width={0}
                    height={0}
                    sizes="100vw"
                    unoptimized
                    className="w-auto h-auto max-h-48 mx-auto rounded border shadow-xs object-contain"
                  />
                  <div className="flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setTracingImage(null);
                        setImagePreview(null);
                      }}
                      className="text-xs text-red-600 font-semibold underline"
                    >
                      Remove Scan
                    </button>
                  </div>
                </div>
              ) : (
                <label className="cursor-pointer block">
                  <Upload className="w-8 h-8 text-slate-400 mx-auto mb-1.5" />
                  <span className="font-semibold text-blue-600 hover:underline block text-xs">
                    Upload 12-lead ECG strip image (JPG, PNG, WebP)
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    Drag and drop or browse files up to 5MB
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="pt-4 border-t flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="bg-red-600 hover:bg-red-700 text-white font-bold px-6 gap-2"
            >
              {loading ? 'Sealing & Saving...' : 'Sign & Seal ECG Record'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
