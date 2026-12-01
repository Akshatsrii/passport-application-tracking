import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "../src/lib/db/store";
import { sha256 } from "../src/lib/utils/crypto";

describe("Store Integration & Audit Ledger Integrity", () => {
  beforeEach(() => {
    db.resetToSeed();
  });

  afterAll(() => {
    db.resetToSeed();
  });

  it("initializes with a cryptographically valid seed audit chain", () => {
    const logs = db.getAuditLogs();
    expect(logs.length).toBeGreaterThanOrEqual(4);
    const check = db.verifyAuditChain(logs);
    expect(check.isChainIntact).toBe(true);
    expect(check.corruptedLogId).toBeNull();
  });

  it("detects name mismatch between Aadhaar and Class X and supports manual supplementary upload", () => {
    const appId = "APP-2026-44120"; // Priya Patel
    const updated = db.addDocuments(
      appId,
      [
        {
          id: "doc-priya-aadhaar",
          applicationId: appId,
          documentType: "AADHAAR",
          title: "Aadhaar",
          source: "DIGILOCKER",
          issuer: "UIDAI",
          verificationStatus: "VERIFIED",
          checksumSha256: sha256("aadhaar-priya"),
          metadata: { nameInDoc: "Priya Patel", dobInDoc: "1998-11-20" },
        },
        {
          id: "doc-priya-cbse",
          applicationId: appId,
          documentType: "CLASS_X_CERTIFICATE",
          title: "Class X",
          source: "DIGILOCKER",
          issuer: "GSEB",
          verificationStatus: "VERIFIED",
          checksumSha256: sha256("cbse-priya"),
          metadata: { nameInDoc: "Priya Kishorebhai Patel", dobInDoc: "1998-11-20" },
        },
      ],
      "Priya Patel"
    );

    expect(updated.flags.hasNameMismatch).toBe(true);
    expect(updated.flags.requiresManualVerification).toBe(true);
    expect(updated.status).toBe("DOCUMENTS_FETCHED");

    const withManual = db.addManualDocument(
      appId,
      {
        id: "doc-manual-1",
        applicationId: appId,
        documentType: "ELECTRICITY_BILL",
        title: "Utility Bill",
        source: "MANUAL_UPLOAD",
        issuer: "Torrent Power",
        verificationStatus: "PENDING",
        checksumSha256: sha256("bill-priya"),
      },
      "Priya Patel"
    );

    expect(withManual.documents).toHaveLength(3);
    const chain = db.verifyAuditChain();
    expect(chain.isChainIntact).toBe(true);
  });

  it("completes full end-to-end operator clarification -> resubmit -> approval -> dispatch cycle", () => {
    const appId = "APP-2026-88192"; // Rahul Sharma (starts SUBMITTED)
    db.transitionStatus(appId, "UNDER_OPERATOR_REVIEW", "OPERATOR", "op_1", "Vikram", "Opening review");
    db.transitionStatus(appId, "ADDITIONAL_INFO_REQUESTED", "OPERATOR", "op_1", "Vikram", "Please confirm address");
    db.transitionStatus(appId, "SUBMITTED", "APPLICANT", "usr_rahul_991", "Rahul Sharma", "Address confirmed");
    db.transitionStatus(appId, "UNDER_OPERATOR_REVIEW", "OPERATOR", "op_1", "Vikram", "Re-opening review");
    db.transitionStatus(appId, "APPROVED", "OPERATOR", "op_1", "Vikram", "All verified and approved");
    db.transitionStatus(appId, "POLICE_VERIFICATION_SIMULATED", "OPERATOR", "op_1", "Vikram", "Police initiated");
    db.transitionStatus(appId, "PASSPORT_PRINTED_SIMULATED", "OPERATOR", "op_1", "Vikram", "Printed");
    const dispatched = db.transitionStatus(appId, "DISPATCHED_SIMULATED", "OPERATOR", "op_1", "Vikram", "Dispatched");

    expect(dispatched.status).toBe("DISPATCHED_SIMULATED");
    expect(dispatched.trackingNumber).toMatch(/^INP-SP-/);

    const chain = db.verifyAuditChain();
    expect(chain.isChainIntact).toBe(true);
  });
});
