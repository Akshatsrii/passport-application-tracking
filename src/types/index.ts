export type ApplicationStatus =
  | "DRAFT"
  | "DOCUMENTS_PENDING"
  | "CONSENT_GRANTED"
  | "DOCUMENTS_FETCHED"
  | "SUBMITTED"
  | "UNDER_OPERATOR_REVIEW"
  | "ADDITIONAL_INFO_REQUESTED"
  | "APPROVED"
  | "REJECTED"
  | "POLICE_VERIFICATION_SIMULATED"
  | "PASSPORT_PRINTED_SIMULATED"
  | "DISPATCHED_SIMULATED";

export type ActorRole = "APPLICANT" | "OPERATOR" | "SYSTEM" | "DIGILOCKER_MOCK";

export type PassportServiceType = "FRESH_NORMAL" | "FRESH_TATKAAL" | "REISSUE_NORMAL" | "REISSUE_TATKAAL";

export type DocumentType =
  | "AADHAAR"
  | "CLASS_X_CERTIFICATE"
  | "DRIVING_LICENSE"
  | "PAN_CARD"
  | "ELECTRICITY_BILL";

export type DocumentSource = "DIGILOCKER" | "MANUAL_UPLOAD";

export type VerificationStatus = "PENDING" | "VERIFIED" | "MISMATCH_FLAGGED" | "REJECTED";

export interface ApplicantProfile {
  fullName: string;
  givenName: string;
  surname: string;
  dateOfBirth: string; // YYYY-MM-DD
  gender: "MALE" | "FEMALE" | "OTHER";
  placeOfBirth: string;
  maritalStatus: "SINGLE" | "MARRIED" | "DIVORCED" | "WIDOWED";
  employmentType: "GOVERNMENT" | "PRIVATE" | "SELF_EMPLOYED" | "STUDENT" | "HOMEMAKER" | "OTHER";
  email: string;
  phone: string;
  aadhaarNumberMasked: string; // e.g. "XXXX-XXXX-8921"
  permanentAddress: {
    street: string;
    city: string;
    state: string;
    pincode: string;
    policeStation: string;
  };
  emergencyContact: {
    name: string;
    relationship: string;
    phone: string;
  };
}

export interface ApplicationDocument {
  id: string;
  applicationId: string;
  documentType: DocumentType;
  title: string;
  source: DocumentSource;
  uri?: string; // e.g. "digilocker://in.gov.uidai/adhr/9876543210"
  issuer: string;
  issueDate?: string;
  documentNumberMasked?: string;
  verificationStatus: VerificationStatus;
  verificationNotes?: string;
  verifiedAt?: string;
  checksumSha256: string;
  metadata?: {
    nameInDoc?: string;
    dobInDoc?: string;
    addressInDoc?: string;
    isDigitallySigned?: boolean;
    issuerCertThumbprint?: string;
    [key: string]: any;
  };
}

export interface ConsentArtifact {
  id: string;
  applicationId: string;
  citizenAadhaarMasked: string;
  purpose: string;
  scopes: DocumentType[];
  validityMinutes: number;
  grantedAt: string;
  expiresAt: string;
  status: "ACTIVE" | "EXPIRED" | "REVOKED";
  revokedAt?: string;
  ipAddress: string;
  consentSignature: string; // Simulated SHA-256 HMAC
}

export interface AuditLog {
  id: string;
  applicationId?: string;
  timestamp: string;
  actorRole: ActorRole;
  actorId: string;
  actorName: string;
  action: string;
  previousStatus?: ApplicationStatus;
  newStatus?: ApplicationStatus;
  details: Record<string, any>;
  ipAddress: string;
  checksum: string; // Tamper-evident hash chaining
  prevChecksum?: string;
}

