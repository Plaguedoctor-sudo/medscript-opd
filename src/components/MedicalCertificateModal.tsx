'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Award,
  FileCheck,
  Printer,
  X,
  Stethoscope,
  Building2,
  Calendar,
  ShieldCheck,
  AlertCircle,
  FileText,
  Activity,
  Plane,
  Scale,
  History,
  CheckCircle2,
  Baby,
  HeartPulse,
  Brain,
  Crosshair,
  BadgePercent,
  Syringe,
  AlertTriangle,
  ExternalLink,
  Sliders,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/toast';
import {
  Patient,
  MedicalCertificate,
  MedicalCertificateType,
  SafeClinicSettings,
  ClinicSettings,
} from '@/types';
import {
  issueMedicalCertificateAction,
  getMedicalCertificatesAction,
  verifyCertificateDigitalSealAction,
} from '@/app/actions/certificate-actions';
import { printElement, usePrintShortcut } from '@/lib/print-service';
import { ClinicalPrintStudio } from '@/components/print/ClinicalPrintStudio';

interface MedicalCertificateModalProps {
  patient: Patient;
  settings?: SafeClinicSettings | ClinicSettings | null;
  isOpen: boolean;
  onClose: () => void;
  onCertificateIssued?: (cert: MedicalCertificate) => void;
}

interface CertTypeConfig {
  type: MedicalCertificateType;
  title: string;
  category: 'CLINICAL' | 'STATUTORY' | 'MEDICO_LEGAL';
  badgeColor: string;
  description: string;
}

const CERTIFICATE_TYPES: CertTypeConfig[] = [
  // Clinical & General
  {
    type: 'LEAVE',
    title: 'Medical Sick Leave',
    category: 'CLINICAL',
    badgeColor: 'bg-amber-100 text-amber-800 border-amber-300',
    description: 'Certify required clinical rest period and absence from duties or school',
  },
  {
    type: 'FITNESS',
    title: 'Medical Fitness',
    category: 'CLINICAL',
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    description: 'Certify physical & mental fitness for employment, school, sports, or duty resumption',
  },
  {
    type: 'UNDER_TREATMENT',
    title: 'Under Treatment',
    category: 'CLINICAL',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-300',
    description: 'Certify patient is undergoing active medical treatment or regular clinical therapy',
  },
  {
    type: 'REFERRAL',
    title: 'Clinical Referral Letter',
    category: 'CLINICAL',
    badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-300',
    description: 'Official transfer / referral note for specialist tertiary hospital evaluation',
  },
  {
    type: 'EXEMPTION',
    title: 'Medical Exemption',
    category: 'CLINICAL',
    badgeColor: 'bg-purple-100 text-purple-800 border-purple-300',
    description: 'Exemption from physical training (PT), night shifts, heavy manual labor, or mask/gear',
  },

  // Specialist & Statutory
  {
    type: 'DISABILITY',
    title: 'Disability Assessment',
    category: 'STATUTORY',
    badgeColor: 'bg-cyan-100 text-cyan-800 border-cyan-300',
    description: 'Locomotor, visual, or hearing physical impairment percentage certificate',
  },
  {
    type: 'VACCINATION',
    title: 'Vaccination Certificate',
    category: 'STATUTORY',
    badgeColor: 'bg-teal-100 text-teal-800 border-teal-300',
    description: 'Immunization record with vaccine lot, batch number, dose interval, and next due date',
  },
  {
    type: 'TRAVEL_FITNESS',
    title: 'Fit-to-Fly / Travel',
    category: 'STATUTORY',
    badgeColor: 'bg-sky-100 text-sky-800 border-sky-300',
    description: 'Aviation cabin pressure tolerance, wheelchair, stretcher, and in-flight oxygen clearance',
  },
  {
    type: 'CONFINEMENT',
    title: 'Maternity & Confinement',
    category: 'STATUTORY',
    badgeColor: 'bg-rose-100 text-rose-800 border-rose-300',
    description: 'Estimated Date of Delivery (EDD), LMP, gestational age, and maternity leave sanction',
  },

  // Medico-Legal & Vital Records
  {
    type: 'CAUSE_OF_DEATH',
    title: 'Cause of Death (MCCD)',
    category: 'MEDICO_LEGAL',
    badgeColor: 'bg-slate-200 text-slate-800 border-slate-400',
    description: 'Statutory Medical Certification of Cause of Death (Form 4/4A, WHO ICD standard)',
  },
  {
    type: 'BIRTH',
    title: 'Live Birth Intimation',
    category: 'MEDICO_LEGAL',
    badgeColor: 'bg-pink-100 text-pink-800 border-pink-300',
    description: 'Institutional birth intimation: gender, delivery mode, birth weight, and parental details',
  },
  {
    type: 'MENTAL_FITNESS',
    title: 'Mental Fitness / Sound Mind',
    category: 'MEDICO_LEGAL',
    badgeColor: 'bg-violet-100 text-violet-800 border-violet-300',
    description: 'Testamentary capacity & sound disposing mind for legal wills, registry deeds, and power of attorney',
  },
  {
    type: 'INJURY_REPORT',
    title: 'Injury / Wound Certificate',
    category: 'MEDICO_LEGAL',
    badgeColor: 'bg-red-100 text-red-800 border-red-300',
    description: 'Medico-legal wound documentation: site, dimensions, simple/grievous classification, and weapon type',
  },
  {
    type: 'AGE_ESTIMATION',
    title: 'Age Estimation',
    category: 'MEDICO_LEGAL',
    badgeColor: 'bg-amber-100 text-amber-900 border-amber-300',
    description: 'Age estimation by physical stature, dental eruption count, and secondary sexual characteristics',
  },
];

function getDefaultStartDate(): string {
  const d = new Date();
  return d.toISOString().split('T')[0];
}

