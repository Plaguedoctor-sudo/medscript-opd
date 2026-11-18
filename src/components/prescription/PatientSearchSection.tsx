'use client';

import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Search, User, X, Loader2, AlertCircle } from "lucide-react";
import { Patient, Prescription } from "@/types";

interface PatientSearchSectionProps {
  selectedPatient: Patient | null;
  setSelectedPatient: (patient: Patient | null) => void;
  isEditMode: boolean;
  initialData?: (Prescription & { patient?: Patient }) | null;
  patientSearch: string;
  setPatientSearch: (val: string) => void;
  searchResults: Patient[];
  setSearchResults: (val: Patient[]) => void;
  isSearching: boolean;
}

export function PatientSearchSection({
  selectedPatient,
  setSelectedPatient,
  isEditMode,
  initialData,
  patientSearch,
  setPatientSearch,
  searchResults,
  setSearchResults,
  isSearching,
}: PatientSearchSectionProps) {
  return (
    <>
      {/* Patient Selection / Search */}
      {!selectedPatient && !isEditMode ? (
        <Card className="border-blue-200 bg-blue-50/40">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2 text-blue-900">
              <Search className="w-4 h-4 text-blue-600" /> Search Existing Patient
            </CardTitle>
          </CardHeader>
          <CardContent className="relative">
            <Input
              placeholder="Start typing patient name or phone number..."
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              className="bg-white"
            />
            {searchResults.length > 0 && (
              <div className="absolute z-20 left-6 right-6 mt-1 bg-white border rounded-md shadow-lg overflow-hidden">
                {searchResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="w-full text-left px-4 py-3 hover:bg-blue-50 border-b last:border-0 flex items-center justify-between transition-colors"
                    onClick={() => {
                      setSelectedPatient(p);
                      setSearchResults([]);
                      setPatientSearch("");
                    }}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{p.name}</span>
                        {p.regNo && (
                          <span className="font-mono text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded font-bold">
                            Reg: {p.regNo}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {p.age}y / {p.gender} {p.phone ? `• ${p.phone}` : ""} {p.abhaId ? `• ABHA: ${p.abhaId}` : ""}
                      </div>
                    </div>
                    <User className="w-4 h-4 text-blue-500" />
                  </button>
                ))}
              </div>
            )}
            {isSearching && (
              <div className="absolute right-10 top-1/2 -translate-y-1/2 text-xs text-slate-400 flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" /> Searching...
              </div>
            )}
          </CardContent>
        </Card>
      ) : selectedPatient ? (
        <Card className="border-green-200 bg-green-50/40">
          <CardContent className="py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center text-green-700">
                <User className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <span>Patient: {selectedPatient.name}</span>
                  {selectedPatient.regNo && (
                    <span className="font-mono text-xs font-bold bg-green-100 text-green-800 border border-green-200 px-2 py-0.5 rounded-full">
                      Reg No: {selectedPatient.regNo}
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-600 flex items-center gap-2 flex-wrap mt-0.5">
                  <span>{selectedPatient.age}y / {selectedPatient.gender}</span>
                  {selectedPatient.phone && <span>• {selectedPatient.phone}</span>}
                  {selectedPatient.bloodGroup && (
                    <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                      {selectedPatient.bloodGroup}
                    </span>
                  )}
                  {selectedPatient.abhaId && <span>• ABHA: {selectedPatient.abhaId}</span>}
                </div>
                {selectedPatient.allergies && (
                  <div className="mt-1 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                    Documented Allergies: {selectedPatient.allergies}
                  </div>
                )}
              </div>
            </div>
            {!isEditMode && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedPatient(null)}
                className="text-slate-500 hover:text-red-600"
              >
                <X className="w-4 h-4 mr-1" /> Change
              </Button>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Patient Information Form Fields */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Patient Information</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="patientRegNo">Patient Reg. No.</Label>
              <span className="text-[10px] text-blue-600 font-medium">YYYYMMDD-N</span>
            </div>
            <Input
              id="patientRegNo"
              value={selectedPatient?.regNo || (isEditMode ? initialData?.patient?.regNo || "" : "Auto-generated on save (YYYYMMDD-N)")}
              readOnly
              className="bg-slate-50 text-slate-600 font-mono text-xs"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="patientName">Full Name *</Label>
            <Input
              id="patientName"
              name="patientName"
              required
              defaultValue={selectedPatient?.name || ""}
              readOnly={!!selectedPatient || isEditMode}
              className={selectedPatient || isEditMode ? "bg-slate-50 text-slate-700" : ""}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="patientAge">Age (Years) *</Label>
            <Input
              id="patientAge"
              name="patientAge"
              type="number"
              min="0"
              max="150"
              required
              defaultValue={selectedPatient?.age ?? ""}
              readOnly={!!selectedPatient || isEditMode}
              className={selectedPatient || isEditMode ? "bg-slate-50 text-slate-700" : ""}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="patientGender">Gender *</Label>
            {selectedPatient || isEditMode ? (
              <Input
                value={selectedPatient?.gender || ""}
                readOnly
                className="bg-slate-50 text-slate-700"
              />
            ) : (
              <select
                id="patientGender"
                name="patientGender"
                className="w-full h-10 px-3 border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            )}
            {(selectedPatient || isEditMode) && (
              <input type="hidden" name="patientGender" value={selectedPatient?.gender || ""} />
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="patientPhone">Contact Phone</Label>
            <Input
              id="patientPhone"
              name="patientPhone"
              placeholder="+91 9876543210"
              defaultValue={selectedPatient?.phone || ""}
              readOnly={!!selectedPatient || isEditMode}
              className={selectedPatient || isEditMode ? "bg-slate-50 text-slate-700" : ""}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="abhaId">ABHA ID (Ayushman Bharat)</Label>
            <Input
              id="abhaId"
              name="abhaId"
              placeholder="14-digit ABHA number"
              defaultValue={selectedPatient?.abhaId || ""}
              readOnly={!!selectedPatient || isEditMode}
              className={selectedPatient || isEditMode ? "bg-slate-50 text-slate-700" : ""}
            />
          </div>
        </CardContent>
      </Card>
    </>
  );
}
