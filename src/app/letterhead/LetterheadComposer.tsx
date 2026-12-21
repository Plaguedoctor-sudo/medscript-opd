'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Printer,
  Eraser,
  Stethoscope,
  MapPin,
  Phone,
  BadgeCheck,
  User,
  CalendarDays,
  Droplets,
  ShieldCheck,
  AlertCircle,
  Activity,
  HeartPulse,
  Thermometer,
  Wind,
  Weight,
  Ruler,
  Gauge,
  PenLine,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { printElement, usePrintShortcut } from '@/lib/print-service';
import { logClinicalAuditAction } from '@/app/login/actions';

export interface LetterheadPatient {
  id: number;
  regNo: string | null;
  name: string;
  age: number;
  gender: string;
  phone: string;
  abhaId: string;
  abhaAddress: string;
  bloodGroup: string | null;
  allergies: string | null;
}

export interface LetterheadVitals {
  bp?: string | null;
  pulse?: string | null;
  temp?: string | null;
  spo2?: string | null;
  weight?: string | null;
  height?: string | null;
  bmi?: string | null;
  rbs?: string | null;
  respiratoryRate?: string | null;
}

export interface LetterheadSettings {
  doctorName: string;
  qualifications: string;
  regNumber: string;
  clinicName: string;
  address: string;
  contact: string;
  logoUrl: string | null;
}

interface LetterheadComposerProps {
  patient: LetterheadPatient;
  settings: LetterheadSettings;
  vitals: LetterheadVitals | null;
  vitalsSource: string | null;
  today: string;
}

function VitalChip({
  label,
  value,
  unit,
  icon,
  tone,
}: {
  label: string;
  value: string;
  unit?: string;
  icon: ReactNode;
  tone: 'rose' | 'amber' | 'cyan' | 'violet' | 'indigo' | 'teal' | 'orange' | 'emerald';
}) {
  const toneClasses: Record<string, string> = {
    rose: 'border-rose-200 text-rose-700',
    amber: 'border-amber-200 text-amber-700',
    cyan: 'border-cyan-200 text-cyan-700',
    violet: 'border-violet-200 text-violet-700',
    indigo: 'border-indigo-200 text-indigo-700',
    teal: 'border-teal-200 text-teal-700',
    orange: 'border-orange-200 text-orange-700',
    emerald: 'border-emerald-200 text-emerald-700',
  };

  return (
    <div className={`inline-flex items-center gap-1 rounded-md border bg-white px-1.5 py-0.5 ${toneClasses[tone]}`}>
      {icon}
      <span className="font-bold uppercase text-[8.5px] tracking-wide">{label}</span>
      <span className="font-bold text-slate-900">
        {value}
        {unit ? ` ${unit}` : ''}
      </span>
    </div>
  );
}

