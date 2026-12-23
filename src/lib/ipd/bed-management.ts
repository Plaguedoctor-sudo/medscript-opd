import { sqlite } from '@/db';
import { HospitalWard, HospitalBed, BedStatus, BedType } from '@/types';
import { decryptPhi } from '@/lib/crypto-storage';

/**
 * Returns all hospital wards with live occupancy metrics.
 */
export function getHospitalWards(): HospitalWard[] {
  try {
    const wards = sqlite
      .prepare(`
        SELECT 
          w.id, w.name, w.floor, w.type, w.nurse_in_charge,
          COUNT(b.id) as total_beds,
          COUNT(CASE WHEN b.status = 'OCCUPIED' THEN 1 END) as occupied_beds
        FROM hospital_wards w
        LEFT JOIN hospital_beds b ON w.id = b.ward_id
        GROUP BY w.id
        ORDER BY w.id ASC
      `)
      .all() as Array<{
        id: number;
        name: string;
        floor: string;
        type: string;
        nurse_in_charge: string | null;
        total_beds: number;
        occupied_beds: number;
      }>;

    return wards.map((w) => ({
      id: w.id,
      name: w.name,
      floor: w.floor,
      type: w.type as BedType,
      totalBeds: w.total_beds || 0,
      occupiedBeds: w.occupied_beds || 0,
      nurseInCharge: w.nurse_in_charge || undefined,
    }));
  } catch {
    return [];
  }
}

/**
 * Returns all beds, optionally filtered by wardId or status.
 */
export function getHospitalBeds(wardId?: number): HospitalBed[] {
  try {
    let query = `
      SELECT 
        id, ward_id, ward_name, bed_number, type, status,
        has_oxygen, has_ventilator, has_monitor, daily_rate,
        current_admission_id, patient_name, patient_reg_no,
        admitted_at, attending_doctor, notes
      FROM hospital_beds
    `;
    const params: Array<number | string> = [];

    if (wardId) {
      query += ` WHERE ward_id = ?`;
      params.push(wardId);
    }

    query += ` ORDER BY ward_id ASC, bed_number ASC`;

    const rows = sqlite.prepare(query).all(...params) as Array<{
      id: number;
      ward_id: number;
      ward_name: string;
      bed_number: string;
      type: string;
      status: string;
      has_oxygen: number;
      has_ventilator: number;
      has_monitor: number;
      daily_rate: number;
      current_admission_id: number | null;
      patient_name: string | null;
      patient_reg_no: string | null;
      admitted_at: number | null;
      attending_doctor: string | null;
      notes: string | null;
    }>;

    return rows.map((r) => ({
      id: r.id,
      wardId: r.ward_id,
      wardName: r.ward_name,
      bedNumber: r.bed_number,
      type: r.type as BedType,
      status: r.status as BedStatus,
      hasOxygen: Boolean(r.has_oxygen),
      hasVentilator: Boolean(r.has_ventilator),
      hasMonitor: Boolean(r.has_monitor),
      dailyRate: r.daily_rate,
      currentAdmissionId: r.current_admission_id,
      patientName: r.patient_name ? decryptPhi(r.patient_name) : null,
      patientRegNo: r.patient_reg_no,
      admittedAt: r.admitted_at ? new Date(r.admitted_at) : null,
      attendingDoctor: r.attending_doctor,
      notes: r.notes,
    }));
  } catch {
    return [];
  }
}

/**
 * Updates a hospital bed status (e.g. transfer, mark cleaning, mark vacant).
 */
