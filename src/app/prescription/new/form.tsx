'use client';

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createPrescription, updatePrescription, searchPatients, getPatientById } from "./actions";
import { DrugInteractionAlert } from "@/components/DrugInteractionAlert";
import { DrugAllergyAlert } from "@/components/DrugAllergyAlert";
import Link from "next/link";
import Image from "next/image";
import {
  Stethoscope,
  Building,
  MapPin,
  Phone,
  Settings,
  ExternalLink,
  Printer,
  MessageCircle,
  FileText,
  Copy,
} from "lucide-react";
import { toast } from "@/components/ui/toast";
import { Patient, Prescription, ClinicSettings, SafeClinicSettings, PrescriptionTemplate } from "@/types";
import { ClinicalCalculatorsModal } from "@/components/ClinicalCalculatorsModal";
import { PrescriptionTemplatesModal } from "@/components/PrescriptionTemplatesModal";
import { DRUG_LIBRARY } from "@/lib/drug-library";
import { INDIVIDUAL_LAB_TESTS, appendLabTests, LabPanel } from "@/lib/lab-library";
import {
  useVitals,
  useMedications,
  useDrugSafety,
  VitalsCard,
  MedicationDesk,
  DrugFormularyModal,
  DiagnosticLabModal,
  PatientSearchSection,
  ClinicalFindingsSection,
  LabInvestigationsSection,
} from "@/components/prescription";

interface FormProps {
  initialPatientId?: string;
  initialData?: (Prescription & { patient?: Patient }) | null;
  cloneFromId?: number;
  doctorSettings?: SafeClinicSettings | ClinicSettings;
}

