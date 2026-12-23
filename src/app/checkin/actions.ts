'use server';

import crypto from 'crypto';
import { db, sqlite } from '@/db';
import { patients }  from '@/db/schema';
import { eq }  from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { logAuditEvent } from '@/lib/audit';
import { decryptPhi, encryptPhiV4 } from '@/lib/crypto-storage';
import { getSessionSecret, isAuthenticated, safeCompare } from '@/lib/auth';
import { maskPhoneNumber } from '@/lib/phi-sanitizer';
import {
  getClientIp,
  checkKioskLookupRateLimit,
  recordKioskLookupAttempt,
  checkKioskCheckinRateLimit,
  recordKioskCheckinAttempt,
} from '@/lib/rate-limiter';

export interface SelfCheckinInput {
  patientId?: number;
  checkinToken?: string;
  name?: string;
  age?: number;
  gender?: string;
  phone: string;
  bloodGroup?: string;
  allergies?: string;
  chiefComplaint?: string;
}

function signKioskCheckinToken(patientId: number, cleanPhone: string): string {
  const ts = String(Date.now());
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`kiosk-checkin:${patientId}:${cleanPhone}:${ts}`)
    .digest('hex');
  return `${patientId}.${ts}.${sig}`;
}

function verifyKioskCheckinToken(token: string, cleanPhone: string): number | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [idStr, tsStr, sig] = parts;
  const patientId = Number(idStr);
  const ts = Number(tsStr);
  if (!Number.isSafeInteger(patientId) || patientId <= 0 || !Number.isFinite(ts)) return null;
  if (Date.now() - ts > 15 * 60 * 1000 || Date.now() < ts) return null;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`kiosk-checkin:${patientId}:${cleanPhone}:${tsStr}`)
    .digest('hex');
  return safeCompare(sig, expected) ? patientId : null;
}

export interface SelfCheckinResult {
  success: boolean;
  tokenNo?: number;
  patientId?: number;
  patientName?: string;
  regNo?: string;
  waitingAhead?: number;
  clinicName?: string;
  doctorName?: string;
  error?: string;
}

function maskPatientName(name: string): string {
  if (!name) return 'Patient';
  const parts = name.trim().split(/\s+/);
  return parts
    .map((p) => {
      if (p.length <= 2) return p;
      return `${p[0]}${'*'.repeat(Math.min(p.length - 2, 4))}${p[p.length - 1]}`;
    })
    .join(' ');
}

/**
 * Look up returning patient by 10-digit phone number.
 * Demographics are strictly masked to prevent unauthenticated demographic harvesting (MITRE T1087 / CWE-359).
 * Age, gender, and full phone number are redacted prior to check-in confirmation.
 */
interface CheckinPatientRow {
  id: number;
  name: string;
  age: number | null;
  gender: string | null;
  phone: string | null;
  regNo: string | null;
  allergies?: string | null;
  bloodGroup?: string | null;
}

interface CheckinPatientRow {
  id: number;
  name: string;
  age: number | null;
  gender: string | null;
  phone: string | null;
  regNo: string | null;
  allergies?: string | null;
  bloodGroup?: string | null;
}

