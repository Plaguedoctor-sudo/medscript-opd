export interface Patient {
  id: number;
  regNo?: string | null;
  name: string;
  age: number;
  gender: string;
  phone: string | null;
  abhaId: string | null;
  abhaAddress?: string | null;
  allergies?: string | null; // e.g. "Penicillins, Sulfa, Paracetamol"
  bloodGroup?: string | null; // e.g. "O+", "B+", "A+", "AB-"
  createdAt: Date | null;
}

export interface Medication {
  prefix?: string; // e.g. "Tab.", "Cap.", "Syr.", "Inj.", "Oint.", "Drops", "Inh."
  name: string; // Brand Name (or drug name)
  genericName?: string; // Generic composition / Molecule
  strength: string;
  dosage: string;
  timing: string;
  duration: string;
  instruction?: string;
}

export interface Prescription {
  id: number;
  patientId: number;
  weight: string | null;
  height?: string | null; // in cm
  bmi?: string | null;
  bp: string | null;
  pulse: string | null;
  temp: string | null;
  spo2: string | null;
  rbs?: string | null; // Blood sugar mg/dL
  respiratoryRate?: string | null; // breaths/min
  doctorId?: number | null;
  doctorName?: string | null;
  chiefComplaints: string | null;
  clinicalHistory: string | null;
  diagnosis: string | null;
  medications: string; // JSON string of Medication[]
  advice: string | null;
  labTests: string | null;
  followUpDate: string | null;
  signatureHash?: string | null;
  createdAt: Date | null;
}

export interface PrescriptionWithPatient extends Prescription {
  patient: Patient;
}

export interface ClinicSettings {
  id: number;
  doctorName: string;
  qualifications: string;
  regNumber: string;
  clinicName: string;
  address: string;
  contact: string;
  logoUrl?: string | null;
  pinHash?: string | null;
  staffPinHash?: string | null;
  rbacEnabled?: boolean | null;
  securityEnabled?: boolean | null;
  autoLockMinutes?: number | null;
  mfaEnabled?: boolean | null;
  mfaSecret?: string | null;
  mfaBackupCodes?: string | null;
  pinUpdatedAt?: Date | null;
  rotationDays?: number | null;
  minPinLength?: number | null;
  enforceComplexity?: boolean | null;
  sessionSecret?: string | null;
  lockdownActive?: boolean | null;
  lockdownReason?: string | null;
  lockdownTriggeredAt?: Date | null;
  deceptionModeActive?: boolean | null;
  upiId?: string | null;
  gstNumber?: string | null;
  whatsappCloudToken?: string | null;
  whatsappPhoneNumberId?: string | null;
  cloudSyncProvider?: string | null;
  cloudSyncEndpoint?: string | null;
  cloudSyncApiKey?: string | null;
  defconLevel?: number | null;
  militaryModeEnabled?: boolean | null;
  ipQuarantineEnabled?: boolean | null;
  lastIntegritySweepAt?: Date | null;
  lastIntegrityStatus?: string | null;
}

export type SafeClinicSettings = Omit<
  ClinicSettings,
  'pinHash' | 'staffPinHash' | 'mfaSecret' | 'mfaBackupCodes' | 'sessionSecret' | 'whatsappCloudToken' | 'cloudSyncApiKey'
> & {
  hasWhatsappToken?: boolean;
  hasCloudSyncKey?: boolean;
};

export type InvoiceItemCategory = 'Consultation' | 'Medication' | 'Procedure' | 'Lab Test' | 'Other';

export interface InvoiceItem {
  id: string;
  description: string;
  category: InvoiceItemCategory;
  quantity: number;
  unitPrice: number;
  total: number;
  gstRate?: number; // 0, 5, 12, 18
  cgst?: number;
  sgst?: number;
}

export interface Invoice {
  id: number;
  invoiceNo: string;
  patientId: number;
  prescriptionId?: number | null;
  admissionId?: number | null;
  items: string; // JSON string of InvoiceItem[]
  subtotal: number;
  discount: number;
  tax: number;
  cgst?: number | null;
  sgst?: number | null;
  totalAmount: number;
  paymentMethod: 'Cash' | 'UPI' | 'Card' | 'Due' | string;
  paymentStatus: 'PAID' | 'PENDING' | 'REFUNDED' | string;
  notes?: string | null;
  createdAt: Date | null;
}

export interface InvoiceWithPatient extends Invoice {
  patient: Patient;
}

export interface IpdBillingBreakdown {
  admissionId: number;
  patientId: number;
  admissionNo: string;
  ward: string;
  roomType: string;
  bedNo: string;
  admissionDate: Date;
  dischargeDate: Date | null;
  lengthOfStayDays: number;
  bedTariffPerDay: number;
  bedChargesTotal: number;
  nursingCarePerDay: number;
  nursingChargesTotal: number;
  doctorRoundRate: number;
  doctorRoundsCount: number;
  doctorRoundsTotal: number;
  clinicalServicesTotal: number;
  labTestsTotal: number;
  grossTotal: number;
  totalDepositsPaid: number;
  netPayable: number;
  refundDue: number;
  suggestedItems: InvoiceItem[];
  deposits: IpdDeposit[];
  existingInvoice?: Invoice | null;
}

export type IpdAdmissionStatus = 'ADMITTED' | 'DISCHARGED' | 'TRANSFERRED';
export type IpdDischargeCondition = 'Stable' | 'Recovered' | 'Referred' | 'LAMA' | 'Deceased' | string;

export interface IpdVitals {
  bp?: string;
  pulse?: string;
  temp?: string;
  spo2?: string;
  weight?: string;
  rbs?: string;
}

export interface IpdAdmission {
  id: number;
  admissionNo: string;
  patientId: number;
  admissionDate: Date;
  dischargeDate?: Date | null;
  status: IpdAdmissionStatus;
  ward: string;
  bedNo: string;
  roomType?: string | null;
  attendingDoctor?: string | null;
  admittingDiagnosis?: string | null;
  chiefComplaints?: string | null;
  admissionVitals?: string | null; // JSON string of IpdVitals
  dischargeCondition?: IpdDischargeCondition | null;
  dischargeSummary?: string | null;
  dischargeAdvice?: string | null;
  createdAt: Date | null;
}

