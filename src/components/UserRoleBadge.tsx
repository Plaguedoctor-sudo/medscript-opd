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

const ROLE_CONFIG: Record<
  UserRole,
  {
    title: string;
    subtitle: string;
    pillClass: string;
    iconBg: string;
    dotColor: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  admin_doctor: {
    title: 'Admin Doctor',
    subtitle: 'Chief Medical Officer',
    pillClass: 'bg-violet-50 text-violet-900 border-violet-200',
    iconBg: 'bg-gradient-to-br from-violet-600 to-indigo-600 text-white',
    dotColor: 'bg-violet-600',
    Icon: ShieldAlert,
  },
  doctor: {
    title: 'Doctor',
    subtitle: 'Clinical',
    pillClass: 'bg-sky-50 text-sky-900 border-sky-200',
    iconBg: 'bg-gradient-to-br from-blue-600 to-sky-500 text-white',
    dotColor: 'bg-sky-600',
    Icon: Stethoscope,
  },
  nurse: {
    title: 'Nurse',
    subtitle: 'Inpatient Care',
    pillClass: 'bg-rose-50 text-rose-900 border-rose-200',
    iconBg: 'bg-gradient-to-br from-rose-600 to-pink-500 text-white',
    dotColor: 'bg-rose-600',
    Icon: HeartPulse,
  },
  lab_technician: {
    title: 'Lab Technician',
    subtitle: 'Pathology',
    pillClass: 'bg-cyan-50 text-cyan-900 border-cyan-200',
    iconBg: 'bg-gradient-to-br from-cyan-600 to-teal-500 text-white',
    dotColor: 'bg-cyan-600',
    Icon: FlaskConical,
  },
  pharmacist: {
    title: 'Pharmacist',
    subtitle: 'Central Pharmacy',
    pillClass: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    iconBg: 'bg-gradient-to-br from-emerald-600 to-green-500 text-white',
    dotColor: 'bg-emerald-600',
    Icon: Pill,
  },
  manager: {
    title: 'Hospital Manager',
    subtitle: 'Operations & Stores',
    pillClass: 'bg-orange-50 text-orange-900 border-orange-200',
    iconBg: 'bg-gradient-to-br from-orange-500 to-amber-500 text-white',
    dotColor: 'bg-orange-600',
    Icon: Wrench,
  },
  receptionist: {
    title: 'Receptionist',
    subtitle: 'Front Desk & Tokens',
    pillClass: 'bg-amber-50 text-amber-900 border-amber-200',
    iconBg: 'bg-gradient-to-br from-amber-500 to-yellow-500 text-white',
    dotColor: 'bg-amber-600',
    Icon: ClipboardList,
  },
};

export function UserRoleBadge({ role, securityEnabled = true, userName, subRole }: UserRoleBadgeProps) {
  if (!securityEnabled) {
    return (
      <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
        {userName ? `${userName} (Admin)` : 'Offline Sovereign EMR'}
      </span>
    );
  }

  const cfg = ROLE_CONFIG[role] || ROLE_CONFIG.receptionist;
  const Icon = cfg.Icon;

  return (
    <span
      title={`Active Role: ${cfg.title} - ${cfg.subtitle}${subRole ? ` (${subRole})` : ''}`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.pillClass}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dotColor}`} />
      <span className={`w-4 h-4 rounded-full ${cfg.iconBg} flex items-center justify-center`}>
        <Icon className="w-2.5 h-2.5" />
      </span>
      <span>{userName || cfg.title}</span>
      <span className="hidden xl:inline text-[10px] opacity-75 font-medium">
        • {cfg.subtitle}
      </span>
    </span>
  );
}
