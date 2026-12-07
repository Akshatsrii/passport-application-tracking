import { describe, it, expect, beforeEach, afterAll } from "vitest";
import crypto from "crypto";
import { db } from "../src/lib/db/store";
import { buildUpiIntentUri, generateUpiQrDataUrl } from "../src/lib/payments/upi-qr";
import {
  computePhonePeXVerify,
  computePhonePeStatusXVerify,
  verifyPhonePeCallbackSignature,
} from "../src/lib/payments/phonepe";
import { POST as initiatePhonePePost } from "../src/app/api/payments/phonepe/initiate/route";
import { GET as statusPhonePeGet } from "../src/app/api/payments/phonepe/status/route";

describe("PhonePe PG v1 Checksums & Dynamic UPI QR Generator", () => {
  beforeEach(() => {
    db.resetToSeed();
  });

  afterAll(() => {
    db.resetToSeed();
  });

  it("builds valid NPCI UPI intent URI and renders PNG QR code data URL", async () => {
    const uri = buildUpiIntentUri({
      payeeVpa: "passportassist@ybl",
      payeeName: "PassportAssist Seva",
      amountInr: 1500,
      transactionRef: "PP_TEST_88192",
      note: "Passport Fee",
    });

    expect(uri).toContain("upi://pay?");
    expect(uri).toContain("pa=passportassist%40ybl");
    expect(uri).toContain("am=1500.00");
    expect(uri).toContain("cu=INR");

    const qrDataUrl = await generateUpiQrDataUrl(uri);
    expect(qrDataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(qrDataUrl.length).toBeGreaterThan(200);
  });

  it("computes and validates PhonePe X-VERIFY pay, status, and S2S callback signatures", () => {
    const saltKey = "099eb0cd-02cf-4e2a-8aca-3e6c6aff0399";
    const saltIndex = "1";
    const base64Req = Buffer.from(JSON.stringify({ amount: 150000 })).toString("base64");

    const payVerify = computePhonePeXVerify(base64Req, "/pg/v1/pay", saltKey, saltIndex);
    const expectedPay = `${crypto
      .createHash("sha256")
      .update(`${base64Req}/pg/v1/pay${saltKey}`)
      .digest("hex")}###1`;
    expect(payVerify).toBe(expectedPay);

    const statusVerify = computePhonePeStatusXVerify("M123", "TXN001", saltKey, saltIndex);
    expect(statusVerify).toMatch(/^[a-f0-9]{64}###1$/);

    const callbackPayload = Buffer.from(
      JSON.stringify({ code: "PAYMENT_SUCCESS", data: { merchantTransactionId: "TXN001" } })
    ).toString("base64");
    const callbackDigest = crypto
      .createHash("sha256")
      .update(`${callbackPayload}${saltKey}`)
      .digest("hex");
    const validHeader = `${callbackDigest}###1`;

    expect(verifyPhonePeCallbackSignature(callbackPayload, validHeader, saltKey, saltIndex)).toBe(true);
    expect(verifyPhonePeCallbackSignature(callbackPayload, "deadbeef###1", saltKey, saltIndex)).toBe(false);
  });

  it("initiates UPI QR payment session cleanly via /api/payments/phonepe/initiate and tracks status", async () => {
    const req = new Request("http://localhost:3000/api/payments/phonepe/initiate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicationId: "APP-2026-44120",
        instrumentType: "UPI_QR",
      }),
    });

    const res = await initiatePhonePePost(req, {});
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.amountInr).toBe(4000); // Priya Patel seed is FRESH_TATKAAL + 60_PAGES
    expect(json.data.qrDataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(json.data.upiIntentUri).toContain("am=4000.00");

    const txnId = json.data.merchantTransactionId;
    const statusRes = await statusPhonePeGet(
      new Request(
        `http://localhost:3000/api/payments/phonepe/status?merchantTransactionId=${encodeURIComponent(
          txnId
        )}&applicationId=APP-2026-44120`
      ),
      {}
    );
    const statusJson = await statusRes.json();
    expect(statusRes.status).toBe(200);
    expect(statusJson.data.state).toBe("PENDING");
    expect(db.verifyAuditChain().isChainIntact).toBe(true);
  });
});