export interface IpdAdmissionWithPatient extends IpdAdmission {
  patient: Patient;
  rounds?: IpdRound[];
  labReports?: LabReport[];
}

export interface IpdRound {
  id: number;
  admissionId: number;
  roundDate: Date;
  doctorOrStaff: string;
  role: 'DOCTOR' | 'NURSE' | 'STAFF' | string;
  notes: string;
  treatmentOrders?: string | null;
  vitals?: string | null; // JSON string of IpdVitals
  createdAt: Date | null;
}

export type LabReportStatus = 'PENDING' | 'SAMPLE_COLLECTED' | 'COMPLETED' | 'CANCELLED';
export type LabResultFlag = 'NORMAL' | 'HIGH' | 'LOW' | 'CRITICAL' | 'ABNORMAL';

export interface LabResultParameter {
  id?: string;
  parameter: string;
  value: string;
  unit: string;
  referenceRange: string;
  flag?: LabResultFlag;
  notes?: string;
}

export interface LabReport {
  id: number;
  reportNo: string;
  patientId: number;
  prescriptionId?: number | null;
  ipdAdmissionId?: number | null;
  testName: string;
  category: string;
  sampleType?: string | null;
  sampleCollectedAt?: Date | null;
  reportedAt?: Date | null;
  status: LabReportStatus;
  referredBy?: string | null;
  technicianName?: string | null;
  results: string; // JSON string of LabResultParameter[]
  interpretation?: string | null;
  notes?: string | null;
  digitalSealHash?: string | null;
  createdAt: Date | null;
}

export interface LabReportWithPatient extends LabReport {
  patient: Patient;
  prescription?: Prescription | null;
  admission?: IpdAdmission | null;
}

export type UserRole =
  | 'admin_doctor'
  | 'doctor'
  | 'nurse'
  | 'receptionist'
  | 'lab_technician'
  | 'pharmacist'
  | 'manager';

export interface StaffUser {
  id: number;
  loginId: string;
  name: string;
  role: UserRole;
  subRole?: string | null;
  department?: string | null;
  phone?: string | null;
  email?: string | null;
  qualifications?: string | null;
  regNumber?: string | null;
  isActive: boolean;
  passwordUpdatedAt?: number | null;
  lastLoginAt?: Date | null;
  createdAt?: Date | null;
}

export type SafeStaffUser = Omit<StaffUser, 'passwordHash'>;

// Pharmacy & Inventory
export type MedicineCategory = 'Tablet' | 'Capsule' | 'Syrup' | 'Injection' | 'IV Fluid' | 'Ointment' | 'Drops' | 'Inhaler' | 'Surgical Consumable' | 'Other';

export interface PharmacyInventoryItem {
  id: number;
  medicineName: string;
  genericName?: string | null;
  brandName?: string | null;
  category: MedicineCategory | string;
  batchNo: string;
  expiryDate: string; // YYYY-MM-DD
  quantityInStock: number;
  minThreshold: number;
  purchaseCost: number;
  mrp: number;
  sellingPrice: number;
  rackLocation?: string | null;
  supplierName?: string | null;
  barcode?: string | null;
  hsnCode?: string | null;
  scheduleType?: 'OTC' | 'Schedule H' | 'Schedule H1' | 'Schedule X' | string | null;
  dualApprovedBy?: string | null;
  dualApprovedAt?: Date | null;
  approvalStatus?: 'APPROVED' | 'PENDING_APPROVAL' | null;
  createdAt: Date | null;
  updatedAt?: Date | null;
}

export interface PharmacyTransaction {
  id: number;
  inventoryId: number;
  type: 'INWARD' | 'DISPENSED' | 'ADJUSTMENT' | 'EXPIRED';
  quantity: number;
  patientId?: number | null;
  prescriptionId?: number | null;
  admissionId?: number | null;
  remarks?: string | null;
  createdAt: Date | null;
}

// Pharmacist Dispensation Records
export interface DispensedItem {
  medicationName: string;
  strength?: string;
  dosage?: string;
  duration?: string;
  quantityDispensed: number;
  batchNo?: string;
  instructions?: string;
}

export interface PrescriptionDispensation {
  id: number;
  prescriptionId?: number | null;
  admissionId?: number | null;
  patientId?: number | null;
  dispensationType: 'OPD_PRESCRIPTION' | 'IPD_ROUND_MEDICATION';
  dispensedBy: string;
  dispensedByUserId?: number | null;
  items: DispensedItem[];
  status: 'DISPENSED' | 'PARTIALLY_DISPENSED' | 'READY_FOR_PICKUP';
  remarks?: string | null;
  dispensedAt: Date;
  createdAt?: Date | null;
}

// Hospital Manager: Assets, Consumables, Servicing, Procurement & Department Dispatch
export type HospitalAssetCategory =
  | 'SURGICAL_INSTRUMENT'
  | 'CLEANING_AGENT'
  | 'TOILETRIES'
  | 'LINEN_BEDSHEET'
  | 'GENERAL_CONSUMABLE';

export type AssetMaintenanceStatus =
  | 'OPERATIONAL'
  | 'UNDER_MAINTENANCE'
  | 'CALIBRATION_DUE'
  | 'OUT_OF_SERVICE'
  | 'NOT_APPLICABLE';

export interface HospitalAssetItem {
  id: number;
  name: string;
  category: HospitalAssetCategory;
  specification?: string | null;
  quantityInStock: number;
  unit: string; // e.g. "sets", "pieces", "liters", "bottles", "packs", "boxes"
  minThreshold: number;
  location?: string | null;
  purchaseCost: number;
  supplierName?: string | null;
  maintenanceStatus: AssetMaintenanceStatus;
  lastServiceDate?: string | null; // YYYY-MM-DD
  nextServiceDue?: string | null; // YYYY-MM-DD
  serviceVendor?: string | null;
  serviceVendorPhone?: string | null;
  createdAt: Date | null;
  updatedAt?: Date | null;
}

export type AssetServiceType = 'PREVENTIVE' | 'BREAKDOWN' | 'CALIBRATION' | 'AMC_VISIT' | 'SHARPENING';

