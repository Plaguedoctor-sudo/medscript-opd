'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Printer,
  ArrowLeft,
  ShieldCheck,
  Award,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  Calendar,
  User,
  Building2,
  ExternalLink,
  Loader2,
  FileCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { printElement, usePrintShortcut } from '@/lib/print-service';
import { ClinicalPrintStudio } from '@/components/print/ClinicalPrintStudio';
import { MedicalCertificate, SafeClinicSettings, Patient } from '@/types';
import {
  getCertificateByAnyIdAction,
  verifyCertificateDigitalSealAction,
} from '@/app/actions/certificate-actions';

interface CertificatePageProps {
  params: Promise<{ id: string }>;
}

export default function CertificateViewPage({ params }: CertificatePageProps) {
  const { id } = use(params);
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [certificate, setCertificate] = useState<MedicalCertificate | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [settings, setSettings] = useState<SafeClinicSettings | null>(null);
  const [isStudioOpen, setIsStudioOpen] = useState(false);
  const [sealStatus, setSealStatus] = useState<{ checked: boolean; isValid: boolean }>({
    checked: false,
    isValid: false,
  });
  const [isVerifying, setIsVerifying] = useState(false);
  const [fallbackRenderTs] = useState(() => Date.now());

  useEffect(() => {
    let active = true;

    async function loadCert() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await getCertificateByAnyIdAction(id);
        if (!active) return;
        if (res.success && res.certificate) {
          setCertificate(res.certificate);
          setPatient(res.patient || null);
          setSettings(res.settings || null);
        } else {
          setError(res.error || 'Medical certificate record not found.');
        }
      } catch (err: unknown) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to retrieve certificate.');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadCert();
    return () => {
      active = false;
    };
  }, [id]);

  const handlePrint = () => {
    if (!certificate) return;
    printElement('certificate-document-view', {
      title: `Medical_Certificate_${certificate.certificateNo}`,
      pageSize: 'A4',
    });
  };

  usePrintShortcut(handlePrint, Boolean(certificate));

  const handleVerifySeal = async () => {
    if (!certificate) return;
    setIsVerifying(true);
    try {
      const res = await verifyCertificateDigitalSealAction(certificate.certificateNo);
      setSealStatus({
        checked: true,
        isValid: Boolean(res.isValid),
      });
    } catch {
      setSealStatus({ checked: true, isValid: false });
    } finally {
      setIsVerifying(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6 text-slate-700">
        <Loader2 className="w-8 h-8 animate-spin text-amber-600 mb-3" />
        <h2 className="text-base font-bold text-slate-900">Loading Medical Certificate...</h2>
        <p className="text-xs text-slate-500 mt-1">Retrieving authoritative records and cryptographic seal</p>
      </div>
    );
  }

  if (error || !certificate) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full text-center shadow-lg space-y-4">
          <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto border border-rose-200">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Certificate Not Found</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            {error || `No medical certificate exists with reference "${id}".`}
          </p>
          <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
            <Button variant="outline" size="sm" onClick={() => router.back()} className="text-xs">
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Go Back
            </Button>
            <Link href="/certificate">
              <Button size="sm" className="text-xs w-full sm:w-auto bg-amber-600 hover:bg-amber-700 text-white">
                View All Certificates
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const certDate = new Date(certificate.issuedAt || fallbackRenderTs).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="min-h-screen bg-slate-100 pb-16">
      {/* Top Action & Navigation Bar (Hidden during printing) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs print:hidden">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4 max-w-5xl">
          <div className="flex items-center gap-3">
            {patient ? (
              <Link href={`/patient/${patient.id}`}>
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600 hover:text-slate-900">
                  <ArrowLeft className="w-4 h-4" /> {patient.name}
                </Button>
              </Link>
            ) : (
              <Link href="/certificate">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600 hover:text-slate-900">
                  <ArrowLeft className="w-4 h-4" /> All Certificates
                </Button>
              </Link>
            )}
            <div className="hidden sm:block h-4 w-px bg-slate-300" />
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-slate-900">{certificate.certificateNo}</span>
              <span className="text-[10px] font-bold uppercase bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full">
                {certificate.type}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleVerifySeal}
              disabled={isVerifying}
              className="text-xs gap-1.5 border-slate-300 text-slate-700"
            >
              {isVerifying ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : sealStatus.checked ? (
                sealStatus.isValid ? (
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Seal Valid
                  </span>
                ) : (
                  <span className="text-rose-600 font-semibold flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Tampered
                  </span>
                )
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Verify Seal
                </>
              )}
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsStudioOpen(true)}
              className="text-xs gap-1.5 border-amber-300 text-amber-900 hover:bg-amber-50"
            >
              <Sliders className="w-3.5 h-3.5 text-amber-600" /> Print Studio
            </Button>

            <Button
              size="sm"
              onClick={handlePrint}
              className="bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs gap-1.5 shadow-xs"
            >
              <Printer className="w-4 h-4" /> Print (A4)
            </Button>
          </div>
        </div>
      </header>

      {/* Main Certificate Canvas */}
      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <div
          id="certificate-document-view"
          data-printable-document="true"
          className="bg-white rounded-2xl shadow-xl border-2 border-slate-300 p-8 sm:p-14 space-y-6 text-slate-800 font-serif relative"
        >
          {/* Clinic Official Letterhead */}
          <div className="text-center border-b-2 border-amber-600 pb-5 space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold font-sans text-slate-900 tracking-tight uppercase">
              {settings?.clinicName || 'MEDSCRIPT OUTPATIENT & SURGICAL CLINIC'}
            </h1>
            <p className="text-xs text-slate-600 font-sans">
              {settings?.address || 'Healthcare Facilities & Clinical Diagnostic Center'} &nbsp;|&nbsp; Tel / Contact:{' '}
              {settings?.contact || 'Contact not configured'}
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-3 text-xs font-semibold text-slate-700 font-sans">
              <span>{certificate.doctorName}</span>
              <span>•</span>
              <span>Registration No: {certificate.doctorRegNo || 'MCI/SMC-REGISTERED'}</span>
            </div>
          </div>

          {/* Certificate Title & Metadata Bar */}
          <div className="text-center my-6 space-y-2">
            <h2 className="text-xl sm:text-2xl font-bold uppercase tracking-wider text-slate-900 border-b-2 border-dashed border-amber-700 inline-block pb-1.5">
              {certificate.type} CERTIFICATE
            </h2>
            <div className="text-xs font-sans text-slate-500 flex flex-wrap items-center justify-center gap-4 pt-1">
              <span>
                Certificate Ref No: <strong className="font-mono text-slate-900">{certificate.certificateNo}</strong>
              </span>
              <span>|</span>
              <span>
                Issued Date: <strong className="text-slate-900">{certDate}</strong>
              </span>
            </div>
          </div>

          {/* Certificate Legal Body */}
          <div className="text-base leading-relaxed space-y-5 text-slate-800 pt-2">
            <p>
              This is to formally certify that{' '}
              <strong className="underline underline-offset-4 decoration-amber-600 font-bold text-slate-900">
                {patient?.name || `Patient #${certificate.patientId}`}
              </strong>
              , aged{' '}
              <strong>{patient?.age || 'Adult'} years</strong>
              {patient?.gender ? `, ${patient.gender},` : ''}
              {patient?.regNo ? ` (Reg No: ${patient.regNo}),` : ''} has been under my personal professional medical care and clinical examination.
            </p>

            {/* Type-Specific Content */}
            {certificate.type === 'LEAVE' && (
              <div className="space-y-4">
                <p>
                  The patient is diagnosed with{' '}
                  <strong className="text-slate-900">{certificate.diagnosis || 'Clinical Illness'}</strong> and is currently incapacitated and medically advised to rest for recovery.
                </p>
                <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl font-sans text-sm text-amber-950 space-y-1.5">
                  <div className="font-semibold text-xs uppercase tracking-wider text-amber-900">
                    Prescribed Rest &amp; Leave Period:
                  </div>
                  <div className="text-base font-bold text-amber-950">
                    {certificate.restDays || 1} Days Leave{' '}
                    {certificate.startDate && (
                      <span className="font-normal text-sm">
                        from <strong>{certificate.startDate}</strong>
                        {certificate.endDate ? ` to ${certificate.endDate}` : ''}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-amber-800 pt-1">
                    Patient is advised to report back for physical fitness re-assessment on {certificate.endDate || 'completion of leave'}.
                  </p>
                </div>
              </div>
            )}

            {certificate.type === 'FITNESS' && (
              <div className="space-y-4">
                <p>
                  Upon thorough physical and clinical examination, the patient has completely recovered from{' '}
                  <strong className="text-slate-900">{certificate.diagnosis || 'reported ailment'}</strong> and is declared{' '}
                  <strong className="text-emerald-800 uppercase underline decoration-emerald-500">
                    {certificate.fitnessStatus || 'FIT'}
                  </strong>{' '}
                  to resume normal duties and professional responsibilities
                  {certificate.purpose ? ` for ${certificate.purpose}` : ''}.
                </p>
              </div>
            )}

            {certificate.type === 'REFERRAL' && (
              <div className="space-y-4">
                <p>
                  In view of clinical findings and diagnosis of{' '}
                  <strong className="text-slate-900">{certificate.diagnosis || 'Primary Condition'}</strong>, the patient is hereby referred to:
                </p>
                <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl font-sans text-sm text-blue-950 space-y-1">
                  <div>
                    Target Institution:{' '}
                    <strong className="text-blue-950">{certificate.referralHospital || 'Tertiary Center / Government Hospital'}</strong>
                  </div>
                  <div>
                    Department / Specialist:{' '}
                    <strong className="text-blue-950">{certificate.referralSpecialist || 'Specialized Consultant'}</strong>
                  </div>
                </div>
              </div>
            )}

            {certificate.type === 'DISABILITY' && (
              <div className="space-y-4">
                <p>
                  Clinical assessment reveals permanent physical / locomotor impairment of{' '}
                  <strong className="text-slate-900">{certificate.disabilityPercentage || 0}%</strong> due to{' '}
                  <strong>{certificate.diagnosis || 'Chronic Physical Condition'}</strong>.
                </p>
              </div>
            )}

            {certificate.type === 'INJURY_REPORT' && (
              <div className="space-y-4">
                <p>
                  <strong>Medico-Legal Injury Details:</strong>{' '}
                  {certificate.treatmentDetails || certificate.diagnosis || 'Superficial incised wound'}
                </p>
                {certificate.identificationMarks && (
                  <p>
                    <strong>Identification Marks:</strong> {certificate.identificationMarks}
                  </p>
                )}
              </div>
            )}

            {/* General Remarks / Advice */}
            {certificate.remarks && (
              <p className="pt-2 text-sm">
                <strong>Physician Remarks &amp; Clinical Notes:</strong> {certificate.remarks}
              </p>
            )}
          </div>

          {/* Signature & Authentication Block */}
          <div className="pt-10 flex justify-between items-end border-t-2 border-slate-300 font-sans mt-10">
            <div>
              <div className="text-xs text-slate-500">Signature / Left Thumb Impression of Patient</div>
              <div className="mt-14 border-t border-slate-400 w-48" />
            </div>

            <div className="text-right space-y-1">
              <div className="text-base font-bold text-slate-900">{certificate.doctorName}</div>
              <div className="text-xs text-slate-600 font-medium">Reg. No: {certificate.doctorRegNo}</div>
              <div className="text-xs text-slate-500">Authorised Medical Officer</div>
              <div className="mt-3 inline-block border-2 border-dashed border-slate-300 rounded-lg px-4 py-2 text-[10px] text-slate-400 uppercase tracking-wider">
                Official Clinic Stamp Box
              </div>
            </div>
          </div>

          {/* Cryptographic Digital Seal Footer */}
          {certificate.digitalSealHash && (
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between text-[10px] font-mono text-slate-500 font-sans gap-2">
              <span className="flex items-center gap-1 text-emerald-800 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                HMAC-SHA256 Digital Seal: {certificate.digitalSealHash.slice(0, 32)}...
              </span>
              <span>MedScript India • NMC/MCI Compliant Ledger</span>
            </div>
          )}
        </div>
      </main>

      {/* Clinical Print Studio Modal */}
      {certificate && (
        <ClinicalPrintStudio
          isOpen={isStudioOpen}
          onClose={() => setIsStudioOpen(false)}
          documentTitle={`Medical Certificate (${certificate.type})`}
          documentRefNumber={certificate.certificateNo}
          documentCategory="Official Statutory Certificate"
          isAuthenticSeal={Boolean(certificate.digitalSealHash)}
        >
          <div className="p-8 sm:p-12 space-y-6 text-slate-800 font-serif leading-normal">
            <div className="text-center border-b-2 border-amber-600 pb-4">
              <h1 className="text-2xl font-bold font-sans text-slate-900 tracking-tight uppercase">
                {settings?.clinicName || 'MEDSCRIPT OUTPATIENT & SURGICAL CLINIC'}
              </h1>
              <p className="text-xs text-slate-600 font-sans mt-1">
                {settings?.address || 'Healthcare Facilities & Clinical Diagnostic Center'} &nbsp;|&nbsp; Tel / Contact:{' '}
                {settings?.contact || 'Contact not configured'}
              </p>
              <div className="mt-1 flex items-center justify-center gap-3 text-xs font-semibold text-slate-700 font-sans">
                <span>{certificate.doctorName}</span>
                <span>•</span>
                <span>Registration No: {certificate.doctorRegNo || 'MCI/SMC-REGISTERED'}</span>
              </div>
            </div>

            <div className="text-center my-4 space-y-1">
              <h2 className="text-lg font-bold uppercase tracking-wider text-slate-900 border-b-2 border-dashed border-amber-700 inline-block pb-1">
                {certificate.type} CERTIFICATE
              </h2>
              <div className="text-xs font-sans text-slate-500 flex items-center justify-center gap-4 mt-2">
                <span>Ref No: <strong className="font-mono text-slate-800">{certificate.certificateNo}</strong></span>
                <span>|</span>
                <span>Date: <strong className="text-slate-800">{certDate}</strong></span>
              </div>
            </div>

            <div className="text-sm leading-relaxed space-y-4">
              <p>
                This is to certify that{' '}
                <strong className="underline underline-offset-4 decoration-amber-600">{patient?.name || `Patient #${certificate.patientId}`}</strong>,
                aged <strong>{patient?.age || 'Adult'} years</strong>, {patient?.gender || ''}, has been clinically examined.
              </p>
              {certificate.diagnosis && (
                <p><strong>Clinical Diagnosis:</strong> {certificate.diagnosis}</p>
              )}
              {certificate.remarks && (
                <p><strong>Physician Remarks:</strong> {certificate.remarks}</p>
              )}
            </div>

            <div className="pt-8 flex justify-between items-end border-t-2 border-slate-300 font-sans mt-8">
              <div>
                <div className="text-xs text-slate-500">Signature / Left Thumb Impression of Patient</div>
                <div className="mt-12 border-t border-slate-400 w-44" />
              </div>
              <div className="text-right space-y-0.5">
                <div className="text-sm font-bold text-slate-900">{certificate.doctorName}</div>
                <div className="text-xs text-slate-600 font-medium">Reg. No: {certificate.doctorRegNo}</div>
                <div className="text-xs text-slate-400">Authorised Medical Officer &amp; Stamp</div>
              </div>
            </div>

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
        </ClinicalPrintStudio>
      )}
    </div>
  );
}
