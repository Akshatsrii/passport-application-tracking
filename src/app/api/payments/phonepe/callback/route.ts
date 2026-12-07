import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { getPhonePeConfig } from "@/lib/integrations/config";
import { verifyPhonePeCallbackSignature } from "@/lib/payments/phonepe";
import { withApiHandler } from "@/lib/api/handler";

export const POST = withApiHandler(
  { routeName: "POST /api/payments/phonepe/callback", isMutation: true },
  async (request) => {
    const cfg = getPhonePeConfig();
    if (!cfg.isConfigured) {
      return NextResponse.json(
        {
          success: false,
          code: "GATEWAY_NOT_CONFIGURED",
          error: "PHONEPE_MERCHANT_ID and PHONEPE_SALT_KEY must be set to verify callbacks.",
        },
        { status: 400 }
      );
    }

    const body = await request.json();
    const base64Response = body?.response as string | undefined;
    const xVerify = request.headers.get("x-verify");

    if (!base64Response || !verifyPhonePeCallbackSignature(base64Response, xVerify, cfg.saltKey, cfg.saltIndex)) {
      return NextResponse.json(
        { success: false, code: "INVALID_CHECKSUM", error: "Invalid PhonePe X-VERIFY signature." },
        { status: 401 }
      );
    }

    const decoded = JSON.parse(Buffer.from(base64Response, "base64").toString("utf-8")) as {
      code?: string;
      data?: {
        merchantTransactionId?: string;
        transactionId?: string;
        state?: string;
      };
    };

    const merchantTxnId = decoded.data?.merchantTransactionId;
    if (!merchantTxnId) {
      return NextResponse.json({ success: false, error: "Missing merchantTransactionId" }, { status: 400 });
    }

    const app = db.findApplicationByMerchantTransactionId(merchantTxnId);
    if (!app) {
      return NextResponse.json({ success: false, error: "Unknown transaction reference" }, { status: 404 });
    }

    const isSuccess =
      decoded.code === "PAYMENT_SUCCESS" ||
      (decoded.data?.state || "").toUpperCase() === "COMPLETED";

    if (
      isSuccess &&
      app.feePayment?.status !== "PAID_LIVE_PHONEPE" &&
      app.feePayment?.status !== "PAID_SIMULATED"
    ) {
      db.recordFeePayment(app.id, app.feePayment?.method || "PHONEPE_GATEWAY", {
        status: "PAID_LIVE_PHONEPE",
        merchantTransactionId: merchantTxnId,
        providerTransactionId: decoded.data?.transactionId || merchantTxnId,
        gatewayMode: "LIVE_PHONEPE",
      });
    }

    return NextResponse.json({ success: true });
  }
);