export interface HospitalServiceLog {
  id: number;
  assetId: number;
  assetName?: string;
  serviceDate: string; // YYYY-MM-DD
  serviceType: AssetServiceType;
  technicianName?: string | null;
  vendorName?: string | null;
  cost: number;
  workDescription: string;
  partsReplaced?: string | null;
  nextDueDate?: string | null;
  status: 'COMPLETED' | 'PENDING_PARTS' | 'SCHEDULED';
  loggedBy?: string | null;
  createdAt: Date | null;
}

export interface ProcurementOrderItem {
  name: string;
  category: HospitalAssetCategory | string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
}

export interface HospitalProcurementOrder {
  id: number;
  orderNo: string;
  vendorName: string;
  category: HospitalAssetCategory | string;
  items: ProcurementOrderItem[];
  totalAmount: number;
  orderDate: string;
  expectedDeliveryDate?: string | null;
  receivedDate?: string | null;
  status: 'DRAFT' | 'ORDERED' | 'RECEIVED' | 'CANCELLED';
  orderedBy?: string | null;
  notes?: string | null;
  createdAt: Date | null;
}

export type HospitalTargetDepartment =
  | 'OPERATION_THEATRE'
  | 'ICU'
  | 'IPD_WARD'
  | 'OPD'
  | 'EMERGENCY'
  | 'LAB'
  | 'DIALYSIS'
  | 'GENERAL';

export interface HospitalDepartmentDispatch {
  id: number;
  dispatchNo: string;
  assetId?: number | null;
  assetName: string;
  category: HospitalAssetCategory | string;
  quantity: number;
  unit: string;
  targetDepartment: HospitalTargetDepartment | string;
  recipientStaff: string;
  dispatchedBy: string;
  dispatchDate: string;
  remarks?: string | null;
  createdAt: Date | null;
}

// OPD Appointments & Token Queue
export type AppointmentStatus = 'SCHEDULED' | 'WAITING' | 'IN_CONSULTATION' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type AppointmentType = 'OPD_CONSULTATION' | 'FOLLOW_UP' | 'EMERGENCY' | 'VACCINATION';

export interface Appointment {
  id: number;
  tokenNo: number;
  appointmentDate: string; // YYYY-MM-DD
  timeSlot?: string | null;
  patientId: number;
  doctorId?: number | null;
  doctorName?: string | null;
  type: AppointmentType;
  status: AppointmentStatus;
  chiefComplaint?: string | null;
  notes?: string | null;
  createdAt: Date | null;
}

export interface AppointmentWithPatient extends Appointment {
  patient: Patient;
}

// Inpatient Nurse eMAR
export type EmarStatus = 'PENDING' | 'GIVEN' | 'WITHHELD' | 'REFUSED';

export interface EmarRecord {
  id: number;
  admissionId: number;
  medicationName: string;
  dosage: string;
  route?: string | null; // Oral, IV, IM, SC, Topical, Nebulization
  scheduledTime: Date;
  administeredAt?: Date | null;
  status: EmarStatus;
  nurseName?: string | null;
  prescribedBy?: string | null;
  notes?: string | null;
  coSignerNurseId?: number | null;
  coSignerNurseName?: string | null;
  wastedQuantity?: number | null;
  wasteWitnessNurseId?: number | null;
  wasteWitnessNurseName?: string | null;
  isControlledSubstance?: boolean | null;
  dualWitnessVerifiedAt?: Date | null;
  digitalSealHash?: string | null;
  createdAt: Date | null;
}

// Clinical Consents & Digital Signature
export type ConsentType = 'GENERAL_ADMISSION' | 'SURGICAL_PROCEDURE' | 'HIGH_RISK' | 'DISCHARGE_LAMA' | 'DATA_SHARING_ABDM';

export interface ClinicalConsent {
  id: number;
  patientId: number;
  admissionId?: number | null;
  consentType: ConsentType;
  title: string;
  content: string;
  patientSignature?: string | null; // Base64 data URL png
  signedByName: string;
  relationship: string; // 'Self', 'Spouse', 'Parent', 'Child', 'Guardian'
  witnessName?: string | null;
  doctorSignature?: string | null;
  signedAt?: Date | null;
  ipAddress?: string | null;
  createdAt: Date | null;
}

// IPD Deposits & Advance Payments
export interface IpdDeposit {
  id: number;
  admissionId: number;
  patientId: number;
  receiptNo: string;
  amount: number;
  paymentMethod: 'Cash' | 'UPI' | 'Card' | 'Bank Transfer' | string;
  transactionRef?: string | null;
  type: 'ADVANCE' | 'TOP_UP' | 'REFUND';
  notes?: string | null;
  collectedBy?: string | null;
  createdAt: Date | null;
}

// Google Drive Cloud Backup Config
export interface GoogleDriveBackupConfig {
  enabled: boolean;
  folderId?: string;
  clientEmail?: string;
  hasPrivateKey?: boolean;
  lastBackupAt?: Date | null;
  lastBackupStatus?: 'SUCCESS' | 'FAILURE' | 'IN_PROGRESS' | string | null;
  lastBackupFileId?: string | null;
  lastBackupFileName?: string | null;
  autoBackupInterval?: 'DAILY' | 'TWICE_DAILY' | 'MANUAL';
}

// Inpatient Nurse Fluid Balance & Input/Output Chart
export type FluidEntryType = 'INTAKE' | 'OUTPUT';
export type FluidRoute =
  | 'IV_INFUSION'
  | 'ORAL'
  | 'RT_FEED'
  | 'BLOOD'
  | 'MEDICATION_DILUTION'
  | 'URINE'
  | 'VOMIT'
  | 'DRAIN'
  | 'STOOL'
  | 'OTHER';
export type FluidShift = 'MORNING' | 'EVENING' | 'NIGHT';

export interface FluidBalanceRecord {
  id: number;
  admissionId: number;
  entryType: FluidEntryType;
  route: FluidRoute | string;
  fluidName: string;
  volumeMl: number;
  shift: FluidShift | string;
  recordedAt: Date;
  nurseName: string;
  role?: string | null;
  appearance?: string | null;
  notes?: string | null;
  createdAt?: Date | null;
}

export interface PrescriptionTemplate {
  id: number;
  name: string;
  category: string;
  description?: string | null;
  chiefComplaints?: string | null;
  diagnosis?: string | null;
  medications: string; // JSON string of Medication[]
  advice?: string | null;
  labTests?: string | null;
  createdBy?: string | null;
  createdAt?: Date | null;
}

