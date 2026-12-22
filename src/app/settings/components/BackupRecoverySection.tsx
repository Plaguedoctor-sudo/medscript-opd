'use client';

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import {
  Loader2,
  ShieldCheck,
  Database,
  Download,
  Clock,
  HardDrive,
  Activity,
  RotateCcw,
} from "lucide-react";
import { runDatabaseDiagnostics } from "@/app/login/actions";
import { createManualBackupSnapshot, BackupItem, restoreLocalDatabaseSnapshotAction } from "../backup-actions";

interface BackupRecoverySectionProps {
  initialBackups: BackupItem[];
  stepUpMfa: string;
}

export function BackupRecoverySection({
  initialBackups,
  stepUpMfa,
}: BackupRecoverySectionProps) {
  const router = useRouter();
  const [isRestoring, setIsRestoring] = useState(false);

  const handleRestore = async (filename: string) => {
    if (
      !confirm(
        `WARNING: Are you sure you want to restore the database from snapshot "${filename}"?\n\nA safety pre-restore backup of the current database will be automatically created before restoration.`
      )
    ) {
      return;
    }
    setIsRestoring(true);
    try {
      const res = await restoreLocalDatabaseSnapshotAction(filename, stepUpMfa.trim());
      if (res.success) {
        toast.show({
          title: "Database Restored!",
          description: res.message,
          type: "success",
        });
        router.refresh();
      } else {
        toast.show({
          title: "Restore Failed",
          description: res.message,
          type: "error",
        });
      }
    } finally {
      setIsRestoring(false);
    }
  };

  const [diagResult, setDiagResult] = useState<{
    healthy: boolean;
    integrityResult: string;
    foreignKeyResult: string;
    journalMode: string;
    pageSize: number;
    pageCount: number;
    totalSizeBytes: number;
  } | null>(null);
  const [isRunningDiagnostics, startDiagnosticsTransition] = useTransition();

  // Backup State
  const [backups, setBackups] = useState<BackupItem[]>(initialBackups);
  const [isCreatingSnapshot, startBackupTransition] = useTransition();
  const [isDownloadingBackup, setIsDownloadingBackup] = useState(false);

  async function handleDownloadBackup(encrypted: boolean) {
    setIsDownloadingBackup(true);
    try {
      const res = await fetch('/api/backup/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ encrypted }),
      });
      if (!res.ok) {
        const errorText = await res.text();
        toast.show({
          title: "Download Failed",
          description: errorText || "Failed to download database backup snapshot.",
          type: "error",
        });
        return;
      }
      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition');
      let filename = encrypted
        ? `medscript-backup-${new Date().toISOString().split('T')[0]}.enc.db`
        : `medscript-backup-${new Date().toISOString().split('T')[0]}.db`;
      if (disposition && disposition.includes('filename="')) {
        filename = disposition.split('filename="')[1].split('"')[0];
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.show({
        title: "Backup Downloaded",
        description: `${encrypted ? "Encrypted (AES-256-GCM)" : "Plain SQLite"} snapshot saved as ${filename}.`,
        type: "success",
      });
    } catch (err: unknown) {
      toast.show({
        title: "Download Error",
        description: err instanceof Error ? err.message : "Error downloading backup.",
        type: "error",
      });
    } finally {
      setIsDownloadingBackup(false);
    }
  }


  function handleRunDiagnostics() {
    startDiagnosticsTransition(async () => {
      const result = await runDatabaseDiagnostics();
      setDiagResult(result);
      if (result.healthy) {
        toast.show({
          title: "Integrity Verified",
          description: `SQLite DB is 100% healthy. Integrity: ${result.integrityResult}, FK: ${result.foreignKeyResult}`,
          type: "success",
        });
      } else {
        toast.show({
          title: "Diagnostic Alert",
          description: `Integrity check reported issues: ${result.integrityResult}`,
          type: "error",
        });
      }
    });
  }


  function handleCreateSnapshot() {
    startBackupTransition(async () => {
      const res = await createManualBackupSnapshot(stepUpMfa.trim());
      if (res.success) {
        toast.show({
          title: "Database Backup Created",
          description: res.message,
          type: "success",
        });
        // Optimistically add to list
        const now = new Date();
        setBackups((prev) => [
          {
            filename: res.message.replace('Snapshot created: ', ''),
            sizeKb: '20.0',
            createdAt: now.toLocaleString(),
          },
          ...prev,
        ]);
      } else {
        toast.show({
          title: "Backup Failed",
          description: res.message,
          type: "error",
        });
      }
    });
  }

  return (
    <>
      {/* 3. DATABASE BACKUP & DISASTER RECOVERY */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-lg">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-xl">Database Backup & Disaster Recovery</CardTitle>
              <CardDescription className="text-xs">
                All patient profiles, vitals trends, and prescriptions reside safely in <code className="font-mono text-slate-700">sqlite.db</code>.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Quick Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => handleDownloadBackup(true)}
              disabled={isDownloadingBackup}
              className="inline-flex items-center justify-center gap-2 p-3.5 rounded-xl border-2 border-indigo-500/40 bg-indigo-50/60 hover:bg-indigo-100/80 text-indigo-900 font-semibold text-xs sm:text-sm transition-all shadow-xs text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Recommended for USB / PenDrive backups: encrypted at rest using AES-256-GCM and memory-hard scrypt derivation"
            >
              {isDownloadingBackup ? (
                <Loader2 className="w-5 h-5 text-indigo-600 shrink-0 animate-spin" />
              ) : (
                <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0" />
              )}
              <div>
                <div>Encrypted Backup (.enc.db)</div>
                <div className="text-[10px] text-indigo-700 font-normal">AES-256-GCM Security (POST)</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadBackup(false)}
              disabled={isDownloadingBackup}
              className="inline-flex items-center justify-center gap-2 p-3.5 rounded-xl border-2 border-emerald-500/30 bg-emerald-50/50 hover:bg-emerald-100/60 text-emerald-800 font-semibold text-xs sm:text-sm transition-all shadow-xs text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isDownloadingBackup ? (
                <Loader2 className="w-5 h-5 text-emerald-600 shrink-0 animate-spin" />
              ) : (
                <Download className="w-5 h-5 text-emerald-600 shrink-0" />
              )}
              <div>
                <div>Plain SQLite (.db)</div>
                <div className="text-[10px] text-emerald-700 font-normal">Direct Database Format (POST)</div>
              </div>
            </button>

            <Button
              type="button"
              variant="outline"
              onClick={handleCreateSnapshot}
              disabled={isCreatingSnapshot}
              className="h-auto p-3.5 rounded-xl border border-slate-300 hover:border-slate-400 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 text-center"
            >
              {isCreatingSnapshot ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" /> Creating Local Snapshot...
                </>
              ) : (
                <>
                  <HardDrive className="w-5 h-5 text-slate-600 shrink-0" />
                  <div>
                    <div>Create Local Snapshot</div>
                    <div className="text-[10px] text-slate-500 font-normal">Atomic Server Copy</div>
                  </div>
                </>
              )}
            </Button>
          </div>

          {/* Forensic Database Diagnostics */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-emerald-600" />
                  SQLite Forensic Health & Integrity Diagnostics
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Run live cryptographic PRAGMA checks to verify B-tree structure, foreign key relations, and WAL journaling.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRunDiagnostics}
                disabled={isRunningDiagnostics}
                className="text-xs gap-1.5 h-8 bg-white shrink-0 font-medium border-slate-300 hover:border-slate-400"
              >
                {isRunningDiagnostics ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                )}
                Run Integrity Diagnostic
              </Button>
            </div>

            {diagResult && (
              <div className={`p-3 rounded-lg border text-xs grid grid-cols-2 sm:grid-cols-4 gap-3 animate-in fade-in ${
                diagResult.healthy ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950' : 'bg-red-50 border-red-200 text-red-950'
              }`}>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Integrity</p>
                  <p className="font-mono font-bold text-emerald-700">{diagResult.integrityResult}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Foreign Keys</p>
                  <p className="font-mono font-bold text-slate-800">{diagResult.foreignKeyResult}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Journal Mode</p>
                  <p className="font-mono font-bold text-indigo-700">{diagResult.journalMode}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Pages & Size</p>
                  <p className="font-mono font-bold text-slate-800">
                    {diagResult.pageCount} pages ({(diagResult.totalSizeBytes / 1024).toFixed(1)} KB)
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Local Snapshots History */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 pb-1 border-b">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-500" /> Recent Local Snapshots ({backups.length})
              </span>
              <span className="text-slate-400 font-normal">Saved in ./backups</span>
            </div>

            {backups.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">
                No local snapshots created yet. Click &quot;Create Local Snapshot Now&quot; above.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {backups.map((b) => (
                  <div
                    key={b.filename}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Database className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="font-mono text-slate-700 truncate">{b.filename}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-slate-500">
                      <span>{b.sizeKb} KB</span>
                      <span>{b.createdAt}</span>
                      <Button
                        size="sm"
                        variant="outline"
                        type="button"
                        disabled={isRestoring}
                        onClick={() => handleRestore(b.filename)}
                        className="h-7 text-[11px] gap-1 border-rose-300 text-rose-700 hover:bg-rose-50"
                        title="Restore database from this snapshot (creates safety pre-restore backup first)"
                      >
                        <RotateCcw className="w-3 h-3 text-rose-600" /> Restore
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Automated Daily Backup Guide */}
          <div className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs space-y-2">
            <div className="font-semibold text-amber-300 flex items-center gap-1.5">
              💡 Automated Daily Scheduled Backups (Recommended)
            </div>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              To automatically backup patient records every evening at 9 PM without manual intervention, run:
            </p>
            <div className="p-2 rounded bg-slate-950 font-mono text-[11px] text-emerald-400 overflow-x-auto">
              npm run db:backup
            </div>
            <p className="text-[10px] text-slate-400">
              On Linux: Add to crontab: <code className="text-slate-200">0 21 * * * cd /path/to/medscript-opd &amp;&amp; npm run db:backup</code>
              <br />
              On Windows: Schedule a daily task in Windows Task Scheduler pointing to <code className="text-slate-200">backup-task.bat</code>.
            </p>
          </div>
        </CardContent>
      </Card>

    </>
  );
}