export function updateBedStatus(
  bedId: number,
  status: BedStatus,
  admissionDetails?: {
    admissionId?: number | null;
    patientName?: string | null;
    patientRegNo?: string | null;
    attendingDoctor?: string | null;
  }
): void {
  const now = Date.now();
  if (status === 'VACANT' || status === 'CLEANING' || status === 'MAINTENANCE') {
    sqlite
      .prepare(`
        UPDATE hospital_beds 
        SET status = ?, current_admission_id = NULL, patient_name = NULL, patient_reg_no = NULL, admitted_at = NULL, attending_doctor = NULL, updated_at = ?
        WHERE id = ?
      `)
      .run(status, now, bedId);
  } else {
    sqlite
      .prepare(`
        UPDATE hospital_beds 
        SET status = ?, 
            current_admission_id = COALESCE(?, current_admission_id),
            patient_name = COALESCE(?, patient_name),
            patient_reg_no = COALESCE(?, patient_reg_no),
            attending_doctor = COALESCE(?, attending_doctor),
            updated_at = ?
        WHERE id = ?
      `)
      .run(
        status,
        admissionDetails?.admissionId ?? null,
        admissionDetails?.patientName ?? null,
        admissionDetails?.patientRegNo ?? null,
        admissionDetails?.attendingDoctor ?? null,
        now,
        bedId
      );
  }
}

export interface CreateHospitalWardInput {
  name: string;
  floor: string;
  type: BedType;
  nurseInCharge?: string | null;
  initialBedsCount?: number;
  bedPrefix?: string;
  dailyRate?: number;
  hasOxygen?: boolean;
  hasVentilator?: boolean;
  hasMonitor?: boolean;
}

export interface CreateHospitalBedInput {
  wardId: number;
  bedNumber: string;
  type?: BedType;
  dailyRate?: number;
  hasOxygen?: boolean;
  hasVentilator?: boolean;
  hasMonitor?: boolean;
  notes?: string | null;
}

const VALID_BED_TYPES: BedType[] = [
  'GENERAL',
  'SEMI_PRIVATE',
  'PRIVATE',
  'ICU',
  'EMERGENCY',
  'NICU',
  'POST_OP',
];

function normalizeBedType(type: string | undefined, fallback: BedType = 'GENERAL'): BedType {
  if (type && VALID_BED_TYPES.includes(type as BedType)) {
    return type as BedType;
  }
  return fallback;
}

/**
 * Creates a new hospital ward and optionally provisions initial beds for it.
 */
export function createHospitalWard(input: CreateHospitalWardInput): {
  ward: HospitalWard;
  bedsCreated: number;
} {
  const cleanName = input.name.trim().slice(0, 80);
  const cleanFloor = input.floor.trim().slice(0, 40) || 'Ground Floor';
  const wardType = normalizeBedType(input.type, 'GENERAL');
  const nurseInCharge = input.nurseInCharge?.trim().slice(0, 80) || null;
  const initialBeds = Math.max(0, Math.min(200, Math.floor(Number(input.initialBedsCount || 0))));
  const dailyRate = Math.max(0, Number(input.dailyRate ?? (wardType === 'ICU' ? 4500 : 1200)));

  if (!cleanName) {
    throw new Error('Ward name is required.');
  }

  const existing = sqlite
    .prepare('SELECT id FROM hospital_wards WHERE lower(name) = lower(?) LIMIT 1')
    .get(cleanName) as { id: number } | undefined;
  if (existing) {
    throw new Error(`A ward named "${cleanName}" already exists.`);
  }

  const now = Date.now();
  const tx = sqlite.transaction(() => {
    const wardRes = sqlite
      .prepare(`
        INSERT INTO hospital_wards (name, floor, type, total_beds, occupiedBeds, nurse_in_charge, created_at)
        VALUES (?, ?, ?, ?, 0, ?, ?)
      `)
      .run(cleanName, cleanFloor, wardType, initialBeds, nurseInCharge, now);

    const wardId = Number(wardRes.lastInsertRowid);
    const prefix =
      input.bedPrefix?.trim().slice(0, 20) ||
      (wardType === 'ICU' ? 'ICU-' : wardType === 'EMERGENCY' ? 'ER-' : 'Bed-');

    const insertBed = sqlite.prepare(`
      INSERT INTO hospital_beds (
        ward_id, ward_name, bed_number, type, status,
        has_oxygen, has_ventilator, has_monitor, daily_rate,
        notes, updated_at
      ) VALUES (?, ?, ?, ?, 'VACANT', ?, ?, ?, ?, ?, ?)
    `);

    for (let i = 1; i <= initialBeds; i++) {
      const num = String(i).padStart(2, '0');
      insertBed.run(
        wardId,
        cleanName,
        `${prefix}${num}`,
        wardType,
        input.hasOxygen === false ? 0 : 1,
        input.hasVentilator ? 1 : 0,
        input.hasMonitor || wardType === 'ICU' ? 1 : 0,
        dailyRate,
        'Ready for admission.',
        now
      );
    }

    return {
      ward: {
        id: wardId,
        name: cleanName,
        floor: cleanFloor,
        type: wardType,
        totalBeds: initialBeds,
        occupiedBeds: 0,
        nurseInCharge: nurseInCharge || undefined,
      },
      bedsCreated: initialBeds,
    };
  });

  return tx();
}

