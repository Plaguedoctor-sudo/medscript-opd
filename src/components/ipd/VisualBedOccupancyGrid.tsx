'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/components/ui/toast';
import { Bed, RefreshCw, Wind, Activity, HeartPulse, Sparkles, Wrench, Clock, UserCheck, Plus, Building2 } from 'lucide-react';
import { HospitalWard, HospitalBed, BedStatus, BedType } from '@/types';
import {
  updateBedStatusAction,
  getHospitalBedsAction,
  getHospitalWardsAction,
  createHospitalWardAction,
  createHospitalBedAction,
} from '@/app/actions/bed-actions';

interface VisualBedOccupancyGridProps {
  initialWards: HospitalWard[];
  initialBeds: HospitalBed[];
  isDoctorOrNurse: boolean;
  canManageBeds?: boolean;
}

const BED_TYPES: Array<{ value: BedType; label: string }> = [
  { value: 'GENERAL', label: 'General Ward' },
  { value: 'SEMI_PRIVATE', label: 'Semi-Private' },
  { value: 'PRIVATE', label: 'Private Suite' },
  { value: 'ICU', label: 'ICU / Critical Care' },
  { value: 'EMERGENCY', label: 'Emergency / Day Care' },
  { value: 'NICU', label: 'NICU' },
  { value: 'POST_OP', label: 'Post-Op Recovery' },
];