export default function LetterheadComposer({
  patient,
  settings,
  vitals,
  vitalsSource,
  today,
}: LetterheadComposerProps) {
  const [notes, setNotes] = useState('');
  const [showRuledLines, setShowRuledLines] = useState(true);

  const handlePrint = () => {
    logClinicalAuditAction(
      'LETTERHEAD_PRINTED',
      `Free-text letterhead printed for patient ${patient.name} (ID: ${patient.id})`
    ).catch(() => {});

    const fileLabel = (patient.regNo || `ID-${patient.id}`).replace(/[^\w-]+/g, '_');

    printElement('letterhead-print-area', {
      title: `Letterhead_${patient.name.replace(/\s+/g, '_')}_${fileLabel}`,
      pageSize: 'A4',
      margin: '12mm 14mm',
    });
  };

  usePrintShortcut(handlePrint);

  const hasAnyVitals = Boolean(
    vitals &&
      (vitals.bp ||
        vitals.pulse ||
        vitals.temp ||
        vitals.spo2 ||
        vitals.weight ||
        vitals.height ||
        vitals.bmi ||
        vitals.rbs ||
        vitals.respiratoryRate)
  );

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col print:bg-white print:min-h-0">
      {/* Screen Controls (hidden on print) */}
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md text-white px-4 sm:px-6 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-md print:hidden">
        <div className="flex items-center gap-3">
          <Link href={`/patient/${patient.id}`}>
            <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white text-xs gap-1.5">
              <ArrowLeft className="w-3.5 h-3.5" /> Patient Profile
            </Button>
          </Link>
          <div className="h-4 w-px bg-slate-700" />
          <div>
            <h1 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <PenLine className="w-3.5 h-3.5 text-sky-400" /> Printable Free-Text Letterhead
            </h1>
            <p className="text-[10px] text-slate-400 font-mono">
              {patient.name} · {patient.regNo || `ID #${patient.id}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showRuledLines}
              onChange={(e) => setShowRuledLines(e.target.checked)}
              className="accent-sky-500"
            />
            Ruled lines when blank
          </label>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setNotes('')}
            disabled={!notes}
            className="text-slate-300 hover:text-white text-xs gap-1.5 disabled:opacity-40"
          >
            <Eraser className="w-3.5 h-3.5" /> Clear
          </Button>
          <Button
            size="sm"
            onClick={handlePrint}
            className="bg-sky-600 hover:bg-sky-500 text-white text-xs gap-1.5 font-semibold px-4 shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" /> Print Letterhead
          </Button>
        </div>
      </header>

      {/* A4 Printable Letterhead */}
      <main className="flex-1 p-4 sm:p-8 flex justify-center items-start print:p-0 print:block">
        <div
          id="letterhead-print-area"
          data-printable-document="true"
          className="bg-white w-full max-w-[210mm] min-h-[297mm] shadow-xl border border-slate-200 px-6 py-8 sm:px-10 sm:py-12 print:shadow-none print:border-none print:max-w-none print:min-h-0 print:p-0 text-slate-900 flex flex-col"
        >
          {/* Clinic Letterhead */}
          <header className="border-b-[3px] border-[#0e7490] pb-4 mb-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-2.5 min-w-0">
                {settings.logoUrl ? (
                  <div className="w-14 h-14 rounded-full border-2 border-teal-200 bg-white p-1 flex items-center justify-center shrink-0 shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={settings.logoUrl}
                      alt="Clinic Logo"
                      className="max-h-full max-w-full object-contain rounded-full"
                    />
                  </div>
                ) : (
                  <span className="w-10 h-10 rounded-lg bg-[#0b3c5d] text-white flex items-center justify-center shadow-sm shrink-0">
                    <Stethoscope className="w-5 h-5" />
                  </span>
                )}
                <div className="min-w-0">
                  <h1 className="text-xl font-bold text-[#0b3c5d] tracking-tight leading-snug">
                    {settings.doctorName}
                  </h1>
                  {settings.qualifications && (
                    <p className="text-xs font-semibold text-teal-700 mt-0.5">{settings.qualifications}</p>
                  )}
                  {settings.regNumber && (
                    <p className="inline-flex items-center gap-1 text-[9.5px] text-emerald-800 font-semibold mt-1 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                      <BadgeCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                      <span className="font-mono">Reg. No: {settings.regNumber}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex-1 min-w-0 text-right">
                <h2 className="text-lg font-bold text-[#0e7490] uppercase tracking-tight leading-snug">
                  {settings.clinicName}
                </h2>
                {settings.address && (
                  <p className="text-[10px] text-slate-600 mt-0.5 whitespace-pre-line leading-relaxed">
                    <MapPin className="w-2.5 h-2.5 inline-block mr-0.5 text-teal-600" />
                    {settings.address}
                  </p>
                )}
                {settings.contact && (
                  <p className="text-[10.5px] text-[#0b3c5d] mt-0.5 font-semibold inline-flex items-center gap-1">
                    <Phone className="w-2.5 h-2.5 text-teal-600" /> {settings.contact}
                  </p>
                )}
              </div>
            </div>
          </header>

          {/* Patient Biodata */}
          <section className="relative overflow-hidden rounded-md border border-sky-200 bg-gradient-to-r from-sky-50 via-white to-teal-50 p-3.5 mb-4 avoid-break">
            <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#0b3c5d] to-[#10b981]" />
            <div className="pl-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2">
                <div>
                  <span className="text-[9px] text-sky-700 uppercase font-bold tracking-wider flex items-center gap-1">
                    <User className="w-2.5 h-2.5 text-sky-600" /> Patient Name
                  </span>
                  <span className="text-sm font-bold text-slate-950 block">{patient.name}</span>
                </div>
                <div>
                  <span className="text-[9px] text-sky-700 uppercase font-bold tracking-wider flex items-center gap-1">
                    <CalendarDays className="w-2.5 h-2.5 text-sky-600" /> Age / Sex
                  </span>
                  <span className="font-semibold text-slate-800">
                    {patient.age} Yrs / {patient.gender}
                  </span>
                </div>
                <div>
                  <span className="text-[9px] text-sky-700 uppercase font-bold tracking-wider flex items-center gap-1">
                    <BadgeCheck className="w-2.5 h-2.5 text-sky-600" /> UHID / Reg. No.
                  </span>
                  <span className="font-mono font-bold text-[#0b3c5d] bg-white/70 border border-sky-200 rounded px-1.5 py-0.2 inline-block">
                    {patient.regNo || `ID #${patient.id}`}
                  </span>
                </div>
                <div className="text-left sm:text-right">
                  <span className="text-[9px] text-sky-700 uppercase font-bold tracking-wider block">Date</span>
                  <span className="font-semibold text-slate-900">{today}</span>
                </div>
              </div>

              {(patient.phone || patient.abhaId || patient.bloodGroup || patient.abhaAddress) && (
                <div className="mt-2 pt-2 border-t border-sky-200/80 flex flex-wrap gap-x-5 gap-y-1 text-[10.5px] text-slate-600">
                  {patient.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-2.5 h-2.5 text-teal-600" />
                      <strong className="text-slate-700">Contact:</strong> {patient.phone}
                    </span>
                  )}
                  {patient.bloodGroup && (
                    <span className="inline-flex items-center gap-1">
                      <Droplets className="w-2.5 h-2.5 text-rose-600" />
                      <strong className="text-slate-700">Blood Group:</strong>{' '}
                      <span className="font-bold text-rose-700">{patient.bloodGroup}</span>
                    </span>
                  )}
                  {patient.abhaId && (
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="w-2.5 h-2.5 text-emerald-600" />
                      <strong className="text-slate-700">ABHA ID:</strong>{' '}
                      <span className="font-mono text-slate-800">{patient.abhaId}</span>
                    </span>
                  )}
                  {patient.abhaAddress && (
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="w-2.5 h-2.5 text-indigo-600" />
                      <strong className="text-slate-700">ABHA Address:</strong>{' '}
                      <span className="font-mono text-slate-800">{patient.abhaAddress}</span>
                    </span>
                  )}
                </div>
              )}

              {patient.allergies && (
                <div className="mt-2 px-2.5 py-1 bg-rose-50 border border-rose-200 rounded-xs text-[10.5px] font-bold text-rose-900 flex items-center gap-1.5">
                  <AlertCircle className="w-3 h-3 text-rose-600 shrink-0" />
                  KNOWN ALLERGIES: {patient.allergies}
                </div>
              )}
            </div>
          </section>

          {/* Vitals */}
          <section className="rounded-md border border-teal-200 bg-gradient-to-r from-teal-50/80 via-white to-sky-50/80 px-3.5 py-2 mb-4 text-[11px] flex flex-wrap items-center gap-1.5 tabular-nums avoid-break">
            <span className="text-[9px] font-bold uppercase tracking-wider text-teal-800 mr-1">
              Vitals
            </span>
            {hasAnyVitals && vitals ? (
              <>
                {vitals.bp && (
                  <VitalChip
                    label="BP"
                    value={vitals.bp}
                    unit="mmHg"
                    icon={<Activity className="w-3 h-3 text-rose-600" />}
                    tone="rose"
                  />
                )}
                {vitals.pulse && (
                  <VitalChip
                    label="Pulse"
                    value={vitals.pulse}
                    unit="bpm"
                    icon={<HeartPulse className="w-3 h-3 text-rose-600" />}
                    tone="rose"
                  />
                )}
                {vitals.temp && (
                  <VitalChip
                    label="Temp"
                    value={vitals.temp}
                    unit={vitals.temp.includes('°') ? undefined : '°C'}
                    icon={<Thermometer className="w-3 h-3 text-amber-600" />}
                    tone="amber"
                  />
                )}
                {vitals.spo2 && (
                  <VitalChip
                    label="SpO₂"
                    value={vitals.spo2}
                    unit="%"
                    icon={<Wind className="w-3 h-3 text-cyan-600" />}
                    tone="cyan"
                  />
                )}
                {vitals.weight && (
                  <VitalChip
                    label="Wt"
                    value={vitals.weight}
                    unit="kg"
                    icon={<Weight className="w-3 h-3 text-violet-600" />}
                    tone="violet"
                  />
                )}
                {vitals.height && (
                  <VitalChip
                    label="Ht"
                    value={vitals.height}
                    unit="cm"
                    icon={<Ruler className="w-3 h-3 text-indigo-600" />}
                    tone="indigo"
                  />
                )}
                {vitals.bmi && (
                  <VitalChip
                    label="BMI"
                    value={vitals.bmi}
                    icon={<Gauge className="w-3 h-3 text-teal-600" />}
                    tone="teal"
                  />
                )}
                {vitals.rbs && (
                  <VitalChip
                    label="RBS"
                    value={vitals.rbs}
                    unit="mg/dL"
                    icon={<Droplets className="w-3 h-3 text-orange-600" />}
                    tone="orange"
                  />
                )}
                {vitals.respiratoryRate && (
                  <VitalChip
                    label="RR"
                    value={vitals.respiratoryRate}
                    unit="/min"
                    icon={<Wind className="w-3 h-3 text-emerald-600" />}
                    tone="emerald"
                  />
                )}
                {vitalsSource && (
                  <span className="ml-auto text-[9px] text-slate-500 font-medium">{vitalsSource}</span>
                )}
              </>
            ) : (
              <span className="text-[10.5px] text-slate-500 italic">
                No vitals recorded in recent consultations — record by hand below.
              </span>
            )}
          </section>

          {/* Free-text typing area */}
          <section className="flex-1 flex flex-col min-h-[260px] mb-4">
            <div className="flex items-center justify-between border-b-2 border-slate-800 pb-1 mb-2">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
                <PenLine className="w-3.5 h-3.5 text-[#0e7490]" /> Clinical Notes / Free Text
              </h3>
              <span className="text-[9px] text-slate-400 uppercase tracking-wide print:hidden">
                Type anything — it prints below the biodata
              </span>
            </div>

            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={14}
              spellCheck
              aria-label="Letterhead free-text notes"
              placeholder="Type any notes, advice, referral text, instructions, or observations here. Whatever you write will be printed on the letterhead below the patient biodata and vitals."
              style={{
                backgroundImage:
                  'repeating-linear-gradient(to bottom, transparent 0px, transparent 27px, #cbd5e1 27px, #cbd5e1 28px)',
                lineHeight: '28px',
                backgroundAttachment: 'local',
              }}
              className="w-full flex-1 min-h-[280px] resize-y bg-transparent px-1 py-0 text-[15px] leading-7 text-slate-900 font-serif outline-none placeholder:text-slate-400 placeholder:text-[13px] placeholder:font-sans focus:ring-0 print:hidden"
            />

            <div className="hidden print:block">
              {notes.trim() ? (
                <p className="whitespace-pre-wrap text-[14px] leading-7 font-serif text-slate-900 min-h-[260px]">
                  {notes}
                </p>
              ) : showRuledLines ? (
                <div aria-hidden="true">
                  {Array.from({ length: 10 }).map((_, index) => (
                    <div key={index} className="h-7 border-b border-slate-300" />
                  ))}
                </div>
              ) : null}
            </div>
          </section>

          {/* Signature & Footer */}
          <footer className="pt-6 mt-auto border-t border-slate-300">
            <div className="flex justify-between items-end gap-8">
              <div>
                <div className="text-[10px] text-slate-500">Patient Signature / Left Thumb Impression</div>
                <div className="mt-10 w-44 border-t border-slate-400" />
              </div>
              <div className="text-right space-y-0.5">
                <div className="mt-8 w-52 border-t border-slate-400 ml-auto" />
                <div className="text-sm font-bold text-slate-900 pt-1">{settings.doctorName}</div>
                {settings.regNumber && (
                  <div className="text-[10.5px] text-slate-600 font-medium">
                    Reg. No: {settings.regNumber}
                  </div>
                )}
                <div className="text-[10px] text-slate-400">Signature &amp; Clinic Seal</div>
              </div>
            </div>

            <div className="mt-5 pt-2 border-t border-dashed border-slate-300 flex items-center justify-between text-[9px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                Generated from MedScript OPD · {settings.clinicName}
              </span>
              <span className="font-mono">{today}</span>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
}