export type PatientDocumentType =
  | 'LAB_REPORT'
  | 'IMAGING_XRAY'
  | 'ECG'
  | 'CLINICAL_PHOTO'
  | 'REFERRAL'
  | 'OTHER';

export interface PatientDocument {
  id: number;
  patientId: number;
  prescriptionId?: number | null;
  title: string;
  documentType: PatientDocumentType;
  fileData: string; // Base64 data URL or storage URI
  fileName?: string | null;
  fileSizeKb?: number | null;
  mimeType?: string | null;
  notes?: string | null;
  uploadedBy?: string | null;
  uploadedAt?: Date | null;
}

export type MedicalCertificateType =
  | 'UNDER_TREATMENT'
  | 'FITNESS'
  | 'LEAVE'
  | 'REFERRAL'
  | 'DISABILITY'
  | 'VACCINATION'
  | 'CAUSE_OF_DEATH'
  | 'BIRTH'
  | 'CONFINEMENT'
  | 'TRAVEL_FITNESS'
  | 'EXEMPTION'
  | 'MENTAL_FITNESS'
  | 'INJURY_REPORT'
  | 'AGE_ESTIMATION';

export interface MedicalCertificate {
  id: number;
  certificateNo: string;
  patientId: number;
  doctorId?: number | null;
  doctorName: string;
  doctorRegNo?: string | null;
  type: MedicalCertificateType;
  diagnosis?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  restDays?: number | null;
  referralHospital?: string | null;
  referralSpecialist?: string | null;
  treatmentDetails?: string | null;
  identificationMarks?: string | null;
  purpose?: string | null;
  fitnessStatus?: string | null;
  vaccineDetails?: string | null;
  disabilityPercentage?: number | null;
  causeOfDeathPrimary?: string | null;
  causeOfDeathSecondary?: string | null;
  dateTimeOfEvent?: string | null;
  remarks?: string | null;
  extraData?: string | null;
  digitalSealHash?: string | null;
  issuedAt?: Date | null;
}

export interface IpdDischarge {
  id: number;
  admissionId: number;
  patientId: number;
  dischargeDate: string;
  dischargeTime?: string | null;
  dischargeCondition: 'Recovered' | 'Improved' | 'Stable' | 'LAMA' | 'Referred' | 'Deceased' | string;
  admissionDiagnosis?: string | null;
  finalDiagnosis: string;
  clinicalSummary: string;
  investigationSummary?: string | null;
  proceduresPerformed?: string | null;
  dischargeVitals?: string | null; // JSON string { bp, pulse, temp, spo2, rr }
  dischargeMedications: string; // JSON Medication[]
  dietAdvice?: string | null;
  activityRestrictions?: string | null;
  followUpDate?: string | null;
  followUpInstructions?: string | null;
  urgentWarningSigns?: string | null;
  consultantDoctorName: string;
  doctorRegNo?: string | null;
  digitalSealHash?: string | null;
  createdAt?: Date | null;
}

export interface IpdNursingNote {
  id: number;
  admissionId: number;
  patientId: number;
  shift: 'Morning' | 'Evening' | 'Night' | string;
  shiftDate: string;
  nurseName: string;
  observations: string;
  vitalsSummary?: string | null;
  handoverNotes?: string | null;
  createdAt?: Date | null;
}

export type IpdHandoverType = 'NURSING_SHIFT' | 'DOCTOR_ROUND';

export interface IpdHandover {
  id: number;
  admissionId: number;
  patientId: number;
  handoverType: IpdHandoverType | string;
  shift: string;
  handoverDate: Date;
  outgoingStaffName: string;
  outgoingStaffRole: 'DOCTOR' | 'NURSE' | string;
  incomingStaffName: string;
  patientCondition: string;
  vitalsSummary?: string | null;
  summaryNotes: string;
  activeTreatmentOrders?: string | null;
  pendingTasks?: string | null;
  specialPrecautions?: string | null;
  createdAt?: Date | null;
}

export type ClinicalServiceType =
  | 'OXYGEN_THERAPY'
  | 'SUCTIONING'
  | 'DRAINAGE_CARE'
  | 'NEBULIZATION'
  | 'CATHETER_CARE'
  | 'WOUND_DRESSING'
  | 'OTHER';

export interface IpdClinicalService {
  id: number;
  admissionId: number;
  patientId: number;
  serviceType: ClinicalServiceType | string;
  serviceName: string;
  performedAt: Date;
  nurseName: string;
  attendingDoctorName: string;
  flowRateOrDetails?: string | null;
  observations?: string | null;
  status: 'COMPLETED' | 'ONGOING' | 'DISCONTINUED' | string;
  createdAt?: Date | null;
}

// ---------------------------------------------------------------------------
// Military Level Security & Defensive Cyber Operations Types
// ---------------------------------------------------------------------------

export type DefconLevel = 1 | 2 | 3 | 4 | 5;

export interface QuarantinedIpRecord {
  id: number;
  ipAddress: string;
  reason: string;
  violationCount: number;
  quarantinedAt: Date;
  expiresAt?: Date | null;
  pardonedAt?: Date | null;
  pardonedBy?: string | null;
}

export interface DefconThreatStatus {
  level: DefconLevel;
  title: string;
  badgeVariant: 'default' | 'secondary' | 'destructive' | 'outline';
  threatScore: number;
  indicators: string[];
  recommendation: string;
  quarantineCount: number;
  lockdownActive: boolean;
  deceptionActive: boolean;
}

export interface FleetIntegrityItem {
  artifactType: 'PRESCRIPTION' | 'LAB_REPORT' | 'EMAR_RECORD' | 'IPD_HANDOVER' | 'AUDIT_LOG_CHAIN' | 'MEDICAL_CERTIFICATE';
  totalChecked: number;
  validCount: number;
  tamperedCount: number;
  tamperedRecords: Array<{ id: number | string; identifier: string; reason: string }>;
}

export interface FleetIntegrityReport {
  sweepCompletedAt: string;
  overallIntact: boolean;
  totalArtifactsChecked: number;
  totalTamperedCount: number;
  chainRootHash: string;
  sections: FleetIntegrityItem[];
}

