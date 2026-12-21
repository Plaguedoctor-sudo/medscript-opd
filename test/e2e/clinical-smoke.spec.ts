import fs from 'fs';
import { test, expect } from '@playwright/test';

test('OPD clinical core journey: /trust -> /login -> / -> /patients/register -> /prescription/new (+PDF) -> /billing -> /settings', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => {
    pageErrors.push(`[${page.url()}] ${err.message || String(err)}`);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  // 1. /trust: Root CA guidance only, never thisisunsafe bypass instructions
  await page.goto('/trust', { waitUntil: 'networkidle' });
  await expect(page.getByText('Browser Certificate Trust & Device Onboarding')).toBeVisible();
  await expect(page.getByText('Do Not Bypass TLS Warnings')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('thisisunsafe');

  const caHref = await page.locator('a[href="/api/ssl/download-ca"]').first().getAttribute('href');
  expect(caHref).toBe('/api/ssl/download-ca');
  const caRes = await page.request.get('/api/ssl/download-ca');
  expect(caRes.status()).toBe(200);
  expect(await caRes.text()).toContain('BEGIN CERTIFICATE');

  // 2. /login (fresh unseeded DB -> Sovereign initial admin setup) -> /
  await page.goto('/login', { waitUntil: 'networkidle' });
  await expect(page.getByText('Hardened Sovereign Setup')).toBeVisible();

  await page.locator('input[placeholder="e.g. Dr. Anjali Sharma"]').fill('Dr. E2E Clinician');
  await page.locator('input[placeholder="e.g. dranjali, admin"]').fill('dre2e_admin');
  await page.locator('input[placeholder="Minimum 8 characters (letters + numbers)"]').fill('ClinicalPass2026!');
  await page.locator('input[placeholder="Re-enter password"]').fill('ClinicalPass2026!');
  await page.getByRole('button', { name: /Initialize Sovereign Account & Sign In/i }).click();

  await page.waitForURL((url) => url.pathname === '/', { timeout: 25_000 });
  await expect(page.locator('body')).not.toContainText('Application error');

  // 3. /patients/register: register a patient on clean DB
  await page.goto('/patients/register', { waitUntil: 'networkidle' });
  await expect(page.getByText('Register New Patient')).toBeVisible();

  await page.locator('#name').fill('E2E Smoke Patient');
  await page.locator('#age').fill('38');
  await page.getByRole('button', { name: 'Female', exact: true }).click();
  await page.locator('#phone').fill('9876501234');
  await page.getByRole('button', { name: /Register Patient/i }).click();

  await expect(page.getByText('Patient Registered Successfully')).toBeVisible();
  await expect(page.getByText('E2E Smoke Patient', { exact: true }).first()).toBeVisible();

  // 4. /prescription/new -> save -> /prescription/[id] -> real browser PDF generation
  await page.goto('/prescription/new', { waitUntil: 'networkidle' });
  const patientSearchInput = page.locator('input[placeholder="Start typing patient name or phone number..."]');
  await patientSearchInput.fill('E2E Smoke Patient');

  const patientPickBtn = page.locator('button', { hasText: 'E2E Smoke Patient' }).first();
  await expect(patientPickBtn).toBeVisible();
  await patientPickBtn.click();

  await expect(page.getByText('Patient: E2E Smoke Patient')).toBeVisible();
  await page.locator('input[placeholder*="Fever, persistent cough"]').fill('Acute fever x 2 days');
  await page.locator('input[placeholder*="Search ICD-10 Diagnosis"]').fill('Upper Respiratory Tract Infection');
  await page.locator('input[placeholder*="Brand, Generic, or Manufacturer"]').first().fill('Dolo 650');

  await page.getByRole('button', { name: /Save & View Rx/i }).click();
  await page.waitForURL(/\/prescription\/\d+/, { timeout: 25_000 });

  await expect(page.getByText('E2E Smoke Patient').first()).toBeVisible();
  await expect(page.getByText('Dolo 650').first()).toBeVisible();

  const pdfLink = page.locator('a[download$=".pdf"]').first();
  await expect(pdfLink).toBeVisible({ timeout: 30_000 });
  await expect(pdfLink).toHaveAttribute('href', /\/api\/prescription\/\d+\/pdf/, { timeout: 10_000 });
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    pdfLink.click(),
  ]);
  const downloadedPath = await download.path();
  expect(downloadedPath).toBeTruthy();
  const pdfBytes = fs.readFileSync(downloadedPath!);
  expect(pdfBytes.length).toBeGreaterThan(1000);
  expect(pdfBytes.subarray(0, 5).toString('utf8')).toBe('%PDF-');

  // 5. /billing: create an OPD bill on the clean DB and view the invoice page
  await page.goto('/billing', { waitUntil: 'networkidle' });
  await expect(page.getByText('OPD Billing & Invoices')).toBeVisible();
  await page.getByRole('button', { name: /New OPD Bill \/ Receipt/i }).click();

  const billingSearchInput = page.locator('input[placeholder*="Type patient name, phone number, or Reg"]');
  await billingSearchInput.fill('E2E Smoke Patient');
  const billingPatientChoice = page.locator('button', { hasText: 'E2E Smoke Patient' }).first();
  await expect(billingPatientChoice).toBeVisible();
  await billingPatientChoice.click();

  await page.getByRole('button', { name: /Save & Print Invoice/i }).click();
  await page.waitForURL(/\/billing\/\d+/, { timeout: 25_000 });
  await expect(page.getByText('E2E Smoke Patient').first()).toBeVisible();

  // 6. /settings: sub-partitioned navigation with classified features, no static PIN hint, experimental defense gated off
  await page.goto('/settings', { waitUntil: 'networkidle' });
  await expect(page.getByText('Clinic & Doctor Settings')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Settings sections' })).toBeVisible();
  await expect(page.getByText(/Feature classification — Doctor & Clinic:/)).toBeVisible();
  await expect(page.getByText('Staff Profiles & Individual Logins', { exact: true })).toBeVisible();
  await expect(page.getByText('System Component Upgrade Center', { exact: true })).toBeHidden();

  await page.getByRole('link', { name: /Updates/ }).click();
  await page.waitForURL(/section=updates/);
  await expect(page.getByText(/Feature classification — Updates:/)).toBeVisible();
  await expect(page.getByText('System Component Upgrade Center', { exact: true })).toBeVisible();
  await expect(page.getByText(/Native Linux OS & Security Update Module/)).toBeVisible();
  await expect(page.getByText('Staff Profiles & Individual Logins', { exact: true })).toBeHidden();

  await page.getByRole('link', { name: /Doctor & Clinic/ }).click();
  await page.waitForURL(/section=doctor/);
  await expect(page.getByText('Staff Profiles & Individual Logins', { exact: true })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('(e.g. 1234)');
  await expect(page.locator('body')).not.toContainText('DEFCON 5');
  await expect(page.locator('body')).not.toContainText('Multi-Branch Mesh Replication');
  await expect(page.locator('body')).not.toContainText('Real-Time LAN Mirroring');

  expect(pageErrors, `Uncaught page errors: ${pageErrors.join(' | ')}`).toEqual([]);
  expect(consoleErrors, `Browser console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
});
