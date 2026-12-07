import QRCode from "qrcode";

export interface UpiIntentParams {
  payeeVpa: string;
  payeeName: string;
  amountInr: number;
  transactionRef: string;
  note: string;
}

/**
 * Generates an NPCI-compliant UPI Deep Link URI for BHIM / PhonePe / GPay / Paytm.
 */
export function buildUpiIntentUri(params: UpiIntentParams): string {
  const query = new URLSearchParams({
    pa: params.payeeVpa,
    pn: params.payeeName,
    am: params.amountInr.toFixed(2),
    cu: "INR",
    tr: params.transactionRef,
    tn: params.note,
  });
  return `upi://pay?${query.toString()}`;
}

/**
 * Renders a scannable ISO/IEC 18004 PNG Data URL for any UPI URI or QR payload.
 */
export async function generateUpiQrDataUrl(qrContent: string): Promise<string> {
  return QRCode.toDataURL(qrContent, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 260,
    color: {
      dark: "#132B47",
      light: "#FFFFFF",
    },
  });
}

/**
 * Renders crisp inline SVG markup for server/client vector QR display.
 */
export async function generateUpiQrSvg(qrContent: string): Promise<string> {
  return QRCode.toString(qrContent, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 2,
    width: 240,
    color: {
      dark: "#132B47",
      light: "#FFFFFF",
    },
  });
}
