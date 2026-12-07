'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Trash2,
  Check,
  X,
  Sparkles,
  Stethoscope,
  Pill,
  BookmarkCheck,
  Search,
  AlertTriangle,
  Globe,
  ShieldAlert,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/toast';
import { PrescriptionTemplate, Medication } from '@/types';
import {
  getPrescriptionTemplatesAction,
  createPrescriptionTemplateAction,
  deletePrescriptionTemplateAction,
} from '@/app/actions/template-actions';
import {
  BUILT_IN_PRESCRIPTION_TEMPLATES,
  EnrichedPrescriptionTemplate,
  PROTOCOL_ORIGIN_LABELS,
  PROTOCOL_SPECIALTIES,
  ProtocolOrigin,
  filterDiseaseProtocols,
} from '@/lib/clinical-protocols';

interface PrescriptionTemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentMedications: Medication[];
  currentDiagnosis?: string;
  currentChiefComplaints?: string;
  currentAdvice?: string;
  currentLabTests?: string;
  onApplyTemplate: (template: PrescriptionTemplate) => void;
}

const ORIGIN_STYLE_MAP: Record<ProtocolOrigin, { label: string; badgeClass: string }> = {
  USA_GUIDELINE: {
    label: 'USA Guideline',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  INDIA_COMMON: {
    label: 'India Common',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  RARE_DISEASE: {
    label: 'Rare Disease',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
  },
};

export function PrescriptionTemplatesModal({
  isOpen,
  onClose,
  currentMedications,
  currentDiagnosis = '',
  currentChiefComplaints = '',
  currentAdvice = '',
  currentLabTests = '',
  onApplyTemplate,
}: PrescriptionTemplatesModalProps) {
  const [customTemplates, setCustomTemplates] = useState<PrescriptionTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'browse' | 'save'>('browse');

  // Filter & search states
  const [searchQuery, setSearchQuery] = useState('');
  const [originFilter, setOriginFilter] = useState<'ALL' | ProtocolOrigin | 'CUSTOM'>('ALL');
  const [specialtyFilter, setSpecialtyFilter] = useState<string>('All');
  const [visibleCount, setVisibleCount] = useState(30);

  // Save new template state
  const [newTemplateName, setNewTemplateName] = useState('');
  const [newCategory, setNewCategory] = useState('General Medicine');
  const [newDescription, setNewDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const refreshTemplates = async () => {
    try {
      const data = await getPrescriptionTemplatesAction();
      setCustomTemplates(data);
    } catch {
      toast.show({ title: 'Error', description: 'Failed to load saved protocols.', type: 'error' });
    }
  };

  useEffect(() => {
    if (isOpen) {
      let ignore = false;
      getPrescriptionTemplatesAction()
        .then((data) => {
          if (!ignore) {
            setCustomTemplates(data);
            setIsLoading(false);
          }
        })
        .catch(() => {
          if (!ignore) {
            setIsLoading(false);
          }
        });
      return () => {
        ignore = true;
      };
    }
  }, [isOpen]);

  // Combine user-saved DB protocols with comprehensive USA, Indian Common & Rare Disease built-ins
  const combinedProtocols = useMemo<EnrichedPrescriptionTemplate[]>(() => {
    const dbNames = new Set(customTemplates.map((t) => t.name.trim().toLowerCase()));
    const dbWrapped: EnrichedPrescriptionTemplate[] = customTemplates.map((t) => ({
      ...t,
      isBuiltIn: false,
    }));
    const builtIns = BUILT_IN_PRESCRIPTION_TEMPLATES.filter(
      (b) => !dbNames.has(b.name.trim().toLowerCase())
    );
    return [...dbWrapped, ...builtIns];
  }, [customTemplates]);

  const filteredProtocols = useMemo(
    () => filterDiseaseProtocols(combinedProtocols, searchQuery, originFilter, specialtyFilter),
    [combinedProtocols, searchQuery, originFilter, specialtyFilter]
  );

  const visibleProtocols = useMemo(
    () => filteredProtocols.slice(0, visibleCount),
    [filteredProtocols, visibleCount]
  );

  const originCounts = useMemo(() => {
    return {
      ALL: combinedProtocols.length,
      USA_GUIDELINE: combinedProtocols.filter((p) => p.origin === 'USA_GUIDELINE').length,
      INDIA_COMMON: combinedProtocols.filter((p) => p.origin === 'INDIA_COMMON').length,
      RARE_DISEASE: combinedProtocols.filter((p) => p.origin === 'RARE_DISEASE').length,
      CUSTOM: combinedProtocols.filter((p) => !p.isBuiltIn).length,
    };
  }, [combinedProtocols]);

  if (!isOpen) return null;

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTemplateName.trim()) {
      toast.show({ title: 'Name Required', description: 'Please enter a name for this template.', type: 'error' });
      return;
    }

    if (currentMedications.length === 0) {
      toast.show({
        title: 'No Medications',
        description: 'Add at least one medication in the prescription desk before saving as a template.',
        type: 'error',
      });
      return;
    }

    setIsSaving(true);
    try {
      const res = await createPrescriptionTemplateAction({
        name: newTemplateName.trim(),
        category: newCategory,
        description: newDescription.trim() || undefined,
        chiefComplaints: currentChiefComplaints,
        diagnosis: currentDiagnosis,
        medications: currentMedications,
        advice: currentAdvice,
        labTests: currentLabTests,
      });

      if (res.success) {
        toast.show({
          title: 'Protocol Saved!',
          description: `"${newTemplateName}" is now available for 1-click prescribing.`,
          type: 'success',
        });
        setNewTemplateName('');
        setNewDescription('');
        setActiveTab('browse');
        setOriginFilter('CUSTOM');
        void refreshTemplates();
      } else {
        toast.show({ title: 'Failed to Save', description: res.error, type: 'error' });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTemplate = async (id: number, name: string) => {
    if (!confirm(`Are you sure you want to delete saved protocol "${name}"?`)) return;
    try {
      const res = await deletePrescriptionTemplateAction(id);
      if (res.success) {
        setCustomTemplates((prev) => prev.filter((t) => t.id !== id));
        toast.show({ title: 'Protocol Deleted', description: name, type: 'info' });
      }
    } catch {
      toast.show({ title: 'Error', description: 'Could not delete template.', type: 'error' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 sm:px-5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-slate-800 border border-slate-700 rounded-xl">
              <BookmarkCheck className="w-5 h-5 text-slate-100" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">
                Disease Management Protocols &amp; Clinical Rx Presets
              </h2>
              <p className="text-xs text-slate-300">
                USA Guidelines (ACC/AHA, ADA, IDSA, GOLD, GINA, AAN), Common Indian Diseases (ICMR, NTEP, NVBDCP), &amp; Rare Disease Protocols
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b bg-slate-50 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('browse')}
            className={`flex-1 py-2.5 px-4 flex items-center justify-center gap-2 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'browse'
                ? 'border-slate-900 text-slate-900 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Sparkles className="w-4 h-4" /> Clinical Disease Protocols ({combinedProtocols.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('save')}
            className={`flex-1 py-2.5 px-4 flex items-center justify-center gap-2 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'save'
                ? 'border-slate-900 text-slate-900 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Plus className="w-4 h-4" /> Save Current Rx as Protocol
          </button>
        </div>

        {/* Search & Origin Filters */}
        {activeTab === 'browse' && (
          <div className="p-4 border-b border-slate-200 bg-white space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setVisibleCount(30);
                  }}
                  placeholder="Search disease, ICD-10, guideline (ADA, ACC/AHA, ICMR, NVBDCP, NTEP, NORD), drug or molecule..."
                  className="pl-9 h-9 text-xs sm:text-sm bg-slate-50 focus:bg-white"
                  autoFocus
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setVisibleCount(30);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-700"
                  >
                    Clear
                  </button>
                )}
              </div>

              <select
                value={specialtyFilter}
                onChange={(e) => {
                  setSpecialtyFilter(e.target.value);
                  setVisibleCount(30);
                }}
                className="h-9 px-3 rounded-md border border-slate-300 bg-slate-50 text-xs font-medium text-slate-800 cursor-pointer"
                title="Filter by clinical specialty"
              >
                {PROTOCOL_SPECIALTIES.map((spec) => (
                  <option key={spec} value={spec}>
                    {spec === 'All' ? 'All Specialties' : spec}
                  </option>
                ))}
              </select>
            </div>

            {/* Origin Collection Tabs */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {(Object.keys(PROTOCOL_ORIGIN_LABELS) as Array<'ALL' | ProtocolOrigin | 'CUSTOM'>).map(
                (key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setOriginFilter(key);
                      setVisibleCount(30);
                    }}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1.5 border ${
                      originFilter === key
                        ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {key === 'USA_GUIDELINE' && <Globe className="w-3 h-3" />}
                    {key === 'RARE_DISEASE' && <ShieldAlert className="w-3 h-3" />}
                    <span>{PROTOCOL_ORIGIN_LABELS[key]}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        originFilter === key
                          ? 'bg-slate-700 text-slate-100'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {originCounts[key]}
                    </span>
                  </button>
                )
              )}
            </div>
          </div>
        )}

        {/* Tab Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3 flex-1 bg-slate-50/60">
          {activeTab === 'browse' && (
            <div className="space-y-3">
              {isLoading && customTemplates.length === 0 && filteredProtocols.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-xs">Loading protocols...</div>
              ) : filteredProtocols.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-sm bg-white rounded-xl border border-dashed border-slate-300">
                  No protocols found matching your search/filters. Try clearing filters or saving a new preset.
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
                    <span>
                      Showing <strong className="text-slate-700">{visibleProtocols.length}</strong> of{' '}
                      <strong className="text-slate-700">{filteredProtocols.length}</strong> protocols
                    </span>
                    {(searchQuery || originFilter !== 'ALL' || specialtyFilter !== 'All') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setOriginFilter('ALL');
                          setSpecialtyFilter('All');
                          setVisibleCount(30);
                        }}
                        className="text-slate-600 hover:text-slate-900 underline cursor-pointer"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>
                  {visibleProtocols.map((tmpl) => {
                  let medList: Medication[] = [];
                  try {
                    medList = JSON.parse(tmpl.medications || '[]');
                  } catch {
                    medList = [];
                  }
                  const originMeta = tmpl.origin ? ORIGIN_STYLE_MAP[tmpl.origin] : null;

                  return (
                    <div
                      key={`${tmpl.isBuiltIn ? 'builtin' : 'custom'}-${tmpl.id}-${tmpl.name}`}
                      className="p-4 rounded-xl border border-slate-200 hover:border-slate-400 transition-all bg-white space-y-2.5 shadow-2xs"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-sm text-slate-900">{tmpl.name}</span>
                            {originMeta && (
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${originMeta.badgeClass}`}
                              >
                                {originMeta.label}
                              </span>
                            )}
                            {!tmpl.isBuiltIn && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
                                Saved Custom
                              </span>
                            )}
                            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-medium">
                              {tmpl.category}
                            </span>
                            {tmpl.icd10 && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                ICD-10: {tmpl.icd10}
                              </span>
                            )}
                          </div>

                          {(tmpl.guidelineRef || tmpl.description) && (
                            <p className="text-xs text-slate-600">
                              {tmpl.guidelineRef && (
                                <strong className="text-slate-800 font-semibold mr-1.5">
                                  [{tmpl.guidelineRef}]
                                </strong>
                              )}
                              {tmpl.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            size="sm"
                            type="button"
                            onClick={() => {
                              onApplyTemplate(tmpl);
                              toast.show({
                                title: 'Protocol Applied!',
                                description: `Loaded "${tmpl.name}" with ${medList.length} medications.`,
                                type: 'success',
                              });
                              onClose();
                            }}
                            className="gap-1 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-2xs cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Apply Protocol
                          </Button>
                          {!tmpl.isBuiltIn && tmpl.id > 0 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              type="button"
                              onClick={() => handleDeleteTemplate(tmpl.id, tmpl.name)}
                              className="text-slate-400 hover:text-rose-600 h-8 w-8 p-0 cursor-pointer"
                              title="Delete saved template"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* Meds Preview */}
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {medList.map((m, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 text-[11px] font-medium bg-slate-50 text-slate-800 px-2 py-0.5 rounded border border-slate-200"
                          >
                            <Pill className="w-3 h-3 text-slate-500 shrink-0" />
                            <span>
                              <strong>{m.prefix ? `${m.prefix} ` : ''}{m.name}</strong>
                              {m.genericName ? ` (${m.genericName})` : ''} · {m.dosage} · {m.duration}
                            </span>
                          </span>
                        ))}
                      </div>

                      {tmpl.redFlagWarning && (
                        <div className="text-[11px] text-rose-900 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-lg flex items-start gap-1.5 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-700 shrink-0 mt-0.5" />
                          <span>{tmpl.redFlagWarning}</span>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded border border-slate-100">
                        {tmpl.labTests && (
                          <span className="truncate">
                            <strong className="text-slate-700">Workup/Labs:</strong> {tmpl.labTests}
                          </span>
                        )}
                        {tmpl.advice && (
                          <span className="truncate italic sm:max-w-[50%]">
                            <strong className="not-italic text-slate-700">Advice:</strong> {tmpl.advice}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
                  {filteredProtocols.length > visibleCount && (
                    <div className="pt-2 pb-1 flex items-center justify-center">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setVisibleCount((prev) => prev + 30)}
                        className="text-xs font-semibold border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Show More (+{Math.min(30, filteredProtocols.length - visibleCount)} of {filteredProtocols.length - visibleCount} remaining)
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {activeTab === 'save' && (
            <form onSubmit={handleSaveTemplate} className="space-y-4 bg-white p-4 rounded-xl border border-slate-200">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 flex items-start gap-2">
                <Stethoscope className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                <div>
                  This saves your current medications (<strong>{currentMedications.length} items</strong>),
                  clinical diagnosis, patient advice, and lab tests as a reusable clinic protocol.
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-800">Protocol / Template Name *</Label>
                <Input
                  required
                  placeholder="e.g. Acute Bronchitis 5-Day Protocol"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  className="bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-800">Clinical Specialty / Category</Label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-md border border-slate-300 bg-white"
                  >
                    {PROTOCOL_SPECIALTIES.filter((s) => s !== 'All').map((spec) => (
                      <option key={spec} value={spec}>
                        {spec}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-800">Brief Clinical Description</Label>
                  <Input
                    placeholder="e.g. For adults with non-productive cough"
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    className="bg-white"
                  />
                </div>
              </div>

              {/* Meds to be included */}
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-800">
                  Included Medications ({currentMedications.length})
                </Label>
                {currentMedications.length === 0 ? (
                  <div className="p-3 text-center text-xs text-rose-600 bg-rose-50 rounded border border-rose-200">
                    No medications added in the prescription desk yet!
                  </div>
                ) : (
                  <div className="space-y-1 max-h-36 overflow-y-auto border rounded-lg p-2 bg-slate-50">
                    {currentMedications.map((m, idx) => (
                      <div key={idx} className="text-xs text-slate-700 flex items-center justify-between">
                        <span>
                          <strong>{m.name}</strong> {m.strength ? `(${m.strength})` : ''} - {m.dosage} {m.timing}
                        </span>
                        <span className="text-slate-400 text-[11px]">{m.duration}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  disabled={isSaving || currentMedications.length === 0}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs py-2.5 cursor-pointer"
                >
                  {isSaving ? 'Saving Protocol...' : 'Save Reusable Protocol'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
