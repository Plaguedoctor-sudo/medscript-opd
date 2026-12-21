import { expect, test } from '@playwright/test';
import { generateTotpCode } from '../../src/lib/totp';

// Shared temp DB with clinical-smoke.spec.ts: the account may already exist.
const LOGIN_ID = 'dre2e_admin';
const PASSWORD = 'ClinicalPass2026!';

test('2FA can be switched ON and OFF from Settings → Security with an alphanumeric login password', async ({
  page,
}) => {
  await page.goto('/login', { waitUntil: 'networkidle' });
  if (await page.getByText('Hardened Sovereign Setup').isVisible()) {
    await page.locator('input[placeholder="e.g. Dr. Anjali Sharma"]').fill('Dr. MFA Tester');
    await page.locator('input[placeholder="e.g. dranjali, admin"]').fill(LOGIN_ID);
    await page.locator('input[placeholder="Minimum 8 characters (letters + numbers)"]').fill(PASSWORD);
    await page.locator('input[placeholder="Re-enter password"]').fill(PASSWORD);
    await page.getByRole('button', { name: /Initialize Sovereign Account & Sign In/i }).click();
  } else {
    await page.locator('input[placeholder="Enter your assigned staff Login ID"]').fill(LOGIN_ID);
    await page.locator('input[placeholder="Enter account password"]').fill(PASSWORD);
    await page.getByRole('button', { name: /Sign In to Consultation Desk/i }).click();
  }
  await page.waitForURL((url) => url.pathname === '/', { timeout: 25_000 });

  // The 2FA control lives in the Security sub-partition.
  await page.goto('/settings?section=security', { waitUntil: 'networkidle' });
  await expect(page.getByText(/Feature classification — Security:/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Set Up Two-Factor \(2FA\)/ })).toBeVisible();
  await page.getByRole('button', { name: /Set Up Two-Factor \(2FA\)/ }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /Enter key manually/ }).click();
  const secret = (await dialog.getByTestId('mfa-manual-secret').textContent())?.trim() || '';
  expect(secret).toMatch(/^[A-Z2-7]{16,}$/);

  // Server requires PIN *or* Login Password. This password is alphanumeric —
  // the old digit-only input made activation impossible.
  await dialog.locator('#verificationCode').fill(generateTotpCode(secret));
  await dialog.locator('#activationPin').fill(PASSWORD);
  await expect(dialog.getByRole('button', { name: /Activate Two-Factor Authentication/ })).toBeEnabled();
  await dialog.getByRole('button', { name: /Activate Two-Factor Authentication/ }).click();

  await expect(page.getByText('2FA Active', { exact: true })).toBeVisible({ timeout: 20_000 });

  // Now switch it OFF using the same alphanumeric password.
  await page.getByRole('button', { name: /Manage 2FA \/ Emergency Codes/ }).click();
  const manageDialog = page.getByRole('dialog');
  await manageDialog.locator('#disablePin').fill(PASSWORD);
  await manageDialog.getByRole('button', { name: /Confirm Deactivation/ }).click();

  await expect(page.getByText('2FA Active', { exact: true })).toBeHidden({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: /Set Up Two-Factor \(2FA\)/ })).toBeVisible();
});
