'use client';

import { Document, Page, Text, View, StyleSheet, Image, Font } from '@react-pdf/renderer';
import { ClinicSettings, SafeClinicSettings, Medication, Patient, Prescription } from '@/types';
import { formatDigitalSealCode } from '@/lib/seal-formatter';
import {
  formatDosageMeaning,
  parseInvestigationList,
  PrescriptionCopyType,
} from '@/lib/prescription-print-helpers';

Font.registerHyphenationCallback((word) => [word]);

const createStyles = (isA5: boolean) =>
  StyleSheet.create({
    page: {
      paddingTop: isA5 ? 16 : 20,
      paddingHorizontal: isA5 ? 20 : 30,
      paddingBottom: isA5 ? 30 : 34,
      fontSize: isA5 ? 8.5 : 9.5,
      fontFamily: 'Helvetica',
      color: '#1e293b',
      lineHeight: 1.38,
      backgroundColor: '#ffffff',
    },
    accentBand: {
      flexDirection: 'row',
      height: isA5 ? 3 : 4,
      borderRadius: 2,
      overflow: 'hidden',
      marginBottom: isA5 ? 6 : 8,
    },
    copyBadgeRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      marginBottom: isA5 ? 4 : 6,
    },
    copyBadge: {
      fontSize: 7,
      fontFamily: 'Helvetica-Bold',
      color: '#0b3c5d',
      backgroundColor: '#e0f2fe',
      borderWidth: 0.75,
      borderColor: '#7dd3fc',
      borderStyle: 'solid',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 8,
      letterSpacing: 0.6,
    },
    header: {
      borderBottomWidth: 1.5,
      borderBottomColor: '#0e7490',
      borderBottomStyle: 'solid',
      paddingBottom: isA5 ? 8 : 11,
      marginBottom: isA5 ? 6 : 7,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 10,
    },
    doctorInfo: {
      flexDirection: 'column',
      width: '40%',
    },
    drSymbolRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginBottom: 2,
    },
    drSymbol: {
      width: isA5 ? 16 : 19,
      height: isA5 ? 16 : 19,
      borderRadius: 4,
      backgroundColor: '#0b3c5d',
      color: '#ffffff',
      fontFamily: 'Helvetica-Bold',
      fontSize: isA5 ? 10 : 12,
      textAlign: 'center',
      paddingTop: isA5 ? 2.5 : 3,
    },
    drName: {
      fontSize: isA5 ? 12.5 : 15,
      fontFamily: 'Helvetica-Bold',
      color: '#0b3c5d',
      marginBottom: 2,
    },
    drQualifications: {
      fontSize: isA5 ? 8.5 : 9.5,
      fontFamily: 'Helvetica-Bold',
      color: '#0f766e',
      marginBottom: 2,
    },
    drDept: {
      fontSize: isA5 ? 7.5 : 8,
      color: '#475569',
      marginBottom: 2,
    },
    drReg: {
      fontSize: isA5 ? 7.5 : 8.5,
      color: '#065f46',
      backgroundColor: '#ecfdf5',
      borderWidth: 0.6,
      borderColor: '#a7f3d0',
      borderRadius: 6,
      paddingVertical: 1.5,
      paddingHorizontal: 5,
      alignSelf: 'flex-start',
    },
    logoContainer: {
      width: isA5 ? 46 : 58,
      height: isA5 ? 46 : 58,
      borderRadius: 29,
      borderWidth: 1.25,
      borderColor: '#99f6e4',
      backgroundColor: '#ffffff',
      alignItems: 'center',
      justifyContent: 'center',
    },
    logo: {
      maxWidth: isA5 ? 40 : 50,
      maxHeight: isA5 ? 40 : 50,
      objectFit: 'contain',
    },
    clinicInfo: {
      textAlign: 'right',
      width: '48%',
    },
    clinicName: {
      fontSize: isA5 ? 11 : 12.5,
      fontFamily: 'Helvetica-Bold',
      color: '#0e7490',
      marginBottom: 2,
    },
    clinicAddress: {
      fontSize: isA5 ? 7.5 : 8.5,
      color: '#475569',
      marginBottom: 1.5,
    },
    clinicContact: {
      fontSize: isA5 ? 7.5 : 8.5,
      fontFamily: 'Helvetica-Bold',
      color: '#0b3c5d',
    },
    patientBox: {
      backgroundColor: '#f0f9ff',
      borderWidth: 0.75,
      borderColor: '#bae6fd',
      borderStyle: 'solid',
      borderLeftWidth: 3,
      borderLeftColor: '#0e7490',
      borderRadius: 4,
      padding: isA5 ? 6 : 8,
      marginBottom: isA5 ? 5 : 6,
    },
    patientTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 8,
    },
    patientColLeft: {
      flex: 1,
      flexDirection: 'column',
      gap: 2,
    },
    patientColRight: {
      flexDirection: 'column',
      alignItems: 'flex-end',
      gap: 2,
    },
    patientName: {
      fontSize: isA5 ? 10 : 11,
      fontFamily: 'Helvetica-Bold',
      color: '#0b3c5d',
    },
    patientMeta: {
      fontSize: isA5 ? 7.5 : 8.5,
      color: '#475569',
    },
    patientUhid: {
      fontSize: isA5 ? 7.8 : 8.6,
      fontFamily: 'Helvetica-Bold',
      color: '#0e7490',
      backgroundColor: '#ffffff',
      borderWidth: 0.6,
      borderColor: '#bae6fd',
      borderRadius: 4,
      paddingVertical: 1.5,
      paddingHorizontal: 5,
    },
    patientMetaRow2: {
      marginTop: 5,
      paddingTop: 4,
      borderTopWidth: 0.5,
      borderTopColor: '#bae6fd',
      borderTopStyle: 'solid',
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    allergyPill: {
      marginTop: 5,
      paddingVertical: 3,
      paddingHorizontal: 6,
      backgroundColor: '#fff1f2',
      borderWidth: 0.75,
      borderColor: '#fecdd3',
      borderStyle: 'solid',
      borderRadius: 3,
      fontSize: isA5 ? 7.5 : 8,
      fontFamily: 'Helvetica-Bold',
      color: '#881337',
    },
    vitalsBar: {
      backgroundColor: '#f0fdfa',
      borderWidth: 0.75,
      borderColor: '#99f6e4',
      borderStyle: 'solid',
      borderRadius: 4,
      paddingVertical: isA5 ? 4 : 5,
      paddingHorizontal: isA5 ? 5 : 7,
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 4,
      marginBottom: isA5 ? 5 : 6,
    },
    vitalChip: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 0.6,
      borderStyle: 'solid',
      borderRadius: 3,
      backgroundColor: '#ffffff',
      paddingVertical: 2,
      paddingHorizontal: 4,
    },
    vitalItem: {
      fontSize: isA5 ? 7.3 : 8,
      color: '#0f172a',
      fontFamily: 'Helvetica-Bold',
    },
    vitalLabel: {
      fontFamily: 'Helvetica-Bold',
      fontSize: isA5 ? 6.8 : 7.3,
      marginRight: 2,
    },
    clinicalSection: {
      marginBottom: isA5 ? 4 : 5,
    },
    sectionTitle: {
      fontSize: isA5 ? 8 : 8.8,
      fontFamily: 'Helvetica-Bold',
      color: '#0e7490',
      textTransform: 'uppercase',
      letterSpacing: 0.4,
      marginBottom: 2.5,
      backgroundColor: '#ecfeff',
      borderLeftWidth: 2.5,
      borderLeftColor: '#0e7490',
      paddingVertical: 1.5,
      paddingHorizontal: 4,
      borderRadius: 1,
    },
    sectionContent: {
      fontSize: isA5 ? 8.2 : 9,
      color: '#1e293b',
    },
    diagnosisBox: {
      backgroundColor: '#f0fdfa',
      borderWidth: 0.75,
      borderColor: '#99f6e4',
      borderLeftWidth: 3,
      borderLeftColor: '#0e7490',
      borderStyle: 'solid',
      borderRadius: 3,
      paddingVertical: 4,
      paddingHorizontal: 7,
      marginBottom: isA5 ? 5 : 6,
    },
    rxHeaderRowTitle: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottomWidth: 1.5,
      borderBottomColor: '#0e7490',
      borderBottomStyle: 'solid',
      paddingBottom: 3,
      marginTop: isA5 ? 2 : 4,
      marginBottom: 4,
    },
    rxHeaderTitle: {
      fontSize: isA5 ? 10.5 : 12,
      fontFamily: 'Helvetica-Bold',
      color: '#0b3c5d',
    },
    rxCountText: {
      fontSize: isA5 ? 7.2 : 8,
      fontFamily: 'Helvetica-Bold',
      color: '#0e7490',
    },
    rxTable: {
      marginBottom: isA5 ? 5 : 6,
      borderWidth: 0.75,
      borderColor: '#99f6e4',
      borderStyle: 'solid',
      borderRadius: 3,
      overflow: 'hidden',
    },
    rxHeaderRow: {
      flexDirection: 'row',
      backgroundColor: '#0b3c5d',
      paddingVertical: isA5 ? 4 : 5,
      paddingHorizontal: 5,
    },
    rxHeaderCell: {
      fontFamily: 'Helvetica-Bold',
      fontSize: isA5 ? 7.4 : 8.2,
      color: '#ffffff',
      textTransform: 'uppercase',
    },
    rxRow: {
      flexDirection: 'row',
      paddingVertical: isA5 ? 4.5 : 6,
      paddingHorizontal: 5,
      borderBottomWidth: 0.5,
      borderBottomColor: '#ccfbf1',
      borderBottomStyle: 'solid',
    },
    colNum: { width: '5%' },
    colMed: { width: '37%' },
    colStrength: { width: '13%' },
    colDosage: { width: '17%' },
    colTiming: { width: '16%' },
    colDuration: { width: '12%' },
    medName: {
      fontFamily: 'Helvetica-Bold',
      fontSize: isA5 ? 8.5 : 9.5,
      color: '#0b3c5d',
    },
    medGeneric: {
      fontSize: isA5 ? 6.8 : 7.4,
      color: '#7c3aed',
      marginTop: 1,
    },
    medInstruction: {
      fontSize: isA5 ? 6.8 : 7.3,
      color: '#475569',
      fontStyle: 'italic',
      marginTop: 1.5,
    },
    dosageCode: {
      fontFamily: 'Helvetica-Bold',
      fontSize: isA5 ? 8.2 : 9,
      color: '#0f766e',
    },
    dosageMeaning: {
      fontSize: isA5 ? 6.6 : 7.2,
      color: '#0f766e',
      marginTop: 1,
    },
    twoColSection: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 10,
      marginBottom: isA5 ? 5 : 6,
    },
    infoBox: {
      flex: 1,
      backgroundColor: '#f0fdf4',
      borderWidth: 0.75,
      borderColor: '#a7f3d0',
      borderStyle: 'solid',
      borderRadius: 4,
      padding: isA5 ? 6 : 8,
    },
    investigationsBox: {
      flex: 1,
      backgroundColor: '#fffbeb',
      borderWidth: 0.75,
      borderColor: '#fde68a',
      borderStyle: 'solid',
      borderRadius: 4,
      padding: isA5 ? 6 : 8,
    },
    followUpStrip: {
      backgroundColor: '#eef2ff',
      borderWidth: 0.75,
      borderColor: '#c7d2fe',
      borderStyle: 'solid',
      borderRadius: 4,
      paddingVertical: isA5 ? 4 : 5,
      paddingHorizontal: 8,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: isA5 ? 4 : 5,
    },
    signatureBlock: {
      marginTop: isA5 ? 4 : 5,
      paddingTop: isA5 ? 4 : 5,
      borderTopWidth: 1.5,
      borderTopColor: '#0e7490',
      borderTopStyle: 'solid',
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
    },
    qrVerificationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      maxWidth: '58%',
    },
    qrFrame: {
      padding: 2,
      borderWidth: 1,
      borderColor: '#99f6e4',
      borderRadius: 4,
      backgroundColor: '#ffffff',
    },
    qrImage: {
      width: isA5 ? 36 : 44,
      height: isA5 ? 36 : 44,
    },
    signatureRight: {
      alignItems: 'flex-end',
      width: isA5 ? 135 : 165,
    },
    signatureLine: {
      width: '100%',
      borderTopWidth: 1.25,
      borderTopColor: '#0b3c5d',
      borderTopStyle: 'solid',
      marginTop: isA5 ? 10 : 14,
      paddingTop: 4,
      alignItems: 'flex-end',
    },
    footer: {
      position: 'absolute',
      bottom: isA5 ? 14 : 18,
      left: isA5 ? 20 : 30,
      right: isA5 ? 20 : 30,
      borderTopWidth: 1,
      borderTopColor: '#99f6e4',
      borderTopStyle: 'solid',
      paddingTop: 5,
      flexDirection: 'row',
      justifyContent: 'space-between',
      fontSize: isA5 ? 6.8 : 7.5,
      color: '#0f766e',
    },
  });

