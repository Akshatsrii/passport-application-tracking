import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "../src/lib/db/store";
import {
  calculatePassportFee,
  evaluateApplicationReadiness,
  getAvailablePskSlots,
} from "../src/lib/domain/fee-calculator";
import { POST as paymentPost } from "../src/app/api/applications/[id]/payment/route";
import { POST as appointmentPost } from "../src/app/api/applications/[id]/appointment/route";
import { GET as readinessGet } from "../src/app/api/applications/[id]/readiness/route";

describe("Domain Models: Fee Schedule, PSK Appointments, Police Cases & Readiness", () => {
  beforeEach(() => {
    db.resetToSeed();
  });

  afterAll(() => {
    db.resetToSeed();
  });

  it("calculates exact MEA passport fee schedule across normal/tatkaal and 36/60 pages", () => {
    expect(calculatePassportFee("FRESH_NORMAL", "36_PAGES").totalAmountInr).toBe(1500);
    expect(calculatePassportFee("FRESH_NORMAL", "60_PAGES").totalAmountInr).toBe(2000);
    expect(calculatePassportFee("FRESH_TATKAAL", "36_PAGES").totalAmountInr).toBe(3500);
    expect(calculatePassportFee("REISSUE_TATKAAL", "60_PAGES")).toEqual({
      baseFeeInr: 2000,
      tatkaalSurchargeInr: 2000,
      totalAmountInr: 4000,
      currency: "INR",
    });
  });

  it("assesses readiness score and Non-ECR eligibility accurately", () => {
    const rahul = db.getApplication("APP-2026-88192")!;
    const rahulReadiness = evaluateApplicationReadiness(rahul);
    expect(rahulReadiness.readinessScore).toBe(100);
    expect(rahulReadiness.ecnrEligible).toBe(true);
    expect(rahulReadiness.feePaid).toBe(true);
    expect(rahulReadiness.appointmentBooked).toBe(true);

    const priya = db.getApplication("APP-2026-44120")!;
    const priyaReadiness = evaluateApplicationReadiness(priya);
    expect(priyaReadiness.readinessScore).toBe(20);
    expect(priyaReadiness.ecnrEligible).toBe(false);
    expect(priyaReadiness.missingItems.length).toBeGreaterThanOrEqual(4);
  });

  it("processes simulated fee payment and prevents duplicate payment", async () => {
    const req = new Request("http://localhost:3000/api/applications/APP-2026-44120/payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method: "UPI_SIMULATED" }),
    });

    const res = await paymentPost(req, { params: { id: "APP-2026-44120" } });
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.data.payment.totalAmountInr).toBe(4000); // Priya is FRESH_TATKAAL + 60_PAGES
    expect(json.data.payment.status).toBe("PAID_SIMULATED");
    expect(db.verifyAuditChain().isChainIntact).toBe(true);

    // Second attempt without idempotency key must reject duplicate payment (409)
    const dupReq = new Request("http://localhost:3000/api/applications/APP-2026-44120/payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method: "CARD_SIMULATED" }),
    });
    const dupRes = await paymentPost(dupReq, { params: { id: "APP-2026-44120" } });
    expect(dupRes.status).toBe(409);
  });

  it("books and reschedules PSK appointments and serves regional slot catalog", async () => {
    const centers = getAvailablePskSlots("RPO Ahmedabad (Gujarat)");
    expect(centers.length).toBeGreaterThanOrEqual(2);

    const bookReq = new Request("http://localhost:3000/api/applications/APP-2026-44120/appointment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pskCenter: centers[0].centerName,
        slotDate: centers[0].availableDates[0],
        slotTime: centers[0].timeSlots[0],
      }),
    });
    const bookRes = await appointmentPost(bookReq, { params: { id: "APP-2026-44120" } });
    const bookJson = await bookRes.json();
    expect(bookRes.status).toBe(201);
    expect(bookJson.data.appointment.status).toBe("SCHEDULED_SIMULATED");

    // Reschedule
    const reschedReq = new Request("http://localhost:3000/api/applications/APP-2026-44120/appointment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pskCenter: centers[0].centerName,
        slotDate: centers[0].availableDates[1],
        slotTime: centers[0].timeSlots[2],
      }),
    });
    const reschedRes = await appointmentPost(reschedReq, { params: { id: "APP-2026-44120" } });
    const reschedJson = await reschedRes.json();
    expect(reschedJson.data.appointment.status).toBe("RESCHEDULED_SIMULATED");
  });

  it("auto-creates and clears PoliceVerificationCase across downstream transitions", async () => {
    const appId = "APP-2026-88192";
    db.transitionStatus(appId, "UNDER_OPERATOR_REVIEW", "OPERATOR", "op_1", "Vikram", "Opening");
    db.transitionStatus(appId, "APPROVED", "OPERATOR", "op_1", "Vikram", "Approved cleanly");
    const pvApp = db.transitionStatus(
      appId,
      "POLICE_VERIFICATION_SIMULATED",
      "OPERATOR",
      "op_1",
      "Vikram",
      "Police triggered"
    );
    expect(pvApp.policeVerification?.status).toBe("INITIATED_SIMULATED");
    expect(pvApp.policeVerification?.verificationMode).toBe("PRE_POLICE_VERIFICATION");

    const printedApp = db.transitionStatus(
      appId,
      "PASSPORT_PRINTED_SIMULATED",
      "OPERATOR",
      "op_1",
      "Vikram",
      "Printed"
    );
    expect(printedApp.policeVerification?.status).toBe("CLEAR_SIMULATED");
    expect(printedApp.appointment?.status).toBe("COMPLETED_SIMULATED");

    const readinessRes = await readinessGet(
      new Request(`http://localhost:3000/api/applications/${appId}/readiness`),
      { params: { id: appId } }
    );
    expect(readinessRes.status).toBe(200);
  });
});
