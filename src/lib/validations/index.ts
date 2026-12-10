import { z } from "zod";

export const ApplicantProfileSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  givenName: z.string().optional().default(""),
  surname: z.string().optional().default(""),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be in YYYY-MM-DD format"),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]),
  placeOfBirth: z.string().min(2, "Place of birth is required"),
  maritalStatus: z.enum(["SINGLE", "MARRIED", "DIVORCED", "WIDOWED"]),
  employmentType: z.enum(["GOVERNMENT", "PRIVATE", "SELF_EMPLOYED", "STUDENT", "HOMEMAKER", "OTHER"]),
  email: z.string().email("Valid email address is required"),
  phone: z.string().min(10, "Phone number must have at least 10 digits"),
  aadhaarNumberMasked: z.string().min(4, "Aadhaar reference is required"),
  permanentAddress: z.object({
    street: z.string().min(3, "Street address is required"),
    city: z.string().min(2, "City is required"),
    state: z.string().min(2, "State is required"),
    pincode: z.string().regex(/^\d{6}$/, "Pincode must be 6 digits"),
    policeStation: z.string().min(2, "Police station jurisdiction is required"),
  }),
  emergencyContact: z.object({
    name: z.string().min(2, "Contact name is required"),
    relationship: z.string().min(2, "Relationship is required"),
    phone: z.string().min(10, "Emergency phone is required"),
  }),
});

export const GeoVerificationSchema = z.object({
  applicantLat: z.number().min(-90).max(90),
  applicantLng: z.number().min(-180).max(180),
  formattedAddress: z.string().min(3),
  street: z.string().min(2).optional(),
  city: z.string().min(2),
  state: z.string().min(2),
  pincode: z.string().regex(/^\d{6}$/, "Pincode must be 6 digits"),
  policeStationName: z.string().min(2, "Police station must be selected on the map"),
  policeStationAddress: z.string().min(2).optional().default(""),
  policeStationLat: z.number().min(-90).max(90),
  policeStationLng: z.number().min(-180).max(180),
  distanceKm: z.number().min(0),
  source: z.enum(["GPS", "MAP_PIN", "ADDRESS_SEARCH"]).default("MAP_PIN"),
});

export const RegisterUserSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().email("Valid email address is required"),
  phone: z.string().min(10, "Mobile number must have at least 10 digits"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const LoginUserSchema = z.object({
  email: z.string().email("Valid email address is required"),
  password: z.string().min(1, "Password is required"),
});

export const UpdateAccountSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters").optional(),
  phone: z.string().min(10, "Mobile number must have at least 10 digits").optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6, "New password must be at least 6 characters").optional(),
});

export const UpdateProfileSchema = z.object({
  serviceType: z.enum(["FRESH_NORMAL", "FRESH_TATKAAL", "REISSUE_NORMAL", "REISSUE_TATKAAL"]).optional(),
  bookletType: z.enum(["36_PAGES", "60_PAGES"]).optional(),
  rpoLocation: z.string().min(2).optional(),
  profile: ApplicantProfileSchema.partial(),
});

export const CreateApplicationSchema = z.object({
  applicantId: z.string().min(1).default("usr_applicant_new"),
  serviceType: z.enum(["FRESH_NORMAL", "FRESH_TATKAAL", "REISSUE_NORMAL", "REISSUE_TATKAAL"]),
  bookletType: z.enum(["36_PAGES", "60_PAGES"]),
  rpoLocation: z.string().min(2, "RPO location is required"),
  profile: ApplicantProfileSchema,
  geoVerification: GeoVerificationSchema.optional(),
  submitToDocumentsPending: z.boolean().optional().default(true),
});

export const StatusTransitionSchema = z.object({
  toStatus: z.enum([
    "DRAFT",
    "DOCUMENTS_PENDING",
    "CONSENT_GRANTED",
    "DOCUMENTS_FETCHED",
    "SUBMITTED",
    "UNDER_OPERATOR_REVIEW",
    "ADDITIONAL_INFO_REQUESTED",
    "APPROVED",
    "REJECTED",
    "POLICE_VERIFICATION_SIMULATED",
    "PASSPORT_PRINTED_SIMULATED",
    "DISPATCHED_SIMULATED",
  ]),
  actorRole: z.enum(["APPLICANT", "OPERATOR", "SYSTEM", "DIGILOCKER_MOCK"]),
  actorId: z.string().min(1),
  actorName: z.string().min(1),
  notes: z.string().optional(),
  additionalData: z.record(z.any()).optional(),
});

export const DigiLockerConsentSchema = z.object({
  applicationId: z.string().min(1),
  citizenAadhaarMasked: z.string().min(4),
  purpose: z.string().min(5),
  scopes: z.array(z.enum(["AADHAAR", "CLASS_X_CERTIFICATE", "DRIVING_LICENSE", "PAN_CARD", "ELECTRICITY_BILL"])).min(1),
  personaKey: z.string().default("rahul-sharma"),
  validityMinutes: z.number().int().positive().default(1440),
  simulateError: z.enum(["NONE", "CONSENT_DENIED", "GATEWAY_TIMEOUT"]).optional().default("NONE"),
});

export const ManualDocumentSchema = z.object({
  documentType: z.enum(["AADHAAR", "CLASS_X_CERTIFICATE", "DRIVING_LICENSE", "PAN_CARD", "ELECTRICITY_BILL"]),
  title: z.string().min(3, "Document title is required"),
  issuer: z.string().min(2, "Issuer name is required"),
  documentNumber: z.string().min(4, "Document reference number is required"),
  issueDate: z.string().optional(),
  notes: z.string().optional(),
});

export const OperatorReviewSchema = z.object({
  applicationId: z.string().min(1),
  operatorId: z.string().min(1),
  operatorName: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED", "ADDITIONAL_INFO_REQUESTED"]),
  remarks: z.string().min(5, "Operator remarks must be at least 5 characters long"),
  checkedDocumentIds: z.array(z.string()).default([]),
});

export const FeePaymentSchema = z.object({
  method: z.enum([
    "PHONEPE_GATEWAY",
    "UPI_QR_DIRECT",
    "UPI_SIMULATED",
    "NETBANKING_SIMULATED",
    "CARD_SIMULATED",
  ]),
  merchantTransactionId: z.string().optional(),
  providerTransactionId: z.string().optional(),
});

export const PhonePeInitiateSchema = z.object({
  applicationId: z.string().min(1),
  instrumentType: z.enum(["PAY_PAGE", "UPI_QR"]).default("PAY_PAGE"),
});

export const BookAppointmentSchema = z.object({
  pskCenter: z.string().min(3, "PSK center selection is required"),
  slotDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Slot date must be in YYYY-MM-DD format"),
  slotTime: z.string().min(3, "Time slot is required"),
});

export const UpdatePoliceCaseSchema = z.object({
  status: z.enum([
    "INITIATED_SIMULATED",
    "FIELD_VISIT_SCHEDULED_SIMULATED",
    "CLEAR_SIMULATED",
    "ADVERSE_FLAGGED_SIMULATED",
  ]),
  officerAssigned: z.string().min(2).optional(),
  notes: z.string().optional(),
});
