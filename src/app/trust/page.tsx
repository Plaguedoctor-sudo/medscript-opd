'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ShieldCheck, Download, Terminal, Copy, Check, AlertCircle, Lock, Globe, Monitor, Laptop, Smartphone, Tablet, ArrowLeft, CheckCircle2 }  from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { toast } from '@/components/ui/toast';
import { MedScriptSymbol } from '@/components/MedScriptSymbol';

type TabKey = 'chrome' | 'windows' | 'firefox' | 'linux' | 'mac' | 'android' | 'ios';

const subscribe = () => () => {};

export default function TrustOnboardingPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('chrome');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [caSha256, setCaSha256] = useState<string | null>(null);
  // Derive client-only location values without setState in an effect.
  const currentOrigin = useSyncExternalStore(subscribe, () => window.location.origin, () => '');

  useEffect(() => {
    let active = true;
    fetch('/api/ssl/download-ca?format=info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { sha256?: string } | null) => {
        if (active && data?.sha256) setCaSha256(data.sha256);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.show({
      title: 'Copied to Clipboard',
      description: text,
      type: 'success',
    });
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50/70 via-background to-teal-50/40 print:bg-white flex flex-col">
      {/* Top Navigation */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-20">
        <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-teal-500 to-emerald-500" />
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="icon" className="h-9 w-9 text-slate-600 hover:text-slate-900" title="Return to Dashboard">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div className="flex items-center gap-2.5">
              <MedScriptSymbol size="sm" variant="emerald" />
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-sm">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <span className="font-bold text-slate-900 tracking-tight text-base sm:text-lg">
                  MedScript OPD
                </span>
                <span className="hidden sm:inline-block ml-2 text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full font-medium">
                  SSL Trust Center
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="outline" size="sm" className="text-xs h-8">
                Login Desk
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main className="max-w-6xl mx-auto px-4 py-8 flex-1 w-full space-y-8">
        {/* TLS Trust Policy Banner */}
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-5 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-amber-900 text-sm mb-1">Do Not Bypass TLS Warnings</div>
              <p className="text-xs text-amber-800 leading-relaxed">
                If your browser shows a certificate warning on first visit, install the verified{' '}
                <strong>MedScript Clinic Root CA</strong> below and compare its SHA-256 fingerprint before trusting.
                Never click through unverified certificate prompts or disable browser TLS checks on clinic devices.
              </p>
            </div>
          </div>
        </div>
        {/* Hero Section */}
        <div className="bg-gradient-to-br from-indigo-900 via-slate-900 to-blue-950 text-white rounded-2xl p-6 sm:p-8 shadow-md">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-200 text-xs font-medium border border-indigo-500/30">
              <Lock className="w-3.5 h-3.5 text-indigo-400" />
              Hospital-Grade Sovereign TLS Encryption
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Browser Certificate Trust &amp; Device Onboarding
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              MedScript OPD operates completely offline within your local clinic network to safeguard sensitive patient medical records. To guarantee end-to-end encryption across tablets, PCs, and laptops, the system issues its own dedicated Clinic Root Certificate Authority (CA).
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a href="/api/ssl/download-ca" download="MedScript-Clinic-Root-CA.crt">
                <Button className="bg-blue-600 hover:bg-blue-500 text-white gap-2 font-medium shadow-sm h-10 px-5">
                  <Download className="w-4 h-4" /> Download Clinic Root CA (.crt)
                </Button>
              </a>
              <a href="/api/ssl/download-installer" download="install-medscript-ca.bat">
                <Button variant="outline" className="border-slate-700 text-slate-100 bg-slate-800/80 hover:bg-slate-700 gap-2 h-10 px-4 text-xs sm:text-sm">
                  <Laptop className="w-4 h-4 text-sky-400" /> Windows 1-Click (.bat)
                </Button>
              </a>
            </div>
            {caSha256 && (
              <div className="pt-2">
                <div className="inline-flex flex-wrap items-center gap-2 rounded-lg bg-slate-950/70 border border-slate-700/80 px-3 py-2 text-xs">
                  <span className="text-slate-400 font-semibold">Root CA SHA-256:</span>
                  <code className="font-mono text-emerald-300 break-all select-all">{caSha256}</code>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(caSha256, 'ca-sha256')}
                    className="inline-flex items-center gap-1 rounded px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600"
                    title="Copy Root CA SHA-256 Fingerprint"
                  >
                    {copiedKey === 'ca-sha256' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'ca-sha256' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Why Browsers Show Warnings Explainer */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-2">
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-sm">
              1
            </div>
            <div className="font-semibold text-sm text-slate-900">Why does my browser warn me?</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Standard public certificate authorities (like DigiCert or Let&apos;s Encrypt) cannot issue certificates for internal private addresses like <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-800">localhost</code> or <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-800">192.168.x.x</code>.
            </p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-sm">
              2
            </div>
            <div className="font-semibold text-sm text-slate-900">How MedScript solves this</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              MedScript builds a 2-Tier PKI: a dedicated Clinic Root CA that signs your server certificates with Subject Alternative Names (SANs) for all your clinic devices.
            </p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-sm">
              3
            </div>
            <div className="font-semibold text-sm text-slate-900">100% Green Padlock Result</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Once your device or browser trusts the MedScript Clinic Root CA, all warnings vanish permanently, showing a secure green lock on every clinic workstation and tablet.
            </p>
          </div>
        </div>

        {/* Tabbed Instructions Card */}
        <Card className="border-slate-200 shadow-sm bg-white overflow-hidden">
          <CardHeader className="border-b border-slate-100 bg-slate-50/50 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base sm:text-lg font-bold text-slate-900">
                  Step-by-Step Device Setup Guide
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Select your device or browser platform below for instant configuration instructions
                </CardDescription>
              </div>
              {currentOrigin && (
                <div className="text-xs bg-slate-100 px-3 py-1.5 rounded-lg border text-slate-700 font-mono">
                  Current Host: <span className="font-bold text-blue-700">{currentOrigin}</span>
                </div>
              )}
            </div>

            {/* Tabs Bar */}
            <div className="flex flex-wrap gap-1.5 pt-4 border-t border-slate-100 mt-3">
              <button
                type="button"
                onClick={() => setActiveTab('chrome')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  activeTab === 'chrome'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white text-slate-700 border hover:bg-slate-100'
                }`}
              >
                <Globe className="w-3.5 h-3.5" /> Chrome / Edge (10s Fix)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('windows')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  activeTab === 'windows'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white text-slate-700 border hover:bg-slate-100'
                }`}
              >
                <Laptop className="w-3.5 h-3.5" /> Windows
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('firefox')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  activeTab === 'firefox'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white text-slate-700 border hover:bg-slate-100'
                }`}
              >
                <Globe className="w-3.5 h-3.5" /> Firefox
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('linux')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  activeTab === 'linux'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white text-slate-700 border hover:bg-slate-100'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" /> Linux Host
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('mac')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  activeTab === 'mac'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white text-slate-700 border hover:bg-slate-100'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" /> Apple macOS
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('android')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  activeTab === 'android'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white text-slate-700 border hover:bg-slate-100'
                }`}
              >
                <Tablet className="w-3.5 h-3.5" /> Android Tablet
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ios')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  activeTab === 'ios'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white text-slate-700 border hover:bg-slate-100'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" /> iPad / iPhone
              </button>
            </div>
          </CardHeader>

          <CardContent className="p-6">
            {/* Tab 1: Chrome / Edge */}
            {activeTab === 'chrome' && (
              <div className="space-y-5">
                <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-900 text-xs">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>
                    <strong>Fastest solution for local development &amp; localhost:</strong> No certificates need to be manually installed into your operating system!
                  </span>
                </div>

                <div className="space-y-4 text-xs sm:text-sm">
                  <div className="flex gap-3">
                    <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0">
                      1
                    </div>
                    <div className="space-y-1.5 flex-1">
                      <div className="font-semibold text-slate-900">Open Chrome / Edge Internal Flags</div>
                      <p className="text-slate-600 text-xs">
                        Copy and paste this URL into your Chrome, Edge, or Brave address bar:
                      </p>
                      <div className="flex items-center gap-2 bg-slate-900 text-slate-100 px-3 py-2 rounded-lg font-mono text-xs max-w-xl">
                        <span className="truncate flex-1 select-all">chrome://flags/#allow-insecure-localhost</span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard('chrome://flags/#allow-insecure-localhost', 'chrome-flag')}
                          className="text-slate-400 hover:text-white"
                          title="Copy flag link"
                        >
                          {copiedKey === 'chrome-flag' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0">
                      2
                    </div>
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900">Enable the Localhost Exception</div>
                      <p className="text-slate-600 text-xs">
                        The flag <strong>&quot;Allow invalid certificates for resources loaded from localhost&quot;</strong> will be highlighted. Change the dropdown menu from <em>Default</em> to <strong className="text-blue-700">Enabled</strong>.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0">
                      3
                    </div>
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900">Relaunch Browser</div>
                      <p className="text-slate-600 text-xs">
                        Click the blue <strong>Relaunch</strong> button that appears at the bottom of the screen. When your browser opens, <code className="bg-slate-100 px-1 py-0.5 rounded text-blue-700 font-semibold">https://localhost:3000</code> will load immediately with zero warnings!
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Windows */}
            {activeTab === 'windows' && (
              <div className="space-y-5">
                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-lg text-indigo-900 text-xs">
                  <strong>Recommended for Receptionist PCs &amp; Windows Workstations:</strong> Trusts both <code className="bg-indigo-100 px-1 rounded font-mono">localhost</code> and clinic LAN IP addresses.
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Method A: 1-Click Script */}
                  <div className="border rounded-xl p-4 bg-slate-50/50 space-y-3">
                    <div className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
                      <Laptop className="w-4 h-4 text-blue-600" /> Option A: 1-Click Installer
                    </div>
                    <p className="text-xs text-slate-600">
                      Download the automated batch installer and run it once on the Windows machine.
                    </p>
                    <a href="/api/ssl/download-installer" download="install-medscript-ca.bat" className="inline-block">
                      <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5 text-xs">
                        <Download className="w-3.5 h-3.5" /> Download Installer (.bat)
                      </Button>
                    </a>
                    <ol className="text-xs text-slate-600 list-decimal pl-4 space-y-1">
                      <li>Right-click the downloaded <code className="font-mono bg-white px-1 border rounded">install-medscript-ca.bat</code></li>
                      <li>Select <strong>&quot;Run as administrator&quot;</strong></li>
                      <li>Restart Google Chrome or Microsoft Edge</li>
                    </ol>
                  </div>

                  {/* Method B: Manual Install */}
                  <div className="border rounded-xl p-4 bg-slate-50/50 space-y-3">
                    <div className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" /> Option B: Built-in Certificate Manager
                    </div>
                    <p className="text-xs text-slate-600">
                      Download the Certificate file and install it into Windows Trusted Root:
                    </p>
                    <a href="/api/ssl/download-ca" download="MedScript-Clinic-Root-CA.crt" className="inline-block">
                      <Button variant="outline" size="sm" className="gap-1.5 text-xs bg-white">
                        <Download className="w-3.5 h-3.5" /> Download CA (.crt)
                      </Button>
                    </a>
                    <ol className="text-xs text-slate-600 list-decimal pl-4 space-y-1">
                      <li>Double-click the downloaded <code className="font-mono bg-white px-1 border rounded">.crt</code> file</li>
                      <li>Click <strong>&quot;Install Certificate...&quot;</strong></li>
                      <li>Choose <strong>Local Machine</strong> (or Current User) &rarr; Next</li>
                      <li>Select <strong>&quot;Place all certificates in the following store&quot;</strong></li>
                      <li>Click <strong>Browse</strong> and select <strong className="text-slate-900">&quot;Trusted Root Certification Authorities&quot;</strong></li>
                      <li>Click Next &rarr; Finish. Relaunch browser.</li>
                    </ol>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 3: Firefox */}
            {activeTab === 'firefox' && (
              <div className="space-y-5 text-xs sm:text-sm">
                {/* Warning Alert about "Your Certificates" vs "Authorities" */}
                <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-red-950 text-xs space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-red-700">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    Important: Avoid the &quot;You do not own private keys&quot; error
                  </div>
                  <p className="text-red-900 leading-relaxed">
                    When you open Firefox&apos;s Certificate Manager, it opens to the <strong>&quot;Your Certificates&quot;</strong> tab by default. If you click &quot;Import&quot; there, Firefox thinks you are importing a personal client ID and shows an error about private keys.
                  </p>
                  <p className="font-medium text-red-800">
                    &rarr; You <strong>MUST click the &quot;Authorities&quot; tab (4th tab)</strong> before clicking &quot;Import&quot;!
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Method A: Authorities Tab */}
                  <div className="border rounded-xl p-4 bg-slate-50/50 space-y-3">
                    <div className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-indigo-600" /> Method 1: Authorities Tab (Manual)
                    </div>
                    <ol className="text-xs text-slate-600 list-decimal pl-4 space-y-2">
                      <li>
                        Download <a href="/api/ssl/download-ca" download="MedScript-Clinic-Root-CA.crt" className="text-blue-600 font-semibold hover:underline">MedScript-Clinic-Root-CA.crt</a>
                      </li>
                      <li>In Firefox, go to Settings &rarr; <strong>Privacy &amp; Security</strong> &rarr; scroll to <strong>Certificates</strong> &rarr; click <strong>&quot;View Certificates...&quot;</strong></li>
                      <li>
                        <strong className="text-red-700 bg-red-50 px-1 py-0.5 rounded border border-red-200">Critical:</strong> Click the <strong>&quot;Authorities&quot;</strong> tab (4th tab on the right)
                      </li>
                      <li>Click the <strong>&quot;Import...&quot;</strong> button at the bottom</li>
                      <li>Select the downloaded <code className="font-mono bg-white px-1 border rounded">MedScript-Clinic-Root-CA.crt</code></li>
                      <li>In the dialog that appears, check <strong className="text-slate-900">&quot;Trust this CA to identify websites&quot;</strong> and click <strong>OK</strong>.</li>
                    </ol>
                  </div>

                  {/* Method B: Enterprise Roots in about:config */}
                  <div className="border rounded-xl p-4 bg-slate-50/50 space-y-3">
                    <div className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <Globe className="w-4 h-4 text-blue-600" /> Method 2: Auto-Trust OS Store (5 seconds)
                    </div>
                    <p className="text-xs text-slate-600">
                      Configure Firefox to automatically trust any root certificates installed on your operating system (Windows, Mac, or Linux):
                    </p>
                    <ol className="text-xs text-slate-600 list-decimal pl-4 space-y-2">
                      <li>In Firefox address bar, type: <code className="font-mono bg-white px-1 border rounded select-all">about:config</code> and press Enter</li>
                      <li>Click <em>&quot;Accept the Risk and Continue&quot;</em></li>
                      <li>Search for:
                        <div className="flex items-center gap-2 bg-slate-900 text-slate-100 px-2 py-1 rounded font-mono text-[11px] mt-1">
                          <span className="truncate flex-1 select-all">security.enterprise_roots.enabled</span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard('security.enterprise_roots.enabled', 'ff-flag')}
                            className="text-slate-400 hover:text-white"
                            title="Copy config key"
                          >
                            {copiedKey === 'ff-flag' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </li>
                      <li>Double-click it to toggle its value from <code className="text-red-600 font-bold">false</code> to <strong className="text-emerald-700">true</strong></li>
                      <li>Restart Firefox. Firefox will now trust your system&apos;s certificates automatically!</li>
                    </ol>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 4: Linux */}
            {activeTab === 'linux' && (
              <div className="space-y-4 text-xs sm:text-sm">
                <p className="text-slate-600 text-xs">
                  On the Linux server or client workstation, execute this command in your MedScript OPD project folder:
                </p>

                <div className="space-y-2">
                  <div className="font-semibold text-slate-900 text-xs">Automated npm CLI Command:</div>
                  <div className="flex items-center gap-2 bg-slate-900 text-slate-100 px-3 py-2.5 rounded-lg font-mono text-xs">
                    <span className="truncate flex-1 select-all">npm run ssl:trust</span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard('npm run ssl:trust', 'npm-trust')}
                      className="text-slate-400 hover:text-white"
                      title="Copy command"
                    >
                      {copiedKey === 'npm-trust' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <div className="font-semibold text-slate-900 text-xs">Or Manual Debian / Ubuntu System Command:</div>
                  <div className="flex items-center gap-2 bg-slate-900 text-slate-100 px-3 py-2.5 rounded-lg font-mono text-xs">
                    <span className="truncate flex-1 select-all">
                      sudo cp certificates/MedScript-Clinic-Root-CA.crt /usr/local/share/ca-certificates/medscript.crt &amp;&amp; sudo update-ca-certificates
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(
                          'sudo cp certificates/MedScript-Clinic-Root-CA.crt /usr/local/share/ca-certificates/medscript.crt && sudo update-ca-certificates',
                          'ubuntu-manual'
                        )
                      }
                      className="text-slate-400 hover:text-white"
                      title="Copy command"
                    >
                      {copiedKey === 'ubuntu-manual' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 5: Apple macOS */}
            {activeTab === 'mac' && (
              <div className="space-y-4 text-xs sm:text-sm">
                <ol className="text-slate-600 list-decimal pl-4 space-y-2 text-xs">
                  <li>
                    <a href="/api/ssl/download-ca" download="MedScript-Clinic-Root-CA.crt" className="text-blue-600 font-medium hover:underline inline-flex items-center gap-1">
                      Download the Root CA certificate <Download className="w-3 h-3" />
                    </a>
                  </li>
                  <li>Double-click the downloaded <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">MedScript-Clinic-Root-CA.crt</code> file to open <strong>Keychain Access</strong>.</li>
                  <li>In the Keychain prompt, choose the <strong>&quot;System&quot;</strong> keychain and click Add.</li>
                  <li>In Keychain Access, locate <strong>&quot;MedScript Clinic Root CA&quot;</strong> and double-click it.</li>
                  <li>Expand the <strong>&quot;Trust&quot;</strong> section, and change <em>&quot;When using this certificate&quot;</em> to <strong className="text-slate-900">&quot;Always Trust&quot;</strong>.</li>
                  <li>Close the window and enter your Mac password when prompted. Restart Chrome or Safari.</li>
                </ol>
              </div>
            )}

            {/* Tab 6: Android */}
            {activeTab === 'android' && (
              <div className="space-y-4 text-xs sm:text-sm">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 text-xs">
                  <strong>Doctor / Nurse Tablet Onboarding:</strong> Trusting the Root CA allows the Android browser or Chrome PWA to connect seamlessly over clinic Wi-Fi.
                </div>
                <ol className="text-slate-600 list-decimal pl-4 space-y-2 text-xs">
                  <li>
                    Tap <a href="/api/ssl/download-ca" download="MedScript-Clinic-Root-CA.crt" className="text-blue-600 font-semibold hover:underline">Download Root CA</a> on the tablet.
                  </li>
                  <li>Open Android <strong>Settings</strong> &rarr; <strong>Security &amp; Privacy</strong> (or &quot;Biometrics and Security&quot;).</li>
                  <li>Tap <strong>More security settings</strong> &rarr; <strong>Encryption &amp; credentials</strong> &rarr; <strong>Install a certificate</strong>.</li>
                  <li>Select <strong>&quot;CA certificate&quot;</strong> (if Android warns you, tap <em>&quot;Install anyway&quot;</em>).</li>
                  <li>Select the downloaded <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">MedScript-Clinic-Root-CA.crt</code> file.</li>
                  <li>Reopen Chrome or the MedScript PWA. The connection is now 100% verified.</li>
                </ol>
              </div>
            )}

            {/* Tab 7: iPad / iPhone */}
            {activeTab === 'ios' && (
              <div className="space-y-4 text-xs sm:text-sm">
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-900 text-xs">
                  <strong>Apple iPad Clinical Rounding Station:</strong> Two quick steps in iOS Settings are required to enable full root trust.
                </div>
                <ol className="text-slate-600 list-decimal pl-4 space-y-2 text-xs">
                  <li>
                    In Safari on your iPad, tap <a href="/api/ssl/download-ca" download="MedScript-Clinic-Root-CA.crt" className="text-blue-600 font-semibold hover:underline">Download Root CA</a>. When prompted, tap <strong>&quot;Allow&quot;</strong> to download the configuration profile.
                  </li>
                  <li>Open iPad <strong>Settings</strong> &rarr; tap <strong>&quot;Profile Downloaded&quot;</strong> near the top &rarr; tap <strong>&quot;Install&quot;</strong> and enter your passcode.</li>
                  <li>
                    Next, go to <strong>Settings</strong> &rarr; <strong>General</strong> &rarr; <strong>About</strong> &rarr; scroll to bottom &rarr; <strong>Certificate Trust Settings</strong>.
                  </li>
                  <li>
                    Under <em>&quot;Enable full trust for root certificates&quot;</em>, toggle the switch for <strong className="text-slate-900">&quot;MedScript Clinic Root CA&quot;</strong> to <strong>ON</strong>.
                  </li>
                  <li>Return to Safari. Your clinic connection is now fully trusted!</li>
                </ol>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Bottom Back Button */}
        <div className="flex items-center justify-between text-xs text-slate-500 pt-4 border-t border-slate-200">
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
            </Button>
          </Link>
          <div>MedScript OPD • Offline-First Sovereign Electronic Medical Records</div>
        </div>
      </main>
    </div>
  );
}