export async function lookupReturningPatientAction(
  rawPhone: string,
  verificationHint?: string
): Promise<{
  found: boolean;
  error?: string;
  patient?: {
    id: number;
    checkinToken: string;
    name: string;
    age: number | null;
    gender: string | null;
    phone: string | null;
    regNo: string | null;
    allergies: string | null;
    bloodGroup: string | null;
  };
}> {
  const clientIp = await getClientIp();
  const rateLimit = checkKioskLookupRateLimit(clientIp);
  if (!rateLimit.allowed) {
    return {
      found: false,
      error: `Too many lookup attempts from this device. Please wait ${rateLimit.retryAfterSeconds} seconds or speak to the receptionist.`,
    };
  }
  recordKioskLookupAttempt(clientIp);

  const clean = rawPhone.replace(/\D/g, '');
  if (clean.length < 10) return { found: false };

  // Second-factor confirmation (name prefix >= 2 chars or RegNo suffix >= 3 chars) prevents
  // anonymous single-phone demographic probing unless called from an authenticated session.
  let authed = false;
  try {
    authed = await isAuthenticated();
  } catch {
    authed = false;
  }
  const cleanHint = (verificationHint || '').trim().toLowerCase();
  if (!authed && cleanHint.length < 2) {
    return {
      found: false,
      error: 'Please enter the first 2+ letters of your name or Reg No suffix to verify your lookup.',
    };
  }

  const last10 = clean.slice(-10);

  try {
    let row = sqlite
      .prepare(`
        SELECT id, name, age, gender, phone, reg_no as regNo, allergies, blood_group as bloodGroup
        FROM patients
        WHERE phone LIKE ?
        ORDER BY id DESC
        LIMIT 1
      `)
      .get(`%${last10}`) as CheckinPatientRow | undefined;

    // Support encrypted phone numbers at rest (SEC-03)
    if (!row) {
      const encRows = sqlite
        .prepare(`
          SELECT id, name, age, gender, phone, reg_no as regNo, allergies, blood_group as bloodGroup
          FROM patients
          WHERE phone LIKE 'enc:%'
          ORDER BY id DESC
          LIMIT 250
        `)
        .all() as CheckinPatientRow[];

      for (const r of encRows) {
        if (r.phone) {
          try {
            const dec = decryptPhi(r.phone);
            if (dec && dec.replace(/\D/g, '').endsWith(last10)) {
              row = r;
              break;
            }
          } catch {}
        }
      }
    }

    if (row) {
      const decryptedName = row.name ? decryptPhi(row.name) : '';
      if (!authed) {
        const nameLower = decryptedName.trim().toLowerCase();
        const regLower = (row.regNo || '').trim().toLowerCase();
        const matchesName = nameLower.startsWith(cleanHint);
        const matchesReg = cleanHint.length >= 3 && regLower.endsWith(cleanHint);
        if (!matchesName && !matchesReg) {
          return { found: false };
        }
      }

      // Redact sensitive demographics and omit raw internal ID; issue short-lived HMAC checkinToken.
      const maskedPhone = row.phone ? maskPhoneNumber(row.phone.startsWith('enc:') ? decryptPhi(row.phone) : row.phone) : null;
      const maskedRegNo = row.regNo ? row.regNo.replace(/^(PAT-)?(\w{1,3})(\w+)(\w{2})$/, '$1$2***$4') : null;

      return {
        found: true,
        patient: {
          id: 0,
          checkinToken: signKioskCheckinToken(row.id, last10),
          name: maskPatientName(decryptedName),
          age: null, // Redacted for public waiting-room kiosk
          gender: null, // Redacted for public waiting-room kiosk
          phone: maskedPhone,
          regNo: maskedRegNo,
          allergies: null, // Redacted for pre-checkin public kiosk display to prevent PHI exposure
          bloodGroup: null, // Redacted for pre-checkin public kiosk display
        },
      };
    }
    return { found: false };
  } catch (err) {
    console.error('Patient lookup error:', err);
    return { found: false };
  }
}

/**
 * Register or check-in patient and issue today's OPD token
 */