export function VisualBedOccupancyGrid({
  initialWards,
  initialBeds,
  isDoctorOrNurse,
  canManageBeds = false,
}: VisualBedOccupancyGridProps) {
  const router = useRouter();
  const [wards, setWards] = useState<HospitalWard[]>(initialWards);
  const [beds, setBeds] = useState<HospitalBed[]>(initialBeds);
  const [selectedWardId, setSelectedWardId] = useState<number | 'ALL'>('ALL');
  const [isPending, startTransition] = useTransition();

  // Add Ward modal state
  const [wardModalOpen, setWardModalOpen] = useState(false);
  const [wardName, setWardName] = useState('');
  const [wardFloor, setWardFloor] = useState('Ground Floor');
  const [wardType, setWardType] = useState<BedType>('GENERAL');
  const [nurseInCharge, setNurseInCharge] = useState('');
  const [initialBedsCount, setInitialBedsCount] = useState('0');
  const [bedPrefix, setBedPrefix] = useState('Bed-');
  const [wardDailyRate, setWardDailyRate] = useState('1200');

  // Add Bed modal state
  const [bedModalOpen, setBedModalOpen] = useState(false);
  const [bedWardId, setBedWardId] = useState<string>(initialWards[0]?.id ? String(initialWards[0].id) : '');
  const [newBedNumber, setNewBedNumber] = useState('');
  const [newBedRate, setNewBedRate] = useState('1200');
  const [newBedOxygen, setNewBedOxygen] = useState(true);
  const [newBedVentilator, setNewBedVentilator] = useState(false);
  const [newBedMonitor, setNewBedMonitor] = useState(false);
  const [newBedNotes, setNewBedNotes] = useState('');

  const filteredBeds = selectedWardId === 'ALL'
    ? beds
    : beds.filter((b) => b.wardId === selectedWardId);

  const totalBeds = beds.length;
  const occupiedBeds = beds.filter((b) => b.status === 'OCCUPIED').length;
  const vacantBeds = beds.filter((b) => b.status === 'VACANT').length;
  const cleaningBeds = beds.filter((b) => b.status === 'CLEANING').length;
  const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  const refreshFloor = () => {
    startTransition(async () => {
      const [wardsRes, bedsRes] = await Promise.all([
        getHospitalWardsAction(),
        getHospitalBedsAction(),
      ]);
      if (wardsRes.success) {
        setWards(wardsRes.wards);
        if (!bedWardId && wardsRes.wards[0]) {
          setBedWardId(String(wardsRes.wards[0].id));
        }
      }
      if (bedsRes.success && bedsRes.beds) {
        setBeds(bedsRes.beds);
      }
      router.refresh();
    });
  };

  const handleCreateWard = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createHospitalWardAction({
        name: wardName,
        floor: wardFloor,
        type: wardType,
        nurseInCharge,
        initialBedsCount: Number(initialBedsCount) || 0,
        bedPrefix,
        dailyRate: Number(wardDailyRate) || 1200,
      });
      if (!res.success || !res.ward) {
        toast.show({
          title: 'Could Not Add Ward',
          description: res.error || 'Please check ward details.',
          type: 'error',
        });
        return;
      }
      toast.show({
        title: 'Ward Added',
        description: `Created "${res.ward.name}" with ${res.bedsCreated ?? 0} bed(s).`,
        type: 'success',
      });
      setWardModalOpen(false);
      setWardName('');
      setNurseInCharge('');
      setInitialBedsCount('0');
      setBedWardId(String(res.ward.id));
      refreshFloor();
    });
  };

  const handleCreateBed = (e: React.FormEvent) => {
    e.preventDefault();
    const numericWardId = Number(bedWardId);
    if (!numericWardId) {
      toast.show({
        title: 'Ward Required',
        description: 'Please create or select a ward first.',
        type: 'error',
      });
      return;
    }
    startTransition(async () => {
      const res = await createHospitalBedAction({
        wardId: numericWardId,
        bedNumber: newBedNumber,
        dailyRate: Number(newBedRate) || 1200,
        hasOxygen: newBedOxygen,
        hasVentilator: newBedVentilator,
        hasMonitor: newBedMonitor,
        notes: newBedNotes,
      });
      if (!res.success || !res.bed) {
        toast.show({
          title: 'Could Not Add Bed',
          description: res.error || 'Please check bed details.',
          type: 'error',
        });
        return;
      }
      toast.show({
        title: 'Bed Added',
        description: `Added "${res.bed.bedNumber}" to ${res.bed.wardName}.`,
        type: 'success',
      });
      setBedModalOpen(false);
      setNewBedNumber('');
      setNewBedNotes('');
      refreshFloor();
    });
  };

  const handleStatusChange = (bedId: number, newStatus: BedStatus) => {
    startTransition(async () => {
      const res = await updateBedStatusAction(bedId, newStatus);
      if (res.success) {
        refreshFloor();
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

        <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
          {canManageBeds && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setWardModalOpen(true)}
                className="border-purple-200 bg-white hover:bg-purple-50 text-purple-800 text-xs font-semibold"
              >
                <Building2 className="w-3.5 h-3.5 mr-1.5" />
                Add Ward
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (!bedWardId && wards[0]) setBedWardId(String(wards[0].id));
                  setBedModalOpen(true);
                }}
                disabled={wards.length === 0}
                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5 mr-1.5" />
                Add Bed
              </Button>
            </>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={refreshFloor}
            disabled={isPending}
            className="border-sky-200 bg-white hover:bg-sky-50 text-slate-700 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isPending ? 'animate-spin' : ''}`} />
            Refresh Floor
          </Button>
        </div>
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

      {filteredBeds.length === 0 && (
        <div className="mt-5 rounded-xl border border-dashed border-sky-200 bg-white/70 p-8 text-center">
          <Bed className="w-8 h-8 text-sky-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-700">
            {wards.length === 0
              ? 'No hospital wards or beds configured yet.'
              : 'No beds configured in this ward yet.'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {canManageBeds
              ? 'Add wards and beds to match your hospital capacity (any number of beds).'
              : 'Ask an attending doctor or CMO to add wards and beds.'}
          </p>
        </div>
      )}

      {/* Add Ward Modal */}
      <Dialog open={wardModalOpen} onOpenChange={setWardModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Hospital Ward</DialogTitle>
            <DialogDescription>
              Create a ward and optionally auto-generate its starting beds. You can add more beds anytime.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateWard} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Ward Name *</Label>
              <Input
                value={wardName}
                onChange={(e) => setWardName(e.target.value)}
                placeholder="e.g. General Ward, Critical Care ICU"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Floor</Label>
                <Input
                  value={wardFloor}
                  onChange={(e) => setWardFloor(e.target.value)}
                  placeholder="Ground Floor"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Ward Type</Label>
                <select
                  value={wardType}
                  onChange={(e) => {
                    const nextType = e.target.value as BedType;
                    setWardType(nextType);
                    setBedPrefix(nextType === 'ICU' ? 'ICU-' : nextType === 'EMERGENCY' ? 'ER-' : 'Bed-');
                    setWardDailyRate(nextType === 'ICU' ? '4500' : '1200');
                  }}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-md bg-white text-xs"
                >
                  {BED_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Nurse in Charge</Label>
              <Input
                value={nurseInCharge}
                onChange={(e) => setNurseInCharge(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Initial Beds</Label>
                <Input
                  type="number"
                  min={0}
                  max={200}
                  value={initialBedsCount}
                  onChange={(e) => setInitialBedsCount(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Bed Prefix</Label>
                <Input
                  value={bedPrefix}
                  onChange={(e) => setBedPrefix(e.target.value)}
                  placeholder="Bed-"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Daily Rate (₹)</Label>
                <Input
                  type="number"
                  min={0}
                  value={wardDailyRate}
                  onChange={(e) => setWardDailyRate(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setWardModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                Create Ward
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Bed Modal */}
      <Dialog open={bedModalOpen} onOpenChange={setBedModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Bed</DialogTitle>
            <DialogDescription>
              Add a bed to an existing ward with its daily charge and bedside equipment.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateBed} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Ward *</Label>
              <select
                value={bedWardId}
                onChange={(e) => setBedWardId(e.target.value)}
                className="w-full h-9 px-2.5 border border-slate-300 rounded-md bg-white text-xs"
                required
              >
                {wards.map((w) => (
                  <option key={w.id} value={String(w.id)}>
                    {w.name} ({w.floor})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Bed Number *</Label>
                <Input
                  value={newBedNumber}
                  onChange={(e) => setNewBedNumber(e.target.value)}
                  placeholder="e.g. Bed-01, ICU-03"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Daily Rate (₹)</Label>
                <Input
                  type="number"
                  min={0}
                  value={newBedRate}
                  onChange={(e) => setNewBedRate(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 pt-1 text-xs">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newBedOxygen}
                  onChange={(e) => setNewBedOxygen(e.target.checked)}
                />
                Piped O2
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newBedMonitor}
                  onChange={(e) => setNewBedMonitor(e.target.checked)}
                />
                Multipara Monitor
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newBedVentilator}
                  onChange={(e) => setNewBedVentilator(e.target.checked)}
                />
                Ventilator
              </label>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes</Label>
              <Input
                value={newBedNotes}
                onChange={(e) => setNewBedNotes(e.target.value)}
                placeholder="Optional room or equipment notes"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBedModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                Add Bed
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
