'use client';

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import {
  Loader2,
  Lock,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Fingerprint,
  History,
  Download,
  Clock,
} from "lucide-react";
import { exportAuditLogsCsvAction } from "../backup-actions";
import type { AuditLogItem } from "@/lib/audit";

interface AuditTrailSectionProps {
  initialAuditLogs: AuditLogItem[];
  autoLockMinutes: number;
  stepUpMfa: string;
}

export function AuditTrailSection({
  initialAuditLogs,
  autoLockMinutes,
  stepUpMfa,
}: AuditTrailSectionProps) {
  const [isExportingAudit, startAuditExportTransition] = useTransition();

  function handleExportAuditLogs() {
    startAuditExportTransition(async () => {
      const res = await exportAuditLogsCsvAction(stepUpMfa.trim());
      if (res.success && res.csv) {
        const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `medscript-audit-log-${new Date().toISOString().split("T")[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast.show({
          title: "Audit Trail Exported",
          description: "Clinical audit log downloaded as CSV.",
          type: "success",
        });
      } else {
        toast.show({
          title: "Export Failed",
          description: res.error || "Could not export audit log.",
          type: "error",
        });
      }
    });
  }


  return (
    <>
      {/* 4. CLINICAL DATA SECURITY & AUDIT TRAIL */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-lg">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <CardTitle className="text-xl">Medical Data Security & Clinical Audit Trail</CardTitle>
                <CardDescription className="text-xs">
                  Defense-in-depth protection and forensic traceability for outpatient electronic health records (EHR/PHI).
                </CardDescription>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 self-start sm:self-auto">
              <ShieldCheck className="w-3.5 h-3.5" /> Healthcare Standards Active
            </span>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Security Safeguards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Fingerprint className="w-4 h-4 text-indigo-600" />
                Anti-Brute Force Rate Limiting
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Consultation desk PIN is protected by intelligent rate limiting. Max 5 failed attempts trigger an automatic 5-minute lockout to block dictionary attacks.
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-600" />
                Inactivity Screen Auto-Lock
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Automatically obscures and locks the screen after {autoLockMinutes > 0 ? `${autoLockMinutes} minutes` : 'configured duration'} of idle time to prevent shoulder surfing in unattended consultation rooms.
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                HTTP Security Headers & Anti-Sniffing
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Enforces <code className="font-mono text-slate-700">X-Frame-Options: DENY</code>, Content Security Policy (CSP), anti-MIME sniffing, and strict referrer policies to stop clickjacking and cross-origin leakage.
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-blue-600" />
                POSIX File Security & Anti-Caching
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Restricted file permissions (<code className="font-mono text-slate-700">chmod 600</code>) on SQLite databases and snapshots prevent unauthorized OS users from reading patient tables. Anti-cache headers prevent disk residue.
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/50 space-y-1 md:col-span-2">
              <div className="font-semibold text-rose-950 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                Autonomous Threat Sentinel & Doctor Notification Engine
              </div>
              <p className="text-[11px] text-rose-900 leading-relaxed">
                Continuously analyzes internal audit logs in real-time. Automatically flags brute-force lockouts, off-hours bulk exports, emergency break-glass triage access, and prescription HMAC-SHA256 seal tampering. Alerts the doctor through the persistent navigation alert bell and dashboard emergency banners.
              </p>
            </div>
          </div>

          {/* Real-time Audit Trail Log */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs font-semibold text-slate-700 pb-2 border-b gap-2">
              <span className="flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-slate-500" />
                Recent Clinical Access & Security Events ({initialAuditLogs.length})
              </span>
              <div className="flex items-center gap-3">
                <span className="text-slate-400 font-normal text-[11px] hidden sm:inline">Immutable local audit trail</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleExportAuditLogs}
                  disabled={isExportingAudit}
                  className="h-7 text-[11px] gap-1.5 border-slate-300 hover:border-slate-400 text-slate-700"
                >
                  {isExportingAudit ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Download className="w-3 h-3 text-blue-600" />
                  )}
                  Export Audit Trail CSV
                </Button>
              </div>
            </div>

            {initialAuditLogs.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                No security audit events recorded yet. Authentication and patient data actions will appear here automatically.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {initialAuditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs gap-2"
                  >
                    <div className="flex items-start sm:items-center gap-2 min-w-0">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold shrink-0 ${
                          log.status === 'SUCCESS'
                            ? 'bg-emerald-100 text-emerald-800'
                            : log.status === 'WARNING'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {log.action}
                      </span>
                      {log.actorRole && (
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-mono font-bold shrink-0 ${
                            log.actorRole === 'DOCTOR'
                              ? 'bg-indigo-100 text-indigo-800'
                              : log.actorRole === 'RECEPTIONIST'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {log.actorRole}
                        </span>
                      )}
                      <span className="text-slate-700 truncate">{log.details || 'Event logged'}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-slate-400 text-[11px] self-end sm:self-auto font-mono">
                      <span>{log.ipAddress || 'local'}</span>
                      <span>
                        {log.timestamp ? new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

    </>
  );
}
