'use client';

import React, { useState, useTransition } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Bed,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Wind,
  Activity,
  HeartPulse,
  Sparkles,
  Wrench,
  Clock,
  UserCheck,
} from 'lucide-react';
import { HospitalWard, HospitalBed, BedStatus } from '@/types';
import { updateBedStatusAction, getHospitalBedsAction } from '@/app/actions/bed-actions';

interface VisualBedOccupancyGridProps {
  initialWards: HospitalWard[];
  initialBeds: HospitalBed[];
  isDoctorOrNurse: boolean;
}

export function VisualBedOccupancyGrid({
  initialWards,
  initialBeds,
  isDoctorOrNurse,
}: VisualBedOccupancyGridProps) {
  const [wards, setWards] = useState<HospitalWard[]>(initialWards);
  const [beds, setBeds] = useState<HospitalBed[]>(initialBeds);
  const [selectedWardId, setSelectedWardId] = useState<number | 'ALL'>('ALL');
  const [isPending, startTransition] = useTransition();

  const filteredBeds = selectedWardId === 'ALL'
    ? beds
    : beds.filter((b) => b.wardId === selectedWardId);

  const totalBeds = beds.length;
  const occupiedBeds = beds.filter((b) => b.status === 'OCCUPIED').length;
  const vacantBeds = beds.filter((b) => b.status === 'VACANT').length;
  const cleaningBeds = beds.filter((b) => b.status === 'CLEANING').length;
  const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  const refreshBeds = () => {
    startTransition(async () => {
      const res = await getHospitalBedsAction();
      if (res.success && res.beds) {
        setBeds(res.beds);
      }
    });
  };

  const handleStatusChange = (bedId: number, newStatus: BedStatus) => {
    startTransition(async () => {
      const res = await updateBedStatusAction(bedId, newStatus);
      if (res.success) {
        refreshBeds();
      }
    });
  };

  const getStatusBadge = (status: BedStatus) => {
    switch (status) {
      case 'OCCUPIED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
            Occupied
          </span>
        );
      case 'VACANT':
        return (
          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Vacant
          </span>
        );
      case 'CLEANING':
        return (
          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200">
            <Sparkles className="w-3 h-3 text-amber-600 animate-spin" />
            Cleaning
          </span>
        );
      case 'MAINTENANCE':
        return (
          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
            <Wrench className="w-3 h-3 text-slate-500" />
            Maintenance
          </span>
        );
      case 'RESERVED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 border border-blue-200">
            <Clock className="w-3 h-3 text-blue-600" />
            Reserved
          </span>
        );
    }
  };

  return (
    <Card className="p-6 border-sky-200/80 bg-gradient-to-br from-sky-50/90 via-white to-teal-50/50 shadow-sm text-slate-900">
      {/* Header & Floor Stats */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-sky-100 pb-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-sky-100 border border-sky-200 text-sky-700">
            <Bed className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold text-slate-900 tracking-wide">
                Hospital Floor & Ward Command Grid
              </h3>
              <span className="text-[10px] font-mono uppercase bg-teal-100 text-teal-800 border border-teal-200 px-2 py-0.5 rounded-full">
                Live Occupancy
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time inpatient bed allocation, clinical monitors, and terminal sanitization tracker
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={refreshBeds}
          disabled={isPending}
          className="border-sky-200 bg-white hover:bg-sky-50 text-slate-700 text-xs self-end sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isPending ? 'animate-spin' : ''}`} />
          Refresh Floor
        </Button>
      </div>

      {/* Metrics Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
        <div className="p-3 rounded-lg bg-white/80 border border-sky-200/70 flex flex-col">
          <span className="text-[11px] text-slate-500">Overall Occupancy</span>
          <span className="text-lg font-bold text-sky-700 mt-0.5">{occupancyRate}%</span>
          <span className="text-[10px] text-slate-400">{occupiedBeds} of {totalBeds} beds occupied</span>
        </div>

        <div className="p-3 rounded-lg bg-white/80 border border-sky-200/70 flex flex-col">
          <span className="text-[11px] text-slate-500">Available Vacant</span>
          <span className="text-lg font-bold text-emerald-700 mt-0.5">{vacantBeds}</span>
          <span className="text-[10px] text-slate-400">Ready for admission</span>
        </div>

        <div className="p-3 rounded-lg bg-white/80 border border-sky-200/70 flex flex-col">
          <span className="text-[11px] text-slate-500">Cleaning / Disinfection</span>
          <span className="text-lg font-bold text-amber-700 mt-0.5">{cleaningBeds}</span>
          <span className="text-[10px] text-slate-400">Sanitization turnaround</span>
        </div>

        <div className="p-3 rounded-lg bg-white/80 border border-sky-200/70 flex flex-col">
          <span className="text-[11px] text-slate-500">Total Wards</span>
          <span className="text-lg font-bold text-violet-700 mt-0.5">{wards.length}</span>
          <span className="text-[10px] text-slate-400">ICU, Emergency, General, Deluxe</span>
        </div>
      </div>

      {/* Ward Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto py-3 mt-2 border-b border-sky-100">
        <button
          onClick={() => setSelectedWardId('ALL')}
          className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition ${
            selectedWardId === 'ALL'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'bg-white/80 text-slate-600 border border-sky-100 hover:bg-sky-100/70'
          }`}
        >
          All Wards ({totalBeds})
        </button>

        {wards.map((ward) => (
          <button
            key={ward.id}
            onClick={() => setSelectedWardId(ward.id)}
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition ${
              selectedWardId === ward.id
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-white/80 text-slate-600 border border-sky-100 hover:bg-sky-100/70'
            }`}
          >
            {ward.name} ({ward.occupiedBeds}/{ward.totalBeds})
          </button>
        ))}
      </div>

      {/* Bed Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mt-5">
        {filteredBeds.map((bed) => (
          <div
            key={bed.id}
            className={`p-4 rounded-xl border transition flex flex-col justify-between ${
              bed.status === 'OCCUPIED'
                ? 'bg-rose-50/80 border-rose-200 hover:border-rose-300'
                : bed.status === 'VACANT'
                ? 'bg-emerald-50/70 border-emerald-200 hover:border-emerald-300'
                : bed.status === 'CLEANING'
                ? 'bg-amber-50/80 border-amber-200 hover:border-amber-300'
                : 'bg-white/80 border-slate-200 hover:border-slate-300'
            }`}
          >
            <div>
              <div className="flex justify-between items-start gap-2">
                <div>
                  <span className="text-xs font-mono text-slate-500 block">{bed.wardName}</span>
                  <span className="text-base font-bold text-slate-900 tracking-wide">{bed.bedNumber}</span>
                </div>
                {getStatusBadge(bed.status)}
              </div>

              {/* Equipment badges */}
              <div className="flex items-center gap-2 mt-2">
                {bed.hasOxygen && (
                  <span title="Piped Medical Oxygen" className="p-1 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[10px] flex items-center gap-1">
                    <Wind className="w-3 h-3" /> O2
                  </span>
                )}
                {bed.hasVentilator && (
                  <span title="ICU Mechanical Ventilator" className="p-1 rounded bg-violet-50 text-violet-700 border border-violet-200 text-[10px] flex items-center gap-1">
                    <Activity className="w-3 h-3" /> Vent
                  </span>
                )}
                {bed.hasMonitor && (
                  <span title="Multipara Patient Monitor" className="p-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] flex items-center gap-1">
                    <HeartPulse className="w-3 h-3" /> Monitor
                  </span>
                )}
                <span className="text-[10px] text-slate-500 ml-auto font-mono">
                  ₹{bed.dailyRate}/day
                </span>
              </div>

              {/* Patient Info or Vacant status */}
              <div className="mt-3 pt-3 border-t border-slate-200 text-xs">
                {bed.status === 'OCCUPIED' ? (
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-900 truncate flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      {bed.patientName}
                    </div>
                    {bed.patientRegNo && (
                      <div className="text-[11px] text-slate-500 font-mono">{bed.patientRegNo}</div>
                    )}
                    {bed.attendingDoctor && (
                      <div className="text-[11px] text-teal-700">Dr: {bed.attendingDoctor}</div>
                    )}
                    {bed.notes && (
                      <div className="text-[10px] text-slate-500 italic line-clamp-2 mt-1">{bed.notes}</div>
                    )}
                  </div>
                ) : (
                  <div className="text-slate-500 italic text-[11px]">
                    {bed.status === 'VACANT' && 'Bed cleaned, sanitized, and ready.'}
                    {bed.status === 'CLEANING' && 'Housekeeping cleaning & linen replacement in progress.'}
                    {bed.status === 'MAINTENANCE' && 'Engineering maintenance.'}
                    {bed.status === 'RESERVED' && 'Bed reserved for upcoming transfer.'}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Actions */}
            {isDoctorOrNurse && (
              <div className="mt-4 pt-2 border-t border-slate-200 flex items-center justify-between gap-1">
                {bed.status === 'OCCUPIED' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleStatusChange(bed.id, 'CLEANING')}
                    disabled={isPending}
                    className="text-[11px] h-7 px-2 text-amber-700 hover:bg-amber-100"
                  >
                    Send to Cleaning
                  </Button>
                )}

                {bed.status === 'CLEANING' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleStatusChange(bed.id, 'VACANT')}
                    disabled={isPending}
                    className="text-[11px] h-7 px-2 text-emerald-700 hover:bg-emerald-100"
                  >
                    Mark Clean & Vacant
                  </Button>
                )}

                {bed.status === 'VACANT' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleStatusChange(bed.id, 'RESERVED')}
                    disabled={isPending}
                    className="text-[11px] h-7 px-2 text-blue-700 hover:bg-blue-100"
                  >
                    Reserve Bed
                  </Button>
                )}

                {bed.status === 'RESERVED' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleStatusChange(bed.id, 'VACANT')}
                    disabled={isPending}
                    className="text-[11px] h-7 px-2 text-slate-600 hover:bg-slate-100"
                  >
                    Cancel Reservation
                  </Button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
