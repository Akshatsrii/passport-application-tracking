import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { checkPhonePeTransactionStatus } from "@/lib/payments/phonepe";
import { withApiHandler } from "@/lib/api/handler";
import { ValidationError } from "@/lib/api/errors";

export const GET = withApiHandler(
  { routeName: "GET /api/payments/phonepe/status" },
  async (request) => {
    const { searchParams } = new URL(request.url);
    const merchantTransactionId = searchParams.get("merchantTransactionId");
    const applicationId = searchParams.get("applicationId");

    if (!merchantTransactionId) {
      throw new ValidationError("merchantTransactionId is required");
    }

    const app =
      (applicationId ? db.getApplication(applicationId) : null) ||
      db.findApplicationByMerchantTransactionId(merchantTransactionId);

    if (
      app &&
      (app.feePayment?.status === "PAID_LIVE_PHONEPE" ||
        app.feePayment?.status === "PAID_SIMULATED")
    ) {
      return NextResponse.json({
        success: true,
        data: {
          mode: app.feePayment.gatewayMode || "SANDBOX",
          paid: true,
          state: "COMPLETED",
          providerTransactionId: app.feePayment.transactionRef,
          application: app,
        },
      });
    }

    const status = await checkPhonePeTransactionStatus(merchantTransactionId);

    if (status.paid && app) {
      const { application } = db.recordFeePayment(
        app.id,
        app.feePayment?.method || "PHONEPE_GATEWAY",
        {
          status: "PAID_LIVE_PHONEPE",
          merchantTransactionId,
          providerTransactionId: status.providerTransactionId || merchantTransactionId,
          gatewayMode: "LIVE_PHONEPE",
        }
      );
      return NextResponse.json({
        success: true,
        data: { ...status, application },
      });
    }

    return NextResponse.json({
      success: true,
      data: status,
    });
  }
);
