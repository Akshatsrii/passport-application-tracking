import {
  PassportApplication,
  PassportServiceType,
  ReadinessAssessment,
} from "@/types";

export interface FeeBreakdown {
  baseFeeInr: number;
  tatkaalSurchargeInr: number;
  totalAmountInr: number;
  currency: "INR";
}

export interface PskCenterSlotOption {
  centerName: string;
  rpoRegion: string;
  availableDates: string[];
  timeSlots: string[];
}

/**
 * Computes passport application fee schedule per MEA India fee rules:
 * - Standard 36-page booklet: ₹1,500
 * - Jumbo 60-page booklet: ₹2,000
 * - Tatkaal urgency surcharge (Fresh/Reissue): +₹2,000
 */
export function calculatePassportFee(
  serviceType: PassportServiceType,
  bookletType: "36_PAGES" | "60_PAGES"
): FeeBreakdown {
  const baseFeeInr = bookletType === "60_PAGES" ? 2000 : 1500;
  const isTatkaal =
    serviceType === "FRESH_TATKAAL" || serviceType === "REISSUE_TATKAAL";
  const tatkaalSurchargeInr = isTatkaal ? 2000 : 0;

  return {
    baseFeeInr,
    tatkaalSurchargeInr,
    totalAmountInr: baseFeeInr + tatkaalSurchargeInr,
    currency: "INR",
  };
}

/**
 * Evaluates applicant readiness, Non-ECR (ECNR) eligibility, and next step.
 */
export function evaluateApplicationReadiness(
  app: PassportApplication
): ReadinessAssessment {
  const hasAadhaar = app.documents.some(
    (d) =>
      d.documentType === "AADHAAR" && d.verificationStatus !== "REJECTED"
  );
  const hasClassX = app.documents.some(
    (d) =>
      d.documentType === "CLASS_X_CERTIFICATE" &&
      d.verificationStatus !== "REJECTED"
  );
  const hasActiveConsent = app.consent?.status === "ACTIVE";
  const feePaid =
    app.feePayment?.status === "PAID_SIMULATED" ||
    app.feePayment?.status === "PAID_LIVE_PHONEPE";
  const appointmentBooked =
    !!app.appointment && app.appointment.status !== "CANCELLED";
  const geoVerified = Boolean(app.geoVerification?.verified);

  const missingItems: string[] = [];
  if (!hasActiveConsent && app.documents.length === 0) {
    missingItems.push("DigiLocker OAuth Consent");
  }
  if (!hasAadhaar) {
    missingItems.push("Aadhaar Verification Record (Identity & Address)");
  }
  if (!hasClassX) {
    missingItems.push("Class X Certificate (Date of Birth & Non-ECR)");
  }
  if (!feePaid) {
    missingItems.push("Application Fee Payment");
  }
  if (!appointmentBooked) {
    missingItems.push("PSK Biometric Slot Booking");
  }

  let score = 20; // Base demographic profile complete
  if (hasActiveConsent || app.documents.length > 0) score += 15;
  if (hasAadhaar) score += 25;
  if (hasClassX) score += 15;
  if (feePaid) score += 15;
  if (appointmentBooked) score += 10;

  let recommendedAction = "Ready for downstream processing";
  if (app.status === "DRAFT") {
    recommendedAction = "Confirm demographic profile to unlock document checklist";
  } else if (!hasAadhaar) {
    recommendedAction = "Connect DigiLocker to verify Aadhaar & Class X certificates";
  } else if (!feePaid) {
    recommendedAction = "Complete simulated application fee payment";
  } else if (!appointmentBooked) {
    recommendedAction = "Reserve a PSK biometric appointment slot";
  } else if (app.status === "DOCUMENTS_FETCHED" && !geoVerified) {
    recommendedAction = "Verify your home location & local police station on Map before submitting";
  } else if (app.status === "DOCUMENTS_FETCHED") {
    recommendedAction = "Submit application bundle for operator audit";
  } else if (app.status === "ADDITIONAL_INFO_REQUESTED") {
    recommendedAction = "Attach clarification proof and resubmit application";
  } else if (app.status === "SUBMITTED" || app.status === "UNDER_OPERATOR_REVIEW") {
    recommendedAction = "Awaiting operator verification decision";
  }

  return {
    readinessScore: Math.min(100, score),
    ecnrEligible: hasClassX,
    ecnrBasis: hasClassX
      ? "Qualified via verified Class X Matriculation Certificate"
      : "Pending Class X Matriculation / Higher Qualification proof",
    mandatoryDocsComplete: hasAadhaar && hasClassX,
    geoVerified,
    feePaid,
    appointmentBooked,
    missingItems,
    recommendedAction,
  };
}

/**
 * Generates simulated PSK center & upcoming slot options based on RPO region.
 */
export function getAvailablePskSlots(rpoLocation: string): PskCenterSlotOption[] {
  const today = new Date();
  const dates: string[] = [];
  for (let offset = 1; offset <= 5; offset++) {
    const d = new Date(today.getTime() + offset * 86400_000);
    dates.push(d.toISOString().split("T")[0]);
  }

  const timeSlots = [
    "09:30 AM - 10:00 AM",
    "10:30 AM - 11:00 AM",
    "12:00 PM - 12:30 PM",
    "02:30 PM - 03:00 PM",
    "04:00 PM - 04:30 PM",
  ];

  const centersByKeyword: Record<string, string[]> = {
    Delhi: [
      "PSK Herald House, ITO, New Delhi",
      "PSK Bhikaji Cama Place, New Delhi",
      "PSK Shalimar Bagh, Delhi",
    ],
    Ahmedabad: [
      "PSK Mithakhali, Navrangpura, Ahmedabad",
      "PSK Vijay Cross Road, Ahmedabad",
    ],
    Mumbai: [
      "PSK Andheri East, Mumbai",
      "PSK Lower Parel, Mumbai",
      "PSK Malad West, Mumbai",
    ],
    Bengaluru: [
      "PSK Lalbagh Road, Bengaluru",
      "PSK Marathahalli (Outer Ring Road), Bengaluru",
    ],
    Hyderabad: [
      "PSK Begumpet, Hyderabad",
      "PSK Tolichowki, Hyderabad",
    ],
  };

  const matchedKey = Object.keys(centersByKeyword).find((k) =>
    rpoLocation.toLowerCase().includes(k.toLowerCase())
  );

  const centers = matchedKey
    ? centersByKeyword[matchedKey]
    : [
        `PSK Central (${rpoLocation})`,
        `POPSK Regional Extension (${rpoLocation})`,
      ];

  return centers.map((centerName) => ({
    centerName,
    rpoRegion: rpoLocation,
    availableDates: dates,
    timeSlots,
  }));
}
