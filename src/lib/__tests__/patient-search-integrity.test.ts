import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import crypto from 'crypto';
import { getSessionSecret } from '@/lib/auth';

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: vi.fn((name: string) => {
      if (name === 'medscript_session') {
        const ts = Date.now().toString();
        const role = 'doctor';
        const sig = crypto.createHmac('sha256', getSessionSecret()).update(`session:${ts}:${role}`).digest('hex');
        return { value: `${ts}.${role}.${sig}` };
      }
      return undefined;
    }),
  })),
  headers: vi.fn(async () => ({
    get: vi.fn((name: string) => {
      if (name === 'x-medscript-verified-ip') return '127.0.0.1';
      return null;
    }),
  })),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

import { db } from '@/db';
import { patients, prescriptions } from '@/db/schema';
import { searchPatients } from '@/app/prescription/new/actions';
import { searchPatientsForBilling } from '@/app/billing/actions';
import { eq, or, like, desc } from 'drizzle-orm';

describe('Patient Search Integrity & Regression Suite', () => {
  const testRegNo = '20261024-999';
  const testPhone = '+91 9888877777';
  const testName = 'Aarav Test Sharma';
  const testAbha = '99-8888-7777-6666';

  let createdPatientId: number;

  beforeEach(async () => {
    // Ensure clean state for test record
    const existing = await db.select().from(patients).where(eq(patients.regNo, testRegNo));
    if (existing.length === 0) {
      const inserted = await db.insert(patients).values({
        name: testName,
        age: 32,
        gender: 'Male',
        phone: testPhone,
        regNo: testRegNo,
        abhaId: testAbha,
        createdAt: new Date(),
      }).returning();
      createdPatientId = inserted[0].id;
    } else {
      createdPatientId = existing[0].id;
    }
  });

  afterAll(async () => {
    await db.delete(patients).where(eq(patients.regNo, testRegNo));
  });

  it('finds patient by full or partial name regardless of case', async () => {
    const results = await searchPatients('aarav');
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((p) => p.name.toLowerCase().includes('aarav'))).toBe(true);

    const upperResults = await searchPatients('AARAV');
    expect(upperResults.length).toBeGreaterThan(0);
    expect(upperResults.some((p) => p.name.toLowerCase().includes('aarav'))).toBe(true);
  });

  it('finds patient by unhyphenated registration number sequence', async () => {
    // 20261024-999 searched as 20261024999
    const results = await searchPatients('20261024999');
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((p) => p.regNo === testRegNo)).toBe(true);
  });

  it('finds patient by hyphenated registration number', async () => {
    const results = await searchPatients('20261024-999');
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((p) => p.regNo === testRegNo)).toBe(true);
  });

  it('finds patient by phone number with spaces stripped', async () => {
    // DB has "+91 9888877777" but user searches "9888877777"
    const results = await searchPatients('9888877777');
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((p) => p.phone?.includes('9888877777'))).toBe(true);
  });

  it('finds patient by ABHA ID', async () => {
    const results = await searchPatients('99-8888');
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((p) => p.abhaId === testAbha)).toBe(true);
  });

  it('returns recent patients when query is empty string', async () => {
    const results = await searchPatients('');
    expect(results.length).toBeGreaterThan(0);
    expect(Array.isArray(results)).toBe(true);
  });

  it('finds patients in billing search as well', async () => {
    const billingResults = await searchPatientsForBilling('Aarav');
    expect(billingResults.length).toBeGreaterThan(0);
    expect(billingResults.some((p) => p.id === createdPatientId)).toBe(true);
  });

  it('finds patient in directory query even when no prescription exists', async () => {
    // Ensure patient has no prescription
    const pxList = await db.select().from(prescriptions).where(eq(prescriptions.patientId, createdPatientId));
    expect(pxList.length).toBe(0);

    // Search via patient table query
    const clean = 'Aarav';
    const found = await db.select().from(patients).where(like(patients.name, `%${clean}%`));
    expect(found.length).toBeGreaterThan(0);
    expect(found.some((p) => p.id === createdPatientId)).toBe(true);
  });
});