export async function selfCheckinAction(data: SelfCheckinInput): Promise<SelfCheckinResult> {
  const clientIp = await getClientIp();
  const rateLimit = checkKioskCheckinRateLimit(clientIp);
  if (!rateLimit.allowed) {
    return {
      success: false,
      error: `Too many check-in attempts from this terminal. Please wait ${rateLimit.retryAfterSeconds} seconds or speak to the registration desk.`,
    };
  }
  recordKioskCheckinAttempt(clientIp);

  try {
    const cleanPhone = (data.phone || '').replace(/\D/g, '').slice(-10);
    if (!cleanPhone || cleanPhone.length < 10) {
      return { success: false, error: 'A valid 10-digit mobile number is required.' };
    }

    const todayDate = new Date().toISOString().split('T')[0];
    const settings = await db.query.clinicSettings.findFirst();
    const clinicName = settings?.clinicName || 'Clinic OPD';
    const doctorName = settings?.doctorName || 'Dr. On Duty';

    let patientId = data.checkinToken
      ? verifyKioskCheckinToken(data.checkinToken, cleanPhone) ?? undefined
      : data.patientId;
    let patientName = data.name?.trim() || '';
    let regNo = '';

    if (patientId) {
      // Returning patient
      const pat = await db.query.patients.findFirst({ where: eq(patients.id, patientId) });
      if (pat) {
        // Enforce non-empty phone matching to prevent IDOR demographic harvesting (CWE-284 / CWE-359)
        let patPhone = pat.phone || '';
        if (patPhone.startsWith('enc:')) {
          try {
            patPhone = decryptPhi(patPhone);
          } catch {}
        }
        const patClean = patPhone.replace(/\D/g, '').slice(-10);
        if (!patClean || patClean !== cleanPhone) {
          return { success: false, error: 'Verification failed: Provided mobile number does not match registered patient record.' };
        }
        patientName = decryptPhi(pat.name);
        regNo = pat.regNo || `PAT-${pat.id}`;
      } else {
        patientId = undefined;
      }
    }

    if (!patientId) {
      // New patient registration
      if (!patientName) {
        return { success: false, error: 'Patient full name is required for new registration.' };
      }
      const age = Math.max(0, Math.min(Number(data.age) || 30, 130));
      const gender = ['Male', 'Female', 'Other'].includes(data.gender || '') ? data.gender! : 'Other';

      // Generate regNo
      const yyyymmdd = todayDate.replace(/-/g, '');
      const maxReg = sqlite
        .prepare('SELECT MAX(id) as maxId FROM patients')
        .get() as { maxId?: number } | undefined;
      const nextSeq = (maxReg?.maxId || 0) + 1;
      regNo = `REG-${yyyymmdd}-${String(nextSeq).padStart(3, '0')}`;

      const [insertedPat] = await db
        .insert(patients)
        .values({
          name: encryptPhiV4(patientName.slice(0, 100)),
          age,
          gender,
          phone: encryptPhiV4(cleanPhone),
          regNo,
          allergies: data.allergies?.trim() ? encryptPhiV4(data.allergies.trim().slice(0, 200)) : null,
          bloodGroup: data.bloodGroup?.trim() ? encryptPhiV4(data.bloodGroup.trim().slice(0, 10)) : null,
          createdAt: new Date(),
        })
        .returning({ id: patients.id });

      patientId = insertedPat.id;
    }

    // Check if patient is already waiting in queue today
    const alreadyWaiting = sqlite
      .prepare(`
        SELECT token_no FROM appointments
        WHERE patient_id = ? AND appointment_date = ? AND status IN ('WAITING', 'IN_CONSULTATION')
        LIMIT 1
      `)
      .get(patientId, todayDate) as { token_no?: number } | undefined;

    if (alreadyWaiting && alreadyWaiting.token_no) {
      // Return existing token
      const waitingCount = sqlite
        .prepare(`
          SELECT COUNT(*) as cnt FROM appointments
          WHERE appointment_date = ? AND status = 'WAITING' AND token_no < ?
        `)
        .get(todayDate, alreadyWaiting.token_no) as { cnt: number };

      return {
        success: true,
        tokenNo: alreadyWaiting.token_no,
        patientId,
        patientName,
        regNo,
        waitingAhead: waitingCount.cnt,
        clinicName,
        doctorName,
      };
    }

    // Allocate next token for today
    const maxTokenRow = sqlite
      .prepare('SELECT MAX(token_no) as maxToken FROM appointments WHERE appointment_date = ?')
      .get(todayDate) as { maxToken?: number | null } | undefined;
    const nextToken = (maxTokenRow?.maxToken || 0) + 1;

    // Count patients waiting ahead
    const waitingCount = sqlite
      .prepare(`
        SELECT COUNT(*) as cnt FROM appointments
        WHERE appointment_date = ? AND status = 'WAITING'
      `)
      .get(todayDate) as { cnt: number };

    // Allocate assigned doctor if available in staff_users
    const docUser = sqlite.prepare("SELECT id FROM staff_users WHERE role = 'doctor' LIMIT 1").get() as { id: number } | undefined;
    const assignedDoctorId = docUser?.id || null;

    // Insert into appointments
    sqlite
      .prepare(`
        INSERT INTO appointments (
          token_no, appointment_date, time_slot, patient_id, doctor_id, doctor_name,
          type, status, chief_complaint, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'WAITING', ?, ?, ?)
      `)
      .run(
        nextToken,
        todayDate,
        'Walk-in / Kiosk',
        patientId,
        assignedDoctorId,
        doctorName,
        'OPD_CONSULTATION',
        data.chiefComplaint?.trim().slice(0, 300) || 'Walk-in Consultation',
        'Self Check-in via Waiting Room Kiosk',
        Date.now()
      );

    await logAuditEvent({
      action: 'PATIENT_SELF_CHECKIN',
      actorRole: 'PATIENT_KIOSK',
      details: `Self check-in generated OPD Token #${nextToken} for ${patientName} (${regNo || `ID: ${patientId}`})`,
      status: 'SUCCESS',
    });

    try {
      revalidatePath('/appointments');
      revalidatePath('/appointments/queue');
    } catch {
      // Ignore in non-request / test environments
    }

    return {
      success: true,
      tokenNo: nextToken,
      patientId,
      patientName,
      regNo,
      waitingAhead: waitingCount.cnt,
      clinicName,
      doctorName,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('Self checkin error:', err);
    return { success: false, error: msg };
  }
}

/**
 * Fetch kiosk clinic header details
 */
export async function getKioskClinicInfoAction(): Promise<{
  clinicName: string;
  doctorName: string;
  qualifications: string;
  address: string;
  logoUrl?: string | null;
  currentCallingToken?: number | null;
  totalWaiting: number;
}> {
  try {
    const settings = await db.query.clinicSettings.findFirst();
    const today = new Date().toISOString().split('T')[0];

    const calling = sqlite
      .prepare("SELECT token_no FROM appointments WHERE appointment_date = ? AND status = 'IN_CONSULTATION' ORDER BY token_no DESC LIMIT 1")
      .get(today) as { token_no?: number } | undefined;

    const waiting = sqlite
      .prepare("SELECT COUNT(*) as cnt FROM appointments WHERE appointment_date = ? AND status = 'WAITING'")
      .get(today) as { cnt: number };

    return {
      clinicName: settings?.clinicName || 'Clinic OPD',
      doctorName: settings?.doctorName || 'Dr. Physician',
      qualifications: settings?.qualifications || 'MBBS',
      address: settings?.address || 'OPD Consulting Suite',
      logoUrl: settings?.logoUrl || null,
      currentCallingToken: calling?.token_no || null,
      totalWaiting: waiting.cnt || 0,
    };
  } catch {
    return {
      clinicName: 'Clinic OPD',
      doctorName: 'Dr. Physician',
      qualifications: 'MBBS',
      address: 'OPD Suite',
      currentCallingToken: null,
      totalWaiting: 0,
    };
  }
}
