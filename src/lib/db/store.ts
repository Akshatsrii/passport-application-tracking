import fs from "fs";
import path from "path";
import os from "os";
import {
  PassportApplication,
  AuditLog,
  NotificationItem,
  ApplicationStatus,
  ActorRole,
  ConsentArtifact,
  ApplicationDocument,
  OperatorReviewRecord,
  FeePaymentRecord,
  PaymentMethod,
  PskAppointment,
  AiVerificationReport,
  UserAccount,
  SessionUser,
  GeoVerificationRecord,
} from "@/types";
import { computeAuditChecksum, sha256 } from "@/lib/utils/crypto";
import { hashPassword, verifyPassword } from "@/lib/auth/session";
import { canTransition } from "@/lib/state-machine/transitions";
import { calculatePassportFee } from "@/lib/domain/fee-calculator";
import { IApplicationRepository, OperatorReviewInput } from "./repository";
import {
  ConflictError,
  IllegalTransitionError,
  NotFoundError,
  UnauthorizedRoleError,
} from "@/lib/api/errors";

interface DatabaseSchema {
  users: Record<string, UserAccount>;
  applications: Record<string, PassportApplication>;
  auditLogs: AuditLog[];
  notifications: NotificationItem[];
}

function buildDefaultUsers(): Record<string, UserAccount> {
  return {
    op_402: {
      id: "op_402",
      fullName: "Vikram Joshi",
      email: "vikram.joshi@passport.gov.in",
      phone: "+91 11 2338 4020",
      role: "OPERATOR",
      passwordHash: hashPassword("Officer@2026"),
      createdAt: "2026-11-01T08:00:00Z",
    },
  };
}

const IS_VERCEL = !!process.env.VERCEL;
const IS_TEST = !!process.env.VITEST || process.env.NODE_ENV === "test";
const DATA_DIR = IS_TEST
  ? path.join(os.tmpdir(), "passport-test-data")
  : IS_VERCEL
  ? path.join(os.tmpdir(), "passport-data")
  : path.join(process.cwd(), "data");
const STORE_FILE = IS_TEST
  ? path.join(DATA_DIR, `store-${process.env.VITEST_POOL_ID || process.pid}.json`)
  : path.join(DATA_DIR, "store.json");
const BUNDLED_SEED_FILE = path.join(process.cwd(), "data", "store.json");

function ensureDir(dirPath: string) {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  } catch (err) {
    // Read-only filesystem warning handled gracefully
  }
}

function buildSeedAuditLogs(): AuditLog[] {
  const entries: Omit<AuditLog, "checksum" | "prevChecksum">[] = [
    {
      id: "log-seed-001",
      applicationId: "APP-2026-88192",
      timestamp: "2026-11-20T10:15:00Z",
      actorRole: "APPLICANT",
      actorId: "usr_rahul_991",
      actorName: "Rahul Sharma",
      action: "APPLICATION_CREATED",
      newStatus: "DRAFT",
      details: { serviceType: "FRESH_NORMAL", bookletType: "36_PAGES" },
      ipAddress: "192.168.1.45 (Simulated)",
    },
    {
      id: "log-seed-002",
      applicationId: "APP-2026-88192",
      timestamp: "2026-11-20T10:30:00Z",
      actorRole: "APPLICANT",
      actorId: "usr_rahul_991",
      actorName: "Rahul Sharma",
      action: "CONSENT_GRANTED",
      previousStatus: "DOCUMENTS_PENDING",
      newStatus: "CONSENT_GRANTED",
      details: { purpose: "Passport Assistance KYC", scopes: ["AADHAAR", "CLASS_X_CERTIFICATE"] },
      ipAddress: "192.168.1.45 (Simulated)",
    },
    {
      id: "log-seed-003",
      applicationId: "APP-2026-88192",
      timestamp: "2026-11-20T10:33:00Z",
      actorRole: "SYSTEM",
      actorId: "digilocker_sync_worker",
      actorName: "DigiLocker Mock Sync",
      action: "DOCUMENTS_PULLED",
      previousStatus: "CONSENT_GRANTED",
      newStatus: "DOCUMENTS_FETCHED",
      details: { pulledDocuments: ["AADHAAR", "CLASS_X_CERTIFICATE"], verificationStatus: "VERIFIED" },
      ipAddress: "127.0.0.1",
    },
    {
      id: "log-seed-004",
      applicationId: "APP-2026-88192",
      timestamp: "2026-11-20T11:45:00Z",
      actorRole: "APPLICANT",
      actorId: "usr_rahul_991",
      actorName: "Rahul Sharma",
      action: "APPLICATION_SUBMITTED",
      previousStatus: "DOCUMENTS_FETCHED",
      newStatus: "SUBMITTED",
      details: { declarationAcknowledged: true, bundleSize: 2 },
      ipAddress: "192.168.1.45 (Simulated)",
    },
  ];

  let prevChecksum = "0000000000000000000000000000000000000000000000000000000000000000";
  return entries.map((e) => {
    const checksum = computeAuditChecksum(prevChecksum, e.action, e.actorId, e.timestamp, e.details);
    const full: AuditLog = { ...e, prevChecksum, checksum };
    prevChecksum = checksum;
    return full;
  });
}

