'use client';

import React, { useState, useTransition } from 'react';
import { Package, Terminal, RefreshCw, ArrowUpCircle, ShieldCheck, CheckCircle2, AlertTriangle, Layers, Cpu, Database, Shield, HeartPulse, HardDrive, Sparkles, ChevronDown, ChevronUp, Laptop }  from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  SystemComponent,
  ComponentCategory,
  ComponentStatus,
} from '@/lib/system-upgrade';
import {
  checkComponentUpdatesAction,
  upgradeSingleComponentAction,
  upgradeAllComponentsAction,
} from '@/app/settings/upgrade-actions';

interface SystemComponentUpgradeCardProps {
  initialComponents: SystemComponent[];
  isDoctor: boolean;
}

export function SystemComponentUpgradeCard({
  initialComponents,
  isDoctor,
}: SystemComponentUpgradeCardProps) {
  const [components, setComponents] = useState<SystemComponent[]>(initialComponents);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [expandedChangelog, setExpandedChangelog] = useState<string | null>(null);
  const [terminalLogs, setTerminalLogs] = useState<string[]>([
    '$ medscript-apt ready',
    'System component package manager initialized (Linux DPKG/APT compatible).',
    'Ready to check repositories or deploy component upgrades.',
  ]);
  const [showTerminal, setShowTerminal] = useState(false);
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const [signatureInput, setSignatureInput] = useState('');
  const [isPending, startTransition] = useTransition();

  const totalCount = components.length;
  const upToDateCount = components.filter((c) => c.status === 'UP_TO_DATE').length;
  const updatesAvailable = components.filter((c) => c.status === 'UPDATE_AVAILABLE').length;
  const securityPatches = components.filter((c) => c.status === 'SECURITY_PATCH' || c.status === 'CRITICAL_UPDATE').length;
  const pendingTotal = updatesAvailable + securityPatches;

  const filteredComponents = components.filter((c) => {
    if (categoryFilter === 'ALL') return true;
    return c.category === categoryFilter;
  });

  const getCategoryIcon = (category: ComponentCategory) => {
    switch (category) {
      case 'CORE':
        return <Cpu className="w-4 h-4 text-indigo-600" />;
      case 'DATABASE':
        return <Database className="w-4 h-4 text-emerald-600" />;
      case 'SECURITY':
        return <Shield className="w-4 h-4 text-purple-600" />;
      case 'CLINICAL':
        return <HeartPulse className="w-4 h-4 text-rose-600" />;
      case 'HARDWARE':
        return <HardDrive className="w-4 h-4 text-amber-600" />;
      case 'RUNTIME':
        return <Laptop className="w-4 h-4 text-cyan-600" />;
      case 'UI':
      default:
        return <Layers className="w-4 h-4 text-blue-600" />;
    }
  };

  const getStatusBadge = (status: ComponentStatus) => {
    switch (status) {
      case 'SECURITY_PATCH':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
            <ShieldCheck className="w-3 h-3 text-purple-600" /> Security Patch
          </span>
        );
      case 'CRITICAL_UPDATE':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
            <AlertTriangle className="w-3 h-3 text-rose-600" /> Critical Update
          </span>
        );
      case 'UPDATE_AVAILABLE':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
            <ArrowUpCircle className="w-3 h-3 text-amber-600" /> Update Available
          </span>
        );
      case 'UP_TO_DATE':
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Up to Date
          </span>
        );
    }
  };

  const handleCheckUpdates = () => {
    if (!isDoctor) return;
    setActiveAction('check');
    setShowTerminal(true);

    startTransition(async () => {
      try {
        const result = await checkComponentUpdatesAction();
        setComponents(result.components);
        setTerminalLogs(result.aptOutput.split('\n'));
      } catch (err) {
        setTerminalLogs((prev) => [
          ...prev,
          `[ERROR] Failed to check for component updates: ${(err instanceof Error ? err.message : String(err))}`,
        ]);
      } finally {
        setActiveAction(null);
      }
    });
  };

  const parseBatchSignatures = (): Record<string, string> | undefined => {
    const clean = signatureInput.trim();
    if (!clean) return undefined;
    if (clean.startsWith('{')) {
      try {
        const parsed = JSON.parse(clean) as Record<string, string>;
        if (parsed && typeof parsed === 'object') return parsed;
      } catch {
        // Fallback to applying as single signature map for pending components
      }
    }
    const map: Record<string, string> = {};
    for (const comp of components) {
      if (comp.status !== 'UP_TO_DATE') {
        map[comp.id] = clean;
      }
    }
    return map;
  };

  const handleUpgradeSingle = (componentId: string, packageName: string) => {
    if (!isDoctor) return;
    setActiveAction(`upgrade-${componentId}`);
    setShowTerminal(true);
    const sigMap = signatureInput.trim().startsWith('{') ? parseBatchSignatures() : undefined;
    const explicitSig = sigMap?.[componentId] || signatureInput.trim() || undefined;

    startTransition(async () => {
      try {
        const result = await upgradeSingleComponentAction(componentId, explicitSig);
        setComponents(result.components);
        setTerminalLogs(result.logs);
      } catch (err) {
        setTerminalLogs((prev) => [
          ...prev,
          `[ERROR] Failed to upgrade ${packageName}: ${(err instanceof Error ? err.message : String(err))}`,
        ]);
      } finally {
        setActiveAction(null);
      }
    });
  };

  const handleUpgradeAll = () => {
    if (!isDoctor) return;
    setActiveAction('upgrade-all');
    setShowTerminal(true);
    const signatures = parseBatchSignatures();

    startTransition(async () => {
      try {
        const result = await upgradeAllComponentsAction(signatures);
        setComponents(result.components);
        setTerminalLogs(result.logs);
      } catch (err) {
        setTerminalLogs((prev) => [
          ...prev,
          `[ERROR] Failed to execute full system component upgrade: ${(err instanceof Error ? err.message : String(err))}`,
        ]);
      } finally {
        setActiveAction(null);
      }
    });
  };

  return (
    <div id="system-upgrades" className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Top Banner Header */}
      <div className="p-6 border-b border-slate-100 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 backdrop-blur-md">
              <Package className="w-6 h-6 text-indigo-300" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="text-lg font-bold tracking-tight">System Component Upgrade Center</h3>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 font-semibold">
                  Linux APT/DPKG
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 max-w-xl">
                Modular clinical package management. Check, verify cryptographic integrity, and deploy upgrades across core modules, database schemas, drug formularies, and device drivers.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCheckUpdates}
              disabled={isPending || !isDoctor}
              className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs font-semibold gap-1.5 h-9"
              title="Runs 'medscript-apt update' to refresh repository manifests"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${activeAction === 'check' ? 'animate-spin' : ''}`} />
              Check Updates
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={handleUpgradeAll}
              disabled={isPending || !isDoctor || pendingTotal === 0}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold gap-1.5 h-9 shadow-md disabled:bg-slate-700 disabled:text-slate-400"
              title="Runs 'medscript-apt upgrade -y' with pre-upgrade safety snapshot"
            >
              <ArrowUpCircle className="w-4 h-4" />
              Upgrade All ({pendingTotal})
            </Button>
          </div>
        </div>

        {/* Quick Metrics Bar */}
        <div className="mt-6 pt-4 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
          <div className="bg-white/5 p-3 rounded-xl border border-white/10">
            <div className="text-[11px] text-slate-400 font-medium">Total Components</div>
            <div className="text-base font-bold text-white mt-0.5">{totalCount} Packages</div>
          </div>
          <div className="bg-white/5 p-3 rounded-xl border border-white/10">
            <div className="text-[11px] text-emerald-400 font-medium">Up to Date</div>
            <div className="text-base font-bold text-emerald-300 mt-0.5">{upToDateCount} Verified</div>
          </div>
          <div className="bg-white/5 p-3 rounded-xl border border-white/10">
            <div className="text-[11px] text-amber-400 font-medium">Updates Available</div>
            <div className="text-base font-bold text-amber-300 mt-0.5">{updatesAvailable} Ready</div>
          </div>
          <div className="bg-white/5 p-3 rounded-xl border border-white/10">
            <div className="text-[11px] text-purple-400 font-medium">Security Patches</div>
            <div className="text-base font-bold text-purple-300 mt-0.5">{securityPatches} Urgent</div>
          </div>
        </div>
      </div>

      {/* Main Body: Category Filters & Component List */}
      <div className="p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
          <label htmlFor="upgrade-signature-input" className="text-xs font-semibold text-slate-700 whitespace-nowrap">
            Release Manifest / Signature:
          </label>
          <input
            id="upgrade-signature-input"
            type="text"
            value={signatureInput}
            onChange={(e) => setSignatureInput(e.target.value)}
            placeholder="Paste package signature hex or JSON manifest map ({&quot;comp-id&quot;:&quot;sig&quot;})"
            disabled={isPending || !isDoctor}
            className="flex-1 text-xs font-mono bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            {['ALL', 'CORE', 'DATABASE', 'SECURITY', 'CLINICAL', 'HARDWARE', 'RUNTIME', 'UI'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                  categoryFilter === cat
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowTerminal(!showTerminal)}
            className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 font-mono font-medium px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            <Terminal className="w-3.5 h-3.5 text-indigo-600" />
            {showTerminal ? 'Hide Terminal' : 'View Terminal Log'}
          </button>
        </div>

        {/* Live Terminal Console (Linux APT Style) */}
        {showTerminal && (
          <div className="bg-slate-950 text-emerald-400 font-mono text-xs rounded-xl p-4 shadow-inner border border-slate-800 space-y-2">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-[11px] text-slate-400">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                <span className="ml-2 font-bold text-slate-200">medscript-apt package terminal</span>
              </div>
              <button
                type="button"
                onClick={() => setTerminalLogs(['$ terminal cleared'])}
                className="hover:text-white transition-colors text-[10px]"
              >
                Clear
              </button>
            </div>
            <div className="max-h-56 overflow-y-auto space-y-1 pt-1 pr-1 text-[11px] leading-relaxed select-text">
              {terminalLogs.map((log, idx) => (
                <div key={idx} className={log.startsWith('$') ? 'text-indigo-300 font-bold' : log.includes('[ERROR]') ? 'text-rose-400 font-bold' : log.includes('✓') ? 'text-emerald-300 font-bold' : 'text-slate-300'}>
                  {log}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Components Table */}
        <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
          {filteredComponents.map((comp) => {
            const hasUpdate = comp.status !== 'UP_TO_DATE' || comp.installedVersion !== comp.availableVersion;
            const isExpanded = expandedChangelog === comp.id;
            const isUpgradingThis = activeAction === `upgrade-${comp.id}`;

            return (
              <div key={comp.id} className="p-4 bg-white hover:bg-slate-50/70 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                      {getCategoryIcon(comp.category)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-slate-900">{comp.name}</span>
                        <code className="text-[11px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                          {comp.packageName}
                        </code>
                        {getStatusBadge(comp.status)}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{comp.description}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 self-end sm:self-center shrink-0">
                    <div className="text-right text-xs">
                      <div className="font-mono text-slate-700">
                        <span className="font-bold text-slate-900">{comp.installedVersion}</span>
                        {hasUpdate && (
                          <span className="text-emerald-600 font-bold ml-1.5">
                            → {comp.availableVersion}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {(comp.sizeBytes / 1048576).toFixed(1)} MB
                      </div>
                    </div>

                    {hasUpdate ? (
                      <Button
                        type="button"
                        size="sm"
                        disabled={isPending || !isDoctor}
                        onClick={() => handleUpgradeSingle(comp.id, comp.packageName)}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold h-8 px-3 gap-1 shadow-2xs"
                      >
                        {isUpgradingThis ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Upgrading...
                          </>
                        ) : (
                          <>
                            <ArrowUpCircle className="w-3.5 h-3.5" /> Upgrade
                          </>
                        )}
                      </Button>
                    ) : (
                      <span className="text-xs font-medium text-slate-400 px-2 py-1">
                        Current
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setExpandedChangelog(isExpanded ? null : comp.id)}
                      className="text-slate-400 hover:text-slate-600 p-1"
                      title={isExpanded ? 'Hide release changelog' : 'View release changelog'}
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Expanded Changelog & Integrity Metadata */}
                {isExpanded && (
                  <div className="mt-3.5 pt-3.5 border-t border-slate-100 pl-12 space-y-2 text-xs">
                    <div className="font-bold text-slate-700 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                      Version {comp.availableVersion} Release Highlights:
                    </div>
                    <ul className="list-disc list-inside space-y-1 text-slate-600 pl-1">
                      {comp.changelog.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                    <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-400 border-t border-slate-100">
                      <span>Maintainer: {comp.maintainer}</span>
                      <span>Seal: {comp.integrityHash.slice(0, 28)}...</span>
                      {comp.requiresRestart && (
                        <span className="text-amber-600 font-sans font-semibold">
                          ⚠️ Microservice reload required after deployment
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Security / NIST Compliance Notice */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-start gap-3 text-xs text-slate-600">
          <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-slate-800">
              NIST SP 800-88 &amp; SP 800-53 (SI-2 / SI-7) Automated Safety Protocol
            </div>
            <p className="text-slate-500 leading-relaxed">
              Every upgrade automatically creates a cryptographically verified pre-upgrade snapshot under <code className="bg-slate-200/80 px-1 py-0.5 rounded text-slate-800">backups/</code> with strict POSIX 600 permissions prior to applying schema migrations or binary patches. If any step fails, the system safely rolls back without clinical data loss.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