export interface ThreatHuntingFinding {
  id: string;
  category: 'AUDIT_GAP' | 'SESSION_ANOMALY' | 'UNSEALED_RECORD' | 'OFF_HOURS_ACTIVITY' | 'RATE_LIMIT_SPIKE';
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  title: string;
  description: string;
  evidence: string;
  mitigation: string;
}

export interface ThreatHuntingReport {
  scannedAt: string;
  totalFindings: number;
  criticalCount: number;
  warningCount: number;
  cleanStatus: boolean;
  findings: ThreatHuntingFinding[];
}

// ── State-Level Actor & Kinetic Defense Subsystem ──────────────────────────
export interface StateEnclavePatientRecord {
  id: number;
  patientId: number;
  classification: 'SECRET' | 'TOP_SECRET';
  compartmentTag: string;
  aliasCode: string;
  assignedWard: string;
  assignedBed: string;
  attendingCmoId: number;
  attendingCmoName: string;
  securityOfficerName?: string | null;
  deviceLockdownActive: boolean;
  cctvBlackoutActive: boolean;
  tpiMandatoryForMeds: boolean;
  status: 'ACTIVE' | 'DISCHARGED' | 'TRANSFERRED';
  createdAt: Date;
  updatedAt: Date;
  unmaskedIdentity?: {
    realName: string;
    diplomaticTitle?: string;
    actualId?: string;
    vipNotes?: string;
  } | null;
}

export interface DeviceTelemetryValidationResult {
  valid: boolean;
  anomalyDetected: boolean;
  reason?: string;
  kineticThreatFlag: boolean;
  tamperScore: number;
}

// ── Hospital CCTV & Facility Surveillance ──────────────────────────────────
export type CctvZone =
  | 'ICU'
  | 'EMERGENCY'
  | 'OT'
  | 'IPD_WARD'
  | 'PHARMACY'
  | 'OPD_RECEPTION'
  | 'STORES_ASSETS'
  | 'PERIMETER';

export type CctvCameraStatus = 'ONLINE' | 'OFFLINE' | 'MAINTENANCE';