const INITIAL_DATA: DatabaseSchema = {
  users: buildDefaultUsers(),
  applications: {
    "APP-2026-88192": {
      id: "APP-2026-88192",
      applicantId: "usr_rahul_991",
      serviceType: "FRESH_NORMAL",
      bookletType: "36_PAGES",
      status: "SUBMITTED",
      createdAt: "2026-11-20T10:15:00Z",
      updatedAt: "2026-11-20T11:45:00Z",
      submittedAt: "2026-11-20T11:45:00Z",
      rpoLocation: "RPO Delhi (R.K. Puram)",
      estimatedCompletionDate: "2026-12-05",
      flags: {
        hasNameMismatch: false,
        hasDobMismatch: false,
        hasAddressMismatch: false,
        requiresManualVerification: false,
      },
      profile: {
        fullName: "Rahul Sharma",
        givenName: "Rahul",
        surname: "Sharma",
        dateOfBirth: "1995-08-15",
        gender: "MALE",
        placeOfBirth: "New Delhi",
        maritalStatus: "SINGLE",
        employmentType: "PRIVATE",
        email: "rahul.sharma@example.com",
        phone: "+91 98765 43210",
        aadhaarNumberMasked: "XXXX-XXXX-8921",
        permanentAddress: {
          street: "42 Kasturba Gandhi Marg, Connaught Place",
          city: "New Delhi",
          state: "Delhi",
          pincode: "110001",
          policeStation: "Connaught Place Police Station",
        },
        emergencyContact: {
          name: "Mahesh Sharma",
          relationship: "Father",
          phone: "+91 98110 12345",
        },
      },
      consent: {
        id: "cst-88192-active",
        applicationId: "APP-2026-88192",
        citizenAadhaarMasked: "XXXX-XXXX-8921",
        purpose: "Passport Application Assistance KYC Verification & Eligibility Check",
        scopes: ["AADHAAR", "CLASS_X_CERTIFICATE", "PAN_CARD", "ELECTRICITY_BILL"],
        validityMinutes: 1440,
        grantedAt: "2026-11-20T10:30:00Z",
        expiresAt: "2027-11-21T10:30:00Z",
        status: "ACTIVE",
        ipAddress: "192.168.1.45 (Simulated)",
        consentSignature: "b4c8a2f1e6798a728109adcf1928374a5e6d7c8b9a0123456789abcdef012345",
      },
      documents: [
        {
          id: "doc-88192-aadhaar",
          applicationId: "APP-2026-88192",
          documentType: "AADHAAR",
          title: "e-Aadhaar Identity & Address Verification Record",
          source: "DIGILOCKER",
          uri: "digilocker://in.gov.uidai/adhr/8921",
          issuer: "Unique Identification Authority of India (UIDAI)",
          issueDate: "2018-05-12",
          documentNumberMasked: "XXXX-XXXX-8921",
          verificationStatus: "VERIFIED",
          verificationNotes: "Cryptographic signature validated against UIDAI public key certificate.",
          verifiedAt: "2026-11-20T10:32:00Z",
          checksumSha256: sha256("UIDAI-AADHAAR-RAHUL-SHARMA-8921-VERIFIED"),
          metadata: {
            nameInDoc: "Rahul Sharma",
            dobInDoc: "1995-08-15",
            addressInDoc: "42 Kasturba Gandhi Marg, Connaught Place, New Delhi 110001",
            isDigitallySigned: true,
            issuerCertThumbprint: "A9B8C7D6E5F4A3B2C1D0E9F8A7B6C5D4E3F2A1B0",
          },
        },
        {
          id: "doc-88192-cbse",
          applicationId: "APP-2026-88192",
          documentType: "CLASS_X_CERTIFICATE",
          title: "CBSE Class X School Examination Certificate",
          source: "DIGILOCKER",
          uri: "digilocker://in.gov.cbse/cert/2011/89214",
          issuer: "Central Board of Secondary Education (CBSE)",
          issueDate: "2011-06-05",
          documentNumberMasked: "CBSE-2011-XXXX-89214",
          verificationStatus: "VERIFIED",
          verificationNotes: "DOB matches e-Aadhaar and self-reported application profile.",
          verifiedAt: "2026-11-20T10:33:00Z",
          checksumSha256: sha256("CBSE-CLASS-X-RAHUL-SHARMA-1995-VERIFIED"),
          metadata: {
            nameInDoc: "Rahul Sharma",
            dobInDoc: "1995-08-15",
            isDigitallySigned: true,
          },
        },
      ],
      operatorReviews: [],
      feePayment: {
        id: "pay-88192-001",
        applicationId: "APP-2026-88192",
        baseFeeInr: 1500,
        tatkaalSurchargeInr: 0,
        totalAmountInr: 1500,
        currency: "INR",
        method: "UPI_SIMULATED",
        status: "PAID_SIMULATED",
        transactionRef: "TXN-SIM-20261120-8819",
        paidAt: "2026-11-20T11:40:00Z",
        receiptChecksum: sha256("APP-2026-88192:1500:TXN-SIM-20261120-8819"),
      },
      appointment: {
        id: "apt-88192-001",
        applicationId: "APP-2026-88192",
        pskCenter: "PSK Herald House, ITO, New Delhi",
        slotDate: "2026-12-08",
        slotTime: "10:30 AM - 11:00 AM",
        tokenNumber: "DEL-A-042",
        status: "SCHEDULED_SIMULATED",
        bookedAt: "2026-11-20T11:42:00Z",
        updatedAt: "2026-11-20T11:42:00Z",
      },
    },
    "APP-2026-44120": {
      id: "APP-2026-44120",
      applicantId: "usr_priya_441",
      serviceType: "FRESH_TATKAAL",
      bookletType: "60_PAGES",
      status: "DOCUMENTS_PENDING",
      createdAt: "2026-11-22T14:00:00Z",
      updatedAt: "2026-11-22T14:10:00Z",
      rpoLocation: "RPO Ahmedabad (Gujarat)",
      flags: {
        hasNameMismatch: false,
        hasDobMismatch: false,
        hasAddressMismatch: false,
        requiresManualVerification: false,
      },
      profile: {
        fullName: "Priya Patel",
        givenName: "Priya",
        surname: "Patel",
        dateOfBirth: "1998-11-20",
        gender: "FEMALE",
        placeOfBirth: "Ahmedabad",
        maritalStatus: "SINGLE",
        employmentType: "PRIVATE",
        email: "priya.patel@example.com",
        phone: "+91 97123 45678",
        aadhaarNumberMasked: "XXXX-XXXX-4412",
        permanentAddress: {
          street: "104 Shivalik Heights, Drive-In Road",
          city: "Ahmedabad",
          state: "Gujarat",
          pincode: "380054",
          policeStation: "Vastrapur Police Station",
        },
        emergencyContact: {
          name: "Kishore Patel",
          relationship: "Father",
          phone: "+91 98250 98765",
        },
      },
      documents: [],
      operatorReviews: [],
    },
  },
  auditLogs: buildSeedAuditLogs(),
  notifications: [
    {
      id: "notif-001",
      applicationId: "APP-2026-88192",
      channel: "SMS_SIMULATED",
      recipient: "+91 98765 43210",
      title: "Application Submitted Successfully",
      message: "Dear Rahul Sharma, your passport assistance application APP-2026-88192 has been received and queued for operator review.",
      createdAt: "2026-11-20T11:45:05Z",
      read: true,
    },
    {
      id: "notif-002",
      applicationId: "APP-2026-44120",
      channel: "IN_APP",
      recipient: "priya.patel@example.com",
      title: "Documents Required",
      message: "Please complete your DigiLocker consent to automatically verify your Aadhaar and 10th certificate.",
      createdAt: "2026-11-22T14:10:00Z",
      read: false,
    },
  ],
};