export interface NotificationItem {
  id: string;
  applicationId: string;
  channel: "IN_APP" | "SMS_SIMULATED" | "EMAIL_SIMULATED";
  recipient: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface OperatorReviewRecord {
  id: string;
  applicationId: string;
  operatorId: string;
  operatorName: string;
  decision: "APPROVED" | "REJECTED" | "ADDITIONAL_INFO_REQUESTED";
  remarks: string;
  reviewedAt: string;
  checkedDocumentIds: string[];
}

export type PaymentMethod =
  | "PHONEPE_GATEWAY"
  | "UPI_QR_DIRECT"
  | "UPI_SIMULATED"
  | "NETBANKING_SIMULATED"
  | "CARD_SIMULATED";

export interface FeePaymentRecord {
  id: string;
  applicationId: string;
  baseFeeInr: number;
  tatkaalSurchargeInr: number;
  totalAmountInr: number;
  currency: "INR";
  method: PaymentMethod;
  status: "PENDING" | "PAID_LIVE_PHONEPE" | "PAID_SIMULATED" | "REFUNDED_SIMULATED" | "FAILED";
  transactionRef: string;
  merchantTransactionId?: string;
  providerTransactionId?: string;
  upiIntentUri?: string;
  gatewayMode?: "LIVE_PHONEPE" | "SANDBOX";
  paidAt?: string;
  receiptChecksum: string;
}

export interface PskAppointment {
  id: string;
  applicationId: string;
  pskCenter: string;
  slotDate: string; // YYYY-MM-DD
  slotTime: string; // e.g. "10:30 AM - 11:00 AM"
  tokenNumber: string;
  status: "SCHEDULED_SIMULATED" | "RESCHEDULED_SIMULATED" | "CANCELLED" | "COMPLETED_SIMULATED";
  bookedAt: string;
  updatedAt: string;
}

export interface PoliceVerificationCase {
  caseId: string;
  applicationId: string;
  policeStation: string;
  officerAssigned: string;
  verificationMode: "PRE_POLICE_VERIFICATION" | "POST_POLICE_VERIFICATION_TATKAAL";
  status:
    | "INITIATED_SIMULATED"
    | "FIELD_VISIT_SCHEDULED_SIMULATED"
    | "CLEAR_SIMULATED"
    | "ADVERSE_FLAGGED_SIMULATED";
  initiatedAt: string;
  updatedAt: string;
}

export type UserRole = "APPLICANT" | "OPERATOR";

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  passwordHash: string;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
}

export interface GeoVerificationRecord {
  verified: boolean;
  applicantLat: number;
  applicantLng: number;
  formattedAddress: string;
  city: string;
  state: string;
  pincode: string;
  policeStationName: string;
  policeStationAddress: string;
  policeStationLat: number;
  policeStationLng: number;
  distanceKm: number;
  source: "GPS" | "MAP_PIN" | "ADDRESS_SEARCH";
  verifiedAt: string;
  verificationChecksum: string;
}

export interface ReadinessAssessment {
  readinessScore: number; // 0-100
  ecnrEligible: boolean;
  ecnrBasis: string;
  mandatoryDocsComplete: boolean;
  geoVerified?: boolean;
  feePaid: boolean;
  appointmentBooked: boolean;
  missingItems: string[];
  recommendedAction: string;
}

export interface AiVerificationCheck {
  id: string;
  category: "CRYPTOGRAPHY" | "IDENTITY" | "DATE_OF_BIRTH" | "ADDRESS" | "CONSENT" | "ELIGIBILITY";
  label: string;
  status: "PASS" | "WARN" | "FAIL";
  confidence: number; // 0-100
  detail: string;
}

export interface AiVerificationReport {
  id: string;
  applicationId: string;
  agentModel: string;
  ranAt: string;
  overallVerdict: "AUTO_RECOMMEND_APPROVE" | "RECOMMEND_MANUAL_CHECK" | "RECOMMEND_CLARIFICATION" | "INCOMPLETE_BUNDLE";
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  confidenceScore: number; // 0-100
  nameSimilarityScore: number; // 0-100
  summary: string;
  suggestedOperatorRemarks: string;
  checks: AiVerificationCheck[];
}

export interface PassportApplication {
  id: string; // e.g. "APP-2026-88192"
  applicantId: string;
  serviceType: PassportServiceType;
  bookletType: "36_PAGES" | "60_PAGES";
  status: ApplicationStatus;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  profile: ApplicantProfile;
  documents: ApplicationDocument[];
  consent?: ConsentArtifact;
  operatorReviews: OperatorReviewRecord[];
  feePayment?: FeePaymentRecord;
  appointment?: PskAppointment;
  policeVerification?: PoliceVerificationCase;
  geoVerification?: GeoVerificationRecord;
  aiVerification?: AiVerificationReport;
  trackingNumber?: string; // Simulated India Post SpeedPost tracking
  estimatedCompletionDate?: string;
  rpoLocation: string; // e.g. "RPO New Delhi", "RPO Mumbai"
  flags: {
    hasNameMismatch?: boolean;
    hasDobMismatch?: boolean;
    hasAddressMismatch?: boolean;
    requiresManualVerification?: boolean;
  };
}