export default function NewPrescriptionForm({
  initialPatientId,
  initialData,
  cloneFromId,
  doctorSettings,
}: FormProps) {
  const router = useRouter();
  const isEditMode = !!initialData?.id;

  // 1. Patient State & Search
  const [patientSearch, setPatientSearch] = useState("");
  const [searchResults, setSearchResults] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(initialData?.patient || null);
  const [isSearching, setIsSearching] = useState(false);

  // 2. Clinical Notes & Findings
  const [diagnosis, setDiagnosis] = useState<string>(initialData?.diagnosis || "");
  const [chiefComplaints, setChiefComplaints] = useState<string>(initialData?.chiefComplaints || "");
  const [clinicalHistory, setClinicalHistory] = useState<string>(initialData?.clinicalHistory || "");
  const [advice, setAdvice] = useState<string>(initialData?.advice || "");
  const [labTests, setLabTests] = useState<string>(initialData?.labTests || "");

  // 3. Custom Hooks (Modularized State & Business Logic)
  const {
    vitals,
    setVitals,
    computedBmi,
    prefillNormalVitals,
    clearVitals,
  } = useVitals({
    initialVitals: {
      weight: initialData?.weight || "",
      height: initialData?.height || "",
      bp: initialData?.bp || "",
      pulse: initialData?.pulse || "",
      temp: initialData?.temp || "",
      spo2: initialData?.spo2 || "",
      rbs: initialData?.rbs || "",
      respiratoryRate: initialData?.respiratoryRate || "",
    },
  });

  const {
    medications,
    setMedications,
    drugNameInputListRef,
    pendingFocusIndexRef,
    activeSearchIndex,
    setActiveSearchIndex,
    activeGenericSearchIndex,
    setActiveGenericSearchIndex,
    isLibraryModalOpen,
    setIsLibraryModalOpen,
    librarySearchQuery,
    setLibrarySearchQuery,
    addMedication,
    removeMedication,
    updateMedicationField,
    selectDrugForMedication,
    addDrugFromLibrary,
  } = useMedications({
    initialMedications: initialData?.medications,
  });

  const { detectedInteractions, detectedAllergyConflicts } = useDrugSafety({
    medications,
    patientAllergies: selectedPatient?.allergies,
  });

  // 4. Modals State
  const [isCalculatorModalOpen, setIsCalculatorModalOpen] = useState(false);
  const [isTemplatesModalOpen, setIsTemplatesModalOpen] = useState(false);
  const [isLabModalOpen, setIsLabModalOpen] = useState(false);

  // 5. Submission & Dispatch Action State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [postSaveAction, setPostSaveAction] = useState<'view' | 'print' | 'whatsapp'>('view');
  const saveActionRef = useRef<'view' | 'print' | 'whatsapp'>('view');

  // Diagnostics helpers
  const handleAddLabTest = (testName: string) => {
    const updated = appendLabTests(labTests, [testName]);
    setLabTests(updated);
    toast.show({
      title: "Test Added",
      description: `Added ${testName} to investigations.`,
      type: "success",
    });
  };

  const handleRemoveLabTest = (testToRemove: string) => {
    const current = labTests
      .split(/,|\n/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s.toLowerCase() !== testToRemove.toLowerCase());
    setLabTests(current.join(", "));
  };

  const handleAddLabPanel = (panel: LabPanel) => {
    const updated = appendLabTests(labTests, panel.tests);
    setLabTests(updated);
    toast.show({
      title: `${panel.name} Added`,
      description: `Added ${panel.tests.length} tests to investigations.`,
      type: "success",
    });
  };

  const parsedCurrentTests = labTests
    .split(/,|\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const currentTestsSet = new Set(parsedCurrentTests.map((t) => t.toLowerCase()));

  // Patient Lookup Effects
  useEffect(() => {
    if (initialPatientId && !selectedPatient) {
      getPatientById(parseInt(initialPatientId, 10)).then((patient) => {
        if (patient) setSelectedPatient(patient);
      });
    }
  }, [initialPatientId, selectedPatient]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (patientSearch.trim().length >= 1) {
        setIsSearching(true);
        const results = await searchPatients(patientSearch);
        setSearchResults(results);
        setIsSearching(false);
      } else {
        setSearchResults([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [patientSearch]);

  const handleApplyTemplate = (template: PrescriptionTemplate) => {
    try {
      const templateMeds = JSON.parse(template.medications);
      if (Array.isArray(templateMeds) && templateMeds.length > 0) {
        setMedications(templateMeds);
      }
    } catch {
      // ignore
    }
    if (template.diagnosis) setDiagnosis(template.diagnosis);
    if (template.chiefComplaints) setChiefComplaints(template.chiefComplaints);
    if (template.advice) setAdvice(template.advice);
    if (template.labTests) setLabTests(template.labTests);
    toast.show({
      title: `Applied "${template.name}"`,
      description: "Medications, diagnosis, advice, and tests loaded from protocol.",
      type: "success",
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const formData = new FormData(e.currentTarget);
      const data = {
        patientId: selectedPatient ? selectedPatient.id : undefined,
        patientName: formData.get("patientName") as string,
        patientAge: formData.get("patientAge") as string,
        patientGender: formData.get("patientGender") as string,
        patientPhone: formData.get("patientPhone") as string,
        abhaId: formData.get("abhaId") as string,
        weight: vitals.weight,
        height: vitals.height,
        bmi: computedBmi ? String(computedBmi.bmi) : (initialData?.bmi || undefined),
        bp: vitals.bp,
        pulse: vitals.pulse,
        temp: vitals.temp,
        spo2: vitals.spo2,
        rbs: vitals.rbs,
        respiratoryRate: vitals.respiratoryRate,
        doctorId: doctorSettings?.id,
        doctorName: doctorSettings?.doctorName,
        chiefComplaints,
        clinicalHistory,
        diagnosis: (formData.get("diagnosis") as string) || diagnosis,
        medications: medications.filter((m) => m.name.trim().length > 0),
        advice,
        labTests: (formData.get("labTests") as string) || labTests,
        followUpDate: formData.get("followUpDate") as string,
      };

      const submitter = (e.nativeEvent as SubmitEvent)?.submitter as HTMLButtonElement | null;
      const submitterAction = (submitter?.getAttribute('data-action') as 'view' | 'print' | 'whatsapp') || null;
      const activeAction = submitterAction || saveActionRef.current || postSaveAction;

      if (activeAction === 'whatsapp') {
        const phoneToCheck = (data.patientPhone || "").replace(/\D/g, "");
        if (phoneToCheck.length < 10) {
          toast.show({
            title: "Patient Phone Required",
            description: "Please enter a valid 10-digit mobile number above to send via WhatsApp.",
            type: "error",
          });
          setIsSubmitting(false);
          return;
        }
      }

      if (initialData?.id) {
        const res = await updatePrescription(initialData.id, data);
        if (activeAction !== 'print') {
          toast.show({
            title: "Prescription Updated",
            description: "Changes have been saved successfully.",
            type: "success",
          });
        }
        let url = `/prescription/${res.prescriptionId}`;
        if (activeAction === 'print') {
          url += '?print=true';
        } else if (activeAction === 'whatsapp') {
          url += '?send=whatsapp';
        }
        router.push(url);
      } else {
        const res = await createPrescription(data);
        if (activeAction !== 'print') {
          toast.show({
            title: "Prescription Created",
            description: activeAction === 'whatsapp'
              ? "Prescription created! Opening WhatsApp dispatch..."
              : "A new prescription has been generated.",
            type: "success",
          });
        }
        let url = `/prescription/${res.prescriptionId}`;
        if (activeAction === 'print') {
          url += '?print=true';
        } else if (activeAction === 'whatsapp') {
          url += '?send=whatsapp';
        }
        router.push(url);
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "An error occurred while saving. Please try again.";
      toast.show({
        title: "Error",
        description: errorMsg,
        type: "error",
      });
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-w-5xl mx-auto pb-16">
      {/* Header with Title and Mode */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <Stethoscope className="w-7 h-7 text-blue-600" />
            {isEditMode ? "Edit Prescription" : "New Consultation Desk"}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isEditMode
              ? "Modify clinical notes, vitals, or prescribed medications."
              : "Record patient complaints, vitals, and issue a digital prescription."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isEditMode && (
            <div className="text-sm text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1 rounded-full font-semibold">
              Rx #{initialData.id}
            </div>
          )}
          <Link href="/settings">
            <Button variant="outline" size="sm" type="button" className="text-xs gap-1.5 text-slate-700 hover:text-blue-600">
              <Settings className="w-3.5 h-3.5" /> Clinic Settings
            </Button>
          </Link>
        </div>
      </div>

      {/* Active Clinic & Doctor Letterhead Card */}
      <div className="bg-card border border-border rounded-xl shadow-2xs overflow-hidden">
        <div className="bg-slate-50 px-4 py-2 border-b border-border flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-700 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block"></span>
            <span>Active Prescription Letterhead</span>
            {doctorSettings?.clinicName && (
              <span className="text-slate-400 font-normal hidden sm:inline">| {doctorSettings.clinicName}</span>
            )}
          </div>
          <Link
            href="/settings"
            className="text-slate-600 hover:text-slate-900 hover:underline flex items-center gap-1 font-medium"
          >
            <span>Edit Header &amp; Branding</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-5 bg-white">
          <div className="flex items-center gap-3.5 min-w-0">
            {doctorSettings?.logoUrl ? (
              <div className="w-12 h-12 rounded-lg border border-slate-200 overflow-hidden bg-white shrink-0 flex items-center justify-center p-1">
                <Image
                  src={doctorSettings.logoUrl}
                  alt={doctorSettings.clinicName || "Clinic Logo"}
                  width={48}
                  height={48}
                  unoptimized
                  className="max-w-full max-h-full w-auto h-auto object-contain"
                />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
                <Building className="w-6 h-6" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight truncate">
                {doctorSettings?.clinicName || "MedScript Healthcare Clinic"}
              </h2>
              {doctorSettings?.address && (
                <div className="flex items-center gap-1.5 text-xs text-slate-600 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{doctorSettings.address}</span>
                </div>
              )}
              {doctorSettings?.contact && (
                <div className="flex items-center gap-1.5 text-xs text-slate-600 mt-0.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    Tel / Contact: <strong className="text-slate-800 font-semibold">{doctorSettings.contact}</strong>
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="md:text-right border-t md:border-t-0 pt-3 md:pt-0 border-slate-200/80 shrink-0 space-y-0.5">
            <div className="text-base sm:text-lg font-bold text-blue-800 flex md:justify-end items-center gap-1.5">
              <Stethoscope className="w-4 h-4 text-blue-600 shrink-0 md:order-last" />
              <span>{doctorSettings?.doctorName || "Attending Physician"}</span>
            </div>
            {doctorSettings?.qualifications && (
              <div className="text-xs font-semibold text-slate-700 mt-0.5">
                {doctorSettings.qualifications}
              </div>
            )}
            <div className="flex md:justify-end items-center gap-2 mt-1">
              {doctorSettings?.regNumber && (
                <span className="font-mono text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200 font-medium">
                  Reg: {doctorSettings.regNumber}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Clone / Repeat Prescription Notice Banner */}
      {cloneFromId && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-lg text-xs sm:text-sm flex items-center gap-2.5 shadow-2xs">
          <Copy className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong>Repeat Consultation:</strong> Medications and diagnosis have been copied from Prescription #{cloneFromId}. Record today&apos;s vitals and review prescribed drugs.
          </span>
        </div>
      )}

      {/* 1. Patient Selection & Details Section */}
      <PatientSearchSection
        selectedPatient={selectedPatient}
        setSelectedPatient={setSelectedPatient}
        isEditMode={isEditMode}
        initialData={initialData}
        patientSearch={patientSearch}
        setPatientSearch={setPatientSearch}
        searchResults={searchResults}
        setSearchResults={setSearchResults}
        isSearching={isSearching}
      />

      {/* 2. Vital Signs Bar */}
      <VitalsCard
        vitals={vitals}
        setVitals={setVitals}
        computedBmi={computedBmi}
        onPrefillNormal={prefillNormalVitals}
        onClearVitals={clearVitals}
        onOpenCalculator={() => setIsCalculatorModalOpen(true)}
      />

      {/* 3. Clinical Findings & ICD-10 Search */}
      <ClinicalFindingsSection
        chiefComplaints={chiefComplaints}
        setChiefComplaints={setChiefComplaints}
        clinicalHistory={clinicalHistory}
        setClinicalHistory={setClinicalHistory}
        diagnosis={diagnosis}
        setDiagnosis={setDiagnosis}
      />

      {/* 4. Real-time Drug-Allergy & Drug-Drug Safety Alerts */}
      <DrugAllergyAlert
        conflicts={detectedAllergyConflicts}
        onRemoveMedication={(name) => {
          setMedications((prev) => prev.filter((m) => m.name !== name));
          toast.success(`Removed allergen-conflicting drug "${name}".`);
        }}
      />
      <DrugInteractionAlert interactions={detectedInteractions} />

      {/* 5. Medication Table & Formulary Desk */}
      <MedicationDesk
        medications={medications}
        setMedications={setMedications}
        addMedication={addMedication}
        removeMedication={removeMedication}
        updateMedicationField={updateMedicationField}
        selectDrugForMedication={selectDrugForMedication}
        activeSearchIndex={activeSearchIndex}
        setActiveSearchIndex={setActiveSearchIndex}
        activeGenericSearchIndex={activeGenericSearchIndex}
        setActiveGenericSearchIndex={setActiveGenericSearchIndex}
        setLibrarySearchQuery={setLibrarySearchQuery}
        setIsLibraryModalOpen={setIsLibraryModalOpen}
        setIsTemplatesModalOpen={setIsTemplatesModalOpen}
        drugNameInputListRef={drugNameInputListRef}
        pendingFocusIndexRef={pendingFocusIndexRef}
      />

      {/* 6. Investigations, Dietary Advice & Follow-up */}
      <LabInvestigationsSection
        labTests={labTests}
        setLabTests={setLabTests}
        parsedCurrentTests={parsedCurrentTests}
        currentTestsSet={currentTestsSet}
        handleRemoveLabTest={handleRemoveLabTest}
        advice={advice}
        setAdvice={setAdvice}
        initialFollowUpDate={initialData?.followUpDate}
        onOpenLabModal={() => setIsLabModalOpen(true)}
      />

      {/* 7. Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <Button
          type="submit"
          data-action="view"
          size="lg"
          variant="outline"
          className="flex-1 h-12 text-sm sm:text-base font-semibold border-slate-300 text-slate-800 hover:bg-slate-100 cursor-pointer"
          disabled={isSubmitting}
          onClick={() => {
            saveActionRef.current = 'view';
            setPostSaveAction('view');
          }}
        >
          <FileText className="w-5 h-5 mr-2 text-slate-600" />
          {isSubmitting && postSaveAction === 'view' ? "Saving..." : isEditMode ? "Save Changes & View Rx" : "Save & View Rx"}
        </Button>

        <Button
          type="submit"
          data-action="print"
          size="lg"
          className="flex-1 h-12 text-sm sm:text-base font-semibold bg-slate-900 hover:bg-slate-800 text-white shadow-2xs cursor-pointer"
          disabled={isSubmitting}
          onClick={() => {
            saveActionRef.current = 'print';
            setPostSaveAction('print');
          }}
        >
          <Printer className="w-5 h-5 mr-2" />
          {isSubmitting && postSaveAction === 'print' ? "Preparing Print..." : "Save & Print A4"}
        </Button>

        <Button
          type="submit"
          data-action="whatsapp"
          size="lg"
          variant="secondary"
          className="flex-1 h-12 text-sm sm:text-base font-semibold bg-emerald-700 hover:bg-emerald-800 text-white shadow-2xs cursor-pointer"
          disabled={isSubmitting}
          onClick={() => {
            saveActionRef.current = 'whatsapp';
            setPostSaveAction('whatsapp');
          }}
        >
          <MessageCircle className="w-5 h-5 mr-2" />
          {isSubmitting && postSaveAction === 'whatsapp' ? "Opening WhatsApp..." : "Save & Send WhatsApp"}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="lg"
          className="h-12 text-slate-500 cursor-pointer"
          onClick={() => router.back()}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
      </div>

      {/* Formulary & Diagnostic Modals */}
      <DrugFormularyModal
        isOpen={isLibraryModalOpen}
        onClose={() => setIsLibraryModalOpen(false)}
        onAddDrug={addDrugFromLibrary}
        initialQuery={librarySearchQuery}
      />

      <DiagnosticLabModal
        isOpen={isLabModalOpen}
        onClose={() => setIsLabModalOpen(false)}
        onAddLabTest={handleAddLabTest}
        onRemoveLabTest={handleRemoveLabTest}
        onAddLabPanel={handleAddLabPanel}
        currentTestsSet={currentTestsSet}
        parsedCurrentTests={parsedCurrentTests}
        setLabTests={setLabTests}
      />

      {/* Clinical Calculators Modal */}
      <ClinicalCalculatorsModal
        isOpen={isCalculatorModalOpen}
        onClose={() => setIsCalculatorModalOpen(false)}
        initialWeight={vitals.weight}
        initialHeight={vitals.height}
        patientAge={selectedPatient?.age}
        patientGender={selectedPatient?.gender}
        onApplyCalculations={(calcText) => {
          setAdvice((prev) => (prev ? `${prev}\n${calcText}` : calcText));
          toast.show({
            title: "Calculation Inserted",
            description: "Result inserted into Dietary Advice / Clinical Notes.",
            type: "success",
          });
        }}
      />

      {/* Prescription Templates & Protocols Modal */}
      <PrescriptionTemplatesModal
        isOpen={isTemplatesModalOpen}
        onClose={() => setIsTemplatesModalOpen(false)}
        currentMedications={medications}
        currentDiagnosis={diagnosis}
        currentChiefComplaints={chiefComplaints}
        currentAdvice={advice}
        currentLabTests={labTests}
        onApplyTemplate={handleApplyTemplate}
      />

      {/* Datalists for autocompletion */}
      <datalist id="generic-drugs">
        {DRUG_LIBRARY.map((d) => (
          <option key={d.id} value={d.name} label={`${d.category} - ${d.genericName}`} />
        ))}
        {DRUG_LIBRARY.flatMap((d) =>
          d.brandNames.map((b) => (
            <option key={`brand-${d.id}-${b}`} value={b} label={`${b} (Generic: ${d.genericName})`} />
          ))
        )}
        {DRUG_LIBRARY.flatMap((d) =>
          (d.genericDrugNames ?? []).map((gSku) => (
            <option key={`gsku-${d.id}-${gSku}`} value={gSku} label={`${gSku} — ${d.category}`} />
          ))
        )}
      </datalist>

      <datalist id="generic-molecules-list">
        {DRUG_LIBRARY.map((d) => (
          <option
            key={`gmol-${d.id}`}
            value={d.genericName}
            label={`${d.genericName} (${d.brandNames.join(", ")} | ${(d.genericManufacturers ?? []).slice(0, 3).join(", ")})`}
          />
        ))}
      </datalist>

      <datalist id="lab-tests-list">
        {INDIVIDUAL_LAB_TESTS.map((t) => (
          <option key={t.id} value={t.name} label={t.category} />
        ))}
      </datalist>

      <datalist id="timing-list">
        <option value="After food" />
        <option value="Before food" />
        <option value="With food" />
        <option value="At bedtime" />
        <option value="Empty stomach" />
        <option value="As needed (SOS)" />
      </datalist>

      <datalist id="complaints-list">
        <option value="Fever and chills" />
        <option value="Dry cough and sore throat" />
        <option value="Productive cough" />
        <option value="Abdominal pain and nausea" />
        <option value="Headache and dizziness" />
        <option value="Joint pain and swelling" />
        <option value="Weakness and fatigue" />
        <option value="Shortness of breath" />
      </datalist>

      <datalist id="diagnosis-list">
        <option value="Upper Respiratory Tract Infection (URTI)" />
        <option value="Acute Gastroenteritis" />
        <option value="Essential Hypertension" />
        <option value="Allergic Rhinitis" />
        <option value="Migraine" />
        <option value="Viral Pyrexia" />
        <option value="Urinary Tract Infection (UTI)" />
        <option value="Osteoarthritis" />
      </datalist>
    </form>
  );
}