function getDefaultEndDate(days = 3): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export function MedicalCertificateModal({
  patient,
  settings,
  isOpen,
  onClose,
  onCertificateIssued,
}: MedicalCertificateModalProps) {
  const [activeTab, setActiveTab] = useState<'NEW' | 'HISTORY'>('NEW');
  const [certType, setCertType] = useState<MedicalCertificateType>('LEAVE');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'CLINICAL' | 'STATUTORY' | 'MEDICO_LEGAL'>('ALL');

  // Common Form State
  const [diagnosis, setDiagnosis] = useState('');
  const [identificationMarks, setIdentificationMarks] = useState('');
  const [purpose, setPurpose] = useState('');
  const [remarks, setRemarks] = useState('');

  // Type Specific State
  const [startDate, setStartDate] = useState(getDefaultStartDate);
  const [endDate, setEndDate] = useState(() => getDefaultEndDate(3));
  const [restDays, setRestDays] = useState('3');
  const [fitnessStatus, setFitnessStatus] = useState('FIT');
  const [referralHospital, setReferralHospital] = useState('');
  const [referralSpecialist, setReferralSpecialist] = useState('');
  const [treatmentDetails, setTreatmentDetails] = useState('');
  const [vaccineDetails, setVaccineDetails] = useState('');
  const [disabilityPercentage, setDisabilityPercentage] = useState('40');
  const [causeOfDeathPrimary, setCauseOfDeathPrimary] = useState('');
  const [causeOfDeathSecondary, setCauseOfDeathSecondary] = useState('');
  const [dateTimeOfEvent, setDateTimeOfEvent] = useState(() => new Date().toISOString().slice(0, 16));
  const [extraData, setExtraData] = useState('');

  // Past Certificates & State
  const [pastCertificates, setPastCertificates] = useState<MedicalCertificate[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [issuedCert, setIssuedCert] = useState<MedicalCertificate | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isStudioOpen, setIsStudioOpen] = useState(false);
  const [sealStatus, setSealStatus] = useState<Record<string, { isValid: boolean; checked: boolean }>>({});
  const [fallbackRenderTs] = useState(() => Date.now());

  const loadHistory = useCallback(async () => {
    if (!patient?.id) return;
    setIsLoadingHistory(true);
    try {
      const history = await getMedicalCertificatesAction(patient.id);
      setPastCertificates(history);
    } catch {
      // Gracefully handle error
    } finally {
      setIsLoadingHistory(false);
    }
  }, [patient]);

  // Load history on open
  useEffect(() => {
    if (isOpen && patient?.id) {
      loadHistory();
    }
  }, [isOpen, patient, loadHistory]);

  const handleVerifySeal = async (certificateNo: string) => {
    try {
      const res = await verifyCertificateDigitalSealAction(certificateNo);
      setSealStatus((prev) => ({
        ...prev,
        [certificateNo]: { isValid: Boolean(res.isValid), checked: true },
      }));
      if (res.isValid) {
        toast.show({
          title: 'Cryptographic Seal Valid',
          description: `Certificate #${certificateNo} is authentic and tamper-free.`,
          type: 'success',
        });
      } else {
        toast.show({
          title: 'Seal Verification Warning',
          description: `Certificate #${certificateNo} failed hash verification! Possible data modification detected.`,
          type: 'error',
        });
      }
    } catch {
      toast.show({ title: 'Verification Error', description: 'Failed to verify cryptographic seal.', type: 'error' });
    }
  };

  const handlePrint = useCallback(() => {
    printElement('certificate-print-area', {
      title: issuedCert ? `Medical_Certificate_${issuedCert.certificateNo}` : 'Medical_Certificate',
      pageSize: 'A4',
    });
  }, [issuedCert]);

  usePrintShortcut(handlePrint, Boolean(isOpen && issuedCert));

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await issueMedicalCertificateAction({
        patientId: patient.id,
        type: certType,
        diagnosis,
        startDate: ['LEAVE', 'UNDER_TREATMENT', 'CONFINEMENT', 'EXEMPTION', 'VACCINATION'].includes(certType)
          ? startDate
          : undefined,
        endDate: ['LEAVE', 'UNDER_TREATMENT', 'CONFINEMENT', 'EXEMPTION', 'VACCINATION'].includes(certType)
          ? endDate
          : undefined,
        restDays: certType === 'LEAVE' ? parseInt(restDays, 10) || undefined : undefined,
        referralHospital: certType === 'REFERRAL' ? referralHospital : undefined,
        referralSpecialist: certType === 'REFERRAL' ? referralSpecialist : undefined,
        treatmentDetails: treatmentDetails || undefined,
        identificationMarks: identificationMarks || undefined,
        purpose: purpose || undefined,
        fitnessStatus: ['FITNESS', 'TRAVEL_FITNESS', 'MENTAL_FITNESS'].includes(certType) ? fitnessStatus : undefined,
        vaccineDetails: certType === 'VACCINATION' ? vaccineDetails : undefined,
        disabilityPercentage: certType === 'DISABILITY' ? parseInt(disabilityPercentage, 10) || undefined : undefined,
        causeOfDeathPrimary: certType === 'CAUSE_OF_DEATH' ? causeOfDeathPrimary : undefined,
        causeOfDeathSecondary: certType === 'CAUSE_OF_DEATH' ? causeOfDeathSecondary : undefined,
        dateTimeOfEvent: ['CAUSE_OF_DEATH', 'BIRTH', 'INJURY_REPORT'].includes(certType) ? dateTimeOfEvent : undefined,
        remarks: remarks || undefined,
        extraData: extraData || undefined,
      });

      if (res.success && res.certificate) {
        setIssuedCert(res.certificate);
        setPastCertificates((prev) => [res.certificate!, ...prev]);
        if (onCertificateIssued) onCertificateIssued(res.certificate);
        toast.show({
          title: 'Certificate Issued & Signed',
          description: `Legal ${certType} Certificate #${res.certificate.certificateNo} generated with tamper-evident digital seal.`,
          type: 'success',
        });
      } else {
        toast.show({
          title: 'Issuance Failed',
          description: res.error || 'Failed to issue medical certificate',
          type: 'error',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredTypes = CERTIFICATE_TYPES.filter(
    (c) => categoryFilter === 'ALL' || c.category === categoryFilter
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150 print:static print:bg-white print:p-0 print:block printable-modal-wrapper">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh] print:max-h-none print:shadow-none print:border-none print:w-full print:max-w-none print:overflow-visible">
        {/* Modal Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 print:hidden">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/10 rounded-xl border border-white/15">
              <Award className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight">Statutory &amp; Clinical Medical Certificates</h2>
                <span className="text-[10px] font-mono uppercase bg-white/10 text-slate-200 border border-white/20 px-2 py-0.5 rounded-full font-semibold">
                  MCI / NMC Compliant
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Legally binding medical certificates for {patient.name} (Age: {patient.age}y / {patient.gender})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => {
                  setIssuedCert(null);
                  setActiveTab('NEW');
                }}
                className={`px-3 py-1 rounded-md font-medium transition-colors ${
                  activeTab === 'NEW' && !issuedCert ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-300 hover:text-white'
                }`}
              >
                Issue Certificate
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('HISTORY');
                  loadHistory();
                }}
                className={`px-3 py-1 rounded-md font-medium flex items-center gap-1.5 transition-colors ${
                  activeTab === 'HISTORY' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-300 hover:text-white'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                History ({pastCertificates.length})
              </button>
            </div>
            <button
              onClick={onClose}
              type="button"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {issuedCert ? (
            /* Printable Document Preview */
            <div className="space-y-6">
              <div
                id="certificate-print-area"
                data-printable-document="true"
                className="p-8 sm:p-10 border-2 border-slate-300 rounded-2xl bg-white space-y-6 text-slate-800 font-serif shadow-xs print:p-0 print:border-none print:shadow-none print:rounded-none"
              >
                {/* Clinic Official Letterhead */}
                <div className="text-center border-b-2 border-amber-600 pb-4">
                  <h1 className="text-2xl font-bold font-sans text-slate-900 tracking-tight uppercase">
                    {settings?.clinicName || 'MEDSCRIPT OUTPATIENT & SURGICAL CLINIC'}
                  </h1>
                  <p className="text-xs text-slate-600 font-sans mt-1">
                    {settings?.address || 'Healthcare Facilities & Clinical Diagnostic Center'} &nbsp;|&nbsp; Contact:{' '}
                    {settings?.contact || 'Contact not configured'}
                  </p>
                  <div className="mt-1 flex items-center justify-center gap-3 text-xs font-semibold text-slate-700 font-sans">
                    <span>{issuedCert.doctorName}</span>
                    <span>•</span>
                    <span>Registration No: {issuedCert.doctorRegNo || 'MCI/SMC-REGISTERED'}</span>
                  </div>
                </div>

                {/* Certificate Title & Metadata Bar */}
                <div className="text-center my-4 space-y-1">
                  <h2 className="text-lg font-bold uppercase tracking-wider text-slate-900 border-b-2 border-dashed border-amber-700 inline-block pb-1">
                    {issuedCert.type === 'LEAVE' && 'MEDICAL SICKNESS / LEAVE CERTIFICATE'}
                    {issuedCert.type === 'FITNESS' && 'CERTIFICATE OF MEDICAL FITNESS'}
                    {issuedCert.type === 'UNDER_TREATMENT' && 'CERTIFICATE OF MEDICAL TREATMENT'}
                    {issuedCert.type === 'REFERRAL' && 'CLINICAL REFERRAL & TRANSFER ORDER'}
                    {issuedCert.type === 'DISABILITY' && 'CERTIFICATE OF DISABILITY ASSESSMENT'}
                    {issuedCert.type === 'VACCINATION' && 'CERTIFICATE OF IMMUNIZATION & VACCINATION'}
                    {issuedCert.type === 'CAUSE_OF_DEATH' && 'MEDICAL CERTIFICATION OF CAUSE OF DEATH (FORM 4/4A)'}
                    {issuedCert.type === 'BIRTH' && 'INSTITUTIONAL LIVE BIRTH INTIMATION CERTIFICATE'}
                    {issuedCert.type === 'CONFINEMENT' && 'MATERNITY & CONFINEMENT CERTIFICATE'}
                    {issuedCert.type === 'TRAVEL_FITNESS' && 'AEROMEDICAL / TRAVEL FITNESS CERTIFICATE'}
                    {issuedCert.type === 'EXEMPTION' && 'MEDICAL EXEMPTION CERTIFICATE'}
                    {issuedCert.type === 'MENTAL_FITNESS' && 'CERTIFICATE OF MENTAL FITNESS & SOUND MIND'}
                    {issuedCert.type === 'INJURY_REPORT' && 'MEDICO-LEGAL INJURY & WOUND CERTIFICATE'}
                    {issuedCert.type === 'AGE_ESTIMATION' && 'CLINICAL AGE ESTIMATION CERTIFICATE'}
                  </h2>
                  <div className="text-xs font-sans text-slate-500 flex items-center justify-center gap-4 mt-2">
                    <span>
                      Ref No: <strong className="font-mono text-slate-800">{issuedCert.certificateNo}</strong>
                    </span>
                    <span>|</span>
                    <span>
                      Date of Issue:{' '}
                      <strong className="text-slate-800">
                        {issuedCert.issuedAt
                          ? new Date(issuedCert.issuedAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : new Date().toLocaleDateString('en-IN')}
                      </strong>
                    </span>
                    {issuedCert.purpose && (
                      <>
                        <span>|</span>
                        <span>
                          Purpose: <strong className="text-slate-800">{issuedCert.purpose}</strong>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Patient Demographics & Identification Block */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-sans grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <span className="text-slate-500 block">Patient Name:</span>
                    <strong className="text-slate-900">{patient.name}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Age / Gender:</span>
                    <strong className="text-slate-900">
                      {patient.age} Years / {patient.gender}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Reg / UHID:</span>
                    <strong className="text-slate-900 font-mono">{patient.regNo || `P-${patient.id}`}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">ABHA ID:</span>
                    <strong className="text-slate-900 font-mono">{patient.abhaAddress || 'N/A'}</strong>
                  </div>
                  {issuedCert.identificationMarks && (
                    <div className="col-span-2 sm:col-span-4 pt-1 border-t border-slate-200 mt-1">
                      <span className="text-slate-500 font-semibold">Identification Mark(s): </span>
                      <span className="text-slate-800 font-medium">{issuedCert.identificationMarks}</span>
                    </div>
                  )}
                </div>

                {/* Certificate Legal Body */}
                <div className="text-sm leading-relaxed space-y-4 text-justify min-h-[160px]">
                  {issuedCert.type === 'LEAVE' && (
                    <p>
                      This is to certify that <strong>{patient.name}</strong> was clinically examined at this medical facility
                      and is diagnosed to be suffering from <strong>{issuedCert.diagnosis || 'an acute illness'}</strong>.
                      <br />
                      <br />
                      In my clinical judgment, complete absence from duty, educational lectures, and occupational physical work
                      is considered essential for recovery, commencing from <strong>{issuedCert.startDate}</strong> to{' '}
                      <strong>{issuedCert.endDate}</strong> (inclusive, total of{' '}
                      <strong>{issuedCert.restDays || 3} days</strong>).
                    </p>
                  )}

                  {issuedCert.type === 'FITNESS' && (
                    <p>
                      This is to certify that I have conducted a thorough physical and clinical examination of{' '}
                      <strong>{patient.name}</strong>. The patient has successfully recovered from{' '}
                      <strong>{issuedCert.diagnosis || 'the illness/procedure'}</strong> and shows no clinical evidence
                      of contagious disease or physical impediment.
                      <br />
                      <br />
                      Status:{' '}
                      <strong className="uppercase underline text-emerald-800">
                        {issuedCert.fitnessStatus || 'FIT'}
                      </strong>
                      . The patient is declared medically fit to resume official duties, educational responsibilities,
                      or sports activities with immediate effect.
                    </p>
                  )}

                  {issuedCert.type === 'UNDER_TREATMENT' && (
                    <p>
                      This is to certify that <strong>{patient.name}</strong> is currently under my active clinical care and
                      undergoing treatment for <strong>{issuedCert.diagnosis || 'a chronic medical condition'}</strong>.
                      <br />
                      <br />
                      Treatment Details / Therapy:{' '}
                      <strong>{issuedCert.treatmentDetails || 'Outpatient pharmacotherapy and clinical follow-up'}</strong>.
                      <br />
                      Commencement Date: <strong>{issuedCert.startDate || 'Recent'}</strong>. The patient is required
                      to attend scheduled follow-ups and avoid strenuous physical exertion.
                    </p>
                  )}

                  {issuedCert.type === 'REFERRAL' && (
                    <div className="space-y-2">
                      <p>
                        <strong>To:</strong> The Attending Specialist / Medical Superintendent
                        <br />
                        <strong>Hospital / Center:</strong>{' '}
                        {issuedCert.referralHospital || 'Tertiary Medical Center / Specialty Institute'}
                        <br />
                        <strong>Department / Specialty:</strong>{' '}
                        {issuedCert.referralSpecialist || 'Internal Medicine / Specialized Unit'}
                      </p>
                      <p>
                        Referring patient <strong>{patient.name}</strong> for advanced diagnostic evaluation and specialized
                        inpatient management of <strong>{issuedCert.diagnosis || 'complex clinical condition'}</strong>.
                      </p>
                      {issuedCert.treatmentDetails && (
                        <p className="p-2.5 bg-slate-50 border rounded text-xs">
                          <strong>Prior Interventions & Medication Administered:</strong> {issuedCert.treatmentDetails}
                        </p>
                      )}
                    </div>
                  )}

                  {issuedCert.type === 'DISABILITY' && (
                    <p>
                      This is to certify that on physical clinical and functional examination conducted under the Rights of
                      Persons with Disabilities guidelines, <strong>{patient.name}</strong> is diagnosed with{' '}
                      <strong>{issuedCert.diagnosis || 'locomotor / functional impairment'}</strong>.
                      <br />
                      <br />
                      The degree of physical / functional disability is assessed at{' '}
                      <strong className="text-base font-bold text-slate-900">
                        {issuedCert.disabilityPercentage || 40}%
                      </strong>{' '}
                      ({issuedCert.treatmentDetails || 'Permanent / Non-progressive locomotor impairment'}).
                    </p>
                  )}

                  {issuedCert.type === 'VACCINATION' && (
                    <p>
                      This is to certify that <strong>{patient.name}</strong> was administered the following prophylactic
                      immunization at this facility:
                      <br />
                      <br />
                      <strong>Vaccine & Lot Details:</strong>{' '}
                      {issuedCert.vaccineDetails || 'Vaccine administered as per immunization protocol'}
                      <br />
                      <strong>Date Administered:</strong> {issuedCert.startDate || new Date().toISOString().split('T')[0]}
                      {issuedCert.endDate && (
                        <span>
                          {' '}&nbsp;|&nbsp; <strong>Next Due Date:</strong> {issuedCert.endDate}
                        </span>
                      )}
                      <br />
                      No acute hypersensitivity or adverse event following immunization (AEFI) was observed during observation.
                    </p>
                  )}

                  {issuedCert.type === 'CAUSE_OF_DEATH' && (
                    <div className="space-y-2">
                      <p>
                        Certified that <strong>{patient.name}</strong> expired at{' '}
                        <strong>{issuedCert.dateTimeOfEvent || 'Clinical Facility'}</strong>.
                      </p>
                      <div className="p-3 bg-slate-50 border border-slate-300 rounded font-sans text-xs space-y-1.5">
                        <p className="font-bold uppercase tracking-wider text-slate-700">
                          Medical Certification of Cause of Death (WHO ICD Standard):
                        </p>
                        <p>
                          <strong>Line 1 (a) Immediate Cause of Death:</strong>{' '}
                          {issuedCert.causeOfDeathPrimary || issuedCert.diagnosis || 'Cardiopulmonary Arrest'}
                        </p>
                        <p>
                          <strong>Line 1 (b) Antecedent / Underlying Cause:</strong>{' '}
                          {issuedCert.causeOfDeathSecondary || 'Underlying terminal pathophysiology'}
                        </p>
                        {issuedCert.treatmentDetails && (
                          <p>
                            <strong>Part II - Other Significant Conditions:</strong> {issuedCert.treatmentDetails}
                          </p>
                        )}
                      </div>
                      <p className="text-xs italic text-slate-600">
                        I hereby declare that I attended the deceased during their illness and that to the best of my
                        knowledge, the cause of death stated above is true.
                      </p>
                    </div>
                  )}

                  {issuedCert.type === 'BIRTH' && (
                    <p>
                      This is to certify the live institutional birth to parents{' '}
                      <strong>{issuedCert.treatmentDetails || `Mother: ${patient.name}`}</strong>.
                      <br />
                      <br />
                      <strong>Date & Time of Delivery:</strong>{' '}
                      {issuedCert.dateTimeOfEvent || new Date().toLocaleDateString('en-IN')}
                      <br />
                      <strong>Delivery Details:</strong>{' '}
                      {issuedCert.purpose || 'Live birth delivered in healthy condition, spontaneous cry documented'}.
                      <br />
                      Birth particulars verified for vital statistics registration in accordance with the Registration of
                      Births and Deaths Act.
                    </p>
                  )}

                  {issuedCert.type === 'CONFINEMENT' && (
                    <p>
                      This is to certify that <strong>{patient.name}</strong> is under obstetric care at this clinic.
                      <br />
                      <br />
                      <strong>Last Menstrual Period (LMP):</strong> {issuedCert.startDate || 'Recorded on file'} &nbsp;|&nbsp;{' '}
                      <strong>Expected Date of Delivery (EDD):</strong> {issuedCert.endDate || 'Calculated EDD'}
                      <br />
                      <strong>Obstetric Assessment:</strong>{' '}
                      {issuedCert.treatmentDetails || 'Singleton intrauterine gestation, normal fetal parameters'}
                      <br />
                      Recommended for statutory maternity leave and confinement care as per the Maternity Benefit Act.
                    </p>
                  )}

                  {issuedCert.type === 'TRAVEL_FITNESS' && (
                    <p>
                      This is to certify that <strong>{patient.name}</strong> was clinically assessed for air / long-distance travel.
                      <br />
                      <br />
                      Clinical Condition: <strong>{issuedCert.diagnosis || 'Stable medical condition'}</strong>.
                      <br />
                      Aeromedical Fitness: <strong className="uppercase underline text-emerald-800">{issuedCert.fitnessStatus || 'FIT TO FLY'}</strong>.
                      <br />
                      <strong>Mobility & In-flight Support:</strong>{' '}
                      {issuedCert.treatmentDetails || 'Capable of tolerating cabin pressure altitude (8000 ft equiv). No in-flight oxygen or medical escort required.'}
                    </p>
                  )}

                  {issuedCert.type === 'EXEMPTION' && (
                    <p>
                      This is to certify that <strong>{patient.name}</strong> has been clinically examined and is found
                      suffering from <strong>{issuedCert.diagnosis || 'medical condition'}</strong>.
                      <br />
                      <br />
                      Due to clinical contraindications, the patient is medically advised exemption from:{' '}
                      <strong>{issuedCert.purpose || 'Rigorous physical training / night shifts / heavy manual lifting'}</strong>.
                      <br />
                      <strong>Duration:</strong> From <strong>{issuedCert.startDate || 'Immediate'}</strong> to{' '}
                      <strong>{issuedCert.endDate || 'Further clinical review'}</strong>.
                      {issuedCert.treatmentDetails && (
                        <span> Recommended alternative accommodation: {issuedCert.treatmentDetails}.</span>
                      )}
                    </p>
                  )}

                  {issuedCert.type === 'MENTAL_FITNESS' && (
                    <p>
                      This is to certify that I have conducted a clinical psychiatric and cognitive status examination of{' '}
                      <strong>{patient.name}</strong>.
                      <br />
                      <br />
                      The examinee is oriented to time, place, and person. Speech, cognitive recall, and reasoning are intact.
                      The examinee is found to be in possession of a{' '}
                      <strong>SOUND DISPOSING MIND, MEMORY, AND INTELLECT</strong>, free from psychiatric defect or evident
                      cognitive impairment, and capable of understanding the nature and consequences of executing legal deeds
                      ({issuedCert.purpose || 'Statutory legal transactions / Will / Power of Attorney'}).
                    </p>
                  )}

                  {issuedCert.type === 'INJURY_REPORT' && (
                    <div className="space-y-2">
                      <p>
                        This is to certify that <strong>{patient.name}</strong> was examined at{' '}
                        <strong>{issuedCert.dateTimeOfEvent || 'Outpatient Emergency'}</strong> for evaluation of physical injuries.
                      </p>
                      <div className="p-3 bg-slate-50 border border-slate-300 rounded font-sans text-xs space-y-1">
                        <p className="font-bold text-slate-800 uppercase">Injury Description & Clinical Findings:</p>
                        <p>{issuedCert.treatmentDetails || 'Soft tissue abrasion / contusion examined'}</p>
                        <p>
                          <strong>Classification of Injuries:</strong>{' '}
                          {issuedCert.diagnosis || 'Simple in nature, caused by blunt impact'}
                        </p>
                        {issuedCert.purpose && <p><strong>Police / Case Reference:</strong> {issuedCert.purpose}</p>}
                      </div>
                    </div>
                  )}

                  {issuedCert.type === 'AGE_ESTIMATION' && (
                    <p>
                      This is to certify that <strong>{patient.name}</strong> was examined for medical age estimation.
                      <br />
                      <br />
                      Clinical & Dental Findings:{' '}
                      {issuedCert.treatmentDetails || 'Dentition eruption, general height and secondary sexual characteristics examined'}.
                      <br />
                      In my clinical opinion based on physical and dental examination, the estimated age of the individual is{' '}
                      <strong className="text-slate-900 font-bold">{issuedCert.diagnosis || 'within estimated range'}</strong>.
                    </p>
                  )}

                  {issuedCert.remarks && (
                    <p className="text-xs bg-slate-50 p-2.5 rounded border border-slate-200 font-sans">
                      <strong className="text-slate-700">Special Instructions / Medical Observations: </strong>
                      {issuedCert.remarks}
                    </p>
                  )}
                </div>

                {/* Legal Attestation Statement */}
                <div className="text-[11px] text-slate-500 italic font-sans border-t border-slate-200 pt-3">
                  This document is issued under the statutory authority of a Registered Medical Practitioner (RMP) in
                  compliance with the National Medical Commission (NMC) Code of Medical Conduct. All statements are based
                  on direct personal clinical examination.
                </div>

                {/* Signature Block */}
                <div className="pt-8 flex justify-between items-end border-t-2 border-slate-300 font-sans">
                  <div>
                    <div className="text-xs text-slate-500">Signature / Left Thumb Impression of Patient</div>
                    <div className="mt-12 border-t border-slate-400 w-44"></div>
                  </div>
                  <div className="text-right space-y-0.5">
                    <div className="text-sm font-bold text-slate-900">{issuedCert.doctorName}</div>
                    <div className="text-xs text-slate-600 font-medium">Reg. No: {issuedCert.doctorRegNo}</div>
                    <div className="text-xs text-slate-400">Authorised Medical Officer & Stamp</div>
                    <div className="mt-3 inline-block border-2 border-dashed border-slate-300 rounded px-4 py-2 text-[10px] text-slate-400 uppercase">
                      Official Clinic Seal Box
                    </div>
                  </div>
                </div>

                {/* Digital Cryptographic Security Footer */}
                {issuedCert.digitalSealHash && (
                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] font-mono text-slate-500 font-sans">
                    <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Cryptographic Seal: {issuedCert.digitalSealHash.slice(0, 32)}...
                    </span>
                    <span>MedScript Tamper-Evident Ledger</span>
                  </div>
                )}
              </div>

              {/* Action Controls */}
              <div className="flex items-center justify-between gap-3 print:hidden">
                <Button variant="outline" size="sm" onClick={() => setIssuedCert(null)}>
                  Issue Another Certificate
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsStudioOpen(true)}
                    className="gap-1.5 text-xs text-amber-800 border-amber-300 hover:bg-amber-50"
                  >
                    <Sliders className="w-3.5 h-3.5 text-amber-600" /> Print Studio
                  </Button>
                  <Button
                    size="sm"
                    onClick={handlePrint}
                    className="gap-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                  >
                    <Printer className="w-4 h-4" /> Print Certificate
                  </Button>
                  <Button size="sm" variant="outline" onClick={onClose}>
                    Done
                  </Button>
                </div>
              </div>
            </div>
          ) : activeTab === 'HISTORY' ? (
            /* History & Past Certificates Tab */
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Certificate Issuance History</h3>
                  <p className="text-xs text-slate-500">Authoritative audit ledger of all certificates issued for {patient.name}</p>
                </div>
                <Button size="sm" variant="outline" onClick={loadHistory} disabled={isLoadingHistory} className="text-xs gap-1.5">
                  <History className="w-3.5 h-3.5" /> Refresh History
                </Button>
              </div>

              {isLoadingHistory ? (
                <div className="py-12 text-center text-slate-400 text-xs">Loading certificate records...</div>
              ) : pastCertificates.length === 0 ? (
                <div className="py-12 text-center text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <Award className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                  <p className="font-semibold text-xs text-slate-700">No medical certificates issued yet</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Use the "Issue Certificate" tab to create one.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pastCertificates.map((cert) => {
                    const typeConfig = CERTIFICATE_TYPES.find((c) => c.type === cert.type);
                    const isVerified = sealStatus[cert.certificateNo]?.isValid;
                    const hasChecked = sealStatus[cert.certificateNo]?.checked;

                    return (
                      <div
                        key={cert.id}
                        className="p-4 rounded-xl border border-slate-200 bg-white hover:border-amber-300 transition-colors shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-slate-900">{cert.certificateNo}</span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                typeConfig?.badgeColor || 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {typeConfig?.title || cert.type}
                            </span>
                            {cert.digitalSealHash && (
                              <span className="text-[10px] font-mono text-slate-400 flex items-center gap-0.5">
                                <ShieldCheck className="w-3 h-3 text-emerald-600" /> Seal Attached
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-700">
                            <strong>Diagnosis/Condition:</strong> {cert.diagnosis || 'Clinical evaluation'}
                          </p>
                          <div className="text-[11px] text-slate-500 flex items-center gap-3">
                            <span>Doctor: {cert.doctorName}</span>
                            <span>•</span>
                            <span>
                              Issued:{' '}
                              {cert.issuedAt
                                ? new Date(cert.issuedAt).toLocaleDateString('en-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                  })
                                : 'Recent'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleVerifySeal(cert.certificateNo)}
                            className="text-xs h-8 gap-1"
                          >
                            {hasChecked ? (
                              isVerified ? (
                                <span className="text-emerald-600 font-semibold flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" /> Seal Valid
                                </span>
                              ) : (
                                <span className="text-rose-600 font-semibold flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3" /> Tampered
                                </span>
                              )
                            ) : (
                              <>
                                <ShieldCheck className="w-3.5 h-3.5 text-slate-500" /> Verify Seal
                              </>
                            )}
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => setIssuedCert(cert)}
                            className="bg-amber-600 hover:bg-amber-700 text-white text-xs h-8 gap-1 font-semibold"
                          >
                            <Printer className="w-3.5 h-3.5" /> View & Print
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Issue New Certificate Form */
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Category Filter Pills */}
              <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                <Label className="text-xs font-bold text-slate-800">Select Certificate Type</Label>
                <div className="flex gap-1">
                  {(['ALL', 'CLINICAL', 'STATUTORY', 'MEDICO_LEGAL'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`text-[10px] px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                        categoryFilter === cat
                          ? 'bg-amber-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat === 'ALL'
                        ? 'All (14)'
                        : cat === 'CLINICAL'
                        ? 'Clinical'
                        : cat === 'STATUTORY'
                        ? 'Statutory'
                        : 'Medico-Legal'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Certificate Type Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-48 overflow-y-auto p-1 bg-slate-50 rounded-xl border border-slate-200">
                {filteredTypes.map((c) => {
                  const isSelected = certType === c.type;
                  return (
                    <button
                      key={c.type}
                      type="button"
                      onClick={() => setCertType(c.type)}
                      className={`p-2 rounded-xl text-left border transition-all ${
                        isSelected
                          ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                          : 'bg-white text-slate-800 border-slate-200 hover:bg-amber-50/50 hover:border-amber-200'
                      }`}
                    >
                      <div className="font-bold text-xs leading-snug">{c.title}</div>
                      <div
                        className={`text-[10px] line-clamp-1 mt-0.5 ${
                          isSelected ? 'text-amber-100' : 'text-slate-500'
                        }`}
                      >
                        {c.description}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Primary Clinical Diagnosis / Condition */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-bold text-slate-700">
                    {certType === 'CAUSE_OF_DEATH'
                      ? 'Immediate Cause of Death (Part 1a) *'
                      : certType === 'BIRTH'
                      ? 'Delivery Notes / Condition at Birth *'
                      : certType === 'INJURY_REPORT'
                      ? 'Injury Classification & Nature *'
                      : certType === 'AGE_ESTIMATION'
                      ? 'Estimated Age Range Opinion *'
                      : 'Clinical Diagnosis / Condition *'}
                  </Label>
                  <Input
                    required
                    placeholder={
                      certType === 'LEAVE'
                        ? 'e.g. Acute Bronchitis / Viral Fever'
                        : certType === 'FITNESS'
                        ? 'e.g. Fully recovered from Acute Gastroenteritis'
                        : certType === 'CAUSE_OF_DEATH'
                        ? 'e.g. Acute Myocardial Infarction'
                        : certType === 'BIRTH'
                        ? 'e.g. Full-term live female infant, vigorous cry'
                        : certType === 'INJURY_REPORT'
                        ? 'e.g. Simple lacerated wound over right parietal scalp'
                        : certType === 'AGE_ESTIMATION'
                        ? 'e.g. Between 19 and 21 years of age'
                        : 'e.g. Clinical diagnosis or finding'
                    }
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className="bg-white"
                  />
                </div>

                {/* Identification Marks (MCI/NMC Legal Requirement) */}
                <div className="space-y-1">
                  <Label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span>Patient Identification Mark(s)</span>
                    <span className="text-[10px] text-amber-600 font-normal">NMC Mandate</span>
                  </Label>
                  <Input
                    placeholder="e.g. Mole over left clavicle / 2cm scar on right wrist"
                    value={identificationMarks}
                    onChange={(e) => setIdentificationMarks(e.target.value)}
                    className="bg-white"
                  />
                </div>
              </div>

              {/* Dynamic Type-Specific Inputs */}
              {certType === 'LEAVE' && (
                <div className="grid grid-cols-3 gap-3 p-3 bg-amber-50/50 rounded-xl border border-amber-200">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Rest Commencing (From)</Label>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Rest Concluding (To)</Label>
                    <Input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Total Rest Days</Label>
                    <Input
                      type="number"
                      value={restDays}
                      onChange={(e) => setRestDays(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              )}

              {certType === 'FITNESS' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-emerald-50/50 rounded-xl border border-emerald-200">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Fitness Status</Label>
                    <select
                      value={fitnessStatus}
                      onChange={(e) => setFitnessStatus(e.target.value)}
                      className="w-full text-xs h-9 rounded-md border border-slate-200 bg-white px-3 font-semibold text-slate-800"
                    >
                      <option value="FIT">MEDICALLY FIT (Unconditional)</option>
                      <option value="FIT_WITH_RESTRICTIONS">FIT WITH RESTRICTIONS</option>
                      <option value="TEMPORARILY_UNFIT">TEMPORARILY UNFIT (Pending Review)</option>
                      <option value="PERMANENTLY_UNFIT">PERMANENTLY UNFIT</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Fitness Purpose</Label>
                    <Input
                      placeholder="e.g. Resumption of Duty / Pre-Employment / University Admission"
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              )}

              {certType === 'REFERRAL' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-indigo-50/50 rounded-xl border border-indigo-200">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Referred Hospital / Center</Label>
                    <Input
                      placeholder="e.g. AIIMS / Apollo Tertiary Hospital"
                      value={referralHospital}
                      onChange={(e) => setReferralHospital(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Specialist Department</Label>
                    <Input
                      placeholder="e.g. Cardiology / Pulmonology / Orthopaedics"
                      value={referralSpecialist}
                      onChange={(e) => setReferralSpecialist(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Investigations Done & Emergency Meds Given</Label>
                    <Input
                      placeholder="e.g. ECG normal, Inj. Ceftriaxone 1g IV given, vitals stable"
                      value={treatmentDetails}
                      onChange={(e) => setTreatmentDetails(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              )}

              {certType === 'DISABILITY' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-cyan-50/50 rounded-xl border border-cyan-200">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Disability Percentage (%)</Label>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      value={disabilityPercentage}
                      onChange={(e) => setDisabilityPercentage(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Assessment Nature</Label>
                    <Input
                      placeholder="e.g. Permanent Post-Traumatic Locomotor Impairment"
                      value={treatmentDetails}
                      onChange={(e) => setTreatmentDetails(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              )}

              {certType === 'VACCINATION' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 bg-teal-50/50 rounded-xl border border-teal-200">
                  <div className="col-span-2 sm:col-span-1 space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Vaccine & Batch/Lot No</Label>
                    <Input
                      placeholder="e.g. Hepatitis-B (Batch #HB-8921)"
                      value={vaccineDetails}
                      onChange={(e) => setVaccineDetails(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Administered On</Label>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Next Dose Due Date</Label>
                    <Input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              )}

              {certType === 'CAUSE_OF_DEATH' && (
                <div className="space-y-3 p-3 bg-slate-100 rounded-xl border border-slate-300">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs font-bold text-slate-700">Date & Exact Time of Demise</Label>
                      <Input
                        type="datetime-local"
                        value={dateTimeOfEvent}
                        onChange={(e) => setDateTimeOfEvent(e.target.value)}
                        className="bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-bold text-slate-700">Underlying / Antecedent Cause (1b)</Label>
                      <Input
                        placeholder="e.g. Severe Cardiogenic Shock / Sepsis"
                        value={causeOfDeathSecondary}
                        onChange={(e) => setCauseOfDeathSecondary(e.target.value)}
                        className="bg-white"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Part II - Other Significant Conditions</Label>
                    <Input
                      placeholder="e.g. Chronic Kidney Disease Stage 4 / Type 2 Diabetes Mellitus"
                      value={treatmentDetails}
                      onChange={(e) => setTreatmentDetails(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              )}

              {certType === 'BIRTH' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 bg-pink-50/50 rounded-xl border border-pink-200">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Date & Time of Birth</Label>
                    <Input
                      type="datetime-local"
                      value={dateTimeOfEvent}
                      onChange={(e) => setDateTimeOfEvent(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Delivery Mode & Gender</Label>
                    <Input
                      placeholder="e.g. Normal Vaginal Delivery / Female Baby"
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Parents & Birth Weight</Label>
                    <Input
                      placeholder="e.g. Mother: Sunita, Father: Rahul / 2.95 kg"
                      value={treatmentDetails}
                      onChange={(e) => setTreatmentDetails(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              )}

              {certType === 'CONFINEMENT' && (
                <div className="grid grid-cols-3 gap-3 p-3 bg-rose-50/50 rounded-xl border border-rose-200">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Last Menstrual Period (LMP)</Label>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Expected Delivery (EDD)</Label>
                    <Input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Gestational Weeks & Advice</Label>
                    <Input
                      placeholder="e.g. 34 weeks, advice bed rest"
                      value={treatmentDetails}
                      onChange={(e) => setTreatmentDetails(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              )}

              {certType === 'TRAVEL_FITNESS' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-sky-50/50 rounded-xl border border-sky-200">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Fit-to-Fly Status</Label>
                    <select
                      value={fitnessStatus}
                      onChange={(e) => setFitnessStatus(e.target.value)}
                      className="w-full text-xs h-9 rounded-md border border-slate-200 bg-white px-3 font-semibold text-slate-800"
                    >
                      <option value="FIT_TO_FLY">FIT TO FLY (Commercial Flight)</option>
                      <option value="FIT_WITH_ESCORT">FIT TO FLY WITH MEDICAL ESCORT</option>
                      <option value="FIT_WITH_OXYGEN">FIT TO FLY WITH OXYGEN (LPM)</option>
                      <option value="UNFIT_TO_FLY">UNFIT FOR AIR TRAVEL</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Travel Specifics & Mobility Aids</Label>
                    <Input
                      placeholder="e.g. Wheelchair (WCHR) required, stable under cabin pressure"
                      value={treatmentDetails}
                      onChange={(e) => setTreatmentDetails(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              )}

              {certType === 'EXEMPTION' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 bg-purple-50/50 rounded-xl border border-purple-200">
                  <div className="col-span-2 sm:col-span-1 space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Exemption Category</Label>
                    <Input
                      placeholder="e.g. Physical Training / Night Shift / Heavy Lifting"
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Valid From</Label>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Valid Until</Label>
                    <Input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              )}

              {certType === 'MENTAL_FITNESS' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-violet-50/50 rounded-xl border border-violet-200">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Legal Deed / Transaction</Label>
                    <Input
                      placeholder="e.g. Execution of Will / Sale Deed Registry / Power of Attorney"
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Cognitive Examination Findings</Label>
                    <Input
                      placeholder="e.g. Oriented in T/P/P, MMSE 29/30, no coercive influence"
                      value={treatmentDetails}
                      onChange={(e) => setTreatmentDetails(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              )}

              {certType === 'INJURY_REPORT' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-red-50/50 rounded-xl border border-red-200">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Examination Date & Time</Label>
                    <Input
                      type="datetime-local"
                      value={dateTimeOfEvent}
                      onChange={(e) => setDateTimeOfEvent(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Police / MLC / FIR Reference</Label>
                    <Input
                      placeholder="e.g. Brought by Constable #412 / MLC No. 891"
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs font-bold text-slate-700">Wound Description (Site, Size L×B×D cm, Weapon)</Label>
                    <Input
                      placeholder="e.g. 4x1cm lacerated wound over forehead, margins contused, blunt weapon"
                      value={treatmentDetails}
                      onChange={(e) => setTreatmentDetails(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              )}

              {certType === 'AGE_ESTIMATION' && (
                <div className="space-y-1 p-3 bg-amber-50/50 rounded-xl border border-amber-200">
                  <Label className="text-xs font-bold text-slate-700">Physical & Dental Examination Findings</Label>
                  <Input
                    placeholder="e.g. 28 teeth erupted, third molars not erupted, height 162cm, epiphyseal fusion on X-ray"
                    value={treatmentDetails}
                    onChange={(e) => setTreatmentDetails(e.target.value)}
                    className="bg-white"
                  />
                </div>
              )}

              {/* Remarks / Special Notes */}
              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">Additional Remarks & Medical Advice</Label>
                <Input
                  placeholder="e.g. Recommended complete bed rest, light fluid diet, and follow-up in 5 days"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="bg-white"
                />
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs py-2.5 shadow-xs gap-1.5"
                >
                  <Award className="w-4 h-4" />
                  {isSubmitting ? 'Digitally Signing & Issuing...' : 'Generate, Sign & Issue Certificate'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Dedicated Clinical Print Studio for Certificate */}
      {issuedCert && (
        <ClinicalPrintStudio
          isOpen={isStudioOpen}
          onClose={() => setIsStudioOpen(false)}
          documentTitle={`Medical Certificate (${issuedCert.type})`}
          documentRefNumber={issuedCert.certificateNo}
          documentCategory="Official Statutory Certificate"
          isAuthenticSeal={Boolean(issuedCert.digitalSealHash)}
        >
          <div className="p-8 sm:p-12 space-y-6 text-slate-800 font-serif leading-normal">
            <div className="text-center border-b-2 border-amber-600 pb-4">
              <h1 className="text-2xl font-bold font-sans text-slate-900 tracking-tight uppercase">
                {settings?.clinicName || 'MEDSCRIPT OUTPATIENT & SURGICAL CLINIC'}
              </h1>
              <p className="text-xs text-slate-600 font-sans mt-1">
                {settings?.address || 'Healthcare Facilities & Clinical Diagnostic Center'} &nbsp;|&nbsp; Contact:{' '}
                {settings?.contact || 'Contact not configured'}
              </p>
              <div className="mt-1 flex items-center justify-center gap-3 text-xs font-semibold text-slate-700 font-sans">
                <span>{issuedCert.doctorName}</span>
                <span>•</span>
                <span>Registration No: {issuedCert.doctorRegNo || 'MCI/SMC-REGISTERED'}</span>
              </div>
            </div>

            <div className="text-center my-4 space-y-1">
              <h2 className="text-lg font-bold uppercase tracking-wider text-slate-900 border-b-2 border-dashed border-amber-700 inline-block pb-1">
                {issuedCert.type} CERTIFICATE
              </h2>
              <div className="text-xs font-sans text-slate-500 flex items-center justify-center gap-4 mt-2">
                <span>Ref No: <strong className="font-mono text-slate-800">{issuedCert.certificateNo}</strong></span>
                <span>|</span>
                <span>Date: <strong className="text-slate-800">{new Date(issuedCert.issuedAt || fallbackRenderTs).toLocaleDateString('en-IN')}</strong></span>
              </div>
            </div>

            <div className="text-sm leading-relaxed space-y-4">
              <p>
                This is to certify that{' '}
                <strong className="underline underline-offset-4 decoration-amber-600">{patient.name}</strong>,
                aged <strong>{patient.age} years</strong>, {patient.gender}, has been clinically examined.
              </p>
              {issuedCert.diagnosis && (
                <p><strong>Clinical Diagnosis:</strong> {issuedCert.diagnosis}</p>
              )}
              {issuedCert.remarks && (
                <p><strong>Physician Remarks:</strong> {issuedCert.remarks}</p>
              )}
            </div>

            <div className="pt-8 flex justify-between items-end border-t-2 border-slate-300 font-sans mt-8">
              <div>
                <div className="text-xs text-slate-500">Signature / Left Thumb Impression of Patient</div>
                <div className="mt-12 border-t border-slate-400 w-44" />
              </div>
              <div className="text-right space-y-0.5">
                <div className="text-sm font-bold text-slate-900">{issuedCert.doctorName}</div>
                <div className="text-xs text-slate-600 font-medium">Reg. No: {issuedCert.doctorRegNo}</div>
                <div className="text-xs text-slate-400">Authorised Medical Officer &amp; Stamp</div>
              </div>
            </div>

            {issuedCert.digitalSealHash && (
              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] font-mono text-slate-500 font-sans">
                <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Cryptographic Seal: {issuedCert.digitalSealHash.slice(0, 32)}...
                </span>
                <span>MedScript Tamper-Evident Ledger</span>
              </div>
            )}
          </div>
        </ClinicalPrintStudio>
      )}
    </div>
  );
}
