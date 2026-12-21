import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Stethoscope, Home, Users, KeyRound } from "lucide-react";
import { MedScriptSymbol } from "@/components/MedScriptSymbol";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-100/60 via-background to-emerald-100/50 flex flex-col justify-center items-center p-4">
      <Card className="w-full max-w-lg border-sky-200/80 shadow-xl overflow-hidden bg-card rounded-3xl">
        <div className="h-1.5 bg-gradient-to-r from-blue-600 via-cyan-500 via-emerald-500 to-amber-500" />
        <CardHeader className="text-center pt-8 pb-4">
          <div className="mx-auto mb-3 flex items-center justify-center">
            <MedScriptSymbol size="xl" variant="vibrant" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-50 to-orange-50 text-amber-800 border border-amber-200 text-xs font-mono font-bold mx-auto mb-2">
            HTTP 404 • Resource Not Found
          </div>
          <CardTitle className="text-xl font-extrabold text-slate-900">
            Page or Consultation Not Found
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            The requested clinical record, consultation desk, or system module does not exist, was moved, or requires higher medical authorization.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 px-6 pb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Link href="/prescription/new" className="block">
              <Button className="w-full bg-gradient-to-r from-blue-600 via-teal-600 to-emerald-600 hover:brightness-110 text-white gap-2 text-xs h-10 rounded-xl shadow-md font-bold">
                <Stethoscope className="w-4 h-4" /> New Consultation
              </Button>
            </Link>
            <Link href="/" className="block">
              <Button variant="outline" className="w-full border-sky-200 text-sky-800 hover:bg-sky-50 gap-2 text-xs h-10 rounded-xl font-semibold">
                <Home className="w-4 h-4 text-sky-600" /> Clinic Dashboard
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <Link href="/patients" className="block">
              <Button variant="ghost" className="w-full text-emerald-800 bg-emerald-50/60 hover:bg-emerald-100/80 gap-2 text-xs h-9 rounded-xl font-semibold">
                <Users className="w-4 h-4 text-emerald-600" /> Patient Directory
              </Button>
            </Link>
            <Link href="/login?switch=true" className="block">
              <Button variant="ghost" className="w-full text-violet-800 bg-violet-50/60 hover:bg-violet-100/80 gap-2 text-xs h-9 rounded-xl font-semibold">
                <KeyRound className="w-4 h-4 text-violet-600" /> Switch / Doctor Login
              </Button>
            </Link>
          </div>

          <div className="pt-4 border-t border-slate-100 text-center text-[11px] text-slate-500 font-medium">
            MedScript OPD • Sovereign Clinical Hospital System
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
