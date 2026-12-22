'use client';

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import {
  Loader2,
  KeyRound,
  ShieldAlert,
} from "lucide-react";
import { elevateToAdminDoctorAction } from "@/app/login/actions";

interface ElevateAdminModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ElevateAdminModal({ open, onOpenChange }: ElevateAdminModalProps) {
    const [elevateCred, setElevateCred] = useState("");
  const [isElevatingRole, startElevateRoleTransition] = useTransition();

  const handleElevateInForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!elevateCred.trim()) return;

    startElevateRoleTransition(async () => {
      const res = await elevateToAdminDoctorAction(elevateCred);
      if (res.success) {
        toast.show({
          title: "Authority Granted",
          description: "Elevated to Admin Doctor (CMO) session. Hospital details modification unlocked.",
          type: "success",
        });
        onOpenChange(false);
        setElevateCred("");
        window.location.reload();
      } else {
        toast.show({
          title: "Elevation Denied",
          description: res.error || "Invalid Doctor Master PIN or Admin Password.",
          type: "error",
        });
      }
    });
  };

  return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleElevateInForm}>
            <DialogHeader>
              <DialogTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-indigo-600" /> Unlock Chief Medical Officer (Admin Doctor) Authority
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Enter your Doctor Master PIN or Administrator Password to unlock modification of Hospital Legal Name, Registration Number, UPI VPA, and GST credentials.
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Doctor Master PIN or Admin Password</Label>
                <Input
                  type="password"
                  value={elevateCred}
                  onChange={(e) => setElevateCred(e.target.value)}
                  placeholder="Enter Doctor Master PIN or Password"
                  required
                  autoFocus
                  className="h-9 text-xs font-mono"
                />
                <p className="text-[11px] text-slate-500">
                  Accepts your configured consultation desk Doctor PIN (e.g. 1234) or your administrative staff login password.
                </p>
              </div>
            </div>

            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" size="sm" />}>
                Cancel
              </DialogClose>
              <Button
                type="submit"
                disabled={isElevatingRole}
                size="sm"
                className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5"
              >
                {isElevatingRole ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                Authenticate as Admin Doctor
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
  );
}
