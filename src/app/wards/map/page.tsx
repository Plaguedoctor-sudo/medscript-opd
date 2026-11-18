'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Bed,
  User,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  LayoutDashboard,
  Info,
  X
} from 'lucide-react';
import { toast } from '@/components/ui/toast';
import Link from 'next/link';

// Simulated server actions for the Ward Map
async function updateBedStatus(bedId: number, status: string) {
  console.log(`Updating bed ${bedId} to ${status}`);
  return { success: true };
}

export default function VisualWardMap() {
  const [wards, setWards] = useState<any[]>([]);
  const [beds, setBeds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBed, setSelectedBed] = useState<any>(null);

  useEffect(() => {
    async function loadWardData() {
      try {
        // Simulated data fetch for the 50-bed hospital scale
        const mockWards = [
          { id: 1, name: "ICU - Alpha", type: "Critical Care", floor: "1", totalBeds: 10, occupiedBeds: 7 },
          { id: 2, name: "General Ward A", type: "General", floor: "2", totalBeds: 20, occupiedBeds: 15 },
          { id: 3, name: "General Ward B", type: "General", floor: "2", totalBeds: 20, occupiedBeds: 12 },
        ];

        const mockBeds: any[] = [];
        mockWards.forEach(ward => {
          for (let i = 1; i <= ward.totalBeds; i++) {
            const status = i <= ward.occupiedBeds ? 'OCCUPIED' : (Math.random() > 0.8 ? 'CLEANING' : 'VACANT');
            mockBeds.push({
              id: Math.random(),
              wardId: ward.id,
              wardName: ward.name,
              bedNumber: `B-${i}`,
              status: status,
              patientName: status === 'OCCUPIED' ? `Patient ${i}` : null,
              patientRegNo: status === 'OCCUPIED' ? `REG-${1000 + i}` : null,
              currentAdmissionId: status === 'OCCUPIED' ? i : null,
            });
          }
        });

        setWards(mockWards);
        setBeds(mockBeds);
      } catch (err) {
        console.error("Failed to load ward map:", err);
      } finally {
        setLoading(false);
      }
    }
    loadWardData();
  }, []);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'VACANT': return 'bg-emerald-500 text-white border-emerald-600';
      case 'OCCUPIED': return 'bg-rose-500 text-white border-rose-600';
      case 'CLEANING': return 'bg-amber-500 text-white border-amber-600';
      case 'MAINTENANCE': return 'bg-slate-500 text-white border-slate-600';
      case 'RESERVED': return 'bg-blue-500 text-white border-blue-600';
      default: return 'bg-slate-200 text-slate-600 border-slate-300';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Hospital Ward Map</h1>
          <p className="text-slate-500">Real-time bed occupancy and facility status</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-4 bg-white p-3 rounded-xl border shadow-sm text-xs font-medium">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-emerald-500" /> Vacant
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-rose-500" /> Occupied
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-amber-500" /> Cleaning
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-slate-500" /> Maintenance
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {wards.map((ward) => (
          <Card key={ward.id} className="border-slate-200 overflow-hidden">
            <CardHeader className="bg-slate-50 border-b">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-xl font-bold text-slate-800">{ward.name}</CardTitle>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                    <span className="bg-slate-200 px-2 py-0.5 rounded">{ward.type}</span>
                    <span>• Floor {ward.floor}</span>
                    <span>• {ward.occupiedBeds}/{ward.totalBeds} Beds Filled</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-slate-900">{Math.round((ward.occupiedBeds / ward.totalBeds) * 100)}%</div>
                  <div className="text-[10px] text-slate-400 uppercase">Occupancy</div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-4">
                {beds.filter(b => b.wardId === ward.id).map((bed) => (
                  <button
                    key={bed.id}
                    onClick={() => setSelectedBed(bed)}
                    className={`group relative p-3 rounded-xl border-2 transition-all hover:scale-105 hover:shadow-md flex flex-col items-center justify-center gap-2 ${
                      getStatusColor(bed.status)
                    }`}
                  >
                    <Bed className="w-6 h-6" />
                    <span className="text-xs font-bold">{bed.bedNumber}</span>
                    {bed.status === 'OCCUPIED' && (
                      <div className="absolute -top-2 -right-2 w-4 h-4 bg-white rounded-full border-2 border-rose-600 flex items-center justify-center">
                        <User className="w-2 h-2 text-rose-600" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {selectedBed && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-900/40 backdrop-blur-sm">
          <div className="w-full max-w-md h-full bg-white shadow-2xl animate-in slide-in-from-right duration-300 p-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-slate-900">Bed Details</h2>
              <Button variant="ghost" size="icon" onClick={() => setSelectedBed(null)}>
                <X className="w-5 h-5" />
              </Button>
            </div>

            <div className="space-y-6">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">Bed Number</span>
                  <span className="font-bold text-slate-900">{selectedBed.bedNumber}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">Ward</span>
                  <span className="font-medium text-slate-900">{selectedBed.wardName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">Current Status</span>
                  <Badge className={getStatusColor(selectedBed.status)}>
                    {selectedBed.status}
                  </Badge>
                </div>
              </div>

              {selectedBed.status === 'OCCUPIED' && selectedBed.patientName && (
                <div className="p-4 bg-blue-50 rounded-xl border border-blue-100 space-y-3">
                  <h3 className="text-sm font-bold text-blue-900 flex items-center gap-2">
                    <User className="w-4 h-4" /> Current Patient
                  </h3>
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-900">{selectedBed.patientName}</span>
                    <span className="text-xs font-mono text-slate-500">{selectedBed.patientRegNo}</span>
                  </div>
                  <Link href={`/patient/${selectedBed.currentAdmissionId}`} className="text-xs text-blue-600 hover:underline block text-right">
                    View Full Health Record →
                  </Link>
                </div>
              )}

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Quick Actions</h3>
                <div className="grid grid-cols-1 gap-2">
                  <Button
                    onClick={async () => {
                      await updateBedStatus(selectedBed.id, 'CLEANING');
                      toast.show({ title: "Bed Marked for Cleaning", type: "success" });
                      setSelectedBed(null);
                    }}
                    disabled={selectedBed.status !== 'OCCUPIED'}
                    className="justify-start gap-2 bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    <Clock className="w-4 h-4" /> Mark for Cleaning (Post-Discharge)
                  </Button>
                  <Button
                    onClick={async () => {
                      await updateBedStatus(selectedBed.id, 'VACANT');
                      toast.show({ title: "Bed now Vacant", type: "success" });
                      setSelectedBed(null);
                    }}
                    disabled={selectedBed.status !== 'CLEANING'}
                    className="justify-start gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Mark as Clean & Vacant
                  </Button>
                  <Button
                    onClick={async () => {
                      await updateBedStatus(selectedBed.id, 'MAINTENANCE');
                      toast.show({ title: "Bed under Maintenance", type: "info" });
                      setSelectedBed(null);
                    }}
                    className="justify-start gap-2 border-slate-200"
                  >
                    <AlertCircle className="w-4 h-4" /> Move to Maintenance
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
