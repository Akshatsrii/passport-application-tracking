import {
  PassportApplication,
  AuditLog,
  NotificationItem,
  ApplicationStatus,
  ActorRole,
  ConsentArtifact,
  ApplicationDocument,
  FeePaymentRecord,
  PaymentMethod,
  PskAppointment,
} from "@/types";

export interface AuditIntegrityReport {
  isChainIntact: boolean;
  verifiedRecordsCount: number;
  corruptedLogId: string | null;
  algorithm: string;
}

export interface OperatorReviewInput {
  applicationId: string;
  operatorId: string;
  operatorName: string;
  decision: "APPROVED" | "REJECTED" | "ADDITIONAL_INFO_REQUESTED";
  remarks: string;
  checkedDocumentIds: string[];
}

/**
 * Storage repository interface decoupling domain logic from the persistence engine
 * (Local/Serverless JSON store or PostgreSQL database).
 */
export interface IApplicationRepository {
  getApplications(): PassportApplication[];
  getApplication(id: string): PassportApplication | null;
  createApplication(app: PassportApplication): PassportApplication;
  updateApplication(id: string, updates: Partial<PassportApplication>): PassportApplication;
  transitionStatus(
    id: string,
    toStatus: ApplicationStatus,
    actorRole: ActorRole,
    actorId: string,
    actorName: string,
    notes?: string,
    additionalData?: Record<string, unknown>
  ): PassportApplication;
  submitOperatorReview(input: OperatorReviewInput): PassportApplication;
  setConsent(id: string, consent: ConsentArtifact, actorName: string): PassportApplication;
  checkAndExpireConsent(id: string): ConsentArtifact | undefined;
  revokeConsent(id: string, actorName: string): PassportApplication;
  addDocuments(id: string, docs: ApplicationDocument[], actorName: string): PassportApplication;
  addManualDocument(id: string, doc: ApplicationDocument, actorName: string): PassportApplication;
  recordFeePayment(id: string, method: PaymentMethod): { payment: FeePaymentRecord; application: PassportApplication };
  bookAppointment(
    id: string,
    pskCenter: string,
    slotDate: string,
    slotTime: string
  ): { appointment: PskAppointment; application: PassportApplication };
  getAuditLogs(applicationId?: string): AuditLog[];
  appendAuditLog(
    entry: Omit<AuditLog, "id" | "timestamp" | "checksum" | "prevChecksum">
  ): AuditLog;
  verifyAuditChain(logs?: AuditLog[]): AuditIntegrityReport;
  getNotifications(applicationId?: string): NotificationItem[];
  createNotification(
    notif: Omit<NotificationItem, "id" | "createdAt" | "read">
  ): NotificationItem;
  markNotificationRead(id: string): void;
  markAllNotificationsRead(): number;
  resetToSeed(): void;
}
