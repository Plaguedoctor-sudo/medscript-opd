/** Safe OHIF viewer launch URL builder for a DICOM StudyInstanceUID. */
const DICOM_UID_RE = /^[0-9]+(\.[0-9]+)+$/;

export function isValidDicomUid(uid: string): boolean {
  return uid.length <= 64 && DICOM_UID_RE.test(uid);
}

export function buildViewerUrl(studyUid: string, configuredBase?: string): string | null {
  if (!isValidDicomUid(studyUid)) return null;
  const base = (configuredBase || process.env.MEDSCRIPT_OHIF_URL || '').trim();
  if (!base) return null;
  try {
    const url = new URL(base);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    url.searchParams.set('StudyInstanceUIDs', studyUid);
    return url.toString();
  } catch {
    return null;
  }
}
