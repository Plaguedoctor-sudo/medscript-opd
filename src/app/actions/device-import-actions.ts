'use server';

import { requirePermission, getCurrentUser } from '@/lib/auth';
import { persistDeviceDocument, type DeviceImportResult } from '@/lib/device-import/persist';
import type { ImportFormat } from '@/lib/device-import';

export type { DeviceImportResult };

export async function importDeviceDocumentAction(
  format: ImportFormat,
  payload: string
): Promise<DeviceImportResult> {
  await requirePermission('diagnostic:manage');
  const user = await getCurrentUser();
  return persistDeviceDocument(format, payload, user?.name || 'Medical Staff', user?.role || 'SYSTEM');
}