/**
 * Adds a new bed to an existing hospital ward and updates the ward's total bed count.
 */
export function createHospitalBed(input: CreateHospitalBedInput): HospitalBed {
  const cleanBedNumber = input.bedNumber.trim().slice(0, 30);
  if (!cleanBedNumber) {
    throw new Error('Bed number is required.');
  }

  const ward = sqlite
    .prepare('SELECT id, name, type FROM hospital_wards WHERE id = ?')
    .get(input.wardId) as { id: number; name: string; type: string } | undefined;
  if (!ward) {
    throw new Error('Selected ward not found.');
  }

  const duplicate = sqlite
    .prepare('SELECT id FROM hospital_beds WHERE ward_id = ? AND lower(bed_number) = lower(?) LIMIT 1')
    .get(ward.id, cleanBedNumber) as { id: number } | undefined;
  if (duplicate) {
    throw new Error(`Bed "${cleanBedNumber}" already exists in ${ward.name}.`);
  }

  const bedType = normalizeBedType(input.type, normalizeBedType(ward.type, 'GENERAL'));
  const dailyRate = Math.max(0, Number(input.dailyRate ?? (bedType === 'ICU' ? 4500 : 1200)));
  const hasOxygen = input.hasOxygen === false ? 0 : 1;
  const hasVentilator = input.hasVentilator ? 1 : 0;
  const hasMonitor = input.hasMonitor ? 1 : 0;
  const notes = input.notes?.trim().slice(0, 300) || 'Ready for admission.';
  const now = Date.now();

  const tx = sqlite.transaction(() => {
    const res = sqlite
      .prepare(`
        INSERT INTO hospital_beds (
          ward_id, ward_name, bed_number, type, status,
          has_oxygen, has_ventilator, has_monitor, daily_rate,
          notes, updated_at
        ) VALUES (?, ?, ?, ?, 'VACANT', ?, ?, ?, ?, ?, ?)
      `)
      .run(
        ward.id,
        ward.name,
        cleanBedNumber,
        bedType,
        hasOxygen,
        hasVentilator,
        hasMonitor,
        dailyRate,
        notes,
        now
      );

    sqlite
      .prepare(`
        UPDATE hospital_wards
        SET total_beds = (SELECT COUNT(*) FROM hospital_beds WHERE ward_id = ?)
        WHERE id = ?
      `)
      .run(ward.id, ward.id);

    return {
      id: Number(res.lastInsertRowid),
      wardId: ward.id,
      wardName: ward.name,
      bedNumber: cleanBedNumber,
      type: bedType,
      status: 'VACANT' as BedStatus,
      hasOxygen: Boolean(hasOxygen),
      hasVentilator: Boolean(hasVentilator),
      hasMonitor: Boolean(hasMonitor),
      dailyRate,
      currentAdmissionId: null,
      patientName: null,
      patientRegNo: null,
      admittedAt: null,
      attendingDoctor: null,
      notes,
    };
  });

  return tx();
}
