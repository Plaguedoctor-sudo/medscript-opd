'use client';

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import {
  Loader2,
  Building,
  Stethoscope,
  Save,
  Sparkles,
  Lock,
  KeyRound,
  CheckCircle2,
  Plus,
  Trash2,
  Globe,
  Receipt,
} from "lucide-react";
import { saveSettings, seedDemoData } from "../actions";
import type { ClinicSettings, SafeClinicSettings } from "@/types";

interface ClinicProfileSectionProps {
  settings: SafeClinicSettings | ClinicSettings | null;
  isAdmin: boolean;
  onOpenElevateModal: () => void;
}

export function ClinicProfileSection({
  settings,
  isAdmin,
  onOpenElevateModal,
}: ClinicProfileSectionProps) {
  const router = useRouter();
  const [profile, setProfile] = useState({
    doctorName: settings?.doctorName || "",
    qualifications: settings?.qualifications || "",
    regNumber: settings?.regNumber || "",
    contact: settings?.contact || "",
    clinicName: settings?.clinicName || "",
    address: settings?.address || "",
    logoUrl: settings?.logoUrl || null,
    upiId: settings?.upiId || "",
    gstNumber: settings?.gstNumber || "",
    whatsappPhoneNumberId: settings?.whatsappPhoneNumberId || "",
    whatsappCloudToken: "",
    cloudSyncProvider: settings?.cloudSyncProvider || "disabled",
    cloudSyncEndpoint: settings?.cloudSyncEndpoint || "",
    cloudSyncApiKey: "",
  });

  const [isPending, setIsPending] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [savedRecently, setSavedRecently] = useState(false);


  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [isRemovingLogo, setIsRemovingLogo] = useState(false);
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.show({
        title: "Invalid File",
        description: "Please select an image file (PNG or JPEG).",
        type: "error",
      });
      return;
    }

    setIsProcessingImage(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new window.Image();
      img.onload = () => {
        try {
          // Resize to max 300x300 for optimal PDF letterhead resolution & small file size (< 40KB)
          const MAX_DIM = 300;
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > MAX_DIM) {
              height = Math.round((height * MAX_DIM) / width);
              width = MAX_DIM;
            }
          } else {
            if (height > MAX_DIM) {
              width = Math.round((width * MAX_DIM) / height);
              height = MAX_DIM;
            }
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            // Always export as clean standard PNG (supported 100% by @react-pdf/renderer)
            const cleanPng = canvas.toDataURL("image/png");
            setLogoDataUrl(cleanPng);
            setIsRemovingLogo(false);
            setProfile((p) => ({ ...p, logoUrl: cleanPng }));
            toast.show({
              title: "Logo Processed",
              description: `Logo optimized to ${width}x${height}px PNG for crisp, error-free PDF rendering.`,
              type: "info",
            });
          }
        } catch {
          toast.show({
            title: "Processing Failed",
            description: "Could not optimize image. Please try another PNG or JPEG file.",
            type: "error",
          });
        } finally {
          setIsProcessingImage(false);
        }
      };
      img.onerror = () => {
        setIsProcessingImage(false);
        toast.show({
          title: "Image Error",
          description: "Could not read image file.",
          type: "error",
        });
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  }

  function handleRemoveLogo() {
    setIsRemovingLogo(true);
    setLogoDataUrl("");
    setProfile((p) => ({ ...p, logoUrl: null }));
    const fileInput = document.getElementById("logo") as HTMLInputElement;
    if (fileInput) fileInput.value = "";
    toast.show({
      title: "Logo Removed",
      description: "Clinic logo removed. Save settings to apply changes.",
      type: "info",
    });
  }

  // Security State

  async function handleSeedDemo() {
    setIsSeeding(true);
    try {
      await seedDemoData();
      toast.show({
        title: "Sample Data Loaded",
        description: "Clinic settings, sample patients, and prescriptions have been loaded.",
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load sample data.";
      toast.show({
        title: "Error",
        description: message,
        type: "error",
      });
    } finally {
      setIsSeeding(false);
    }
  }

  async function handleClinicSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsPending(true);
    try {
      const formData = new FormData(e.currentTarget);
      const updated = await saveSettings(formData);
      if (updated) {
        setProfile((prev) => ({
          ...prev,
          doctorName: updated.doctorName,
          qualifications: updated.qualifications,
          regNumber: updated.regNumber,
          contact: updated.contact,
          clinicName: updated.clinicName,
          address: updated.address,
          logoUrl: updated.logoUrl || null,
          upiId: updated.upiId || "",
          gstNumber: updated.gstNumber || "",
          whatsappPhoneNumberId: updated.whatsappPhoneNumberId || "",
          cloudSyncProvider: updated.cloudSyncProvider || "disabled",
          cloudSyncEndpoint: updated.cloudSyncEndpoint || "",
        }));
      }
      toast.show({
        title: "Settings Saved",
        description: `Doctor profile updated for ${updated?.doctorName || profile.doctorName}. Changes will reflect on all prescriptions.`,
        type: "success",
      });
      setSavedRecently(true);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save settings. Please try again.";
      toast.show({
        title: "Error",
        description: message,
        type: "error",
      });
    } finally {
      setIsPending(false);
    }
  }


  return (
    <>
      {/* 1. CLINIC & DOCTOR PROFILE */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-lg">
                <Building className="w-5 h-5" />
              </div>
              <div>
                <CardTitle className="text-xl">Clinic & Doctor Profile</CardTitle>
                <CardDescription className="text-xs">
                  These details appear on your printed and digital prescription letterheads.
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-full font-medium flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5 text-blue-600" />
                Active: {profile.doctorName || "Not Set"}
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleClinicSubmit} className="space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-1 border-b text-sm font-semibold text-slate-700">
                <Stethoscope className="w-4 h-4 text-blue-600" /> Doctor Details
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="doctorName">Doctor Name *</Label>
                  <Input
                    id="doctorName"
                    name="doctorName"
                    value={profile.doctorName}
                    onChange={(e) => setProfile((p) => ({ ...p, doctorName: e.target.value }))}
                    placeholder="e.g. Dr. Rajesh Sharma"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="qualifications">Qualifications / Degree *</Label>
                  <Input
                    id="qualifications"
                    name="qualifications"
                    value={profile.qualifications}
                    onChange={(e) => setProfile((p) => ({ ...p, qualifications: e.target.value }))}
                    placeholder="e.g. MBBS, MD (Medicine)"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="regNumber">Medical Registration No. *</Label>
                  <Input
                    id="regNumber"
                    name="regNumber"
                    value={profile.regNumber}
                    onChange={(e) => setProfile((p) => ({ ...p, regNumber: e.target.value }))}
                    placeholder="e.g. MCI-12345 / State Reg"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact">Contact Phone *</Label>
                  <Input
                    id="contact"
                    name="contact"
                    value={profile.contact}
                    onChange={(e) => setProfile((p) => ({ ...p, contact: e.target.value }))}
                    placeholder="e.g. +91 98101 23456"
                    required
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between pb-1 border-b text-sm font-semibold text-slate-700">
                <div className="flex items-center gap-2">
                  <Building className="w-4 h-4 text-blue-600" /> Clinic & Hospital Details
                </div>
                {!isAdmin && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenElevateModal()}
                    className="text-xs h-7 gap-1 border-amber-300 text-amber-800 hover:bg-amber-50"
                  >
                    <KeyRound className="w-3 h-3 text-amber-600" /> Unlock Hospital Identity
                  </Button>
                )}
              </div>

              {!isAdmin && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>Hospital Legal Name, Tax GST, and Financial UPI settings are protected by Admin Doctor authority.</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onOpenElevateModal()}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-7 shrink-0 shadow-2xs"
                  >
                    Authenticate as Admin Doctor
                  </Button>
                </div>
              )}
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="clinicName">Clinic / Hospital Name *</Label>
                  <Input
                    id="clinicName"
                    name="clinicName"
                    value={profile.clinicName}
                    onChange={(e) => setProfile((p) => ({ ...p, clinicName: e.target.value }))}
                    placeholder="e.g. Lifeline Family Clinic & OPD"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address">Clinic Full Address *</Label>
                  <Input
                    id="address"
                    name="address"
                    value={profile.address}
                    onChange={(e) => setProfile((p) => ({ ...p, address: e.target.value }))}
                    placeholder="e.g. Suite 104, Medicare Square, New Delhi"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="logo">Clinic Logo (Optional)</Label>
                  <input type="hidden" name="logoDataUrl" value={logoDataUrl || ""} />
                  <input type="hidden" name="removeLogo" value={isRemovingLogo ? "true" : "false"} />
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    {profile.logoUrl && !isRemovingLogo ? (
                      <div className="flex items-center gap-3">
                        <div className="w-16 h-16 border rounded-lg overflow-hidden flex items-center justify-center bg-slate-50 shrink-0 shadow-2xs">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={profile.logoUrl}
                            alt="Clinic Logo"
                            className="max-w-full max-h-full object-contain p-1"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleRemoveLogo}
                          className="text-xs text-red-600 hover:text-red-700 hover:bg-red-50 gap-1.5 h-8"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove Logo
                        </Button>
                      </div>
                    ) : null}
                    <div className="flex-1">
                      <Input
                        id="logo"
                        name="logo"
                        type="file"
                        accept="image/png,image/jpeg,image/jpg"
                        onChange={handleLogoFileChange}
                        className="flex-1"
                        disabled={isProcessingImage}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-slate-500">
                    PNG or JPG image. Logos are automatically scaled down and converted to standard PNG for error-free PDF letterheads without network errors.
                  </p>
                </div>
              </div>
            </div>

            {/* Dynamic UPI & GST Invoicing */}
            <div className="space-y-4 pt-3 border-t border-slate-200">
              <div className="flex items-center gap-2 pb-1 border-b text-sm font-semibold text-slate-700">
                <Receipt className="w-4 h-4 text-emerald-600" /> Dynamic UPI Payments & Invoicing GST
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="upiId">Clinic UPI VPA / ID (Instant Scan-to-Pay)</Label>
                  <Input
                    id="upiId"
                    name="upiId"
                    value={profile.upiId}
                    onChange={(e) => setProfile((p) => ({ ...p, upiId: e.target.value }))}
                    placeholder="e.g. clinic@okaxis or 9810123456@paytm"
                  />
                  <p className="text-[11px] text-slate-500">
                    Generates dynamic UPI QR codes on all invoice receipts for instant payment via GPay, PhonePe, Paytm, or BHIM.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gstNumber">GSTIN / Tax Identification No.</Label>
                  <Input
                    id="gstNumber"
                    name="gstNumber"
                    value={profile.gstNumber}
                    onChange={(e) => setProfile((p) => ({ ...p, gstNumber: e.target.value.toUpperCase() }))}
                    placeholder="e.g. 27AAAAA0000A1Z5"
                    className="font-mono uppercase"
                  />
                  <p className="text-[11px] text-slate-500">
                    Displayed on clinical billing statements with CGST/SGST tax split breakdown.
                  </p>
                </div>
              </div>
            </div>

            {/* Meta WhatsApp Cloud API & Cloud Disaster Recovery */}
            <div className="space-y-4 pt-3 border-t border-slate-200">
              <div className="flex items-center gap-2 pb-1 border-b text-sm font-semibold text-slate-700">
                <Globe className="w-4 h-4 text-blue-600" /> Messaging API & Off-Site Disaster Recovery
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="whatsappPhoneNumberId">WhatsApp Phone Number ID</Label>
                  <Input
                    id="whatsappPhoneNumberId"
                    name="whatsappPhoneNumberId"
                    value={profile.whatsappPhoneNumberId}
                    onChange={(e) => setProfile((p) => ({ ...p, whatsappPhoneNumberId: e.target.value }))}
                    placeholder="e.g. 104829105928471"
                  />
                  <p className="text-[11px] text-slate-500">
                    Optional Meta Cloud API ID for automated background dispatch without opening WhatsApp Web.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="whatsappCloudToken">
                    WhatsApp Access Token {(settings as SafeClinicSettings | null)?.hasWhatsappToken && <span className="text-emerald-600 font-semibold">(Configured)</span>}
                  </Label>
                  <Input
                    id="whatsappCloudToken"
                    name="whatsappCloudToken"
                    type="password"
                    value={profile.whatsappCloudToken}
                    onChange={(e) => setProfile((p) => ({ ...p, whatsappCloudToken: e.target.value }))}
                    placeholder={(settings as SafeClinicSettings | null)?.hasWhatsappToken ? "Leave blank to keep existing token" : "Bearer EAAB..."}
                  />
                  <p className="text-[11px] text-slate-500">
                    Meta Cloud API System User access token.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cloudSyncProvider">Off-Site Cloud Backup Provider</Label>
                  <select
                    id="cloudSyncProvider"
                    name="cloudSyncProvider"
                    value={profile.cloudSyncProvider}
                    onChange={(e) => setProfile((p) => ({ ...p, cloudSyncProvider: e.target.value }))}
                    className="w-full h-9 px-3 border border-slate-300 rounded-md bg-white text-xs font-medium text-slate-900"
                  >
                    <option value="disabled">Disabled (Local Snapshots Only)</option>
                    <option value="custom_webhook">Encrypted Webhook Endpoint</option>
                    <option value="s3">Encrypted Cloud Storage (S3 / R2 API)</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cloudSyncEndpoint">Cloud Sync Endpoint / Webhook URL</Label>
                  <Input
                    id="cloudSyncEndpoint"
                    name="cloudSyncEndpoint"
                    value={profile.cloudSyncEndpoint}
                    onChange={(e) => setProfile((p) => ({ ...p, cloudSyncEndpoint: e.target.value }))}
                    placeholder="https://api.yourclinic.com/backup-sync"
                    disabled={profile.cloudSyncProvider === "disabled"}
                  />
                </div>
              </div>
            </div>

            {/* Live Letterhead Preview */}
            <div className="rounded-xl border border-blue-200 bg-linear-to-r from-blue-50/50 via-white to-slate-50 p-4 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-blue-900 border-b border-blue-100 pb-2">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></span>
                  Live Letterhead Preview (as shown on New Prescriptions & Printouts)
                </span>
                <span className="text-[11px] text-slate-500 font-normal hidden sm:inline">Auto-updates as you type</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  {profile.logoUrl ? (
                    <div className="w-12 h-12 rounded-lg border border-slate-200 bg-white p-1 flex items-center justify-center shrink-0 shadow-2xs">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={profile.logoUrl} alt="Logo Preview" className="max-w-full max-h-full object-contain" />
                    </div>
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                      <Building className="w-5 h-5" />
                    </div>
                  )}
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                      {profile.clinicName || "Clinic / Hospital Name"}
                    </h3>
                    <p className="text-xs text-slate-500">{profile.address || "Clinic Address"}</p>
                    <p className="text-xs text-slate-500">Contact: {profile.contact || "+91 Contact Number"}</p>
                  </div>
                </div>
                <div className="sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100 shrink-0">
                  <p className="font-bold text-blue-700 text-sm sm:text-base">{profile.doctorName || "Dr. Name"}</p>
                  <p className="text-xs font-medium text-slate-700">{profile.qualifications || "Degrees / Qualifications"}</p>
                  <p className="text-[11px] text-slate-500 font-mono">Reg: {profile.regNumber || "REG-PENDING"}</p>
                </div>
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full gap-2 font-semibold shadow-xs" disabled={isPending || isSeeding}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Saving Settings...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" /> Save Clinic Settings
                </>
              )}
            </Button>

            {savedRecently && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-900 animate-in fade-in slide-in-from-top-1 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div>
                    <p className="font-semibold text-emerald-950">Letterhead Profile Saved Successfully!</p>
                    <p className="text-[11px] text-emerald-800">
                      Active: {profile.doctorName} • {profile.clinicName}. Your new letterhead is active on all new prescriptions.
                    </p>
                  </div>
                </div>
                <Link href="/prescription/new">
                  <Button size="sm" type="button" className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shrink-0 shadow-2xs">
                    <Plus className="w-3.5 h-3.5" /> Open New Prescription Desk
                  </Button>
                </Link>
              </div>
            )}

            <div className="pt-4 border-t border-slate-200 flex flex-col items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSeedDemo}
                disabled={isSeeding || isPending}
                className="text-xs text-slate-700 hover:text-blue-600 gap-1.5"
              >
                {isSeeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-blue-600" />}
                Load Sample Clinic Profile & Demo Patients
              </Button>
              <p className="text-[11px] text-slate-400 text-center">
                Quickly populates sample doctor details, sample patients, and multi-visit prescriptions to test OPD workflows & charts.
              </p>
            </div>
          </form>
        </CardContent>
      </Card>

    </>
  );
}
