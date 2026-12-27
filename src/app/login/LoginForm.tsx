'use client';

import { useState, useTransition, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { loginWithCredentials, loginWithPin, setupInitialAdminAccount } from './actions';
import { isPinKeyAllowed, parseLockoutSeconds, setupPasswordHints } from './_lib/login-ui-helpers';
import { SafeStaffUser, UserRole } from '@/types';
import {
  KeyRound,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Stethoscope,
  HeartPulse,
  ClipboardList,
  FlaskConical,
  Eye,
  EyeOff,
  User,
  ShieldAlert,
  Loader2,
  Sparkles,
  Pill,
  Wrench,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { IconBadge } from '@/components/ui/icon-badge';
import { MedScriptSymbol } from '@/components/MedScriptSymbol';

interface LoginFormProps {
  doctorName: string;
  clinicName: string;
  initialStaffUsers?: SafeStaffUser[];
  setupRequired?: boolean;
  pinConfigured?: boolean;
  staffPinConfigured?: boolean;
  isDoctorPinActive24h?: boolean;
  isStaffPinActive24h?: boolean;
  doctorPinHoursRemaining?: number;
  staffPinHoursRemaining?: number;
  initialRedirectUrl?: string;
  initialError?: string;
}

// Defense in depth: server actions already restrict redirects to local paths,
// but never send an unvalidated value to the navigation sink.
function safeRedirectUrl(url?: string | null): string {
  return url && url.startsWith('/') && !url.startsWith('//') ? url : '/';
}

export function LoginForm({
  doctorName,
  clinicName,
  initialStaffUsers = [],
  setupRequired = false,
  pinConfigured = true,
  isDoctorPinActive24h = false,
  isStaffPinActive24h = false,
  doctorPinHoursRemaining = 0,
  staffPinHoursRemaining = 0,
  initialRedirectUrl = '/',
  initialError = '',
}: LoginFormProps) {
  const searchParams = useSearchParams();
  const redirectUrl = searchParams?.get('redirect') || initialRedirectUrl || '/';

  // Automated client-side upgrade to HTTPS if on HTTP
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.location.protocol === 'http:' &&
      !window.location.search.includes('no_ssl=true')
    ) {
      window.location.href = window.location.href.replace('http:', 'https:');
    }
  }, []);

  // Initial Admin Provisioning State (when no active admin password exists)
  const [setupDoctorName, setSetupDoctorName] = useState(doctorName || '');
  const [setupLoginId, setSetupLoginId] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');
  const [showSetupPassword, setShowSetupPassword] = useState(false);

  const hasActivePinWindow = Boolean(isDoctorPinActive24h || isStaffPinActive24h);
  const maxHoursRemaining = Math.max(doctorPinHoursRemaining || 0, staffPinHoursRemaining || 0);

  // Mode: 'PIN' (quick desk PIN) or 'CREDENTIALS' (individual login ID & password)
  const [mode, setMode] = useState<'CREDENTIALS' | 'PIN'>(
    !pinConfigured || !hasActivePinWindow ? 'CREDENTIALS' : 'PIN'
  );

  // Credential inputs
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Selected persona card
  const [selectedLoginId, setSelectedLoginId] = useState<string | null>(null);

  // Category filter for staff personas
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // PIN inputs
  const [pin, setPin] = useState('');
  const [requiresMfa, setRequiresMfa] = useState(false);
  const [mfaCode, setMfaCode] = useState('');

  // Second factor for individual (Login ID + Password) credential login
  const [credentialRequiresMfa, setCredentialRequiresMfa] = useState(false);
  const [credentialMfaCode, setCredentialMfaCode] = useState('');


  const [error, setError] = useState<string | null>(initialError || null);
  const [isPending, startTransition] = useTransition();
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  // Cooldown after server-reported lockouts prevents accidental retry storms.
  // The server remains the authority; this only pauses the local submit button.
  useEffect(() => {
    if (cooldownUntil <= 0) return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      setCooldownSeconds(remaining);
      if (remaining === 0) {
        setCooldownUntil(0);
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  // Focus the primary field when switching login modes (keyboard-friendly).
  useEffect(() => {
    if (setupRequired) return;
    const target = mode === 'PIN' ? 'pin-input' : 'login-id-input';
    document.getElementById(target)?.focus();
  }, [mode, setupRequired]);

  const showAuthError = (message: string | null | undefined) => {
    const text = message || 'Authentication failed. Please check your credentials.';
    setError(text);
    const lockout = parseLockoutSeconds(text);
    if (lockout > 0) {
      setCooldownUntil(Date.now() + lockout * 1000);
      setCooldownSeconds(lockout);
    }
  };

  const clearAuthError = () => {
    setError(null);
    setCooldownUntil(0);
    setCooldownSeconds(0);
  };

  const handleCapsLockKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const submitLocked = isPending || cooldownSeconds > 0;

  // Filter staff personas
  const filteredStaff = initialStaffUsers.filter((u) => {
    if (categoryFilter === 'ALL') return true;
    if (categoryFilter === 'DOCTOR') return u.role === 'admin_doctor' || u.role === 'doctor';
    if (categoryFilter === 'NURSE') return u.role === 'nurse';
    if (categoryFilter === 'PHARMACIST') return u.role === 'pharmacist';
    if (categoryFilter === 'MANAGER') return u.role === 'manager';
    if (categoryFilter === 'RECEPTIONIST') return u.role === 'receptionist';
    if (categoryFilter === 'LAB_TECHNICIAN') return u.role === 'lab_technician';
    return true;
  });

  const handleSelectPersona = (staff: SafeStaffUser) => {
    clearAuthError();
    setSelectedLoginId(staff.loginId);
    setLoginId(staff.loginId);
    setPassword('');
    setTimeout(() => {
      document.getElementById('login-password-input')?.focus();
    }, 50);
  };

  const handleCredentialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLocked) return;
    if (!loginId.trim() || !password.trim()) {
      setError('Please enter both your Login ID and Password.');
      return;
    }

    clearAuthError();
    startTransition(async () => {
      const res = await loginWithCredentials(
        loginId.trim(),
        password.trim(),
        redirectUrl,
        credentialRequiresMfa ? credentialMfaCode.trim() : undefined
      );
      if (res.requiresMfa) {
        setCredentialRequiresMfa(true);
        showAuthError(res.error);
      } else if (!res.success) {
        setCredentialRequiresMfa(false);
        setCredentialMfaCode('');
        showAuthError(res.error);
      } else {
        window.location.href = safeRedirectUrl(res.redirectUrl);
      }
    });
  };

  const handlePinSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitLocked) return;
    const cleanPin = pin.trim();
    if (!cleanPin) {
      setError('Please enter your consultation desk PIN.');
      return;
    }

    clearAuthError();
    startTransition(async () => {
      const res = await loginWithPin(cleanPin, redirectUrl, requiresMfa ? mfaCode.trim() : undefined);
      if (res.requiresMfa) {
        setRequiresMfa(true);
        showAuthError(res.error);
      } else if (!res.success) {
        showAuthError(res.error);
        if (!requiresMfa) setPin('');
      } else {
        window.location.href = safeRedirectUrl(res.redirectUrl);
      }
    });
  };

  const handleSetupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLocked) return;
    if (!setupLoginId.trim() || !setupPassword.trim()) {
      setError('Please provide both an Administrator Login ID and Password.');
      return;
    }
    if (setupPassword !== setupConfirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    clearAuthError();
    startTransition(async () => {
      const res = await setupInitialAdminAccount(
        setupLoginId,
        setupPassword,
        setupConfirmPassword,
        setupDoctorName
      );
      if (!res.success) {
        showAuthError(res.error);
      } else {
        window.location.href = safeRedirectUrl(res.redirectUrl);
      }
    });
  };

  const getRoleIcon = (role: UserRole) => {
    switch (role) {
      case 'admin_doctor':
        return <IconBadge icon={ShieldAlert} tone="violet" size="md" />;
      case 'doctor':
        return <IconBadge icon={Stethoscope} tone="sky" size="md" />;
      case 'nurse':
        return <IconBadge icon={HeartPulse} tone="rose" size="md" />;
      case 'lab_technician':
        return <IconBadge icon={FlaskConical} tone="cyan" size="md" />;
      case 'pharmacist':
        return <IconBadge icon={Pill} tone="emerald" size="md" />;
      case 'manager':
        return <IconBadge icon={Wrench} tone="orange" size="md" />;
      case 'receptionist':
      default:
        return <IconBadge icon={ClipboardList} tone="amber" size="md" />;
    }
  };

  const getRoleBadgeClasses = (role: UserRole) => {
    switch (role) {
      case 'admin_doctor':
        return 'bg-violet-50 text-violet-900 border-violet-200 font-semibold';
      case 'doctor':
        return 'bg-blue-50 text-blue-900 border-blue-200 font-semibold';
      case 'nurse':
        return 'bg-rose-50 text-rose-900 border-rose-200 font-semibold';
      case 'lab_technician':
        return 'bg-cyan-50 text-cyan-900 border-cyan-200 font-semibold';
      case 'pharmacist':
        return 'bg-emerald-50 text-emerald-900 border-emerald-200 font-semibold';
      case 'manager':
        return 'bg-orange-50 text-orange-900 border-orange-200 font-semibold';
      case 'receptionist':
      default:
        return 'bg-amber-50 text-amber-900 border-amber-200 font-semibold';
    }
  };

  const getRoleTitle = (role: UserRole) => {
    switch (role) {
      case 'admin_doctor':
        return 'Admin Doctor • Full Authorities';
      case 'doctor':
        return 'Doctor • Clinical';
      case 'nurse':
        return 'Nurse • Inpatient Care';
      case 'lab_technician':
        return 'Lab Technician • Pathology';
      case 'pharmacist':
        return 'Pharmacist • Dispensing';
      case 'manager':
        return 'Hospital Manager • Stores & Assets';
      case 'receptionist':
      default:
        return 'Receptionist • Front Desk';
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto bg-white rounded-3xl shadow-xl border border-teal-200/80 overflow-hidden relative z-10">
      {/* Clinic Header Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-cyan-600 to-emerald-500 p-6 text-white text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-teal-700/40 relative overflow-hidden">
        <div className="flex items-center gap-4 relative z-10">
          <div className="p-1 bg-white/15 rounded-2xl backdrop-blur-xs border border-white/25 shadow-md">
            <MedScriptSymbol size="lg" variant="vibrant" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white drop-shadow-xs">{clinicName}</h1>
            <p className="text-cyan-50 text-xs sm:text-sm font-medium mt-0.5">
              Multi-Role Hospital Consultation &amp; EMR Portal • {doctorName}
            </p>
          </div>
        </div>

        {!setupRequired && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={mode === 'CREDENTIALS'}
              onClick={() => {
                clearAuthError();
                setMode(mode === 'CREDENTIALS' ? 'PIN' : 'CREDENTIALS');
              }}
              className="px-3.5 py-1.5 bg-white/20 hover:bg-white/30 text-white border border-white/30 text-xs font-semibold rounded-lg cursor-pointer flex items-center gap-1.5 transition-colors"
            >
              {mode === 'CREDENTIALS' ? (
                <>
                  <KeyRound className="w-3.5 h-3.5" /> Switch to Desk PIN
                </>
              ) : (
                <>
                  <User className="w-3.5 h-3.5" /> Staff Login ID &amp; Password
                </>
              )}
            </button>
          </div>
        )}
      </div>

      <div className="p-6 sm:p-8">
        {!setupRequired && (
          <div role="tablist" aria-label="Login method" className="flex p-1 bg-gradient-to-r from-sky-50 to-teal-50 rounded-xl mb-6 max-w-md mx-auto border border-sky-200">
            <button
              type="button"
              id="tab-pin"
              role="tab"
              aria-selected={mode === 'PIN'}
              aria-controls="login-panel"
              onClick={() => { clearAuthError(); setMode('PIN'); }}
              className={`flex-1 py-2 px-4 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer ${
                mode === 'PIN'
                  ? 'bg-gradient-to-r from-[#0b3c5d] to-[#0e7490] text-white shadow-md'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              <KeyRound className="w-4 h-4" /> Desk Access PIN
            </button>
            <button
              type="button"
              id="tab-credentials"
              role="tab"
              aria-selected={mode === 'CREDENTIALS'}
              aria-controls="login-panel"
              onClick={() => { clearAuthError(); setMode('CREDENTIALS'); }}
              className={`flex-1 py-2 px-4 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer ${
                mode === 'CREDENTIALS'
                  ? 'bg-gradient-to-r from-[#0b3c5d] to-[#0e7490] text-white shadow-md'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              <User className="w-4 h-4" /> Staff ID &amp; Password
            </button>
          </div>
        )}
        {error && (
          <div role="alert" aria-live="assertive" className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5 animate-in fade-in-50">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed font-medium">
              <div>{error}</div>
              {cooldownSeconds > 0 && (
                <div className="mt-1 text-[11px] text-red-600">
                  Please wait {cooldownSeconds}s before trying again.
                </div>
              )}
            </div>
          </div>
        )}

        <div id="login-panel" aria-busy={isPending} className="contents">
        {setupRequired ? (
          <div className="max-w-xl mx-auto space-y-6">
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1.5">
              <div className="font-bold flex items-center gap-1.5 text-amber-950">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                Hardened Sovereign Setup • Default Credentials Permanently Eliminated
              </div>
              <p className="leading-relaxed text-amber-800">
                MedScript OPD does not ship with default administrator passwords. Please initialize your Chief Medical Officer / Admin Doctor credentials.
              </p>
            </div>

            <form onSubmit={handleSetupSubmit} className="space-y-4 bg-slate-50/70 p-6 rounded-2xl border border-slate-200">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Administrator Full Name</Label>
                <Input
                  value={setupDoctorName}
                  onChange={(e) => setSetupDoctorName(e.target.value)}
                  placeholder="e.g. Dr. Anjali Sharma"
                  className="h-10 text-xs font-medium bg-white"
                  disabled={submitLocked}
                  autoComplete="name"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Custom Admin Login ID</Label>
                <Input
                  value={setupLoginId}
                  onChange={(e) => setSetupLoginId(e.target.value)}
                  placeholder="e.g. dranjali, admin"
                  className="h-10 text-xs font-medium bg-white"
                  disabled={submitLocked}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  autoFocus
                />
                <p className="text-[11px] text-slate-500">Only letters, numbers, hyphens, and underscores.</p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-slate-700">Strong Admin Password</Label>
                  <button
                    type="button"
                    aria-label={showSetupPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showSetupPassword}
                    onClick={() => setShowSetupPassword(!showSetupPassword)}
                    className="text-[11px] text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1 cursor-pointer"
                  >
                    {showSetupPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    {showSetupPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                <Input
                  type={showSetupPassword ? 'text' : 'password'}
                  value={setupPassword}
                  onChange={(e) => setSetupPassword(e.target.value)}
                  onKeyDown={handleCapsLockKey}
                  onKeyUp={handleCapsLockKey}
                  placeholder="Minimum 8 characters (letters + numbers)"
                  className="h-10 text-xs font-medium bg-white"
                  disabled={submitLocked}
                  autoComplete="new-password"
                  required
                />
                {capsLockOn && (
                  <p className="text-[11px] font-semibold text-amber-700" role="status">
                    Caps Lock is on — check before continuing.
                  </p>
                )}
                <ul className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[11px]" aria-label="Password requirements">
                  {setupPasswordHints(setupPassword, setupConfirmPassword).map((hint) => (
                    <li key={hint.label} className={hint.met ? 'text-emerald-700' : 'text-slate-500'}>
                      {hint.met ? '✓' : '○'} {hint.label}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Confirm Password</Label>
                <Input
                  type={showSetupPassword ? 'text' : 'password'}
                  value={setupConfirmPassword}
                  onChange={(e) => setSetupConfirmPassword(e.target.value)}
                  onKeyDown={handleCapsLockKey}
                  onKeyUp={handleCapsLockKey}
                  placeholder="Re-enter password"
                  className="h-10 text-xs font-medium bg-white"
                  disabled={submitLocked}
                  autoComplete="new-password"
                  required
                />
              </div>

              <Button
                type="submit"
                disabled={submitLocked}
                className="w-full h-11 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-2xs transition-all flex items-center justify-center gap-2"
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Provisioning Administrator...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" /> Initialize Sovereign Account & Sign In
                  </>
                )}
              </Button>

              <div className="pt-2 text-center text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Protected by memory-hard scrypt KDF encryption. Factory defaults banned.</span>
              </div>
            </form>
          </div>
        ) : mode === 'CREDENTIALS' ? (
          <div className={initialStaffUsers.length > 0 ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-start' : 'max-w-md mx-auto'}>
            {/* Left Column: Direct Login ID & Password Form */}
            <div className={`${initialStaffUsers.length > 0 ? 'lg:col-span-5 ' : ''}bg-gradient-to-br from-sky-50/80 via-white to-teal-50/60 p-6 rounded-2xl border border-sky-200 shadow-sm space-y-5`}>
              <div>
                <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <User className="w-4 h-4 text-indigo-600" /> Staff Credential Login
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Sign in with your individual staff Login ID and password to access authorized clinical and administrative modules.
                </p>
              </div>

              <form onSubmit={handleCredentialSubmit} className="space-y-4">
                <input type="hidden" name="redirect" value={redirectUrl} />
                <div className="space-y-1.5">
                  <Label htmlFor="login-id-input" className="text-xs font-semibold text-slate-700">Login ID / Username</Label>
                  <Input
                    id="login-id-input"
                    name="loginId"
                    value={loginId}
                    onChange={(e) => {
                      setLoginId(e.target.value);
                      setSelectedLoginId(null);
                    }}
                    placeholder="Enter your assigned staff Login ID"
                    className="h-10 text-xs font-medium bg-white cursor-text"
                    disabled={submitLocked}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="login-password-input" className="text-xs font-semibold text-slate-700">Password</Label>
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-[11px] text-indigo-600 hover:text-indigo-800 flex items-center gap-1 font-medium cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <Input
                    id="login-password-input"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={handleCapsLockKey}
                    onKeyUp={handleCapsLockKey}
                    placeholder="Enter account password"
                    className="h-10 text-xs font-medium bg-white cursor-text"
                    disabled={submitLocked}
                    autoComplete="current-password"
                    required
                  />
                  {capsLockOn && (
                    <p className="text-[11px] font-semibold text-amber-700" role="status">
                      Caps Lock is on — passwords are case-sensitive.
                    </p>
                  )}
                </div>

                {credentialRequiresMfa && (
                  <div className="space-y-1.5 text-left p-3 rounded-xl border border-indigo-200 bg-indigo-50/60">
                    <Label htmlFor="credential-mfa-code" className="text-xs font-semibold text-indigo-900">
                      6-Digit Authenticator Code / Backup Code
                    </Label>
                    <Input
                      id="credential-mfa-code"
                      name="mfaCode"
                      type="text"
                      value={credentialMfaCode}
                      onChange={(e) => setCredentialMfaCode(e.target.value)}
                      placeholder="123456"
                      maxLength={16}
                      className="w-full h-10 text-center text-base font-mono tracking-widest bg-white cursor-text"
                      disabled={submitLocked}
                      autoComplete="one-time-code"
                      autoCapitalize="none"
                      spellCheck={false}
                      autoFocus
                    />
                    <p className="text-[10px] text-indigo-700 leading-tight">
                      2FA is active on this account. Enter your 6-digit authenticator code or a backup code.
                    </p>
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={submitLocked}
                  className="w-full h-11 bg-gradient-to-r from-[#0b3c5d] via-[#0e7490] to-[#10b981] hover:brightness-110 text-white font-semibold text-xs rounded-xl shadow-md gap-2 mt-2 cursor-pointer transition-all"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Authenticating...
                    </>
                  ) : cooldownSeconds > 0 ? (
                    <>
                      <Clock className="w-4 h-4" /> Wait {cooldownSeconds}s before retry
                    </>
                  ) : (
                    <>
                      Sign In to Consultation Desk <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </Button>
              </form>

              <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-500 leading-normal flex items-start gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Protected by memory-hard scrypt KDF encryption and session rate-limiting.</span>
              </div>
            </div>

            {/* Right Column: Persona Quick-Picker Categories (only shown when already authenticated) */}
            {initialStaffUsers.length > 0 && (
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-purple-600" /> Select Staff Role & Persona
                  </h3>
                  <p className="text-xs text-slate-500">
                    Click any staff member to select your account profile, then enter your confidential password.
                  </p>
                </div>
              </div>

              {/* Category Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-gradient-to-r from-sky-50 via-indigo-50/70 to-emerald-50 rounded-xl border border-sky-200/80 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('ALL')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${categoryFilter === 'ALL' ? 'bg-gradient-to-r from-blue-600 to-teal-600 text-white shadow-xs' : 'text-slate-600 hover:bg-white/80 hover:text-slate-900'}`}
                >
                  All Staff
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('DOCTOR')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${categoryFilter === 'DOCTOR' ? 'bg-indigo-600 text-white shadow-xs' : 'text-indigo-700 hover:bg-white/80'}`}
                >
                  Doctors
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('NURSE')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${categoryFilter === 'NURSE' ? 'bg-rose-600 text-white shadow-xs' : 'text-rose-700 hover:bg-white/80'}`}
                >
                  Nursing
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('PHARMACIST')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${categoryFilter === 'PHARMACIST' ? 'bg-emerald-600 text-white shadow-xs' : 'text-emerald-700 hover:bg-white/80'}`}
                >
                  Pharmacy
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('MANAGER')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${categoryFilter === 'MANAGER' ? 'bg-orange-600 text-white shadow-xs' : 'text-orange-700 hover:bg-white/80'}`}
                >
                  Store / Manager
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('RECEPTIONIST')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${categoryFilter === 'RECEPTIONIST' ? 'bg-amber-600 text-white shadow-xs' : 'text-amber-700 hover:bg-white/80'}`}
                >
                  Reception & Billing
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('LAB_TECHNICIAN')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${categoryFilter === 'LAB_TECHNICIAN' ? 'bg-cyan-600 text-white shadow-xs' : 'text-cyan-700 hover:bg-white/80'}`}
                >
                  Laboratory
                </button>
              </div>

              {/* Staff Persona Cards Grid */}
              {filteredStaff.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[380px] overflow-y-auto pr-1">
                  {filteredStaff.map((staff) => {
                    const isSelected = selectedLoginId === staff.loginId;
                    return (
                      <button
                        type="button"
                        key={staff.id}
                        aria-pressed={isSelected}
                        aria-label={`Select ${staff.name} (${getRoleTitle(staff.role)})`}
                        onClick={() => handleSelectPersona(staff)}
                        className={`w-full cursor-pointer p-3.5 rounded-2xl border transition-all text-left flex flex-col justify-between ${
                          isSelected
                            ? 'border-teal-500 bg-teal-50/70 ring-2 ring-teal-400/30 shadow-sm'
                            : 'border-teal-100 bg-white hover:border-teal-400 hover:bg-teal-50/40 shadow-sm'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-2.5">
                              {getRoleIcon(staff.role)}
                              <div>
                                <div className="font-bold text-xs text-slate-900 leading-tight">
                                  {staff.name}
                                </div>
                                <div className="text-[10px] text-slate-500 leading-tight">
                                  {staff.subRole || staff.department || 'Staff'}
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${getRoleBadgeClasses(staff.role)}`}
                            >
                              {getRoleTitle(staff.role)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-500">
                          <span>ID: <strong className="text-slate-800">{staff.loginId}</strong></span>
                          <span className="text-[10px] text-indigo-600 font-semibold font-sans">
                            {isSelected ? '✓ Selected' : 'Click to select'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-2xl text-slate-500 text-xs space-y-2">
                  <ShieldCheck className="w-7 h-7 text-indigo-500 mx-auto" />
                  <p className="font-bold text-slate-700">No additional staff personas registered</p>
                  <p className="text-slate-500 max-w-xs mx-auto">
                    Sign in with your Administrator credentials on the left, or add authorized staff members in Clinic Settings.
                  </p>
                </div>
              )}
            </div>
            )}
          </div>
        ) : !pinConfigured ? (
          /* PIN Entry Mode — When PIN is not yet set or default was eliminated */
          <div className="max-w-sm mx-auto p-6 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-4">
            <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl mx-auto flex items-center justify-center border border-indigo-100 shadow-2xs">
              <KeyRound className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">No Desk PIN Currently Configured</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Default factory PINs have been permanently eliminated for security compliance. Please sign in with your Staff ID &amp; Password. You can configure a custom sovereign desk PIN anytime in Clinic Settings.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => { clearAuthError(); setMode('CREDENTIALS'); }}
              className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer transition-all gap-1.5"
            >
              <User className="w-4 h-4" /> Sign In with Staff ID &amp; Password
            </Button>
          </div>
        ) : !hasActivePinWindow ? (
          /* PIN Entry Mode — When 24-hour authorization window has expired */
          <div className="max-w-sm mx-auto p-6 bg-amber-50/80 border border-amber-200 rounded-2xl text-center space-y-4">
            <div className="w-12 h-12 bg-amber-100 text-amber-800 rounded-2xl mx-auto flex items-center justify-center border border-amber-300 shadow-2xs">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">24-Hour Desk PIN Window Expired</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                For clinical security, desk PIN access is only authorized for <strong>24 hours</strong> following a successful login with your <strong>Staff ID &amp; Password</strong>.
              </p>
              <p className="text-[11px] text-amber-800 font-medium mt-1">
                Please sign in with your Staff ID &amp; Password to re-activate your role&apos;s 24-hour Desk PIN window.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => { clearAuthError(); setMode('CREDENTIALS'); }}
              className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer transition-all gap-1.5"
            >
              <User className="w-4 h-4" /> Sign In with Staff ID &amp; Password
            </Button>
          </div>
        ) : (
          /* PIN Entry Mode — Touch-Optimised Numpad */
          <div className="max-w-sm mx-auto space-y-4 text-center">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 font-semibold mb-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <Clock className="w-3.5 h-3.5 text-emerald-600" />
                <span>24h Desk PIN Active ({maxHoursRemaining}h remaining)</span>
              </div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center justify-center gap-2">
                <KeyRound className="w-5 h-5 text-indigo-600" /> Consultation Desk PIN Access
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter your authorized consultation desk PIN to unlock.
              </p>
            </div>

            <form onSubmit={handlePinSubmit} className="space-y-4">
              <input type="hidden" name="redirect" value={redirectUrl} />
              
              {/* PIN display input */}
              <div className="relative">
                <input
                  id="pin-input"
                  name="pin"
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 16))}
                  onKeyDown={(e) => { if (!isPinKeyAllowed(e)) e.preventDefault(); }}
                  placeholder={pin ? '' : 'Enter your desk PIN'}
                  aria-label="Consultation desk PIN"
                  maxLength={16}
                  className="w-full h-14 text-center text-2xl font-mono tracking-[0.4em] bg-slate-50 border-2 border-slate-300 focus:border-indigo-500 focus:bg-white focus:outline-none rounded-xl text-slate-900 placeholder:text-slate-400 placeholder:tracking-normal placeholder:text-sm placeholder:font-sans transition-all cursor-text shadow-inner"
                  disabled={submitLocked}
                  autoComplete="off"
                  autoFocus
                  inputMode="numeric"
                />
                {pin.length > 0 && (
                  <button
                    type="button"
                    aria-label="Clear PIN"
                    onClick={() => setPin('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 text-xs font-bold px-2 py-1 rounded bg-slate-200 hover:bg-slate-300 cursor-pointer transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Touch-friendly numpad */}
              <div className="grid grid-cols-3 gap-2.5 max-w-[280px] mx-auto">
                {['1','2','3','4','5','6','7','8','9','C','0','⌫'].map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-label={key === 'C' ? 'Clear PIN' : key === '⌫' ? 'Delete last digit' : `Digit ${key}`}
                    disabled={submitLocked}
                    onClick={() => {
                      if (key === '⌫') setPin(p => p.slice(0, -1));
                      else if (key === 'C') setPin('');
                      else if (pin.length < 16) setPin(p => p + key);
                    }}
                    className={`h-12 rounded-xl font-bold text-lg select-none cursor-pointer flex items-center justify-center transition-all ${
                      key === 'C'
                        ? 'bg-gradient-to-br from-amber-100 to-orange-100 hover:from-amber-200 hover:to-orange-200 text-amber-900 border border-amber-300 active:scale-95 shadow-2xs'
                        : key === '⌫'
                        ? 'bg-gradient-to-br from-rose-100 to-pink-100 hover:from-rose-200 hover:to-pink-200 text-rose-800 border border-rose-200 active:scale-95 shadow-2xs'
                        : 'bg-gradient-to-b from-white to-sky-50/70 hover:from-sky-50 hover:to-teal-50 hover:border-teal-400 border border-sky-200/80 text-slate-900 active:scale-95 active:bg-teal-100 shadow-2xs hover:shadow-sm'
                    }`}
                  >
                    {key}
                  </button>
                ))}
              </div>

              {requiresMfa && (
                <div className="space-y-1.5 text-left max-w-[280px] mx-auto">
                  <Label className="text-xs font-semibold text-slate-700">6-Digit Authenticator Code / Backup Code</Label>
                  <input
                    name="mfaCode"
                    type="text"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder="123456 or backup code"
                    aria-label="6-digit authenticator code or backup code"
                    maxLength={16}
                    className="w-full h-10 text-center text-base font-mono tracking-widest bg-white border border-slate-300 rounded-xl focus:border-indigo-500 focus:outline-none cursor-text"
                    disabled={submitLocked}
                    autoComplete="one-time-code"
                    autoCapitalize="none"
                    spellCheck={false}
                    autoFocus
                  />
                </div>
              )}

              {/* Submit Button - ALWAYS CLICKABLE (NEVER disabled when empty!) */}
              <div className="max-w-[280px] mx-auto pt-1">
                <Button
                  type="submit"
                  disabled={submitLocked}
                  className="w-full h-12 bg-gradient-to-r from-blue-600 via-teal-600 to-emerald-600 hover:brightness-110 active:scale-[0.99] text-white font-bold text-sm rounded-xl shadow-md gap-2 cursor-pointer transition-all"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Verifying PIN...
                    </>
                  ) : cooldownSeconds > 0 ? (
                    <>
                      <Clock className="w-4 h-4" /> Wait {cooldownSeconds}s before retry
                    </>
                  ) : (
                    <>
                      Unlock Desk <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </Button>
              </div>

              <div className="pt-2 text-center text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Protected by memory-hard scrypt KDF encryption.</span>
              </div>
            </form>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
