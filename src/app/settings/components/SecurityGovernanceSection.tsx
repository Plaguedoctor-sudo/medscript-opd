'use client';

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import {
  Loader2,
  Stethoscope,
  Lock,
  KeyRound,
  Shield,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Users,
  Smartphone,
  AlertTriangle,
} from "lucide-react";
import { updateSecuritySettings } from "@/app/login/actions";
import type { SecurityConfigSummary } from "./types";

interface SecurityGovernanceSectionProps {
  securityConfig: SecurityConfigSummary;
  mfaEnabled: boolean;
  autoLockMinutes: number;
  onAutoLockMinutesChange: (value: number) => void;
  stepUpMfa: string;
  onStepUpMfaChange: (value: string) => void;
  onOpenMfaModal: () => void;
}

export function SecurityGovernanceSection({
  securityConfig,
  mfaEnabled,
  autoLockMinutes,
  onAutoLockMinutesChange,
  stepUpMfa,
  onStepUpMfaChange,
  onOpenMfaModal,
}: SecurityGovernanceSectionProps) {
  const router = useRouter();
  const [securityEnabled, setSecurityEnabled] = useState(securityConfig.securityEnabled);
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [rbacEnabled, setRbacEnabled] = useState(Boolean(securityConfig.rbacEnabled));
  const [staffPin, setStaffPin] = useState("");
  const [confirmStaffPin, setConfirmStaffPin] = useState("");
  const [rotationDays, setRotationDays] = useState<number>(securityConfig.rotationDays ?? 90);
  const [minPinLength, setMinPinLength] = useState<number>(securityConfig.minPinLength ?? 4);
  const [enforceComplexity, setEnforceComplexity] = useState<boolean>(Boolean(securityConfig.enforceComplexity));

  const [isSavingSecurity, startSecurityTransition] = useTransition();

  function handleSaveSecurity(e: React.FormEvent) {
    e.preventDefault();
    startSecurityTransition(async () => {
      const res = await updateSecuritySettings(
        securityEnabled,
        pin,
        confirmPin,
        autoLockMinutes,
        staffPin,
        confirmStaffPin,
        rbacEnabled,
        rotationDays,
        minPinLength,
        enforceComplexity,
        stepUpMfa.trim()
      );
      if (res.success) {
        toast.show({
          title: "Security Settings Updated",
          description: res.message,
          type: "success",
        });
        setPin("");
        setConfirmPin("");
        setStaffPin("");
        setConfirmStaffPin("");
        router.refresh();
      } else {
        toast.show({
          title: "Security Update Failed",
          description: res.message,
          type: "error",
        });
      }
    });
  }


  return (
    <>
      {/* 2. SECURITY & CONSULTATION DESK PIN LOCK */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <CardTitle className="text-xl">Consultation Desk Security & Governance</CardTitle>
                <CardDescription className="text-xs">
                  Protect patient records, restrict clinical rights, enforce MFA, and govern password rotation.
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {mfaEnabled && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  <Smartphone className="w-3.5 h-3.5 text-indigo-600" /> 2FA Active
                </span>
              )}
              {securityConfig.pinExpired && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> PIN Expired
                </span>
              )}
              {securityConfig.securityEnabled ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5" /> Desk Protected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                  <ShieldAlert className="w-3.5 h-3.5" /> Direct Access
                </span>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveSecurity} className="space-y-5">
            {securityConfig.pinExpired && (
              <div className="text-xs text-amber-900 bg-amber-50 border border-amber-300 rounded-xl p-3.5 flex items-start gap-2.5 animate-in fade-in">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-bold text-amber-950">Mandatory PIN Rotation Due</p>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    Doctor Master PIN has reached the {rotationDays}-day mandatory rotation threshold ({securityConfig.daysSincePinUpdate ?? 0} days active). Please set a new PIN below to remain compliant.
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-1.5 p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/40">
              <Label htmlFor="stepUpMfa" className="text-xs font-semibold text-indigo-900">
                Step-up Authenticator Code
              </Label>
              <Input
                id="stepUpMfa"
                value={stepUpMfa}
                onChange={(e) => onStepUpMfaChange(e.target.value)}
                placeholder="6-digit code or recovery code (required for sensitive changes)"
                className="h-9 font-mono"
              />
              <p className="text-[11px] text-indigo-800">
                Required to change security settings, export the audit trail, create snapshots, or restore a database.
              </p>
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-slate-900">
                  Enable PIN Protection
                </div>
                <div className="text-xs text-slate-500">
                  Requires entering your secret PIN to access dashboard, patients, and prescriptions.
                </div>
              </div>
              <input
                type="checkbox"
                id="securityToggle"
                checked={securityEnabled}
                onChange={(e) => setSecurityEnabled(e.target.checked)}
                className="w-5 h-5 accent-indigo-600 cursor-pointer rounded"
              />
            </div>

            {securityConfig.pinConfigured && (
              <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>Doctor PIN is active. Enter a new PIN below only if you wish to change or rotate it.</span>
                </div>
                <span className="text-[11px] text-emerald-800 font-mono shrink-0">
                  Rotated {securityConfig.daysSincePinUpdate ?? 0}d ago
                </span>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Stethoscope className="w-3.5 h-3.5 text-indigo-600" />
                <span>Doctor Master PIN (Full Clinical Prescribing Authority)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="pin" className="text-xs font-medium">
                    {securityConfig.pinConfigured
                      ? `Change Doctor PIN (${minPinLength} to 8 digits)`
                      : `Set Doctor PIN (${minPinLength} to 8 digits) *`}
                  </Label>
                  <Input
                    id="pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder={securityConfig.pinConfigured ? "Leave blank to keep current PIN" : `e.g. ${'123456'.slice(0, minPinLength)}`}
                    className="font-mono text-center tracking-widest"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPin" className="text-xs font-medium">
                    Confirm Doctor PIN
                  </Label>
                  <Input
                    id="confirmPin"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Repeat Doctor PIN"
                    className="font-mono text-center tracking-widest"
                  />
                </div>
              </div>
            </div>

            {/* Multi-Factor Authentication (MFA / 2FA) */}
            <div className="pt-2 border-t border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-100 gap-3">
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-indigo-600" />
                    Multi-Factor Authentication (RFC 6238 TOTP 2FA)
                  </div>
                  <div className="text-xs text-slate-500">
                    Two-step verification requiring your Doctor PIN plus a 6-digit Authenticator App code (or offline emergency backup codes).
                  </div>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                  <Button
                    type="button"
                    variant={mfaEnabled ? "outline" : "default"}
                    size="sm"
                    onClick={() => onOpenMfaModal()}
                    className={mfaEnabled ? "text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50" : "text-xs bg-indigo-600 hover:bg-indigo-700 text-white"}
                  >
                    {mfaEnabled ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Manage 2FA / Emergency Codes
                      </>
                    ) : (
                      <>
                        <Shield className="w-3.5 h-3.5" /> Set Up Two-Factor (2FA)
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>

            {/* Credential Governance & Password Policies */}
            <div className="pt-2 border-t border-slate-200 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                <span>Password & Credential Governance Policies</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="rotationDays" className="text-xs font-medium flex items-center justify-between">
                    <span>Mandatory PIN Rotation Interval</span>
                    <span className="text-[10px] text-slate-400 font-normal">
                      Last rotated {securityConfig.daysSincePinUpdate ?? 0}d ago
                    </span>
                  </Label>
                  <select
                    id="rotationDays"
                    value={rotationDays}
                    onChange={(e) => setRotationDays(Number(e.target.value))}
                    className="w-full h-9 px-3 py-1.5 text-xs rounded-md border border-slate-200 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value={60}>Mandatory rotation every 60 days</option>
                    <option value={90}>Mandatory rotation every 90 days (Healthcare EMR Standard)</option>
                    <option value={180}>Mandatory rotation every 180 days (6 Months)</option>
                    <option value={365}>Mandatory rotation every 365 days (1 Year)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="minPinLength" className="text-xs font-medium">
                    Enforced Minimum PIN Length
                  </Label>
                  <select
                    id="minPinLength"
                    value={minPinLength}
                    onChange={(e) => setMinPinLength(Number(e.target.value))}
                    className="w-full h-9 px-3 py-1.5 text-xs rounded-md border border-slate-200 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value={4}>Minimum 4 digits (Standard)</option>
                    <option value={6}>Minimum 6 digits (Enhanced Security Recommended)</option>
                    <option value={8}>Minimum 8 digits (Maximum Security)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                <input
                  type="checkbox"
                  id="complexityToggle"
                  checked={enforceComplexity}
                  onChange={(e) => setEnforceComplexity(e.target.checked)}
                  className="w-4 h-4 accent-indigo-600 cursor-pointer rounded"
                />
                <label htmlFor="complexityToggle" className="cursor-pointer text-slate-700">
                  <span className="font-semibold text-slate-900">Enforce PIN Character Complexity</span>: Disallows predictable sequential patterns (e.g. 1234, 4321) and repetitive digits (e.g. 1111, 0000).
                </label>
              </div>
            </div>

            {/* Multi-Role Staff Access Control (RBAC) */}
            <div className="pt-2 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-amber-600" />
                    Role-Based Access Control (Front Desk / Receptionist PIN)
                  </div>
                  <div className="text-xs text-slate-500">
                    Enables a dedicated PIN for front desk staff to register patients and search demographics without clinical prescribing rights.
                  </div>
                </div>
                <input
                  type="checkbox"
                  id="rbacToggle"
                  checked={rbacEnabled}
                  onChange={(e) => setRbacEnabled(e.target.checked)}
                  className="w-5 h-5 accent-indigo-600 cursor-pointer rounded"
                />
              </div>

              {rbacEnabled && (
                <div className="space-y-3 p-4 rounded-xl border border-amber-200 bg-amber-50/40 animate-in fade-in">
                  {securityConfig.staffPinConfigured && (
                    <div className="text-xs text-amber-900 bg-amber-100/70 border border-amber-300/80 rounded-lg p-2.5 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-amber-700" />
                      <span>A Staff PIN is currently configured. Enter a new PIN below only if you wish to change it.</span>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="staffPin" className="text-xs font-medium">
                        {securityConfig.staffPinConfigured ? `Change Staff PIN (${minPinLength} to 8 digits)` : `Set Staff PIN (${minPinLength} to 8 digits) *`}
                      </Label>
                      <Input
                        id="staffPin"
                        type="password"
                        inputMode="numeric"
                        maxLength={8}
                        value={staffPin}
                        onChange={(e) => setStaffPin(e.target.value.replace(/[^\d]/g, ''))}
                        placeholder={securityConfig.staffPinConfigured ? "Leave blank to keep" : `e.g. ${'567890'.slice(0, minPinLength)}`}
                        className="font-mono text-center tracking-widest bg-white"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="confirmStaffPin" className="text-xs font-medium">
                        Confirm Staff PIN
                      </Label>
                      <Input
                        id="confirmStaffPin"
                        type="password"
                        inputMode="numeric"
                        maxLength={8}
                        value={confirmStaffPin}
                        onChange={(e) => setConfirmStaffPin(e.target.value.replace(/[^\d]/g, ''))}
                        placeholder="Repeat Staff PIN"
                        className="font-mono text-center tracking-widest bg-white"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-amber-800">
                    Front desk staff logging in with this PIN can register new patients and search records, but are strictly blocked from creating prescriptions or altering clinic settings.
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-1.5 pt-1">
              <Label htmlFor="autoLockMinutes" className="text-xs font-medium flex items-center justify-between">
                <span>Inactivity Screen Auto-Lock</span>
                <span className="text-[11px] text-slate-500 font-normal">Locks desk if no keyboard or mouse activity</span>
              </Label>
              <select
                id="autoLockMinutes"
                value={autoLockMinutes}
                onChange={(e) => onAutoLockMinutesChange(Number(e.target.value))}
                className="w-full h-10 px-3 py-2 text-xs rounded-md border border-slate-200 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              >
                <option value={5}>5 minutes (High Security / Fast Auto-Lock)</option>
                <option value={10}>10 minutes</option>
                <option value={15}>15 minutes (Standard Clinical OPD Practice)</option>
                <option value={30}>30 minutes</option>
                <option value={60}>60 minutes</option>
                <option value={0}>Disabled (Manual Lock Desk button only)</option>
              </select>
              <p className="text-[11px] text-slate-500">
                Prevents patients or visitors from viewing confidential charts and vitals when you step away from your desk.
              </p>
            </div>

            <Button
              type="submit"
              disabled={isSavingSecurity}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold gap-2 shadow-xs"
            >
              {isSavingSecurity ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Saving Security Settings...
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" /> Save Security Settings
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

    </>
  );
}