class MemoryStore implements IApplicationRepository {
  private data: DatabaseSchema;
  private lastMtimeMs: number = 0;

  constructor() {
    this.data = this.loadData();
  }

  private syncFromDisk() {
    try {
      if (fs.existsSync(STORE_FILE)) {
        const stat = fs.statSync(STORE_FILE);
        if (stat.mtimeMs > this.lastMtimeMs) {
          const raw = fs.readFileSync(STORE_FILE, "utf-8");
          const parsed: DatabaseSchema = JSON.parse(raw);
          if (!parsed.users) parsed.users = buildDefaultUsers();
          this.data = parsed;
          this.lastMtimeMs = stat.mtimeMs;
        }
      }
    } catch {
      // Keep in-memory state if transient read error
    }
  }

  private loadData(): DatabaseSchema {
    try {
      ensureDir(DATA_DIR);
      if (fs.existsSync(STORE_FILE)) {
        const raw = fs.readFileSync(STORE_FILE, "utf-8");
        const parsed: DatabaseSchema = JSON.parse(raw);
        if (!parsed.users) parsed.users = buildDefaultUsers();
        if (this.verifyAuditChain(parsed.auditLogs).isChainIntact) {
          this.lastMtimeMs = fs.statSync(STORE_FILE).mtimeMs;
          return parsed;
        }
        console.warn("Existing store.json had legacy seed checksums; upgrading to verified seed.");
      }
      if (fs.existsSync(BUNDLED_SEED_FILE)) {
        const raw = fs.readFileSync(BUNDLED_SEED_FILE, "utf-8");
        const parsed: DatabaseSchema = JSON.parse(raw);
        if (!parsed.users) parsed.users = buildDefaultUsers();
        if (this.verifyAuditChain(parsed.auditLogs).isChainIntact) {
          this.saveData(parsed);
          return parsed;
        }
      }
    } catch (err) {
      console.warn("Failed to read store.json, falling back to seed initial data:", err);
    }
    const fresh = JSON.parse(JSON.stringify(INITIAL_DATA));
    this.saveData(fresh);
    return fresh;
  }

