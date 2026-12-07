import crypto from "crypto";
import { getAppBaseUrl, getPhonePeConfig } from "@/lib/integrations/config";
import { buildUpiIntentUri, generateUpiQrDataUrl } from "./upi-qr";

/**
 * Computes PhonePe Standard Checkout v1 X-VERIFY header for /pg/v1/pay:
 * SHA256(base64Payload + "/pg/v1/pay" + saltKey) + "###" + saltIndex
 */
export function computePhonePeXVerify(
  base64Payload: string,
  endpointPath: string,
  saltKey: string,
  saltIndex: string
): string {
  const digest = crypto
    .createHash("sha256")
    .update(`${base64Payload}${endpointPath}${saltKey}`)
    .digest("hex");
  return `${digest}###${saltIndex}`;
}

/**
 * Computes X-VERIFY header for PhonePe Transaction Status GET API:
 * SHA256("/pg/v1/status/{merchantId}/{merchantTransactionId}" + saltKey) + "###" + saltIndex
 */
export function computePhonePeStatusXVerify(
  merchantId: string,
  merchantTransactionId: string,
  saltKey: string,
  saltIndex: string
): string {
  const path = `/pg/v1/status/${merchantId}/${merchantTransactionId}`;
  const digest = crypto
    .createHash("sha256")
    .update(`${path}${saltKey}`)
    .digest("hex");
  return `${digest}###${saltIndex}`;
}

/**
 * Timing-safe verification of PhonePe S2S Callback X-VERIFY checksum:
 * SHA256(base64Response + saltKey) + "###" + saltIndex
 */
