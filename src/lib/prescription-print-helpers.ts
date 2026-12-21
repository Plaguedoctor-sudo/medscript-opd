/**
 * Pure client- and PDF-safe helpers for professional clinical prescription printing.
 */

export type PrescriptionCopyType = 'PATIENT COPY' | 'CLINIC RECORD' | 'PHARMACY COPY' | 'NONE';

const EXACT_DOSAGE_MEANINGS: Record<string, string> = {
  '1-0-1': 'Morning • Night',
  '1-0-0': 'Morning only',
  '0-1-0': 'Afternoon only',
  '0-0-1': 'Night only',
  '1-1-1': 'Morning • Afternoon • Night',
  '1-1-1-1': '4 times daily',
  '1-0-1-0': 'Morning • Evening',
  '0.5-0-0.5': '½ tab Morn • Night',
  '0.5-0-0': '½ tab Morning',
  '0-0-0.5': '½ tab Night',
  '0.5-0.5-0.5': '½ tab 3 times daily',
  'SOS': 'When required',
  '1 Stat': 'Single dose immediately',
  'Alternate days': 'Every alternate day',
  'Weekly once': 'Once weekly',
};

/**
 * Translates clinical dosage notation (e.g. "1-0-1") into a patient- and pharmacist-friendly explanation.
 */
export function formatDosageMeaning(dosage?: string | null): string | null {
  if (!dosage) return null;
  const trimmed = dosage.trim();
  if (!trimmed) return null;

  if (EXACT_DOSAGE_MEANINGS[trimmed]) {
    return EXACT_DOSAGE_MEANINGS[trimmed];
  }

  const triMatch = trimmed.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/);
  if (triMatch) {
    const slots = [
      { label: 'Morning', qty: Number(triMatch[1]) },
      { label: 'Afternoon', qty: Number(triMatch[2]) },
      { label: 'Night', qty: Number(triMatch[3]) },
    ].filter((s) => s.qty > 0);
    if (slots.length > 0) {
      return slots.map((s) => s.label).join(' • ');
    }
  }

  return null;
}

/**
 * Splits comma/newline-separated investigation names into a clean deduplicated list.
 */
export function parseInvestigationList(labTests?: string | null): string[] {
  if (!labTests) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of labTests.split(/[\n,;]+/)) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  }

  return result;
}

/**
 * Generates a zero-PHI verification payload for printed prescription QR codes.
 */
export function buildPrescriptionQrPayload(opts: {
  prescriptionId: number;
  sealCode: string;
  doctorRegNo?: string | null;
  issuedDate?: string | null;
}): string {
  const parts = [
    `MEDSCRIPT-RX:${opts.prescriptionId}`,
    `SEAL:${opts.sealCode}`,
    `REG:${(opts.doctorRegNo || 'NA').trim()}`,
  ];
  if (opts.issuedDate) {
    parts.push(`DATE:${opts.issuedDate}`);
  }
  return parts.join('|');
}

/**
 * Computes consistent @page print margins for A4 / A5 and pre-printed stationery pads.
 */
export function getPrescriptionPrintMarginCss(
  pageSize: 'A4' | 'A5',
  preprintedPad: boolean,
  padTopMm = 35
): string {
  const sideMm = pageSize === 'A5' ? 9 : 12;
  const bottomMm = pageSize === 'A5' ? 10 : 12;
  const topMm = preprintedPad ? Math.max(15, Math.min(80, Math.round(padTopMm))) : pageSize === 'A5' ? 9 : 10;
  return `${topMm}mm ${sideMm}mm ${bottomMm}mm ${sideMm}mm`;
}