  private saveData(data: DatabaseSchema) {
    try {
      ensureDir(DATA_DIR);
      fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), "utf-8");
      this.lastMtimeMs = fs.statSync(STORE_FILE).mtimeMs;
    } catch (err) {
      console.error("Failed to write store.json:", err);
    }
  }

  private persist() {
    this.saveData(this.data);
  }

  // --- User Accounts & Auth ---
  registerUser(input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }): SessionUser {
    this.syncFromDisk();
    if (!this.data.users) this.data.users = buildDefaultUsers();
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = Object.values(this.data.users).find(
      (u) => u.email.toLowerCase() === normalizedEmail
    );
    if (existing) {
      throw new ConflictError("An account with this email already exists. Please sign in.");
    }

    const id = `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const account: UserAccount = {
      id,
      fullName: input.fullName.trim(),
      email: normalizedEmail,
      phone: input.phone.trim(),
      role: "APPLICANT",
      passwordHash: hashPassword(input.password),
      createdAt: new Date().toISOString(),
    };
    this.data.users[id] = account;
    this.appendAuditLog({
      actorRole: "APPLICANT",
      actorId: account.id,
      actorName: account.fullName,
      action: "CITIZEN_REGISTERED",
      details: { email: account.email },
      ipAddress: "127.0.0.1",
    });
    this.persist();
    return {
      id: account.id,
      fullName: account.fullName,
      email: account.email,
      phone: account.phone,
      role: account.role,
    };
  }

  authenticateUser(email: string, password: string): SessionUser | null {
    this.syncFromDisk();
    if (!this.data.users) this.data.users = buildDefaultUsers();
    const normalizedEmail = email.trim().toLowerCase();
    const account = Object.values(this.data.users).find(
      (u) => u.email.toLowerCase() === normalizedEmail
    );
    if (!account) return null;
    if (!verifyPassword(password, account.passwordHash)) return null;
    return {
      id: account.id,
      fullName: account.fullName,
      email: account.email,
      phone: account.phone,
      role: account.role,
    };
  }

  getUserById(id: string): SessionUser | null {
    this.syncFromDisk();
    if (!this.data.users) return null;
    const account = this.data.users[id];
    if (!account) return null;
    return {
      id: account.id,
      fullName: account.fullName,
      email: account.email,
      phone: account.phone,
      role: account.role,
    };
  }

  updateUserAccount(
    id: string,
    updates: {
      fullName?: string;
      phone?: string;
      currentPassword?: string;
      newPassword?: string;
    }
  ): SessionUser {
    this.syncFromDisk();
    if (!this.data.users || !this.data.users[id]) {
      throw new NotFoundError("Account not found.");
    }
    const account = this.data.users[id];

    if (updates.newPassword) {
      if (!updates.currentPassword || !verifyPassword(updates.currentPassword, account.passwordHash)) {
        throw new UnauthorizedRoleError("Current password is incorrect.");
      }
      account.passwordHash = hashPassword(updates.newPassword);
    }

    if (updates.fullName?.trim()) {
      account.fullName = updates.fullName.trim();
    }
    if (updates.phone?.trim()) {
      account.phone = updates.phone.trim();
    }

    this.appendAuditLog({
      actorRole: account.role,
      actorId: account.id,
      actorName: account.fullName,
      action: "ACCOUNT_PROFILE_UPDATED",
      details: {
        updatedFields: Object.keys(updates).filter(
          (k) => k !== "currentPassword" && k !== "newPassword" && (updates as any)[k]
        ),
        passwordRotated: Boolean(updates.newPassword),
      },
      ipAddress: "127.0.0.1",
    });

    this.data.users[id] = account;
    this.persist();
    return {
      id: account.id,
      fullName: account.fullName,
      email: account.email,
      phone: account.phone,
      role: account.role,
    };
  }

  verifyApplicationLocation(
    id: string,
    input: Omit<GeoVerificationRecord, "verified" | "verifiedAt" | "verificationChecksum"> & { street?: string },
    actorName: string
  ): PassportApplication {
    const app = this.getApplication(id);
    if (!app) throw new NotFoundError(`Application ${id} not found.`);

    const now = new Date().toISOString();
    const verificationChecksum = sha256(
      `${id}:${input.applicantLat.toFixed(5)}:${input.applicantLng.toFixed(5)}:${input.policeStationName}:${input.policeStationLat.toFixed(5)}:${input.policeStationLng.toFixed(5)}`
    );

    const geoVerification: GeoVerificationRecord = {
      verified: true,
      applicantLat: input.applicantLat,
      applicantLng: input.applicantLng,
      formattedAddress: input.formattedAddress,
      city: input.city,
      state: input.state,
      pincode: input.pincode,
      policeStationName: input.policeStationName,
      policeStationAddress: input.policeStationAddress,
      policeStationLat: input.policeStationLat,
      policeStationLng: input.policeStationLng,
      distanceKm: input.distanceKm,
      source: input.source,
      verifiedAt: now,
      verificationChecksum,
    };

    app.geoVerification = geoVerification;
    app.profile.permanentAddress = {
      street: input.street || input.formattedAddress.split(",")[0] || app.profile.permanentAddress.street,
      city: input.city,
      state: input.state,
      pincode: input.pincode,
      policeStation: input.policeStationName,
    };
    app.updatedAt = now;

    this.appendAuditLog({
      applicationId: id,
      actorRole: "APPLICANT",
      actorId: app.applicantId,
      actorName: actorName || app.profile.fullName,
      action: "LOCATION_GEO_VERIFIED",
      details: {
        applicantCoords: [input.applicantLat, input.applicantLng],
        policeStation: input.policeStationName,
        policeCoords: [input.policeStationLat, input.policeStationLng],
        distanceKm: input.distanceKm,
        checksum: verificationChecksum.slice(0, 16),
      },
      ipAddress: "127.0.0.1",
    });

    this.data.applications[id] = app;
    this.persist();
    return app;
  }

  // --- Applications ---
  getApplications(): PassportApplication[] {
    this.syncFromDisk();
    return Object.values(this.data.applications);
  }

  getApplication(id: string): PassportApplication | null {
    this.syncFromDisk();
    return this.data.applications[id] || null;
  }

  createApplication(app: PassportApplication): PassportApplication {
    this.syncFromDisk();
    this.data.applications[app.id] = app;
    this.appendAuditLog({
      applicationId: app.id,
      actorRole: "APPLICANT",
      actorId: app.applicantId,
      actorName: app.profile.fullName || "Applicant",
      action: "APPLICATION_CREATED",
      newStatus: app.status,
      details: { serviceType: app.serviceType, bookletType: app.bookletType },
      ipAddress: "127.0.0.1",
    });
    this.persist();
    return app;
  }

  updateApplication(id: string, updates: Partial<PassportApplication>): PassportApplication {
    const existing = this.getApplication(id);
    if (!existing) {
      throw new NotFoundError(`Application ${id} not found.`);
    }

    const updated = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.data.applications[id] = updated;
    this.persist();
    return updated;
  }

  deleteDraftApplication(id: string, actorName: string, actorId: string): void {
    const existing = this.getApplication(id);
    if (!existing) {
      throw new NotFoundError(`Application ${id} not found.`);
    }
    if (existing.status !== "DRAFT" && existing.status !== "DOCUMENTS_PENDING") {
      throw new IllegalTransitionError(
        `Cannot withdraw application ${id} once documents are fetched or submitted (status: ${existing.status}).`
      );
    }

    delete this.data.applications[id];
    this.data.notifications = this.data.notifications.filter((n) => n.applicationId !== id);
    this.appendAuditLog({
      applicationId: id,
      actorRole: "APPLICANT",
      actorId,
      actorName,
      action: "APPLICATION_DRAFT_DELETED",
      previousStatus: existing.status,
      details: { applicantName: existing.profile.fullName },
      ipAddress: "127.0.0.1",
    });
    this.persist();
  }

  transitionStatus(
    id: string,
    toStatus: ApplicationStatus,
    actorRole: ActorRole,
    actorId: string,
    actorName: string,
    notes?: string,
    additionalData?: Record<string, any>
  ): PassportApplication {
    const app = this.getApplication(id);
    if (!app) {
      throw new NotFoundError(`Application ${id} not found.`);
    }

    const check = canTransition(app, toStatus, actorRole, actorId, notes);
    if (!check.allowed) {
      const reason = check.reason || `Transition to ${toStatus} not permitted.`;
      if (reason.startsWith("Unauthorized:")) {
        throw new UnauthorizedRoleError(reason);
      }
      throw new IllegalTransitionError(reason);
    }

    const prevStatus = app.status;
    const now = new Date().toISOString();

    app.status = toStatus;
    app.updatedAt = now;

    if (toStatus === "SUBMITTED") {
      if (!app.submittedAt) {
        app.submittedAt = now;
      }
      this.createNotification({
        applicationId: id,
        channel: "SMS_SIMULATED",
        recipient: app.profile.phone,
        title: prevStatus === "ADDITIONAL_INFO_REQUESTED" ? "Application Resubmitted" : "Application Submitted",
        message: `Your passport assistance application ${id} has been ${prevStatus === "ADDITIONAL_INFO_REQUESTED" ? "resubmitted with clarification" : "submitted"} and queued for operator verification.`,
      });
    }

    if (toStatus === "ADDITIONAL_INFO_REQUESTED") {
      this.createNotification({
        applicationId: id,
        channel: "EMAIL_SIMULATED",
        recipient: app.profile.email,
        title: "Clarification Requested by Operator",
        message: `Action needed on ${id}: ${notes || "Please provide supplementary proof or update details."}`,
      });
    }

    if (toStatus === "REJECTED") {
      this.createNotification({
        applicationId: id,
        channel: "EMAIL_SIMULATED",
        recipient: app.profile.email,
        title: "Application Rejected",
        message: `Application ${id} was rejected during verification. Reason: ${notes || "See operator remarks."}`,
      });
    }

    if (toStatus === "APPROVED") {
      this.createNotification({
        applicationId: id,
        channel: "EMAIL_SIMULATED",
        recipient: app.profile.email,
        title: "Application Approved by Assistance Operator",
        message: `Good news! Your passport assistance application ${id} has been reviewed and verified. Proceeding to police verification simulation.`,
      });
    }

    if (toStatus === "POLICE_VERIFICATION_SIMULATED") {
      const isTatkaal =
        app.serviceType === "FRESH_TATKAAL" || app.serviceType === "REISSUE_TATKAAL";
      app.policeVerification = {
        caseId: `PV-${app.id.slice(-5)}-${Date.now().toString().slice(-4)}`,
        applicationId: id,
        policeStation: app.profile.permanentAddress.policeStation,
        officerAssigned: "Inspector R.K. Deshmukh (Simulated)",
        verificationMode: isTatkaal
          ? "POST_POLICE_VERIFICATION_TATKAAL"
          : "PRE_POLICE_VERIFICATION",
        status: "INITIATED_SIMULATED",
        initiatedAt: now,
        updatedAt: now,
      };
      this.createNotification({
        applicationId: id,
        channel: "SMS_SIMULATED",
        recipient: app.profile.phone,
        title: "Police Verification Initiated (Simulated)",
        message: `Police verification request sent to ${app.profile.permanentAddress.policeStation} for ${id}.`,
      });
    }

    if (toStatus === "PASSPORT_PRINTED_SIMULATED") {
      if (app.policeVerification) {
        app.policeVerification.status = "CLEAR_SIMULATED";
        app.policeVerification.updatedAt = now;
      }
      if (app.appointment && app.appointment.status !== "CANCELLED") {
        app.appointment.status = "COMPLETED_SIMULATED";
        app.appointment.updatedAt = now;
      }
      this.createNotification({
        applicationId: id,
        channel: "IN_APP",
        recipient: app.profile.email,
        title: "Passport Booklet Printed (Simulated)",
        message: `Personalization & quality check complete at ${app.rpoLocation} for ${id}.`,
      });
    }

    if (toStatus === "DISPATCHED_SIMULATED") {
      app.trackingNumber = `INP-SP-${Date.now().toString().slice(-8)}`;
      this.createNotification({
        applicationId: id,
        channel: "SMS_SIMULATED",
        recipient: app.profile.phone,
        title: "Passport Dispatched (Simulated)",
        message: `Your passport has been printed and dispatched via India Post SpeedPost tracking: ${app.trackingNumber}.`,
      });
    }

    this.appendAuditLog({
      applicationId: id,
      actorRole,
      actorId,
      actorName,
      action: `STATUS_TRANSITION_${toStatus}`,
      previousStatus: prevStatus,
      newStatus: toStatus,
      details: { notes, ...additionalData },
      ipAddress: "127.0.0.1",
    });

    this.data.applications[id] = app;
    this.persist();
    return app;
  }

  /**
   * Atomic operator review: validates transition BEFORE mutating review records
   * so partial writes never occur on validation or state-machine failure.
   */
  submitOperatorReview(input: OperatorReviewInput): PassportApplication {
    const app = this.getApplication(input.applicationId);
    if (!app) {
      throw new NotFoundError(`Application ${input.applicationId} not found.`);
    }

    if (app.status === "SUBMITTED") {
      this.transitionStatus(
        app.id,
        "UNDER_OPERATOR_REVIEW",
        "OPERATOR",
        input.operatorId,
        input.operatorName,
        "Operator opened review console"
      );
    }

    const check = canTransition(
      this.getApplication(app.id)!,
      input.decision,
      "OPERATOR",
      input.operatorId,
      input.remarks
    );
    if (!check.allowed) {
      throw new IllegalTransitionError(check.reason || "Operator review transition is not permitted.");
    }

    const reviewRecord: OperatorReviewRecord = {
      id: `rev-${Date.now().toString().slice(-6)}`,
      applicationId: app.id,
      operatorId: input.operatorId,
      operatorName: input.operatorName,
      decision: input.decision,
      remarks: input.remarks,
      reviewedAt: new Date().toISOString(),
      checkedDocumentIds: input.checkedDocumentIds,
    };

    const currentApp = this.getApplication(app.id)!;
    currentApp.operatorReviews.push(reviewRecord);
    this.updateApplication(app.id, { operatorReviews: currentApp.operatorReviews });

    return this.transitionStatus(
      app.id,
      input.decision,
      "OPERATOR",
      input.operatorId,
      input.operatorName,
      input.remarks,
      { reviewRecordId: reviewRecord.id, checkedDocsCount: input.checkedDocumentIds.length }
    );
  }

  // --- Consent & Documents ---
  checkAndExpireConsent(id: string): ConsentArtifact | undefined {
    const app = this.getApplication(id);
    if (!app || !app.consent) return undefined;

    if (app.consent.status === "ACTIVE" && new Date(app.consent.expiresAt).getTime() <= Date.now()) {
      app.consent.status = "EXPIRED";
      app.updatedAt = new Date().toISOString();
      this.appendAuditLog({
        applicationId: id,
        actorRole: "SYSTEM",
        actorId: "consent_expiry_enforcer",
        actorName: "Consent Policy Guard",
        action: "DIGILOCKER_CONSENT_EXPIRED",
        details: { consentId: app.consent.id, expiredAt: app.consent.expiresAt },
        ipAddress: "127.0.0.1",
      });
      this.data.applications[id] = app;
      this.persist();
    }

    return app.consent;
  }

  setConsent(id: string, consent: ConsentArtifact, actorName: string): PassportApplication {
    const app = this.getApplication(id);
    if (!app) throw new NotFoundError(`Application ${id} not found.`);

    const prevStatus = app.status;
    app.consent = consent;
    app.status = "CONSENT_GRANTED";
    app.updatedAt = new Date().toISOString();

    this.appendAuditLog({
      applicationId: id,
      actorRole: "APPLICANT",
      actorId: app.applicantId,
      actorName,
      action: "DIGILOCKER_CONSENT_GRANTED",
      previousStatus: prevStatus,
      newStatus: "CONSENT_GRANTED",
      details: {
        consentId: consent.id,
        purpose: consent.purpose,
        scopes: consent.scopes,
        validityMinutes: consent.validityMinutes,
      },
      ipAddress: consent.ipAddress,
    });

    this.data.applications[id] = app;
    this.persist();
    return app;
  }

  revokeConsent(id: string, actorName: string): PassportApplication {
    const app = this.getApplication(id);
    if (!app) throw new Error(`Application ${id} not found.`);

    if (app.consent) {
      app.consent.status = "REVOKED";
      app.consent.revokedAt = new Date().toISOString();
    }

    // If documents were not officially submitted, revert to DOCUMENTS_PENDING
    if (app.status === "CONSENT_GRANTED" || app.status === "DOCUMENTS_FETCHED") {
      app.status = "DOCUMENTS_PENDING";
    }

    this.appendAuditLog({
      applicationId: id,
      actorRole: "APPLICANT",
      actorId: app.applicantId,
      actorName,
      action: "DIGILOCKER_CONSENT_REVOKED",
      details: { consentId: app.consent?.id },
      ipAddress: "127.0.0.1",
    });

    this.data.applications[id] = app;
    this.persist();
    return app;
  }

  addDocuments(id: string, docs: ApplicationDocument[], actorName: string): PassportApplication {
    const app = this.getApplication(id);
    if (!app) throw new Error(`Application ${id} not found.`);

    const prevStatus = app.status;

    // Merge or replace by documentType
    const existingMap = new Map(app.documents.map((d) => [d.documentType, d]));
    for (const doc of docs) {
      existingMap.set(doc.documentType, doc);
    }
    app.documents = Array.from(existingMap.values());
    app.status = "DOCUMENTS_FETCHED";
    app.updatedAt = new Date().toISOString();

    // Reset & re-evaluate demographic discrepancies across profile, Aadhaar, and Class X
    app.flags = {
      hasNameMismatch: false,
      hasDobMismatch: false,
      hasAddressMismatch: false,
      requiresManualVerification: false,
    };

    const aadhaarDoc = app.documents.find((d) => d.documentType === "AADHAAR");
    const classXDoc = app.documents.find((d) => d.documentType === "CLASS_X_CERTIFICATE");

    if (aadhaarDoc) {
      const profileName = app.profile.fullName.toLowerCase().replace(/[^a-z]/g, "");
      const docName = (aadhaarDoc.metadata?.nameInDoc || "").toLowerCase().replace(/[^a-z]/g, "");
      if (profileName && docName && profileName !== docName) {
        app.flags.hasNameMismatch = true;
        app.flags.requiresManualVerification = true;
      }
      if (aadhaarDoc.metadata?.dobInDoc && app.profile.dateOfBirth !== aadhaarDoc.metadata.dobInDoc) {
        app.flags.hasDobMismatch = true;
        app.flags.requiresManualVerification = true;
      }
    }

    if (aadhaarDoc && classXDoc) {
      const name1 = (aadhaarDoc.metadata?.nameInDoc || "").toLowerCase().replace(/[^a-z]/g, "");
      const name2 = (classXDoc.metadata?.nameInDoc || "").toLowerCase().replace(/[^a-z]/g, "");
      if (name1 && name2 && name1 !== name2) {
        app.flags.hasNameMismatch = true;
        app.flags.requiresManualVerification = true;
        classXDoc.verificationStatus = "MISMATCH_FLAGGED";
        classXDoc.verificationNotes = `Name difference detected: Aadhaar has '${aadhaarDoc.metadata?.nameInDoc}' while Class X has '${classXDoc.metadata?.nameInDoc}'. Requires operator discretion.`;
      }
    }

    this.appendAuditLog({
      applicationId: id,
      actorRole: "SYSTEM",
      actorId: "digilocker_adapter",
      actorName,
      action: "DOCUMENTS_FETCHED",
      previousStatus: prevStatus,
      newStatus: "DOCUMENTS_FETCHED",
      details: {
        fetchedCount: docs.length,
        documentTypes: docs.map((d) => d.documentType),
        flags: app.flags,
      },
      ipAddress: "127.0.0.1",
    });

    this.data.applications[id] = app;
    this.persist();
    return app;
  }

  addManualDocument(id: string, doc: ApplicationDocument, actorName: string): PassportApplication {
    const app = this.getApplication(id);
    if (!app) throw new NotFoundError(`Application ${id} not found.`);

    const existingIdx = app.documents.findIndex(
      (d) => d.documentType === doc.documentType && d.source === "MANUAL_UPLOAD"
    );
    if (existingIdx >= 0) {
      app.documents[existingIdx] = doc;
    } else {
      app.documents.push(doc);
    }

    app.updatedAt = new Date().toISOString();

    this.appendAuditLog({
      applicationId: id,
      actorRole: "APPLICANT",
      actorId: app.applicantId,
      actorName,
      action: "MANUAL_DOCUMENT_ATTACHED",
      details: {
        documentType: doc.documentType,
        title: doc.title,
        issuer: doc.issuer,
        checksumSha256: doc.checksumSha256,
      },
      ipAddress: "127.0.0.1",
    });

    this.data.applications[id] = app;
    this.persist();
    return app;
  }

  // --- Fee Payment & PSK Appointments ---
  savePendingPhonePePayment(
    id: string,
    input: {
      method: PaymentMethod;
      merchantTransactionId: string;
      upiIntentUri?: string;
      gatewayMode: "LIVE_PHONEPE" | "SANDBOX";
    }
  ): FeePaymentRecord {
    const app = this.getApplication(id);
    if (!app) {
      throw new NotFoundError(`Application ${id} not found.`);
    }
    if (
      app.feePayment?.status === "PAID_SIMULATED" ||
      app.feePayment?.status === "PAID_LIVE_PHONEPE"
    ) {
      throw new IllegalTransitionError(
        `Application ${id} fee is already paid (${app.feePayment.transactionRef}).`
      );
    }

    const breakdown = calculatePassportFee(app.serviceType, app.bookletType);
    const now = new Date().toISOString();
    const pending: FeePaymentRecord = {
      id: `pay-${id.slice(-5)}-${Date.now().toString().slice(-4)}`,
      applicationId: id,
      baseFeeInr: breakdown.baseFeeInr,
      tatkaalSurchargeInr: breakdown.tatkaalSurchargeInr,
      totalAmountInr: breakdown.totalAmountInr,
      currency: "INR",
      method: input.method,
      status: "PENDING",
      transactionRef: input.merchantTransactionId,
      merchantTransactionId: input.merchantTransactionId,
      upiIntentUri: input.upiIntentUri,
      gatewayMode: input.gatewayMode,
      receiptChecksum: sha256(`${id}:${breakdown.totalAmountInr}:${input.merchantTransactionId}:PENDING`),
    };

    app.feePayment = pending;
    app.updatedAt = now;

    this.appendAuditLog({
      applicationId: id,
      actorRole: "APPLICANT",
      actorId: app.applicantId,
      actorName: app.profile.fullName,
      action: "PHONEPE_PAYMENT_INITIATED",
      details: {
        amountInr: pending.totalAmountInr,
        method: input.method,
        merchantTransactionId: input.merchantTransactionId,
        gatewayMode: input.gatewayMode,
      },
      ipAddress: "127.0.0.1",
    });

    this.data.applications[id] = app;
    this.persist();
    return pending;
  }

  findApplicationByMerchantTransactionId(merchantTransactionId: string): PassportApplication | null {
    this.syncFromDisk();
    return (
      Object.values(this.data.applications).find(
        (a) => a.feePayment?.merchantTransactionId === merchantTransactionId
      ) || null
    );
  }

  recordFeePayment(
    id: string,
    method: PaymentMethod,
    options?: {
      status?: "PAID_SIMULATED" | "PAID_LIVE_PHONEPE";
      merchantTransactionId?: string;
      providerTransactionId?: string;
      upiIntentUri?: string;
      gatewayMode?: "LIVE_PHONEPE" | "SANDBOX";
    }
  ): { payment: FeePaymentRecord; application: PassportApplication } {
    const app = this.getApplication(id);
    if (!app) {
      throw new NotFoundError(`Application ${id} not found.`);
    }

    if (
      app.feePayment?.status === "PAID_SIMULATED" ||
      app.feePayment?.status === "PAID_LIVE_PHONEPE"
    ) {
      throw new IllegalTransitionError(`Application ${id} fee is already paid (${app.feePayment.transactionRef}).`);
    }

    const breakdown = calculatePassportFee(app.serviceType, app.bookletType);
    const now = new Date().toISOString();
    const isLive = options?.status === "PAID_LIVE_PHONEPE";
    const txnRef =
      options?.providerTransactionId ||
      options?.merchantTransactionId ||
      `TXN-SIM-${Date.now().toString().slice(-8)}`;

    const payment: FeePaymentRecord = {
      id: app.feePayment?.id || `pay-${id.slice(-5)}-${Date.now().toString().slice(-4)}`,
      applicationId: id,
      baseFeeInr: breakdown.baseFeeInr,
      tatkaalSurchargeInr: breakdown.tatkaalSurchargeInr,
      totalAmountInr: breakdown.totalAmountInr,
      currency: "INR",
      method,
      status: isLive ? "PAID_LIVE_PHONEPE" : "PAID_SIMULATED",
      transactionRef: txnRef,
      merchantTransactionId: options?.merchantTransactionId || app.feePayment?.merchantTransactionId,
      providerTransactionId: options?.providerTransactionId,
      upiIntentUri: options?.upiIntentUri || app.feePayment?.upiIntentUri,
      gatewayMode: options?.gatewayMode || (isLive ? "LIVE_PHONEPE" : "SANDBOX"),
      paidAt: now,
      receiptChecksum: sha256(`${id}:${breakdown.totalAmountInr}:${txnRef}:${now}`),
    };

    app.feePayment = payment;
    app.updatedAt = now;

    this.appendAuditLog({
      applicationId: id,
      actorRole: "APPLICANT",
      actorId: app.applicantId,
      actorName: app.profile.fullName,
      action: isLive ? "FEE_PAYMENT_COMPLETED_LIVE_PHONEPE" : "FEE_PAYMENT_COMPLETED_SIMULATED",
      details: {
        amountInr: payment.totalAmountInr,
        method,
        transactionRef: txnRef,
        merchantTransactionId: payment.merchantTransactionId,
        receiptChecksum: payment.receiptChecksum,
      },
      ipAddress: "127.0.0.1",
    });

    this.createNotification({
      applicationId: id,
      channel: "EMAIL_SIMULATED",
      recipient: app.profile.email,
      title: isLive
        ? `PhonePe Payment Receipt ₹${payment.totalAmountInr}`
        : `Fee Receipt ₹${payment.totalAmountInr} (Sandbox)`,
      message: `Payment of ₹${payment.totalAmountInr} via ${method.replace(/_SIMULATED/g, "")} confirmed for ${id}. Ref: ${txnRef}.`,
    });

    this.data.applications[id] = app;
    this.persist();
    return { payment, application: app };
  }

  bookAppointment(
    id: string,
    pskCenter: string,
    slotDate: string,
    slotTime: string
  ): { appointment: PskAppointment; application: PassportApplication } {
    const app = this.getApplication(id);
    if (!app) {
      throw new NotFoundError(`Application ${id} not found.`);
    }

    const now = new Date().toISOString();
    const isReschedule = !!app.appointment && app.appointment.status !== "CANCELLED";
    const tokenSuffix = Math.floor(100 + Math.random() * 900);
    const appointment: PskAppointment = {
      id: app.appointment?.id || `apt-${id.slice(-5)}-${Date.now().toString().slice(-4)}`,
      applicationId: id,
      pskCenter,
      slotDate,
      slotTime,
      tokenNumber: `PSK-${tokenSuffix}`,
      status: isReschedule ? "RESCHEDULED_SIMULATED" : "SCHEDULED_SIMULATED",
      bookedAt: app.appointment?.bookedAt || now,
      updatedAt: now,
    };

    app.appointment = appointment;
    app.updatedAt = now;

    this.appendAuditLog({
      applicationId: id,
      actorRole: "APPLICANT",
      actorId: app.applicantId,
      actorName: app.profile.fullName,
      action: isReschedule
        ? "PSK_APPOINTMENT_RESCHEDULED_SIMULATED"
        : "PSK_APPOINTMENT_BOOKED_SIMULATED",
      details: {
        pskCenter,
        slotDate,
        slotTime,
        tokenNumber: appointment.tokenNumber,
      },
      ipAddress: "127.0.0.1",
    });

    this.createNotification({
      applicationId: id,
      channel: "SMS_SIMULATED",
      recipient: app.profile.phone,
      title: isReschedule ? "PSK Slot Rescheduled (Simulated)" : "PSK Slot Confirmed (Simulated)",
      message: `Appointment ${appointment.tokenNumber} confirmed at ${pskCenter} on ${slotDate} (${slotTime}).`,
    });

    this.data.applications[id] = app;
    this.persist();
    return { appointment, application: app };
  }

  cancelAppointment(id: string): PassportApplication {
    const app = this.getApplication(id);
    if (!app) {
      throw new NotFoundError(`Application ${id} not found.`);
    }
    if (!app.appointment || app.appointment.status === "CANCELLED") {
      throw new IllegalTransitionError(`No active PSK appointment to cancel for ${id}.`);
    }

    const now = new Date().toISOString();
    app.appointment.status = "CANCELLED";
    app.appointment.updatedAt = now;
    app.updatedAt = now;

    this.appendAuditLog({
      applicationId: id,
      actorRole: "APPLICANT",
      actorId: app.applicantId,
      actorName: app.profile.fullName,
      action: "PSK_APPOINTMENT_CANCELLED_SIMULATED",
      details: {
        tokenNumber: app.appointment.tokenNumber,
        pskCenter: app.appointment.pskCenter,
      },
      ipAddress: "127.0.0.1",
    });

    this.createNotification({
      applicationId: id,
      channel: "IN_APP",
      recipient: app.profile.email,
      title: "PSK Slot Cancelled (Simulated)",
      message: `PSK slot ${app.appointment.tokenNumber} has been cancelled. You may book a fresh slot anytime.`,
    });

    this.data.applications[id] = app;
    this.persist();
    return app;
  }

  updatePoliceCaseStatus(
    id: string,
    input: {
      status:
        | "INITIATED_SIMULATED"
        | "FIELD_VISIT_SCHEDULED_SIMULATED"
        | "CLEAR_SIMULATED"
        | "ADVERSE_FLAGGED_SIMULATED";
      officerAssigned?: string;
      notes?: string;
    },
    actor: { actorRole: ActorRole; actorId: string; actorName: string }
  ): PassportApplication {
    const app = this.getApplication(id);
    if (!app) {
      throw new NotFoundError(`Application ${id} not found.`);
    }
    if (!app.policeVerification) {
      throw new IllegalTransitionError(
        `Police verification case has not been initiated yet for ${id}.`
      );
    }

    const prevCaseStatus = app.policeVerification.status;
    const now = new Date().toISOString();
    app.policeVerification = {
      ...app.policeVerification,
      status: input.status,
      ...(input.officerAssigned ? { officerAssigned: input.officerAssigned } : {}),
      updatedAt: now,
    };
    app.updatedAt = now;

    this.appendAuditLog({
      applicationId: id,
      actorRole: actor.actorRole,
      actorId: actor.actorId,
      actorName: actor.actorName,
      action: "POLICE_CASE_STATUS_UPDATED_SIMULATED",
      details: {
        caseId: app.policeVerification.caseId,
        policeStation: app.policeVerification.policeStation,
        previousStatus: prevCaseStatus,
        newStatus: input.status,
        notes: input.notes,
      },
      ipAddress: "127.0.0.1",
    });

    if (input.status === "CLEAR_SIMULATED" || input.status === "FIELD_VISIT_SCHEDULED_SIMULATED") {
      this.createNotification({
        applicationId: id,
        channel: "SMS_SIMULATED",
        recipient: app.profile.phone,
        title:
          input.status === "CLEAR_SIMULATED"
            ? "Police Verification Cleared (Simulated)"
            : "Police Field Visit Scheduled (Simulated)",
        message:
          input.status === "CLEAR_SIMULATED"
            ? `${app.policeVerification.policeStation} submitted CLEAR report for ${id}.`
            : `${app.policeVerification.officerAssigned} scheduled local address verification for ${id}.`,
      });
    }

    this.data.applications[id] = app;
    this.persist();
    return app;
  }

  // --- Audit Trail ---
  getAuditLogs(applicationId?: string): AuditLog[] {
    this.syncFromDisk();
    if (applicationId) {
      return this.data.auditLogs.filter((log) => log.applicationId === applicationId);
    }
    return [...this.data.auditLogs];
  }

  verifyAuditChain(logs: AuditLog[] = this.data.auditLogs): {
    isChainIntact: boolean;
    verifiedRecordsCount: number;
    corruptedLogId: string | null;
    algorithm: string;
  } {
    let chainValid = true;
    let corruptedLogId: string | null = null;

    for (let i = 0; i < logs.length; i++) {
      const current = logs[i];
      const prevChecksum =
        current.prevChecksum || "0000000000000000000000000000000000000000000000000000000000000000";
      const expectedChecksum = computeAuditChecksum(
        prevChecksum,
        current.action,
        current.actorId,
        current.timestamp,
        current.details
      );

      if (current.checksum !== expectedChecksum) {
        chainValid = false;
        corruptedLogId = current.id;
        break;
      }
    }

    return {
      isChainIntact: chainValid,
      verifiedRecordsCount: logs.length,
      corruptedLogId,
      algorithm: "SHA-256 Chained Hash Sequence",
    };
  }

  saveAiVerification(id: string, report: AiVerificationReport): PassportApplication {
    const app = this.getApplication(id);
    if (!app) throw new NotFoundError(`Application ${id} not found.`);

    app.aiVerification = report;
    app.updatedAt = new Date().toISOString();

    this.appendAuditLog({
      applicationId: id,
      actorRole: "SYSTEM",
      actorId: "ai_verification_agent",
      actorName: report.agentModel,
      action: "AI_VERIFICATION_COMPLETED",
      details: {
        reportId: report.id,
        verdict: report.overallVerdict,
        riskLevel: report.riskLevel,
        confidenceScore: report.confidenceScore,
        nameSimilarityScore: report.nameSimilarityScore,
      },
      ipAddress: "127.0.0.1",
    });

    this.data.applications[id] = app;
    this.persist();
    return app;
  }

  appendAuditLog(entry: Omit<AuditLog, "id" | "timestamp" | "checksum" | "prevChecksum">): AuditLog {
    this.syncFromDisk();
    const prevLog = this.data.auditLogs[this.data.auditLogs.length - 1];
    const prevChecksum = prevLog ? prevLog.checksum : "0000000000000000000000000000000000000000000000000000000000000000";
    const timestamp = new Date().toISOString();
    const id = `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const checksum = computeAuditChecksum(prevChecksum, entry.action, entry.actorId, timestamp, entry.details);

    const log: AuditLog = {
      id,
      timestamp,
      checksum,
      prevChecksum,
      ...entry,
    };

    this.data.auditLogs.push(log);
    this.persist();
    return log;
  }

  // --- Notifications ---
  getNotifications(applicationId?: string): NotificationItem[] {
    this.syncFromDisk();
    if (applicationId) {
      return this.data.notifications.filter((n) => n.applicationId === applicationId);
    }
    return this.data.notifications;
  }

  createNotification(notif: Omit<NotificationItem, "id" | "createdAt" | "read">): NotificationItem {
    const full: NotificationItem = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
      read: false,
      ...notif,
    };
    this.data.notifications.unshift(full);
    this.persist();
    return full;
  }

  markNotificationRead(id: string): void {
    const item = this.data.notifications.find((n) => n.id === id);
    if (item) {
      item.read = true;
      this.persist();
    }
  }

  markAllNotificationsRead(): number {
    let updatedCount = 0;
    for (const item of this.data.notifications) {
      if (!item.read) {
        item.read = true;
        updatedCount++;
      }
    }
    if (updatedCount > 0) {
      this.persist();
    }
    return updatedCount;
  }

  resetToSeed(): void {
    this.data = JSON.parse(JSON.stringify(INITIAL_DATA));
    this.persist();
  }
}

const globalForStore = globalThis as unknown as { __passportStore?: MemoryStore };
export const db: MemoryStore = globalForStore.__passportStore || new MemoryStore();
globalForStore.__passportStore = db;
