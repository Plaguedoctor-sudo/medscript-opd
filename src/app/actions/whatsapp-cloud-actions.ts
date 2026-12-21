'use server';

import { db } from '@/db';
import { clinicSettings, prescriptions, patients } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { requirePermission, getCurrentUserRole, isDoctor } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import { decryptPhi } from '@/lib/crypto-storage';

export interface WhatsAppCloudDispatchResult {
  success: boolean;
  mode: 'CLOUD_API' | 'WEB_FALLBACK';
  messageId?: string;
  error?: string;
}
 
export async function validateWhatsAppPhoneNumberId(id?: string | null): Promise<boolean> {
  return Boolean(id && /^\d{5,30}$/.test(id.trim()));
}

/**
 * Dispatch WhatsApp message directly via Meta WhatsApp Cloud API if configured.
 * If credentials are not configured, signals fallback to web client.
 */
export async function dispatchWhatsAppCloudMessageAction(params: {
  phone: string;
  message: string;
  prescriptionId?: number;
  patientName?: string;
}): Promise<WhatsAppCloudDispatchResult> {
  await requirePermission('prescription:view', '/prescription');

  const role = await getCurrentUserRole();

  // Prevent Arbitrary Messaging Relay (OWASP / CWE-862):
  // Non-doctor staff may only message the registered patient phone tied to an existing prescription.
  if (params.prescriptionId) {
    const rx = await db.query.prescriptions.findFirst({
      where: eq(prescriptions.id, params.prescriptionId),
    });
    if (!rx) {
      return {
        success: false,
        mode: 'WEB_FALLBACK',
        error: 'Invalid prescription: Target prescription record was not found.',
      };
    }
    if (!isDoctor(role)) {
      const patient = await db.query.patients.findFirst({
        where: eq(patients.id, rx.patientId),
      });
      const targetDigits = params.phone.replace(/\D/g, '').slice(-10);
      const patientDigits = decryptPhi(patient?.phone || '').replace(/\D/g, '').slice(-10);
      if (!targetDigits || !patientDigits || targetDigits !== patientDigits) {
        return {
          success: false,
          mode: 'WEB_FALLBACK',
          error: 'Unauthorized: Non-doctor staff may only message the registered patient phone attached to the prescription.',
        };
      }
    }
  } else {
    if (!isDoctor(role)) {
      return {
        success: false,
        mode: 'WEB_FALLBACK',
        error: 'Unauthorized: Custom patient communications via WhatsApp require Doctor or CMO authorization.',
      };
    }
  }

  const settings = await db.query.clinicSettings.findFirst();

  const phoneId = (settings?.whatsappPhoneNumberId || '').trim();
  if (!phoneId || !/^\d{5,30}$/.test(phoneId) || !settings?.whatsappCloudToken) {
    return {
      success: false,
      mode: 'WEB_FALLBACK',
      error: 'WhatsApp Cloud API credentials or valid numeric Phone ID not configured in Clinic Settings.',
    };
  }

  const cleanDigits = params.phone.replace(/\D/g, '');
  const recipient = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;

  try {
    const url = `https://graph.facebook.com/v18.0/${phoneId}/messages`;

    const decryptedToken = decryptPhi(settings.whatsappCloudToken);
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${decryptedToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'text',
        text: {
          preview_url: false,
          body: params.message,
        },
      }),
    });

    const data = await res.json();

    if (res.ok && data.messages?.[0]?.id) {
      await logAuditEvent({
        action: 'PRESCRIPTION_DISPATCHED_WHATSAPP',
        details: `Dispatched prescription #${params.prescriptionId || 'N/A'} directly via WhatsApp Cloud API to +${recipient} (${params.patientName || 'Patient'}) [MsgID: ${data.messages[0].id}]`,
        status: 'SUCCESS',
      });

      return {
        success: true,
        mode: 'CLOUD_API',
        messageId: data.messages[0].id,
      };
    } else {
      console.warn('Meta WhatsApp Cloud API error response:', data);
      return {
        success: false,
        mode: 'WEB_FALLBACK',
        error: data.error?.message || 'WhatsApp Cloud API call returned non-200 status',
      };
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('WhatsApp Cloud API dispatch failure:', err);
    return {
      success: false,
      mode: 'WEB_FALLBACK',
      error: msg,
    };
  }
}
