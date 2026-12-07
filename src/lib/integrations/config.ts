export interface IntegrationStatus {
  phonepe: {
    configured: boolean;
    environment: "SANDBOX" | "PRODUCTION";
    merchantIdMasked: string | null;
    upiVpa: string;
    upiPayeeName: string;
  };
  digilocker: {
    configured: boolean;
    baseUrl: string;
    redirectUri: string;
    mode: "LIVE_MERIPEHCHAAN" | "SANDBOX_ADAPTER";
  };
  appBaseUrl: string;
}

export function getPhonePeConfig() {
  const merchantId = (process.env.PHONEPE_MERCHANT_ID || "").trim();
  const saltKey = (process.env.PHONEPE_SALT_KEY || "").trim();
  const saltIndex = (process.env.PHONEPE_SALT_INDEX || "1").trim();
  const envRaw = (process.env.PHONEPE_ENV || "SANDBOX").toUpperCase();
  const environment: "SANDBOX" | "PRODUCTION" =
    envRaw === "PRODUCTION" ? "PRODUCTION" : "SANDBOX";

  const apiBaseUrl =
    environment === "PRODUCTION"
      ? "https://api.phonepe.com/apis/hermes"
      : "https://api-preprod.phonepe.com/apis/pg-sandbox";

  return {
    merchantId,
    saltKey,
    saltIndex,
    environment,
    apiBaseUrl,
    isConfigured: Boolean(merchantId && saltKey),
    upiVpa: (process.env.MERCHANT_UPI_VPA || "passportassist@ybl").trim(),
    upiPayeeName: (process.env.MERCHANT_UPI_NAME || "PassportAssist Seva").trim(),
  };
}

export function getDigiLockerConfig() {
  const clientId = (process.env.DIGILOCKER_CLIENT_ID || "").trim();
  const clientSecret = (process.env.DIGILOCKER_CLIENT_SECRET || "").trim();
  const appUrl = getAppBaseUrl();
  const redirectUri = (
    process.env.DIGILOCKER_REDIRECT_URI || `${appUrl}/api/digilocker/callback`
  ).trim();
  const baseUrl = (
    process.env.DIGILOCKER_BASE_URL || "https://digilocker.meripehchaan.gov.in"
  ).replace(/\/+$/, "");

  return {
    clientId,
    clientSecret,
    redirectUri,
    baseUrl,
    isConfigured: Boolean(clientId && clientSecret),
  };
}

export function getAppBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_BASE_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
}

export function getIntegrationStatus(): IntegrationStatus {
  const phonepe = getPhonePeConfig();
  const digi = getDigiLockerConfig();

  const merchantIdMasked = phonepe.merchantId
    ? `${phonepe.merchantId.slice(0, 4)}****${phonepe.merchantId.slice(-3)}`
    : null;

  return {
    phonepe: {
      configured: phonepe.isConfigured,
      environment: phonepe.environment,
      merchantIdMasked,
      upiVpa: phonepe.upiVpa,
      upiPayeeName: phonepe.upiPayeeName,
    },
    digilocker: {
      configured: digi.isConfigured,
      baseUrl: digi.baseUrl,
      redirectUri: digi.redirectUri,
      mode: digi.isConfigured ? "LIVE_MERIPEHCHAAN" : "SANDBOX_ADAPTER",
    },
    appBaseUrl: getAppBaseUrl(),
  };
}