export interface CctvCamera {
  id: number;
  name: string;
  zone: CctvZone;
  location: string;
  streamUrl: string;
  status: CctvCameraStatus;
  resolution: string;
  fps: number;
  hasPtz: boolean;
  privacyMasking: boolean;
  motionDetectionEnabled: boolean;
  ipAddress?: string | null;
  lastPingAt?: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type CctvIncidentType =
  | 'PATIENT_FALL_RISK'
  | 'UNAUTHORIZED_ENTRY'
  | 'AFTER_HOURS_MOTION'
  | 'QUEUE_OVERFLOW'
  | 'EQUIPMENT_TAMPER'
  | 'MANUAL_SECURITY_FLAG';

export type CctvIncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface CctvIncident {
  id: number;
  cameraId?: number | null;
  cameraName: string;
  zone: CctvZone | string;
  incidentType: CctvIncidentType;
  severity: CctvIncidentSeverity;
  description: string;
  snapshotUrl?: string | null;
  acknowledged: boolean;
  acknowledgedBy?: string | null;
  acknowledgedAt?: Date | null;
  notes?: string | null;
  createdAt: Date | null;
}

export type CctvTriggerType = 'CONTINUOUS' | 'MOTION' | 'INCIDENT' | 'MANUAL';

export interface CctvRecording {
  id: number;
  cameraId: number;
  cameraName: string;
  zone: CctvZone;
  filename: string;
  filePath: string;
  fileSizeBytes: number;
  durationSeconds: number;
  startTime: Date;
  endTime: Date;
  triggerType: CctvTriggerType;
  incidentId?: number | null;
  isLocked: boolean;
  lockReason?: string | null;
  checksumSha256: string;
  thumbnailData?: string | null;
  createdAt: Date | null;
}

export interface CctvStorageStats {
  totalRecordings: number;
  totalSizeBytes: number;
  totalSizeFormatted: string;
  maxStorageGb: number;
  usedPercentage: number;
  retentionDays: number;
  oldestRecordingAt?: Date | null;
  newestRecordingAt?: Date | null;
  lockedRecordingsCount: number;
  lockedRecordingsSizeFormatted: string;
  autoPurgeEnabled: boolean;
  zoneBreakdown: Record<string, { count: number; sizeBytes: number; sizeFormatted: string }>;
  triggerBreakdown: Record<CctvTriggerType, number>;
}

export type CctvStreamProtocol = 'WHEP' | 'SIMULATED' | 'RTSP_DIRECT' | 'HLS';

export interface CctvStreamMetrics {
  connectionState: 'idle' | 'connecting' | 'connected' | 'failed' | 'disconnected';
  protocol: CctvStreamProtocol;
  latencyMs: number;
  fps: number;
  bitrateKbps: number;
  resolution?: string;
  bytesReceived: number;
  packetsLost?: number;
  lastUpdated: Date;
}

export type CctvPtzAction =
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'ZOOM_IN'
  | 'ZOOM_OUT'
  | 'RESET'
  | 'PRESET_1'
  | 'PRESET_2'
  | 'PRESET_3';

export interface CctvPtzState {
  pan: number; // -180 to 180 degrees
  tilt: number; // -90 to 90 degrees
  zoom: number; // 1.0x to 30.0x
  presetName?: string;
}

// ==========================================
// Multi-Branch Clinic Mesh Replication Types
// ==========================================

export type MeshNodeBranchType = 'HUB' | 'SATELLITE' | 'MOBILE_CAMP';
export type MeshNodeStatus = 'ACTIVE' | 'OFFLINE' | 'SYNCING' | 'DEGRADED' | 'SUSPENDED';
export type MeshCausalRelation = 'BEFORE' | 'AFTER' | 'CONCURRENT' | 'EQUAL';
export type MeshDeltaOperation = 'INSERT' | 'UPDATE' | 'DELETE';

export type VectorClock = Record<string, number>;

export interface MeshDelta {
  deltaId: string;
  originNodeId: string;
  targetTable: string;
  recordKey: string;
  operation: MeshDeltaOperation;
  payload: Record<string, unknown>;
  vectorClock: VectorClock;
  changeTimestamp: number; // epoch ms
  checksumSha256: string;
}

export interface MeshOutboxItem {
  id: number;
  targetNodeId: string;
  deltaId: string;
  retryCount: number;
  nextRetryAt?: Date | null;
  status: 'PENDING' | 'IN_FLIGHT' | 'ACKNOWLEDGED' | 'FAILED';
  lastError?: string | null;
  createdAt: Date;
}

export interface MeshNode {
  id: number;
  nodeId: string;
  name: string;
  branchType: MeshNodeBranchType;
  endpointUrl: string;
  status: MeshNodeStatus;
  vectorClock: VectorClock;
  lastSeenAt?: Date | null;
  lastSyncAt?: Date | null;
  lastSyncStatus?: string | null;
  latencyMs?: number;
  pendingOutboxCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface MeshConflictResolution {
  targetTable: string;
  recordKey: string;
  resolution: 'LWW_ACCEPTED' | 'LWW_SUPERSEDED' | 'ALLERGIES_MERGED' | 'VITALS_APPENDED';
  chosenOrigin: string;
  details?: string;
}

export interface MeshReconciliationResult {
  appliedCount: number;
  conflictCount: number;
  skippedCount: number;
  conflictsResolved: MeshConflictResolution[];
  updatedVectorClock: VectorClock;
}

export interface MeshClusterOverview {
  localNodeId: string;
  localNodeName: string;
  localBranchType: MeshNodeBranchType;
  localVectorClock: VectorClock;
  nodes: MeshNode[];
  totalPendingOutbox: number;
  lastMeshSyncAt?: Date | null;
}

// ==========================================
// Pediatric Growth & Immunization Types
// ==========================================

export interface PediatricGrowthRecord {
  id?: number;
  patientId: number;
  recordedAt: Date;
  ageMonths: number;
  weightKg: number;
  heightCm: number;
  headCircumferenceCm?: number;
  bmi: number;
  weightForAgeZScore: number;
  heightForAgeZScore: number;
  bmiForAgeZScore: number;
  percentileWeight: number;
  percentileHeight: number;
  notes?: string;
  recordedByDoctor?: string;
}

export interface PatientImmunization {
  id?: number;
  patientId: number;
  vaccineName: string;
  vaccineCode: string;
  doseNumber: number;
  dueAgeMonths: number;
  scheduledDate: Date;
  administeredDate?: Date | null;
  status: 'PENDING' | 'GIVEN' | 'MISSED' | 'CONTRAINDICATED';
  batchNumber?: string;
  manufacturer?: string;
  administeredBy?: string;
  site?: string; // e.g. Anterolateral thigh, Left deltoid
  route?: string; // IM, SC, Oral, ID
  adverseReaction?: string;
  reminderSent?: boolean;
}

// ==========================================
// Pharmacy Statutory Schedule H1 Types
// ==========================================

export interface ScheduleH1Record {
  id?: number;
  dispenseDate: Date;
  patientId?: number;
  patientName: string;
  patientContact: string;
  patientAddress?: string;
  prescribingDoctorName: string;
  prescribingDoctorRegNo: string;
  drugName: string;
  batchNumber: string;
  expiryDate: string;
  quantityDispensed: number;
  unit: string;
  dispensedByPharmacist: string;
  prescriptionRef?: string;
  verifiedSeal?: string;
}

// ==========================================
// Hospital Bed & Visual Ward Types
// ==========================================

export type BedType = 'GENERAL' | 'SEMI_PRIVATE' | 'PRIVATE' | 'ICU' | 'EMERGENCY' | 'NICU' | 'POST_OP';
export type BedStatus = 'VACANT' | 'OCCUPIED' | 'CLEANING' | 'MAINTENANCE' | 'RESERVED';

export interface HospitalWard {
  id: number;
  name: string;
  floor: string;
  type: BedType;
  totalBeds: number;
  occupiedBeds: number;
  nurseInCharge?: string;
}

export interface HospitalBed {
  id: number;
  wardId: number;
  wardName: string;
  bedNumber: string;
  type: BedType;
  status: BedStatus;
  hasOxygen: boolean;
  hasVentilator: boolean;
  hasMonitor: boolean;
  dailyRate: number;
  currentAdmissionId?: number | null;
  patientName?: string | null;
  patientRegNo?: string | null;
  admittedAt?: Date | null;
  attendingDoctor?: string | null;
  notes?: string | null;
}

// ==========================================
// OT Suite & WHO Surgical Safety Checklist Types
// ==========================================

export interface WhoSurgicalChecklist {
  id?: number;
  admissionId: number;
  patientId: number;
  surgeryName: string;
  otNumber: string;
  operatingSurgeon: string;
  anesthesiologist: string;
  scrubNurse: string;
  
  // Phase 1: Sign In (Before Induction)
  signInPatientConfirmed: boolean;
  signInSiteMarked: boolean;
  signInAnesthesiaSafetyCheck: boolean;
  signInPulseOximeterActive: boolean;
  signInAllergyConfirmed: boolean;
  signInDifficultAirwayRisk: boolean;
  signInAspirationRisk: boolean;
  signInBloodLossRiskEstimatedMl: number;
  signInCompletedAt?: Date | null;
  signInSignedBy?: string | null;

  // Phase 2: Time Out (Before Skin Incision)
  timeOutTeamIntroduced: boolean;
  timeOutPatientIdentified: boolean;
  timeOutProcedureConfirmed: boolean;
  timeOutIncisionSiteConfirmed: boolean;
  timeOutAntibioticProphylaxisGiven: boolean;
  timeOutAntibioticName?: string | null;
  timeOutAnticipatedSurgeonNotes?: string | null;
  timeOutAnticipatedAnesthesiaNotes?: string | null;
  timeOutSterilityConfirmed: boolean;
  timeOutImagingDisplayed: boolean;
  timeOutCompletedAt?: Date | null;
  timeOutSignedBy?: string | null;

  // Phase 3: Sign Out (Before Patient Leaves Room)
  signOutNurseVerballyConfirmed: boolean;
  signOutInstrumentCountCorrect: boolean;
  signOutSpongeNeedleCountCorrect: boolean;
  signOutSpecimenLabeledAccurately: boolean;
  signOutEquipmentIssuesAddressed?: string | null;
  signOutRecoveryPlanSurgeonNotes?: string | null;
  signOutRecoveryPlanAnesthesiaNotes?: string | null;
  signOutCompletedAt?: Date | null;
  signOutSignedBy?: string | null;

