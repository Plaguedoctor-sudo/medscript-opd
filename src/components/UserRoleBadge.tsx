'use client';

import React from 'react';
import { UserRole } from '@/lib/auth';
import {
  Stethoscope,
  ClipboardList,
  ShieldCheck,
  HeartPulse,
  FlaskConical,
  ShieldAlert,
  Pill,
  Wrench,
} from 'lucide-react';

interface UserRoleBadgeProps {
  role: UserRole;
  securityEnabled?: boolean;
  userName?: string;
  subRole?: string;
}

export function UserRoleBadge({ role, securityEnabled = true, userName, subRole }: UserRoleBadgeProps) {
  if (!securityEnabled) {
    return (
      <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
        {userName ? `${userName} (Admin)` : 'Offline Sovereign EMR'}
      </span>
    );
  }

  if (role === 'admin_doctor') {
    return (
      <span
        title={`Active Role: Admin Doctor - Full System Authorities${subRole ? ` (${subRole})` : ''}`}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-gradient-to-r from-purple-50 to-indigo-50 text-purple-800 border border-purple-300 shadow-2xs"
      >
        <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" />
        <div className="w-4 h-4 rounded-full bg-purple-600 text-white flex items-center justify-center text-[10px]">
          <ShieldAlert className="w-2.5 h-2.5" />
        </div>
        <span>{userName || 'Admin Doctor'}</span>
        <span className="hidden xl:inline text-[10px] text-purple-600 font-semibold bg-purple-100/80 px-1.5 py-0.2 rounded-md">
          Chief Medical Officer
        </span>
      </span>
    );
  }

  if (role === 'doctor') {
    return (
      <span
        title={`Active Role: Doctor - Clinical OPD & IPD Authority${subRole ? ` (${subRole})` : ''}`}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-800 border border-blue-300 shadow-2xs"
      >
        <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
        <div className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">
          <Stethoscope className="w-2.5 h-2.5" />
        </div>
        <span>{userName || 'Doctor'}</span>
        <span className="hidden xl:inline text-[10px] text-blue-600 font-semibold bg-blue-100/80 px-1.5 py-0.2 rounded-md">
          Clinical
        </span>
      </span>
    );
  }

  if (role === 'nurse') {
    return (
      <span
        title={`Active Role: Nurse - Inpatient Care & Vitals${subRole ? ` (${subRole})` : ''}`}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-gradient-to-r from-rose-50 to-pink-50 text-rose-800 border border-rose-300 shadow-2xs"
      >
        <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
        <div className="w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px]">
          <HeartPulse className="w-2.5 h-2.5" />
        </div>
        <span>{userName || 'Nurse'}</span>
        <span className="hidden xl:inline text-[10px] text-rose-600 font-semibold bg-rose-100/80 px-1.5 py-0.2 rounded-md">
          Inpatient Care
        </span>
      </span>
    );
  }

  if (role === 'lab_technician') {
    return (
      <span
        title={`Active Role: Lab Technician - Pathology & Diagnostics${subRole ? ` (${subRole})` : ''}`}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-gradient-to-r from-cyan-50 to-teal-50 text-cyan-900 border border-cyan-300 shadow-2xs"
      >
        <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
        <div className="w-4 h-4 rounded-full bg-cyan-600 text-white flex items-center justify-center text-[10px]">
          <FlaskConical className="w-2.5 h-2.5" />
        </div>
        <span>{userName || 'Lab Technician'}</span>
        <span className="hidden xl:inline text-[10px] text-cyan-700 font-semibold bg-cyan-100/80 px-1.5 py-0.2 rounded-md">
          Pathology
        </span>
      </span>
    );
  }

  if (role === 'pharmacist') {
    return (
      <span
        title={`Active Role: Pharmacist - Drug Dispensing & Stock Verification${subRole ? ` (${subRole})` : ''}`}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-900 border border-emerald-300 shadow-2xs"
      >
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <div className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]">
          <Pill className="w-2.5 h-2.5" />
        </div>
        <span>{userName || 'Pharmacist'}</span>
        <span className="hidden xl:inline text-[10px] text-emerald-700 font-semibold bg-emerald-100/80 px-1.5 py-0.2 rounded-md">
          Central Pharmacy
        </span>
      </span>
    );
  }

  if (role === 'manager') {
    return (
      <span
        title={`Active Role: Hospital Manager - Facility, Instruments & Procurement${subRole ? ` (${subRole})` : ''}`}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-gradient-to-r from-blue-50 to-slate-100 text-blue-900 border border-blue-300 shadow-2xs"
      >
        <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
        <div className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">
          <Wrench className="w-2.5 h-2.5" />
        </div>
        <span>{userName || 'Hospital Manager'}</span>
        <span className="hidden xl:inline text-[10px] text-blue-700 font-semibold bg-blue-100/80 px-1.5 py-0.2 rounded-md">
          Operations & Stores
        </span>
      </span>
    );
  }

  // Receptionist
  return (
    <span
      title={`Active Role: Receptionist - OPD Registration & Token Desk${subRole ? ` (${subRole})` : ''}`}
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-gradient-to-r from-amber-50 to-orange-50 text-amber-900 border border-amber-300 shadow-2xs"
    >
      <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
      <div className="w-4 h-4 rounded-full bg-amber-600 text-white flex items-center justify-center text-[10px]">
        <ClipboardList className="w-2.5 h-2.5" />
      </div>
      <span>{userName || 'Receptionist'}</span>
      <span className="hidden xl:inline text-[10px] text-amber-700 font-semibold bg-amber-100/80 px-1.5 py-0.2 rounded-md">
        Front Desk & Tokens
      </span>
    </span>
  );
}