export interface PrescriptionPDFProps {
  prescription: Prescription;
  patient: Patient;
  settings: SafeClinicSettings | ClinicSettings;
  pageSize?: 'A4' | 'A5';
  preprintedPad?: boolean;
  topMarginPt?: number;
  copyLabel?: PrescriptionCopyType;
  qrCodeDataUrl?: string | null;
  attendingDoctor?: {
    name?: string | null;
    qualifications?: string | null;
    regNumber?: string | null;
    department?: string | null;
  };
}

export const PrescriptionPDF = ({
  prescription,
  patient,
  settings,
  pageSize = 'A4',
  preprintedPad = false,
  topMarginPt = 95,
  copyLabel = 'NONE',
  qrCodeDataUrl,
  attendingDoctor,
}: PrescriptionPDFProps) => {
  const isA5 = pageSize === 'A5';
  const styles = createStyles(isA5);

  let medications: Medication[] = [];
  try {
    medications = JSON.parse(prescription.medications || '[]');
  } catch {
    medications = [];
  }

  const investigations = parseInvestigationList(prescription.labTests);

  const hasVitals = Boolean(
    prescription.bp ||
      prescription.pulse ||
      prescription.weight ||
      prescription.height ||
      prescription.bmi ||
      prescription.temp ||
      prescription.spo2 ||
      prescription.rbs ||
      prescription.respiratoryRate
  );

  const formatDateSafe = (dateVal: string | Date | null | undefined) => {
    if (!dateVal) return '';
    try {
      if (typeof dateVal === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateVal)) {
        const [y, m, d] = dateVal.split('-').map(Number);
        const date = new Date(y, m - 1, d);
        return date.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
      }
      const d = new Date(dateVal);
      if (isNaN(d.getTime())) return String(dateVal);
      return d.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {
      return String(dateVal);
    }
  };

  const dateFormatted = prescription.createdAt
    ? formatDateSafe(prescription.createdAt)
    : new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });

  const displayDrName = prescription.doctorName || attendingDoctor?.name || settings.doctorName || 'Attending Physician';
  const displayDrQual = attendingDoctor?.qualifications || settings.qualifications || '';
  const displayDrReg = attendingDoctor?.regNumber || settings.regNumber || 'N/A';
  const displayDrDept = attendingDoctor?.department || '';
  const sealCode = prescription.signatureHash
    ? formatDigitalSealCode(prescription.signatureHash)
    : `RX-${prescription.id}`;

  const isSafePdfLogo =
    typeof settings.logoUrl === 'string' &&
    settings.logoUrl.length > 30 &&
    !settings.logoUrl.startsWith('data:image/webp') &&
    (settings.logoUrl.startsWith('data:image/png') ||
      settings.logoUrl.startsWith('data:image/jpeg') ||
      settings.logoUrl.startsWith('data:image/jpg') ||
      settings.logoUrl.startsWith('http://') ||
      settings.logoUrl.startsWith('https://'));

  return (
    <Document title={`Prescription_${patient.name}_#${prescription.id}`}>
      <Page size={pageSize} style={[styles.page, preprintedPad ? { paddingTop: topMarginPt } : {}]}>
        {!preprintedPad && (
          <View style={styles.accentBand}>
            <View style={{ flex: 1, backgroundColor: '#0b3c5d' }} />
            <View style={{ flex: 1, backgroundColor: '#0e7490' }} />
            <View style={{ flex: 1, backgroundColor: '#10b981' }} />
          </View>
        )}

        {copyLabel && copyLabel !== 'NONE' && (
          <View style={styles.copyBadgeRow}>
            <Text style={styles.copyBadge}>{copyLabel}</Text>
          </View>
        )}

        {/* Institutional Letterhead Header - suppressed when printing onto pre-printed clinic pad */}
        {!preprintedPad && (
          <View style={styles.header}>
            <View style={styles.doctorInfo}>
              <View style={styles.drSymbolRow}>
                <Text style={styles.drSymbol}>+</Text>
                <Text style={styles.drName}>{displayDrName}</Text>
              </View>
              {displayDrQual ? <Text style={styles.drQualifications}>{displayDrQual}</Text> : null}
              {displayDrDept ? <Text style={styles.drDept}>{displayDrDept}</Text> : null}
              <Text style={styles.drReg}>Reg. No: {displayDrReg}</Text>
            </View>

            {isSafePdfLogo && (
              <View style={styles.logoContainer}>
                {/* eslint-disable-next-line jsx-a11y/alt-text */}
                <Image src={settings.logoUrl!} style={styles.logo} />
              </View>
            )}

            <View style={styles.clinicInfo}>
              <Text style={styles.clinicName}>{(settings.clinicName || 'CLINIC OPD').toUpperCase()}</Text>
              {settings.address ? <Text style={styles.clinicAddress}>{settings.address}</Text> : null}
              <Text style={styles.clinicContact}>Tel: {settings.contact || 'N/A'}</Text>
            </View>
          </View>
        )}

        {/* Patient Identification & Consultation Metadata */}
        <View style={styles.patientBox}>
          <View style={styles.patientTopRow}>
            <View style={styles.patientColLeft}>
              <Text style={styles.patientName}>{patient.name}</Text>
              <Text style={styles.patientMeta}>
                Age / Sex: {patient.age} Yrs / {patient.gender}
                {patient.bloodGroup ? `   |   Blood Group: ${patient.bloodGroup}` : ''}
              </Text>
            </View>
            <View style={styles.patientColRight}>
              <Text style={styles.patientUhid}>
                Rx #{prescription.id}
                {patient.regNo ? `  •  UHID: ${patient.regNo}` : ''}
              </Text>
              <Text style={[styles.patientMeta, { fontFamily: 'Helvetica-Bold', color: '#0e7490' }]}>
                Date: {dateFormatted}
              </Text>
            </View>
          </View>

          {(patient.phone || patient.abhaId) && (
            <View style={styles.patientMetaRow2}>
              {patient.phone ? <Text style={styles.patientMeta}>Phone: {patient.phone}</Text> : null}
              {patient.abhaId ? <Text style={styles.patientMeta}>ABHA ID: {patient.abhaId}</Text> : null}
            </View>
          )}

          {patient.allergies ? (
            <Text style={styles.allergyPill}>KNOWN ALLERGIES: {patient.allergies}</Text>
          ) : null}
        </View>

        {/* Vitals Strip */}
        {hasVitals && (
          <View style={styles.vitalsBar}>
            {prescription.bp && (
              <View style={[styles.vitalChip, { borderColor: '#fecdd3', backgroundColor: '#fff1f2' }]}>
                <Text style={[styles.vitalLabel, { color: '#be123c' }]}>BP</Text>
                <Text style={styles.vitalItem}>{prescription.bp} mmHg</Text>
              </View>
            )}
            {prescription.pulse && (
              <View style={[styles.vitalChip, { borderColor: '#fecdd3', backgroundColor: '#fff1f2' }]}>
                <Text style={[styles.vitalLabel, { color: '#be123c' }]}>PULSE</Text>
                <Text style={styles.vitalItem}>{prescription.pulse} bpm</Text>
              </View>
            )}
            {prescription.temp && (
              <View style={[styles.vitalChip, { borderColor: '#fde68a', backgroundColor: '#fffbeb' }]}>
                <Text style={[styles.vitalLabel, { color: '#b45309' }]}>TEMP</Text>
                <Text style={styles.vitalItem}>
                  {prescription.temp.includes('°') ? prescription.temp : `${prescription.temp} °C`}
                </Text>
              </View>
            )}
            {prescription.spo2 && (
              <View style={[styles.vitalChip, { borderColor: '#a5f3fc', backgroundColor: '#ecfeff' }]}>
                <Text style={[styles.vitalLabel, { color: '#0e7490' }]}>SpO2</Text>
                <Text style={styles.vitalItem}>{prescription.spo2}%</Text>
              </View>
            )}
            {prescription.weight && (
              <View style={[styles.vitalChip, { borderColor: '#ddd6fe', backgroundColor: '#f5f3ff' }]}>
                <Text style={[styles.vitalLabel, { color: '#6d28d9' }]}>WT</Text>
                <Text style={styles.vitalItem}>{prescription.weight} kg</Text>
              </View>
            )}
            {prescription.height && (
              <View style={[styles.vitalChip, { borderColor: '#c7d2fe', backgroundColor: '#eef2ff' }]}>
                <Text style={[styles.vitalLabel, { color: '#4338ca' }]}>HT</Text>
                <Text style={styles.vitalItem}>{prescription.height} cm</Text>
              </View>
            )}
            {prescription.bmi && (
              <View style={[styles.vitalChip, { borderColor: '#99f6e4', backgroundColor: '#f0fdfa' }]}>
                <Text style={[styles.vitalLabel, { color: '#0f766e' }]}>BMI</Text>
                <Text style={styles.vitalItem}>{prescription.bmi}</Text>
              </View>
            )}
            {prescription.rbs && (
              <View style={[styles.vitalChip, { borderColor: '#fed7aa', backgroundColor: '#fff7ed' }]}>
                <Text style={[styles.vitalLabel, { color: '#c2410c' }]}>RBS</Text>
                <Text style={styles.vitalItem}>{prescription.rbs} mg/dL</Text>
              </View>
            )}
            {prescription.respiratoryRate && (
              <View style={[styles.vitalChip, { borderColor: '#a7f3d0', backgroundColor: '#ecfdf5' }]}>
                <Text style={[styles.vitalLabel, { color: '#047857' }]}>RR</Text>
                <Text style={styles.vitalItem}>{prescription.respiratoryRate}/min</Text>
              </View>
            )}
          </View>
        )}

        {/* Clinical Assessment: Chief Complaints & Clinical History */}
        {(prescription.chiefComplaints || prescription.clinicalHistory) && (
          <View style={styles.clinicalSection}>
            {prescription.chiefComplaints ? (
              <View style={{ marginBottom: 4 }}>
                <Text style={styles.sectionTitle}>Chief Complaints (C/O)</Text>
                <Text style={styles.sectionContent}>{prescription.chiefComplaints}</Text>
              </View>
            ) : null}
            {prescription.clinicalHistory ? (
              <View style={{ marginBottom: 2 }}>
                <Text style={styles.sectionTitle}>Clinical History (H/O)</Text>
                <Text style={styles.sectionContent}>{prescription.clinicalHistory}</Text>
              </View>
            ) : null}
          </View>
        )}

        {/* Clinical Diagnosis */}
        {prescription.diagnosis ? (
          <View style={styles.diagnosisBox}>
            <Text style={[styles.sectionTitle, { marginBottom: 2 }]}>
              Provisional / Clinical Diagnosis
            </Text>
            <Text style={[styles.sectionContent, { fontFamily: 'Helvetica-Bold', color: '#0b3c5d', fontSize: isA5 ? 9 : 10 }]}>
              {prescription.diagnosis}
            </Text>
          </View>
        ) : null}

        {/* Rx Section */}
        <View style={styles.rxHeaderRowTitle}>
          <Text style={styles.rxHeaderTitle}>Rx  •  PRESCRIBED MEDICATIONS</Text>
          <Text style={styles.rxCountText}>
            {medications.length} {medications.length === 1 ? 'Medicine' : 'Medicines'}
          </Text>
        </View>

        <View style={styles.rxTable}>
          <View style={styles.rxHeaderRow}>
            <Text style={[styles.rxHeaderCell, styles.colNum]}>#</Text>
            <Text style={[styles.rxHeaderCell, styles.colMed]}>Medicine &amp; Composition</Text>
            <Text style={[styles.rxHeaderCell, styles.colStrength]}>Strength</Text>
            <Text style={[styles.rxHeaderCell, styles.colDosage]}>Dosage</Text>
            <Text style={[styles.rxHeaderCell, styles.colTiming]}>Timing</Text>
            <Text style={[styles.rxHeaderCell, styles.colDuration]}>Duration</Text>
          </View>
          {medications.length === 0 ? (
            <View style={styles.rxRow}>
              <Text style={{ fontSize: 8.5, color: '#64748b', fontStyle: 'italic' }}>
                No medications prescribed.
              </Text>
            </View>
          ) : (
            medications.map((med, i) => {
              const dosageMeaning = formatDosageMeaning(med.dosage);
              return (
                <View
                  key={i}
                  wrap={false}
                  style={[styles.rxRow, i % 2 === 1 ? { backgroundColor: '#fafafa' } : {}]}
                >
                  <Text style={[styles.sectionContent, styles.colNum, { color: '#0e7490', fontFamily: 'Helvetica-Bold' }]}>{i + 1}</Text>
                  <View style={styles.colMed}>
                    <Text style={styles.medName}>
                      {med.prefix ? `${med.prefix} ` : ''}
                      {med.name}
                    </Text>
                    {med.genericName ? (
                      <Text style={styles.medGeneric}>({med.genericName.toUpperCase()})</Text>
                    ) : null}
                    {med.instruction ? <Text style={styles.medInstruction}>Note: {med.instruction}</Text> : null}
                  </View>
                  <Text style={[styles.sectionContent, styles.colStrength]}>{med.strength || '—'}</Text>
                  <View style={styles.colDosage}>
                    <Text style={styles.dosageCode}>{med.dosage || '—'}</Text>
                    {dosageMeaning ? <Text style={styles.dosageMeaning}>{dosageMeaning}</Text> : null}
                  </View>
                  <Text style={[styles.sectionContent, styles.colTiming, { color: '#4338ca' }]}>{med.timing || '—'}</Text>
                  <Text style={[styles.sectionContent, styles.colDuration, { color: '#047857' }]}>{med.duration || '—'}</Text>
                </View>
              );
            })
          )}
        </View>

        {/* Advice & Recommended Investigations */}
        {(prescription.advice || investigations.length > 0) && (
          <View style={styles.twoColSection} wrap={false}>
            {prescription.advice ? (
              <View style={styles.infoBox}>
                <Text style={[styles.sectionTitle, { color: '#047857', backgroundColor: '#ecfdf5', borderLeftColor: '#059669' }]}>
                  Advice &amp; Precautions
                </Text>
                <Text style={styles.sectionContent}>{prescription.advice}</Text>
              </View>
            ) : null}

            {investigations.length > 0 ? (
              <View style={styles.investigationsBox}>
                <Text style={[styles.sectionTitle, { color: '#b45309', backgroundColor: '#fffbeb', borderLeftColor: '#d97706' }]}>
                  Recommended Investigations
                </Text>
                {investigations.map((testName, idx) => (
                  <Text key={idx} style={[styles.sectionContent, { marginBottom: 1.5 }]}>
                    {idx + 1}. {testName}
                  </Text>
                ))}
              </View>
            ) : null}
          </View>
        )}

        {/* Follow-up Strip */}
        {prescription.followUpDate ? (
          <View style={styles.followUpStrip} wrap={false}>
            <Text style={{ fontSize: isA5 ? 8 : 8.8, fontFamily: 'Helvetica-Bold', color: '#4338ca', textTransform: 'uppercase' }}>
              Next Clinical Follow-Up Review
            </Text>
            <Text style={{ fontSize: isA5 ? 8.8 : 9.8, fontFamily: 'Helvetica-Bold', color: '#312e81' }}>
              {formatDateSafe(prescription.followUpDate)}
            </Text>
          </View>
        ) : null}

        {/* Signature & Verification Seal Block */}
        <View style={styles.signatureBlock} wrap={false}>
          <View style={styles.qrVerificationRow}>
            {qrCodeDataUrl ? (
              <View style={styles.qrFrame}>
                {/* eslint-disable-next-line jsx-a11y/alt-text */}
                <Image src={qrCodeDataUrl} style={styles.qrImage} />
              </View>
            ) : null}
            <View>
              <Text style={{ fontSize: isA5 ? 7.2 : 8, fontFamily: 'Helvetica-Bold', color: '#0f766e' }}>
                Digital Rx Seal: {sealCode}
              </Text>
              <Text style={{ fontSize: isA5 ? 6.6 : 7.2, color: '#475569', marginTop: 1 }}>
                Valid electronic prescription • Tamper-evident record
              </Text>
              <Text style={{ fontSize: isA5 ? 6.4 : 7, color: '#64748b', marginTop: 0.5 }}>
                Verify authenticity at issuing facility
              </Text>
            </View>
          </View>

          <View style={styles.signatureRight}>
            <View style={styles.signatureLine}>
              <Text style={{ fontSize: isA5 ? 8.5 : 9.5, fontFamily: 'Helvetica-Bold', color: '#0b3c5d' }}>
                {displayDrName}
              </Text>
              {displayDrQual ? (
                <Text style={{ fontSize: isA5 ? 7 : 7.5, color: '#475569' }}>{displayDrQual}</Text>
              ) : null}
              <Text style={{ fontSize: isA5 ? 6.8 : 7.3, color: '#64748b' }}>
                Reg. No: {displayDrReg} • Signature / Stamp
              </Text>
            </View>
          </View>
        </View>

        {/* Running Footer */}
        <View fixed style={styles.footer}>
          <Text>
            {preprintedPad
              ? `Rx #${prescription.id} • Seal: ${sealCode}`
              : `${settings.clinicName || 'MedScript OPD'} • Rx #${prescription.id} • Seal: ${sealCode}`}
          </Text>

        </View>
      </Page>
    </Document>
  );
};