export function verifyPhonePeCallbackSignature(
  base64Response: string,
  receivedXVerify: string | null,
  saltKey: string,
  saltIndex: string
): boolean {
  if (!receivedXVerify || !saltKey) return false;
  const digest = crypto
    .createHash("sha256")
    .update(`${base64Response}${saltKey}`)
    .digest("hex");
  const expected = `${digest}###${saltIndex}`;
  const a = Buffer.from(expected, "utf-8");
  const b = Buffer.from(receivedXVerify.trim(), "utf-8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export interface InitiatePhonePeInput {
  applicationId: string;
  amountInr: number;
  userId: string;
  mobileNumber: string;
  instrumentType: "PAY_PAGE" | "UPI_QR";
}

export interface InitiatePhonePeResult {
  mode: "LIVE_PHONEPE" | "SANDBOX";
  merchantTransactionId: string;
  amountInr: number;
  upiIntentUri: string;
  qrDataUrl: string;
  redirectUrl?: string;
  gatewayMessage: string;
}

export async function initiatePhonePeTransaction(
  input: InitiatePhonePeInput
): Promise<InitiatePhonePeResult> {
  const cfg = getPhonePeConfig();
  const baseUrl = getAppBaseUrl();
  const cleanPhone = input.mobileNumber.replace(/\D/g, "").slice(-10) || "9999999999";
  const merchantTransactionId = `PP_${input.applicationId.replace(/[^A-Z0-9]/gi, "")}_${Date.now().toString().slice(-8)}`.slice(0, 35);

  const fallbackUpiUri = buildUpiIntentUri({
    payeeVpa: cfg.upiVpa,
    payeeName: cfg.upiPayeeName,
    amountInr: input.amountInr,
    transactionRef: merchantTransactionId,
    note: `Passport Fee ${input.applicationId}`,
  });

  if (cfg.isConfigured) {
    const payPayload = {
      merchantId: cfg.merchantId,
      merchantTransactionId,
      merchantUserId: input.userId.slice(0, 35),
      amount: Math.round(input.amountInr * 100),
      redirectUrl: `${baseUrl}/?phonepeTxn=${encodeURIComponent(merchantTransactionId)}&appId=${encodeURIComponent(input.applicationId)}`,
      redirectMode: "REDIRECT",
      callbackUrl: `${baseUrl}/api/payments/phonepe/callback`,
      mobileNumber: cleanPhone,
      paymentInstrument:
        input.instrumentType === "UPI_QR"
          ? { type: "UPI_QR" }
          : { type: "PAY_PAGE" },
    };

    const base64Payload = Buffer.from(JSON.stringify(payPayload), "utf-8").toString("base64");
    const xVerify = computePhonePeXVerify(base64Payload, "/pg/v1/pay", cfg.saltKey, cfg.saltIndex);

    const response = await fetch(`${cfg.apiBaseUrl}/pg/v1/pay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-VERIFY": xVerify,
      },
      body: JSON.stringify({ request: base64Payload }),
    });

    const json = await response.json();
    if (!response.ok || !json.success) {
      throw new Error(json.message || `PhonePe API error (${response.status})`);
    }

    const instr = json.data?.instrumentResponse || {};
    const redirectUrl = instr.redirectInfo?.url as string | undefined;
    const rawQrData = (instr.qrData as string | undefined) || fallbackUpiUri;
    const qrDataUrl = await generateUpiQrDataUrl(rawQrData);

    return {
      mode: "LIVE_PHONEPE",
      merchantTransactionId,
      amountInr: input.amountInr,
      upiIntentUri: rawQrData,
      qrDataUrl,
      redirectUrl,
      gatewayMessage: json.message || "PhonePe payment initiated",
    };
  }

  const qrDataUrl = await generateUpiQrDataUrl(fallbackUpiUri);
  return {
    mode: "SANDBOX",
    merchantTransactionId,
    amountInr: input.amountInr,
    upiIntentUri: fallbackUpiUri,
    qrDataUrl,
    gatewayMessage:
      "UPI QR ready in Sandbox Mode. Add PHONEPE_MERCHANT_ID and PHONEPE_SALT_KEY in .env.local for live PhonePe checkout.",
  };
}

export async function checkPhonePeTransactionStatus(merchantTransactionId: string): Promise<{
  mode: "LIVE_PHONEPE" | "SANDBOX";
  paid: boolean;
  state: "COMPLETED" | "PENDING" | "FAILED";
  providerTransactionId?: string;
  rawCode?: string;
  message: string;
}> {
  const cfg = getPhonePeConfig();
  if (!cfg.isConfigured) {
    return {
      mode: "SANDBOX",
      paid: false,
      state: "PENDING",
      message: "PhonePe live keys not configured; running in sandbox mode.",
    };
  }

  const xVerify = computePhonePeStatusXVerify(
    cfg.merchantId,
    merchantTransactionId,
    cfg.saltKey,
    cfg.saltIndex
  );

  const response = await fetch(
    `${cfg.apiBaseUrl}/pg/v1/status/${cfg.merchantId}/${merchantTransactionId}`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-VERIFY": xVerify,
        "X-MERCHANT-ID": cfg.merchantId,
      },
    }
  );

  const json = await response.json();
  const code = json.code as string | undefined;
  const stateRaw = (json.data?.state || "").toUpperCase();

  if (code === "PAYMENT_SUCCESS" || stateRaw === "COMPLETED") {
    return {
      mode: "LIVE_PHONEPE",
      paid: true,
      state: "COMPLETED",
      providerTransactionId: json.data?.transactionId || merchantTransactionId,
      rawCode: code,
      message: json.message || "Payment verified via PhonePe Status API",
    };
  }

  if (code === "PAYMENT_ERROR" || stateRaw === "FAILED") {
    return {
      mode: "LIVE_PHONEPE",
      paid: false,
      state: "FAILED",
      rawCode: code,
      message: json.message || "PhonePe reported payment failure",
    };
  }

  return {
    mode: "LIVE_PHONEPE",
    paid: false,
    state: "PENDING",
    rawCode: code,
    message: json.message || "Awaiting completion in PhonePe",
  };
}
