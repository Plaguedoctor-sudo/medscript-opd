'use client';

import React, { useState } from 'react';
import { ShieldAlert, AlertTriangle, X, CheckCircle2, Lock, Eye, Clock, Radio, Info } from 'lucide-react';
import { Button } from './ui/button';
import { acknowledgeAlertAction, triggerEmergencyLockdownAction } from '@/app/actions/security-alert-actions';
import { toast } from './ui/toast';
import type { SecurityAlertItem } from '@/lib/security-engine';

export function DoctorSecurityBanner({
  activeAlerts,
}: {
  activeAlerts: SecurityAlertItem[];
}) {
  const [alerts, setAlerts] = useState<SecurityAlertItem[]>(activeAlerts);
  const [dismissed, setDismissed] = useState(false);
  const [showModal, setShowModal] = useState(false);

  if (dismissed || alerts.length === 0) {
    return null;
  }

  const primaryAlert = alerts[0];
  const isCritical = alerts.some((a) => a.severity === 'CRITICAL');

  const handleAcknowledge = async (id: number) => {
    try {
      const res = await acknowledgeAlertAction(id);
      if (res.success) {
        toast.show({
          title: 'Threat Acknowledged',
          description: 'Security incident acknowledged by doctor.',
          type: 'success',
        });
        setAlerts((prev) => prev.filter((a) => a.id !== id));
        if (alerts.length <= 1) {
          setShowModal(false);
        }
      }
    } catch {
      // Ignore
    }
  };

  const getRemediationAdvice = (category: string) => {
    switch (category) {
      case 'BRUTE_FORCE':
        return 'Multiple invalid PIN/password submissions. Verify LAN access or rotate the Doctor Passcode in Clinic Settings.';
      case 'UNUSUAL_TRANSFER':
        return 'High volume patient record export detected. Confirm staff authorization for clinical compliance.';
      case 'BREAK_GLASS':
        return 'Emergency triage break-glass protocol was utilized. Verify clinical urgency with intake nursing staff.';
      case 'ACCESS_VIOLATION':
        return 'Unauthorized module or elevated privilege accessed by non-doctor credentials. Check staff user roles.';
      case 'INTEGRITY_TAMPER':
        return 'Prescription HMAC digital seal mismatch. Verify sqlite database integrity or restore signed snapshot.';
      default:
        return 'Review the audit ledger in Settings > Audit Logs to trace source IP and actor details.';
    }
  };

  return (
    <>
      <div
        className={`mb-6 p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm animate-in fade-in transition-all ${
          isCritical
            ? 'bg-red-50/90 border-red-300 text-red-900 ring-1 ring-red-400/20'
            : 'bg-amber-50/90 border-amber-300 text-amber-900 ring-1 ring-amber-400/20'
        }`}
      >
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <button
            type="button"
            onClick={() => setShowModal(true)}
            title="Click warning sign to inspect full threat telemetry & remediation details"
            className={`p-2 rounded-lg shrink-0 mt-0.5 cursor-pointer hover:scale-105 active:scale-95 transition-transform ${
              isCritical
                ? 'bg-red-100 text-red-700 hover:bg-red-200'
                : 'bg-amber-100 text-amber-700 hover:bg-amber-200 ring-1 ring-amber-300'
            }`}
          >
            {isCritical ? (
              <ShieldAlert className="w-5 h-5 animate-pulse" />
            ) : (
              <AlertTriangle className="w-5 h-5" />
            )}
          </button>
          <div
            onClick={() => setShowModal(true)}
            className="cursor-pointer flex-1 min-w-0 hover:opacity-90 transition-opacity"
            title="Click to review incident details"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                  isCritical ? 'bg-red-600 text-white' : 'bg-amber-600 text-white'
                }`}
              >
                Security Alert ({alerts.length})
              </span>
              <span className="font-semibold text-sm truncate">{primaryAlert.title}</span>
              <span className="text-[10px] text-amber-800 bg-amber-100 border border-amber-200 px-1.5 py-0.2 rounded font-medium">
                Click to inspect
              </span>
            </div>
            <p className="text-xs mt-1 leading-relaxed max-w-3xl opacity-90 line-clamp-2">
              {primaryAlert.description}
            </p>
            {primaryAlert.ipAddress && (
              <div className="mt-1 text-[11px] font-mono opacity-75">
                Source IP: {primaryAlert.ipAddress} • Category: {primaryAlert.category}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowModal(true)}
            className="text-xs h-8 gap-1.5 bg-white border-amber-300 text-amber-900 hover:bg-amber-50"
          >
            <Eye className="w-3.5 h-3.5 text-amber-600" /> Details
          </Button>

          {isCritical && (
            <Button
              size="sm"
              onClick={async () => {
                if (
                  confirm(
                    'Trigger Emergency Breach Containment & System Lockdown? Clinical mutations will be contained and Honeypot Decoy Mode armed.'
                  )
                ) {
                  const res = await triggerEmergencyLockdownAction(
                    `Manual Doctor Containment for: ${primaryAlert.title}`,
                    true
                  );
                  if (res.success) {
                    window.location.reload();
                  }
                }
              }}
              className="text-xs h-8 bg-slate-950 hover:bg-black text-rose-300 border border-rose-500 font-bold shadow-xs"
            >
              <Lock className="w-3.5 h-3.5 mr-1 text-rose-400" />
              Contain & Lockdown
            </Button>
          )}

          <Button
            size="sm"
            onClick={() => handleAcknowledge(primaryAlert.id)}
            className={`text-xs h-8 ${
              isCritical
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-amber-600 hover:bg-amber-700 text-white'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
            Acknowledge
          </Button>
          <button
            onClick={() => setDismissed(true)}
            className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-200/50"
            title="Dismiss banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Incident Details Inspection Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
            role="dialog"
            aria-modal="true"
          >
            {/* Modal Header */}
            <div className={`px-6 py-4 border-b flex items-center justify-between ${
              isCritical ? 'bg-red-50/80 border-red-200' : 'bg-amber-50/80 border-amber-200'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  isCritical ? 'bg-red-600 text-white' : 'bg-amber-600 text-white'
                }`}>
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900 text-base">
                      Security Alert Inspection Desk
                    </h3>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-800">
                      {primaryAlert.severity}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Real-time threat telemetry captured by MedScript Sentinel Anomaly Engine.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-sm">
                    {primaryAlert.title}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {primaryAlert.createdAt ? new Date(primaryAlert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recorded'}
                  </span>
                </div>
                <p className="text-slate-700 leading-relaxed text-xs">
                  {primaryAlert.description}
                </p>
                <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-4 text-[11px] text-slate-500 font-mono">
                  <span>Category: <strong>{primaryAlert.category}</strong></span>
                  {primaryAlert.ipAddress && (
                    <span>Source IP: <strong>{primaryAlert.ipAddress}</strong></span>
                  )}
                </div>
              </div>

              {/* Remediation Advice */}
              <div className="p-4 rounded-xl bg-blue-50/80 border border-blue-200 text-blue-900 space-y-1.5">
                <div className="font-bold flex items-center gap-1.5 text-blue-950">
                  <Info className="w-4 h-4 text-blue-600 shrink-0" />
                  Recommended Doctor Protocol & Action:
                </div>
                <p className="text-xs leading-relaxed text-blue-800">
                  {getRemediationAdvice(primaryAlert.category)}
                </p>
              </div>

              {/* Multiple alerts switcher */}
              {alerts.length > 1 && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-center justify-between">
                  <span>There are <strong>{alerts.length}</strong> active alerts pending review.</span>
                  <span className="font-medium text-amber-900">Acknowledge this alert to inspect next.</span>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowModal(false)}
                className="text-xs text-slate-600"
              >
                Close
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => handleAcknowledge(primaryAlert.id)}
                  className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Acknowledge Threat
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
