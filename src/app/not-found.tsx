import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Stethoscope, Home, Users, KeyRound, AlertTriangle, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4">
      <Card className="w-full max-w-lg border-slate-200 shadow-xl overflow-hidden bg-white">
        <div className="h-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600" />
        <CardHeader className="text-center pt-8 pb-4">
          <div className="w-16 h-16 bg-amber-100 text-amber-700 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-inner">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-mono font-semibold mx-auto mb-2">
            HTTP 404 • Resource Not Found
          </div>
          <CardTitle className="text-xl font-bold text-slate-900">
            Page or Consultation Not Found
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            The requested clinical record, consultation desk, or system module does not exist, was moved, or requires higher medical authorization.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 px-6 pb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Link href="/prescription/new" className="block">
              <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white gap-2 text-xs h-10 shadow-xs">
                <Stethoscope className="w-4 h-4" /> New Consultation
              </Button>
            </Link>
            <Link href="/" className="block">
              <Button variant="outline" className="w-full border-slate-300 text-slate-700 hover:bg-slate-50 gap-2 text-xs h-10">
                <Home className="w-4 h-4 text-slate-500" /> Clinic Dashboard
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <Link href="/patients" className="block">
              <Button variant="ghost" className="w-full text-slate-700 hover:bg-slate-100 gap-2 text-xs h-9">
                <Users className="w-4 h-4 text-emerald-600" /> Patient Directory
              </Button>
            </Link>
            <Link href="/login?switch=true" className="block">
              <Button variant="ghost" className="w-full text-indigo-700 hover:bg-indigo-50 gap-2 text-xs h-9 font-medium">
                <KeyRound className="w-4 h-4 text-indigo-600" /> Switch / Doctor Login
              </Button>
            </Link>
          </div>

          <div className="pt-4 border-t border-slate-100 text-center text-[11px] text-slate-400">
            MedScript OPD • Sovereign Clinical Hospital System
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