  createdAt: Date;
}

export interface PacRecord {
  id?: number;
  admissionId: number;
  patientId: number;
  evaluationDate: Date;
  asaClass: 'ASA_I' | 'ASA_II' | 'ASA_III' | 'ASA_IV' | 'ASA_V' | 'ASA_E';
  mallampatiScore: 1 | 2 | 3 | 4;
  airwayEvaluation: string;
  cardiovascularNotes?: string;
  respiratoryNotes?: string;
  investigationsReviewed: string;
  plannedAnesthesiaType: 'GENERAL' | 'SPINAL' | 'EPIDURAL' | 'REGIONAL_BLOCK' | 'MAC_SEDATION' | 'LOCAL';
  npoStatusHours: number;
  premedicationOrders?: string;
  anesthesiologistName: string;
  fitnessStatus: 'FIT' | 'FIT_WITH_HIGH_RISK' | 'UNFIT_TEMPORARY' | 'CANCELLED';
  signedSeal?: string;
}

// ==========================================
// NABH Crash Cart & Emergency Equipment Types
// ==========================================

export interface CrashCartAuditRecord {
  id?: number;
  auditDate: Date;
  shift: 'MORNING' | 'EVENING' | 'NIGHT';
  cartLocation: string; // 'ICU' | 'EMERGENCY' | 'OT' | 'WARD_3'
  sealNumber: string;
  sealIntact: boolean;
  defibrillatorTestPassed: boolean;
  laryngoscopeBladesTested: boolean;
  suctionMachineTested: boolean;
  oxygenCylinderPressurePsi: number;
  ambubagTested: boolean;
  expiredDrugsFound: boolean;
  expiredDrugsDetails?: string;
  missingItemsReported?: string;
  auditedByNurse: string;
  verifiedByDoctor?: string;
  status: 'VERIFIED_READY' | 'DEFECT_FLAGGED' | 'RESTOCKED_RESEALED';
}

// ==========================================
// Healthcare GST & Dynamic UPI QR Types
// ==========================================

export interface GstTaxBreakdown {
  sacCode: string;
  description: string;
  taxableAmount: number;
  cgstRatePercent: number;
  cgstAmount: number;
  sgstRatePercent: number;
  sgstAmount: number;
  totalTax: number;
  totalWithTax: number;
}

export interface UpiPaymentDetails {
  vpa: string;
  merchantName: string;
  amount: number;
  transactionRef: string;
  qrPayload: string;
}

// ==========================================
// Medical Specialist Referral Types
// ==========================================

export interface SpecialistReferralLetter {
  id?: number;
  patientId: number;
  patientName: string;
  patientAgeGender: string;
  patientPhone?: string;
  referralDate: Date;
  urgency: 'ROUTINE' | 'URGENT' | 'EMERGENCY';
  referringDoctorName: string;
  referringDoctorRegNo: string;
  targetSpecialty: string;
  targetHospitalOrDoctor: string;
  provisionalDiagnosis: string;
  clinicalSummary: string;
  vitalSigns: string;
  currentMedications: string;
  relevantInvestigations: string;
  reasonForReferral: string;
  digitalSeal: string;
}

// ==========================================
// Official Hospital Material, Drug, IV & Surgical Requirement Indent Types
// ==========================================

export type RequisitionItemCategory = 'DRUG' | 'IV_FLUID' | 'SURGICAL_MATERIAL' | 'OTHER';

export type RequisitionRecipientType =
  | 'PHARMACY_AGENCY'
  | 'BULK_SELLER'
  | 'HOSPITAL_SUPPLY'
  | 'MANUFACTURER'
  | 'OTHER';

export type RequisitionPriority = 'ROUTINE' | 'URGENT' | 'CRITICAL_EMERGENCY';

export type RequisitionStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'ISSUED'
  | 'SENT_TO_SELLER'
  | 'PARTIALLY_RECEIVED'
  | 'FULFILLED'
  | 'CANCELLED';

export type RequisitionDepartment =
  | 'CENTRAL_PHARMACY'
  | 'OPERATION_THEATRE'
  | 'ICU_EMERGENCY'
  | 'IPD_WARD'
  | 'OPD'
  | 'GENERAL_STORE';

export interface RequisitionMaterialItem {
  id: string; // unique item id
  name: string; // e.g. "Inj Ceftriaxone 1g", "IV Ringer Lactate 500ml", "Venflon 20G IV Cannula"
  category: RequisitionItemCategory;
  genericName?: string;
  preferredBrand?: string; // e.g. "Baxter / Otsuka", "BD", "Cipla"
  packSpecification?: string; // e.g. "Box of 100", "500ml Bottle", "Vial"
  quantityRequired: number;
  unit: string; // e.g. "Bottles", "Strips", "Boxes", "Vials", "Pcs"
  currentStock?: number;
  estimatedUnitPrice?: number;
  totalEstimatedPrice?: number;
  urgencyReason?: string;
  receivedQuantity?: number;
  batchNoReceived?: string;
  expiryDateReceived?: string;
}

export interface HospitalMaterialRequisition {
  id: number;
  indentNo: string; // e.g. "REQ-2026-1048"
  title: string;
  recipientType: RequisitionRecipientType;
  recipientName: string;
  recipientContact?: string | null;
  recipientAddress?: string | null;
  category: 'ALL' | 'DRUGS' | 'IV_FLUIDS' | 'SURGICAL_MATERIALS' | 'MIXED';
  priority: RequisitionPriority;
  department: RequisitionDepartment;
  itemsJson: string; // JSON of RequisitionMaterialItem[]
  items?: RequisitionMaterialItem[];
  totalEstimatedAmount: number;
  requiredByDate?: string | null;
  status: RequisitionStatus;
  notesAndTerms?: string | null;
  digitalSealHash?: string | null;
  requestedByName: string;
  requestedByRole: string;
  approvedByName?: string | null;
  approvedAt?: Date | null;
  issuedAt?: Date | null;
  receivedDate?: string | null;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

// ==========================================
// Daily Operations Flow, Gain/Loss & Financial Audit Types
// ==========================================

export type HospitalExpenseCategory =
  | 'VENDOR_PAYMENT'
  | 'MEDICAL_GAS_OXYGEN'
  | 'EQUIPMENT_REPAIR'
  | 'HOUSEKEEPING'
  | 'STAFF_PETTY_CASH'
  | 'PATIENT_REFUND'
  | 'OTHER';

export interface HospitalCashExpense {
  id: number;
  voucherNo: string;
  expenseDate: string; // YYYY-MM-DD
  category: HospitalExpenseCategory;
  description: string;
  amount: number;
  paymentMethod: 'Cash' | 'UPI' | 'Bank Transfer';
  paidTo: string;
  approvedBy: string;
  receiptRef?: string | null;
  createdAt?: Date | null;
}

export interface MaterialFlowItem {
  name: string;
  category: string;
  quantity: number;
  unit: string;
  type: 'INWARD' | 'DISPATCHED' | 'CONSUMED' | 'WASTED';
  detail: string; // e.g. "Dispatched to OT", "Prescription Dispensed", "Batch BT-1002"
  costValuation?: number;
}

export interface DailyFlowSummary {
  date: string;
  totalInwardCount: number;
  totalDispatchedCount: number;
  totalConsumedCount: number;
  totalWastedCount: number;
  inwardItems: MaterialFlowItem[];
  dispatchedItems: MaterialFlowItem[];
  consumedItems: MaterialFlowItem[];
  wastedItems: MaterialFlowItem[];
}

export interface DailyGainLossSummary {
  date: string;
  totalRevenue: number;
  consultationRevenue: number;
  pharmacyRevenue: number;
  ipdRevenue: number;
  totalCogs: number; // Cost of goods sold / dispensed
  grossTradingGain: number; // Revenue - COGS
  expiredLoss: number;
  damagedLoss: number;
  totalOperatingExpenses: number;
  netOperatingGain: number; // Gross Gain - Losses - Expenses
  profitMarginPercent: number;
}

export interface MoneyTransactionItem {
  id: string;
  time: string;
  type: 'INFLOW_INVOICE' | 'INFLOW_DEPOSIT' | 'OUTFLOW_EXPENSE';
  referenceNo: string;
  entityName: string; // Patient or Payee
  paymentMethod: 'Cash' | 'UPI' | 'Card' | 'Bank Transfer' | 'Due';
  amount: number;
  details: string;
}

export interface DailyCashbookSummary {
  date: string;
  openingCash: number;
  cashInflow: number;
  upiInflow: number;
  cardInflow: number;
  otherInflow: number;
  totalInflow: number;
  cashOutflow: number;
  digitalOutflow: number;
  totalOutflow: number;
  expectedClosingCash: number;
  actualCashCounted?: number | null;
  cashVariance?: number | null; // actual - expected
  transactions: MoneyTransactionItem[];
}

export interface HospitalDaybookClosure {
  id: number;
  closureDate: string;
  openingCash: number;
  cashInflow: number;
  upiInflow: number;
  cardInflow: number;
  totalRevenue: number;
  totalCogs: number;
  grossTradingGain: number;
  expiredLoss: number;
  damagedLoss: number;
  totalExpenses: number;
  netDayGain: number;
  expectedClosingCash: number;
  actualCashCounted: number;
  cashVariance: number;
  itemsInwardedCount: number;
  itemsDispatchedCount: number;
  itemsConsumedCount: number;
  itemsWastedCount: number;
  closureStatus: 'DRAFT' | 'VERIFIED_CLOSED';
  digitalSealHash: string;
  auditedByName: string;
  auditedByRole: string;
  notes?: string | null;
  closedAt?: Date | null;
  createdAt?: Date | null;
}

// ==========================================
// ECG & X-Ray Diagnostics Types
// ==========================================

export type EcgRhythmRegularity = 'REGULAR' | 'IRREGULAR' | 'REGULARLY_IRREGULAR';
export type DiagnosticStudyStatus = 'PENDING' | 'PRELIMINARY' | 'VERIFIED' | 'COMPLETED';

export interface EcgRecord {
  id: number;
  recordNo: string;
  patientId: number;
  prescriptionId?: number | null;
  ipdAdmissionId?: number | null;
  testDate: Date;
  clinicalIndication: string;
  heartRate: number;
  rhythm: string;
  rhythmRegularity: EcgRhythmRegularity;
  prInterval?: number | null;
  qrsDuration?: number | null;
  qtInterval?: number | null;
  qtcInterval?: number | null;
  pAxis?: string | null;
  qrsAxis?: string | null;
  tAxis?: string | null;
  stSegment?: string | null;
  stTerritory?: string | null;
  tWave?: string | null;
  conduction?: string | null;
  hypertrophy?: string | null;
  interpretation: string;
  urgentFinding: boolean;
  urgentNotes?: string | null;
  tracingImage?: string | null;
  technicianName?: string | null;
  reportingDoctor: string;
  doctorRegNo?: string | null;
  status: DiagnosticStudyStatus;
  digitalSeal: string;
  createdAt: Date | null;
}

export interface EcgRecordWithPatient extends EcgRecord {
  patient: Patient;
  prescription?: Prescription | null;
  admission?: IpdAdmission | null;
}

export interface XrayRecord {
  id: number;
  studyNo: string;
  patientId: number;
  prescriptionId?: number | null;
  ipdAdmissionId?: number | null;
  studyDate: Date;
  anatomicalRegion: string;
  viewPosition: string;
  clinicalIndication: string;
  findings: string;
  ctrRatio?: string | null;
  impression: string;
  recommendations?: string | null;
  urgentFinding: boolean;
  urgentNotes?: string | null;
  xrayImage?: string | null;
  radiographerName?: string | null;
  reportingDoctor: string;
  doctorRegNo?: string | null;
  status: DiagnosticStudyStatus;
  digitalSeal: string;
  createdAt: Date | null;
}

export interface XrayRecordWithPatient extends XrayRecord {
  patient: Patient;
  prescription?: Prescription | null;
  admission?: IpdAdmission | null;
}

export interface DiagnosticsFilterOptions {
  query?: string;
  patientId?: number;
  urgency?: 'ALL' | 'URGENT' | 'ROUTINE';
  status?: string;
  region?: string;
  rhythm?: string;
  limit?: number;
}

export interface DiagnosticsSummaryStats {
  totalEcg: number;
  totalXray: number;
  urgentEcg: number;
  urgentXray: number;
  pendingEcg: number;
  pendingXray: number;
  todayCount: number;
}

