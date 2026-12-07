'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Award,
  Search,
  Printer,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  User,
  ArrowRight,
  ExternalLink,
  Plus,
  Loader2,
  Filter,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getAllCertificatesAction } from '@/app/actions/certificate-actions';
import { MedicalCertificate } from '@/types';

type CertWithPatient = MedicalCertificate & {
  patientName?: string;
  patientAge?: number;
  patientGender?: string;
};

export default function CertificateRegistryPage() {
  const [certificates, setCertificates] = useState<CertWithPatient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [fallbackRenderTs] = useState(() => Date.now());

  useEffect(() => {
    let active = true;

    async function load() {
      setIsLoading(true);
      try {
        const res = await getAllCertificatesAction(searchQuery);
        if (active) {
          setCertificates(res.certificates);
        }
      } catch (err) {
        console.error('Failed to load certificates:', err);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    const timer = setTimeout(() => {
      load();
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const filteredCertificates = certificates.filter((c) => {
    if (selectedType === 'ALL') return true;
    return c.type === selectedType;
  });

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50/70 via-background to-teal-50/40 print:bg-white pb-16">
      {/* Page Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="container mx-auto px-4 py-6 max-w-6xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center text-amber-700 shadow-2xs border border-amber-200">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Medical Certificates Registry &amp; Ledger
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Authoritative record of statutory, medical leave, fitness, and referral certificates with HMAC-SHA256 digital seals.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/patients">
              <Button size="sm" variant="outline" className="text-xs gap-1.5 border-slate-300">
                <User className="w-4 h-4 text-slate-500" /> Patient Profiles
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6 max-w-6xl space-y-5">
        {/* Search & Filter Bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Cert No, Patient, Diagnosis..."
              className="pl-9 h-9 text-xs bg-slate-50 focus:bg-white"
            />
          </div>

          {/* Type Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0 text-xs">
            {['ALL', 'LEAVE', 'FITNESS', 'REFERRAL', 'DISABILITY', 'INJURY_REPORT'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedType(t)}
                className={`px-3 py-1 rounded-full font-semibold whitespace-nowrap transition-colors ${
                  selectedType === t
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Certificates Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          {isLoading ? (
            <div className="py-16 text-center text-slate-500 flex flex-col items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-amber-600 mb-2" />
              <p className="text-xs font-semibold">Loading official certificate records...</p>
            </div>
          ) : filteredCertificates.length === 0 ? (
            <div className="py-16 text-center text-slate-500 space-y-2">
              <Award className="w-10 h-10 mx-auto text-slate-300" />
              <p className="font-semibold text-sm text-slate-700">No medical certificates found</p>
              <p className="text-xs text-slate-400">
                {searchQuery ? `No records match "${searchQuery}".` : 'Certificates issued from patient profiles will appear here.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50/80 text-slate-700 font-semibold border-b border-slate-200">
                    <th className="py-3 px-4 w-44">Certificate No</th>
                    <th className="py-3 px-4 min-w-[180px]">Patient Name</th>
                    <th className="py-3 px-4 w-28 text-center">Type</th>
                    <th className="py-3 px-4 min-w-[200px]">Diagnosis / Reason</th>
                    <th className="py-3 px-4 w-32">Issued Date</th>
                    <th className="py-3 px-4 w-36">Doctor</th>
                    <th className="py-3 px-4 w-28 text-center">Digital Seal</th>
                    <th className="py-3 px-4 w-36 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCertificates.map((cert) => (
                    <tr key={cert.id} className="hover:bg-amber-50/40 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        <Link
                          href={`/certificate/${cert.certificateNo}`}
                          className="text-amber-800 hover:text-amber-950 hover:underline"
                        >
                          {cert.certificateNo}
                        </Link>
                      </td>
                      <td className="py-3 px-4">
                        {cert.patientId ? (
                          <Link href={`/patient/${cert.patientId}`} className="font-semibold text-slate-900 hover:text-blue-600 hover:underline">
                            {cert.patientName || `Patient #${cert.patientId}`}
                          </Link>
                        ) : (
                          <span className="font-semibold text-slate-900">{cert.patientName || 'N/A'}</span>
                        )}
                        {cert.patientAge && (
                          <span className="text-[11px] text-slate-500 block">
                            {cert.patientAge}y / {cert.patientGender || ''}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-amber-100 text-amber-900 border border-amber-300">
                          {cert.type}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 max-w-[220px] truncate font-medium">
                        {cert.diagnosis || cert.treatmentDetails || cert.purpose || 'Clinical consultation'}
                        {cert.restDays && (
                          <span className="text-[10px] text-amber-800 font-bold block">
                            Rest: {cert.restDays} days
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {new Date(cert.issuedAt || fallbackRenderTs).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{cert.doctorName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{cert.doctorRegNo}</div>
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        {cert.digitalSealHash ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                            <ShieldCheck className="w-3 h-3 text-emerald-600" /> Sealed
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">None</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link href={`/certificate/${cert.certificateNo}`}>
                            <Button size="sm" variant="outline" className="h-7 text-xs gap-1 border-amber-300 text-amber-900 hover:bg-amber-50">
                              <ExternalLink className="w-3 h-3" /> Open
                            </Button>
                          </Link>
                          <Link href={`/print?type=certificate&no=${cert.certificateNo}&autoprint=1`}>
                            <Button size="sm" className="h-7 text-xs gap-1 bg-amber-600 hover:bg-amber-700 text-white">
                              <Printer className="w-3 h-3" /> Print
                            </Button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
