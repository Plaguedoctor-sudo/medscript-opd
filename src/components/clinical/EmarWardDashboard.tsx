'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Pill, CheckCircle, AlertCircle }  from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { recordMedicationAdmin, getWardEMAR } from '@/app/actions/nursing/emar-actions';

export default function EmarWardDashboard({ wardName }: { wardName: string }) {
  const [records, setRecords] = useState<Awaited<ReturnType<typeof getWardEMAR>>>([]);
  const [loading, setLoading] = useState(true);

  const loadEmar = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getWardEMAR(wardName);
      setRecords(data);
    } catch {
      toast.show({ title: "Failed to load eMAR", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [wardName]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadEmar();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadEmar]);

  async function handleAdminister(recordId: number, status: 'GIVEN' | 'WITHHELD' | 'REFUSED') {
    try {
      // In a real app, nurse name would come from the current session
      await recordMedicationAdmin(recordId, status, "Nurse On Duty");
      toast.show({ title: `Medication marked as ${status}`, type: "success" });
      await loadEmar();
    } catch {
      toast.show({ title: "Error updating record", type: "error" });
    }
  }

  if (loading) return <div className="p-8 text-center">Loading eMAR Grid...</div>;

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">eMAR: {wardName}</h1>
          <p className="text-slate-500">Medication Administration Record for current shift</p>
        </div>
        <Button onClick={loadEmar} variant="outline">Refresh Grid</Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Pill className="w-5 h-5 text-blue-600" />
            Medication Schedule
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Scheduled Time</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Medication & Dose</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-10 text-slate-500">
                    No medications scheduled for this ward today.
                  </TableCell>
                </TableRow>
              ) : (
                records.map((rec) => (
                  <TableRow key={rec.id} className={rec.status === 'PENDING' ? 'bg-amber-50/30' : ''}>
                    <TableCell className="font-mono text-xs">
                      {new Date(rec.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </TableCell>
                    <TableCell className="font-medium">
                      {rec.admission?.admissionNo || 'Unknown Patient'}
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold">{rec.medicationName}</div>
                      <div className="text-xs text-slate-500">{rec.dosage}</div>
                    </TableCell>
                    <TableCell>{rec.route}</TableCell>
                    <TableCell>
                      <Badge variant={
                        rec.status === 'GIVEN' ? 'success' :
                        rec.status === 'PENDING' ? 'warning' : 'destructive'
                      }>
                        {rec.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {rec.status === 'PENDING' && (
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                            onClick={() => handleAdminister(rec.id, 'GIVEN')}
                          >
                            <CheckCircle className="w-3 h-3" /> Give
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-rose-600 border-rose-200 gap-1"
                            onClick={() => handleAdminister(rec.id, 'REFUSED')}
                          >
                            <AlertCircle className="w-3 h-3" /> Refuse
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
