'use client';

import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { SslCertificateInfo, regenerateSslCertificatesAction } from '@/app/settings/actions';
import { toast } from '@/components/ui/toast';
import {
  ShieldCheck,
  Download,
  Terminal,
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  AlertTriangle,
  Lock,
  Globe,
  Monitor,
  Laptop,
} from 'lucide-react';
import Link from 'next/link';

interface SslCertificateTrustCardProps {
  initialInfo: SslCertificateInfo;
  isAdmin: boolean;
}

export function SslCertificateTrustCard({ initialInfo, isAdmin }: SslCertificateTrustCardProps) {
  const [info, setInfo] = useState<SslCertificateInfo>(initialInfo);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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

  const handleRegenerate = async () => {
    if (!confirm('Regenerate clinic SSL certificates? This updates the SAN IP addresses to match current network adapters.')) {
      return;
    }
    setIsRegenerating(true);
    try {
      const res = await regenerateSslCertificatesAction();
      if (res.success) {
        toast.show({
          title: 'Certificates Regenerated',
          description: 'New SSL certificates and Root CA generated with updated network IP SANs.',
          type: 'success',
        });
        window.location.reload();
      } else {
        toast.show({
          title: 'Regeneration Failed',
          description: res.error || 'Failed to regenerate SSL certificates.',
          type: 'error',
        });
      }
    } finally {
      setIsRegenerating(false);
    }
  };

  return (
    <Card className="border-indigo-100 shadow-sm bg-white overflow-hidden">
      <CardHeader className="bg-gradient-to-r from-indigo-50/80 via-blue-50/40 to-white border-b border-indigo-100/60 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-lg font-bold text-slate-900 tracking-tight">
                  SSL / TLS Certificate &amp; Browser Trust
                </CardTitle>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  <Lock className="w-3 h-3 text-emerald-600" /> Active HTTPS
                </span>
              </div>
              <CardDescription className="text-xs text-slate-600 mt-0.5">
                Download Clinic Root CA certificates &amp; resolve &quot;Connection Not Private&quot; browser warnings
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Link href="/trust">
              <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs text-indigo-700 border-indigo-200 bg-white hover:bg-indigo-50">
                <ExternalLink className="w-3.5 h-3.5" /> Full Trust Guide
              </Button>
            </Link>
            {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRegenerate}
                disabled={isRegenerating}
                className="h-8 gap-1.5 text-xs text-slate-700 hover:text-indigo-700"
                title="Regenerate SSL certificates with latest LAN IP addresses"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
                {isRegenerating ? 'Updating...' : 'Regenerate SANs'}
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-5 space-y-6">
        {/* Certificate Metadata Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-3 bg-slate-50 border rounded-lg space-y-1">
            <div className="text-slate-500 font-medium">Issuer (Certificate Authority)</div>
            <div className="font-semibold text-slate-900 truncate" title={info.issuer}>
              {info.issuer.replace(/CN=([^,]+).*/, '$1') || 'MedScript Clinic Root CA'}
            </div>
          </div>
          <div className="p-3 bg-slate-50 border rounded-lg space-y-1">
            <div className="text-slate-500 font-medium">Validity Period</div>
            <div className="font-semibold text-slate-900">
              {info.validTo ? new Date(info.validTo).toLocaleDateString() : 'Multi-Year Clinic PKI'}
            </div>
          </div>
          <div className="p-3 bg-slate-50 border rounded-lg space-y-1 md:col-span-2">
            <div className="text-slate-500 font-medium">Covered Addresses (Subject Alternative Names)</div>
            <div className="font-mono text-[11px] text-slate-800 break-all line-clamp-2" title={info.subjectAltNames.join(', ')}>
              {info.subjectAltNames.length > 0 ? info.subjectAltNames.join(', ') : 'localhost, 127.0.0.1, LAN IPs'}
            </div>
          </div>
        </div>

        {/* Action Downloads Banner */}
        <div className="bg-gradient-to-r from-blue-50/70 via-indigo-50/40 to-slate-50 border border-blue-100 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Download className="w-4 h-4 text-indigo-600" />
              Download Clinic Root CA Certificate
            </div>
            <p className="text-xs text-slate-600 max-w-xl">
              Install this certificate on Receptionist PCs, Tablets, iPads, and mobile devices to establish 100% green padlock trust across your entire local hospital network.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            <a href="/api/ssl/download-ca" download="MedScript-Clinic-Root-CA.crt">
              <Button size="sm" className="h-9 gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium shadow-xs">
                <Download className="w-4 h-4" /> Download Root CA (.crt)
              </Button>
            </a>
            <a href="/api/ssl/download-installer" download="install-medscript-ca.bat">
              <Button variant="outline" size="sm" className="h-9 gap-1.5 border-slate-300 text-slate-800 bg-white hover:bg-slate-50">
                <Laptop className="w-4 h-4 text-blue-600" /> Windows 1-Click (.bat)
              </Button>
            </a>
          </div>
        </div>

        {/* Quick Trust Shortcuts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Chrome / Edge Instant Localhost Bypass */}
          <div className="border border-slate-200 rounded-lg p-4 bg-white space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-slate-900 text-xs flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-blue-600" />
                Chrome / Edge: Instant Localhost Fix (10s)
              </div>
              <span className="text-[10px] bg-blue-100 text-blue-800 font-medium px-1.5 py-0.5 rounded">No Install Needed</span>
            </div>
            <p className="text-[11px] text-slate-600">
              Paste this URL in Chrome/Edge, enable the flag, and click Relaunch to permanently eliminate localhost warnings:
            </p>
            <div className="flex items-center gap-2 bg-slate-900 text-slate-100 px-3 py-2 rounded font-mono text-[11px]">
              <span className="truncate flex-1 select-all">chrome://flags/#allow-insecure-localhost</span>
              <button
                type="button"
                onClick={() => copyToClipboard('chrome://flags/#allow-insecure-localhost', 'chrome-flag')}
                className="text-slate-400 hover:text-white"
                title="Copy flag link"
              >
                {copiedKey === 'chrome-flag' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Linux / Server Local Trust */}
          <div className="border border-slate-200 rounded-lg p-4 bg-white space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-slate-900 text-xs flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-slate-700" />
                Host Machine CLI Trust
              </div>
              <span className="text-[10px] bg-slate-100 text-slate-700 font-medium px-1.5 py-0.5 rounded">Terminal</span>
            </div>
            <p className="text-[11px] text-slate-600">
              Run this command in the project terminal to register the Root CA with your local Linux / macOS system store:
            </p>
            <div className="flex items-center gap-2 bg-slate-900 text-slate-100 px-3 py-2 rounded font-mono text-[11px]">
              <span className="truncate flex-1 select-all">npm run ssl:trust</span>
              <button
                type="button"
                onClick={() => copyToClipboard('npm run ssl:trust', 'cli-trust')}
                className="text-slate-400 hover:text-white"
                title="Copy terminal command"
              >
                {copiedKey === 'cli-trust' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Firefox Note */}
        <div className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-600 flex items-start gap-2.5">
          <Globe className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
          <div>
            <strong className="text-slate-800">Using Mozilla Firefox?</strong> When importing in Firefox Certificate Manager, be sure to switch to the <strong>&quot;Authorities&quot;</strong> tab (the 4th tab). Clicking Import under the default &quot;Your Certificates&quot; tab causes a private key error. Or set <code className="bg-slate-200/70 px-1 py-0.5 rounded font-mono text-[11px] text-slate-900">security.enterprise_roots.enabled = true</code> in <code className="bg-slate-200/70 px-1 py-0.5 rounded font-mono text-[11px] text-slate-900">about:config</code> to auto-trust system certificates.
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
