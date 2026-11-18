'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createXrayRecordAction } from '@/app/diagnostics/actions';
import {
  calculateCtr,
  XRAY_REGIONS,
  XRAY_VIEWS,
  XRAY_INDICATIONS,
} from '@/lib/clinical/diagnostics-calculator';
import { Patient } from '@/types';
import { X, Upload, AlertTriangle, Search, Sparkles, Ruler } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface NewXrayModalProps {
  preselectedPatientId?: number;
  initialPatients?: Patient[];
  onClose: () => void;
  onSuccess?: () => void;
}

export function NewXrayModal({
  preselectedPatientId,
  initialPatients = [],
  onClose,
  onSuccess,
}: NewXrayModalProps) {
  const router = useRouter();

  const [patientId, setPatientId] = useState<number | ''>(preselectedPatientId || '');
  const [patientSearch, setPatientSearch] = useState('');
  const [patientList, setPatientList] = useState<Patient[]>(initialPatients);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  const [anatomicalRegion, setAnatomicalRegion] = useState<string>('Chest');
  const [viewPosition, setViewPosition] = useState<string>('PA (Postero-Anterior) View');
  const [clinicalIndication, setClinicalIndication] = useState<string>(XRAY_INDICATIONS[0]);

  // CTR Calculator fields
  const [cardiacDiameter, setCardiacDiameter] = useState<number | ''>('');
  const [thoracicDiameter, setThoracicDiameter] = useState<number | ''>('');
  const [showCtrCalculator, setShowCtrCalculator] = useState(false);
  const [ctrRatio, setCtrRatio] = useState<string>('46% (Normal <= 50%)');

  const [findings, setFindings] = useState(
    'Bilateral lung fields are clear with normal vascular markings. Both costophrenic and cardiophrenic angles are acute and clear. Cardiac silhouette is normal in shape and size (Cardiothoracic ratio < 50%). Mediastinum and trachea are central. Bony thorax and visualized soft tissues are unremarkable.'
  );
  const [impression, setImpression] = useState(
    'Normal Chest Radiograph (PA View). No evidence of acute active pulmonary infiltration, consolidation, effusion, or cardiomegaly.'
  );
  const [recommendations, setRecommendations] = useState('');

  const [urgentFinding, setUrgentFinding] = useState(false);
  const [urgentNotes, setUrgentNotes] = useState('');
  const [xrayImage, setXrayImage] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load patients if needed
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

  // Update selected patient on change
  useEffect(() => {
    if (patientId) {
      const p = patientList.find((item) => item.id === Number(patientId));
      if (p) setSelectedPatient(p);
    }
  }, [patientId, patientList]);

  // Handle CTR calculation
  const handleCalculateCtr = () => {
    if (cardiacDiameter && thoracicDiameter) {
      const res = calculateCtr(Number(cardiacDiameter), Number(thoracicDiameter));
      setCtrRatio(res.label);
      if (res.isCardiomegaly) {
        setImpression((prev) => `${prev}\nNote: Cardiomegaly present (CTR = ${res.ratioPercent}%).`);
      }
    }
  };

  // Quick Radiology Findings Templates
  const handleApplyTemplate = (type: 'normalChest' | 'pneumonia' | 'pneumothorax' | 'kneeOA' | 'fracture') => {
    if (type === 'normalChest') {
      setAnatomicalRegion('Chest');
      setViewPosition('PA (Postero-Anterior) View');
      setCtrRatio('46% (Normal <= 50%)');
      setUrgentFinding(false);
      setFindings(
        'Bilateral lung fields are clear with normal bronchovascular markings. Sharp bilateral costophrenic angles. Cardiothoracic ratio is 46% (within normal limits <= 50%). Mediastinal and hylar contours are normal. Trachea is midline. Thoracic cage, ribs, and clavicles show normal bone density with no fracture.'
      );
      setImpression(
        'Normal Chest Radiograph. No focal consolidation, pneumothorax, or pleural effusion.'
      );
      setRecommendations('Clinical correlation recommended.');
    } else if (type === 'pneumonia') {
      setAnatomicalRegion('Chest');
      setViewPosition('PA (Postero-Anterior) View');
      setUrgentFinding(false);
      setFindings(
        'Non-homogeneous patchy alveolar opacification with air bronchograms visualized in the right middle/lower zone. Right costophrenic angle is blunted suggestive of minimal reactive parapneumonic pleural fluid. Left lung field is clear. Cardiac silhouette is normal.'
      );
      setImpression(
        'Right middle and lower lobe consolidation consistent with acute community-acquired pneumonia with minimal reactive parapneumonic effusion.'
      );
      setRecommendations('Broad-spectrum antibacterial therapy, follow-up CXR in 2-3 weeks to confirm resolution.');
    } else if (type === 'pneumothorax') {
      setAnatomicalRegion('Chest');
      setViewPosition('PA (Postero-Anterior) View');
      setUrgentFinding(true);
      setUrgentNotes('Right-sided Pneumothorax identified! Assess for tension features / urgent chest tube thoracostomy.');
      setFindings(
        'Hyperlucent right hemithorax with complete absence of peripheral bronchovascular lung markings. Sharp thin visceral pleural line identified with approximately 35% lung volume collapse. Mild contralateral mediastinal shift toward the left side.'
      );
      setImpression(
        'CRITICAL ALERT: Significant right-sided pneumothorax (approx 35% collapse). Emergency clinical evaluation and thoracostomy tube insertion recommended.'
      );
      setRecommendations('Immediate emergency drainage / cardiothoracic surgical consultation.');
    } else if (type === 'kneeOA') {
      setAnatomicalRegion('Knee Joint (Bilateral Standing)');
      setViewPosition('Both AP & Lateral Views');
      setCtrRatio('');
      setUrgentFinding(false);
      setFindings(
        'Weight-bearing AP radiograph reveals asymmetric narrowing of the medial tibiofemoral joint compartment bilaterally (Right > Left). Subchondral sclerosis and marginal osteophyte formation present at the medial femoral condyle and tibial plateau. Patellofemoral joint space is preserved. No joint effusion or acute cortical breach.'
      );
      setImpression(
        'Primary Osteoarthritis of Bilateral Knees (Kellgren-Lawrence Grade III on Right, Grade II on Left).'
      );
      setRecommendations('Orthopedic evaluation, quadriceps strengthening, weight management, and chondroprotective therapy.');
    } else if (type === 'fracture') {
      setAnatomicalRegion('Hand & Wrist');
      setViewPosition('Both AP & Lateral Views');
      setCtrRatio('');
      setUrgentFinding(true);
      setUrgentNotes('Acute displaced Colles fracture of distal radius.');
      setFindings(
        'Complete extra-articular transverse fracture through the metaphysis of the distal radius with dorsal displacement and dorsal angulation of the distal fracture fragment (Colles type). Associated undisplaced fracture of the ulnar styloid process noted. Carpal alignment is preserved.'
      );
      setImpression(
        'Acute displaced extra-articular fracture of the distal radius (Colles Fracture) with avulsion of ulnar styloid process.'
      );
      setRecommendations('Urgent orthopedic reduction and plaster immobilization / operative fixation.');
    }
  };

  // Image upload
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setError('File size exceeds the 5MB limit.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      setXrayImage(dataUrl);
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
    if (!findings.trim() || !impression.trim()) {
      setError('Both radiological findings and clinical impression are required.');
      return;
    }

    setLoading(true);
    setError(null);

    const res = await createXrayRecordAction({
      patientId: Number(patientId),
      anatomicalRegion,
      viewPosition,
      clinicalIndication,
      findings,
      ctrRatio: ctrRatio || undefined,
      impression,
      recommendations: recommendations.trim() || undefined,
      urgentFinding,
      urgentNotes: urgentFinding ? urgentNotes : undefined,
      xrayImage,
      status: 'COMPLETED',
    });

    setLoading(false);

    if (res.success) {
      if (onSuccess) onSuccess();
      onClose();
      router.refresh();
    } else {
      setError(res.error || 'Failed to save X-Ray examination record.');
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
            <div className="w-10 h-10 rounded-xl bg-sky-600 flex items-center justify-center shadow-md">
              <span className="text-xl">🩻</span>
            </div>
            <div>
              <h2 className="font-bold text-lg">Record Digital Radiography / X-Ray Study</h2>
              <p className="text-xs text-slate-400">
                PACS imaging, structured anatomical reporting, and cardiothoracic calculation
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
                            setSelectedPatient(p);
                            setPatientSearch('');
                          }}
                          className={`w-full text-left p-2.5 hover:bg-sky-50 transition-colors flex justify-between items-center ${
                            patientId === p.id ? 'bg-sky-50 font-bold' : ''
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
                  <div className="p-2.5 bg-sky-50 border border-sky-200 rounded-lg flex items-center justify-between text-sky-950 font-medium">
                    <span>
                      Selected: <strong>{selectedPatient.name}</strong> ({selectedPatient.age}y / {selectedPatient.gender})
                      {selectedPatient.regNo ? ` • Reg: ${selectedPatient.regNo}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPatientId('');
                        setSelectedPatient(null);
                      }}
                      className="text-xs text-sky-600 underline font-semibold"
                    >
                      Change
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Quick Presets / Templates */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-sky-600" /> Standard Radiology Report Templates
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleApplyTemplate('normalChest')}
                className="px-2.5 py-1 bg-white border border-slate-300 rounded hover:bg-slate-100 text-slate-700 font-semibold"
              >
                Normal Chest (PA)
              </button>
              <button
                type="button"
                onClick={() => handleApplyTemplate('pneumonia')}
                className="px-2.5 py-1 bg-amber-50 border border-amber-200 rounded hover:bg-amber-100 text-amber-800 font-bold"
              >
                Lobar Pneumonia
              </button>
              <button
                type="button"
                onClick={() => handleApplyTemplate('pneumothorax')}
                className="px-2.5 py-1 bg-red-50 border border-red-200 rounded hover:bg-red-100 text-red-700 font-bold"
              >
                Pneumothorax (Alert)
              </button>
              <button
                type="button"
                onClick={() => handleApplyTemplate('kneeOA')}
                className="px-2.5 py-1 bg-sky-50 border border-sky-200 rounded hover:bg-sky-100 text-sky-800 font-semibold"
              >
                Knee Osteoarthritis
              </button>
              <button
                type="button"
                onClick={() => handleApplyTemplate('fracture')}
                className="px-2.5 py-1 bg-orange-50 border border-orange-200 rounded hover:bg-orange-100 text-orange-800 font-bold"
              >
                Distal Radius Fracture
              </button>
            </div>
          </div>

          {/* Region, View, and Indication */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Anatomical Region *</label>
              <select
                value={anatomicalRegion}
                onChange={(e) => setAnatomicalRegion(e.target.value)}
                className="w-full px-2.5 py-1.5 border rounded-lg font-bold"
                required
              >
                {XRAY_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">Projection / View *</label>
              <select
                value={viewPosition}
                onChange={(e) => setViewPosition(e.target.value)}
                className="w-full px-2.5 py-1.5 border rounded-lg font-semibold"
                required
              >
                {XRAY_VIEWS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">CTR Ratio / Diameter</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={ctrRatio}
                  onChange={(e) => setCtrRatio(e.target.value)}
                  placeholder="e.g. 48% (Normal < 50%)"
                  className="w-full px-2.5 py-1.5 border rounded-lg font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowCtrCalculator(!showCtrCalculator)}
                  className="px-2 py-1 bg-sky-50 text-sky-700 border border-sky-300 rounded hover:bg-sky-100 shrink-0 font-bold"
                  title="Open CTR Calculator"
                >
                  <Ruler className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Expandable CTR Calculator Tool */}
          {showCtrCalculator && (
            <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl space-y-2">
              <span className="font-bold text-sky-950 block">Cardiothoracic Ratio (CTR) Measurement Tool</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] text-slate-600 block mb-0.5">Cardiac Diameter (mm or px)</label>
                  <input
                    type="number"
                    value={cardiacDiameter}
                    onChange={(e) => setCardiacDiameter(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-2 py-1 border rounded bg-white"
                    placeholder="e.g. 135"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600 block mb-0.5">Internal Thoracic Diameter (mm or px)</label>
                  <input
                    type="number"
                    value={thoracicDiameter}
                    onChange={(e) => setThoracicDiameter(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-2 py-1 border rounded bg-white"
                    placeholder="e.g. 290"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={handleCalculateCtr}
                    className="w-full py-1 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded"
                  >
                    Calculate &amp; Apply
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Clinical Indication */}
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Clinical Indication *</label>
            <input
              type="text"
              value={clinicalIndication}
              onChange={(e) => setClinicalIndication(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-xs"
              placeholder="e.g. Chronic cough with productive sputum, fever, rule out pneumonia"
              required
            />
          </div>

          {/* Structured Findings */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Structured Radiological Findings *
            </label>
            <textarea
              rows={4}
              value={findings}
              onChange={(e) => setFindings(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-xs leading-relaxed"
              placeholder="Systematic report: Parenchyma, Pleural spaces, Cardiac silhouette, Mediastinum, Bones & Soft tissues..."
              required
            />
          </div>

          {/* Impression & Recommendations */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Conclusion / Impression *
              </label>
              <textarea
                rows={3}
                value={impression}
                onChange={(e) => setImpression(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-xs leading-relaxed font-semibold"
                placeholder="Final conclusive radiological impression..."
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Follow-up / Recommendations (Optional)
              </label>
              <textarea
                rows={3}
                value={recommendations}
                onChange={(e) => setRecommendations(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-xs leading-relaxed"
                placeholder="e.g. Advise HRCT Chest for further characterization, orthopedic consultation..."
              />
            </div>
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
                <span>Critical Radiological Alert / Urgent Finding Flag</span>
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
                placeholder="Urgent finding details e.g. Tension Pneumothorax, Bowel Perforation, Displaced Fracture..."
                className="w-full px-3 py-1.5 border border-red-300 rounded-lg text-xs bg-white text-red-950 font-medium"
              />
            )}
          </div>

          {/* Digital X-Ray Image Upload */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Digital X-Ray Radiograph Image (Optional)
            </label>
            <div className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center hover:bg-slate-50 transition-colors">
              {imagePreview ? (
                <div className="space-y-2">
                  <img
                    src={imagePreview}
                    alt="X-Ray Preview"
                    className="max-h-52 mx-auto rounded border shadow-xs object-contain bg-black"
                  />
                  <div className="flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setXrayImage(null);
                        setImagePreview(null);
                      }}
                      className="text-xs text-red-600 font-semibold underline"
                    >
                      Remove Radiograph
                    </button>
                  </div>
                </div>
              ) : (
                <label className="cursor-pointer block">
                  <Upload className="w-8 h-8 text-slate-400 mx-auto mb-1.5" />
                  <span className="font-semibold text-sky-600 hover:underline block text-xs">
                    Upload Digital X-Ray DICOM export / image (JPG, PNG, WebP)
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
              className="bg-sky-600 hover:bg-sky-700 text-white font-bold px-6 gap-2"
            >
              {loading ? 'Sealing & Saving...' : 'Sign & Seal X-Ray Study'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
