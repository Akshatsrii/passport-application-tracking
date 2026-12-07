import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { PhonePeInitiateSchema } from "@/lib/validations";
import { calculatePassportFee } from "@/lib/domain/fee-calculator";
import { initiatePhonePeTransaction } from "@/lib/payments/phonepe";
import { withApiHandler } from "@/lib/api/handler";
import { NotFoundError, IllegalTransitionError } from "@/lib/api/errors";

export const POST = withApiHandler(
  { routeName: "POST /api/payments/phonepe/initiate", isMutation: true },
  async (request) => {
    const body = await request.json();
    const validated = PhonePeInitiateSchema.parse(body);

    const app = db.getApplication(validated.applicationId);
    if (!app) {
      throw new NotFoundError(`Application ${validated.applicationId} not found.`);
    }

    if (
      app.feePayment?.status === "PAID_SIMULATED" ||
      app.feePayment?.status === "PAID_LIVE_PHONEPE"
    ) {
      throw new IllegalTransitionError(
        `Application ${app.id} fee is already paid (${app.feePayment.transactionRef}).`
      );
    }

    const breakdown = calculatePassportFee(app.serviceType, app.bookletType);
    const result = await initiatePhonePeTransaction({
      applicationId: app.id,
      amountInr: breakdown.totalAmountInr,
      userId: app.applicantId,
      mobileNumber: app.profile.phone,
      instrumentType: validated.instrumentType,
    });

    db.savePendingPhonePePayment(app.id, {
      method:
        validated.instrumentType === "UPI_QR" ? "UPI_QR_DIRECT" : "PHONEPE_GATEWAY",
      merchantTransactionId: result.merchantTransactionId,
      upiIntentUri: result.upiIntentUri,
      gatewayMode: result.mode,
    });

    return NextResponse.json({
      success: true,
      data: result,
    });
  }
);
