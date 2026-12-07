import { sha256 } from "@/lib/utils/crypto";

export interface ParsedEaadhhaarData {
  fullName: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  pincode: string;
  careOf?: string;
  uidMasked?: string;
  isSignedValid: boolean;
  checksumSha256: string;
  rawXml: string;
}

function readAttr(tagFragment: string, attrName: string): string {
  const match = tagFragment.match(new RegExp(`${attrName}=["']([^"']*)["']`, "i"));
  return match ? match[1].trim() : "";
}

function normalizeDob(rawDob: string): string {
  // Converts DD-MM-YYYY or DD/MM/YYYY into ISO YYYY-MM-DD
  const ddmmyyyy = rawDob.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (ddmmyyyy) {
    return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
  }
  return rawDob;
}

/**
 * Parses UIDAI e-Aadhaar <KycRes><UidData><Poi .../><Poa .../></UidData></KycRes> XML payload.
 */
export function parseEaadhhaarXml(xml: string): ParsedEaadhhaarData {
  const trimmed = (xml || "").trim();
  if (!trimmed.includes("<UidData")) {
    throw new Error("Invalid UIDAI e-Aadhaar XML: missing <UidData> root block.");
  }

  const poiMatch = trimmed.match(/<Poi\b([^>]*)\/?>/i);
  const poaMatch = trimmed.match(/<Poa\b([^>]*)\/?>/i);
  const uidDataMatch = trimmed.match(/<UidData\b([^>]*)>/i);
  const kycResMatch = trimmed.match(/<KycRes\b([^>]*)>/i);

  const poiAttrs = poiMatch ? poiMatch[1] : "";
  const poaAttrs = poaMatch ? poaMatch[1] : "";
  const uidAttrs = uidDataMatch ? uidDataMatch[1] : "";
  const kycAttrs = kycResMatch ? kycResMatch[1] : "";

  const fullName = readAttr(poiAttrs, "name");
  const dateOfBirth = normalizeDob(readAttr(poiAttrs, "dob"));
  const genderCode = readAttr(poiAttrs, "gender").toUpperCase();
  const gender =
    genderCode === "F" ? "Female" : genderCode === "M" ? "Male" : genderCode || "Other";

  const uidRaw = readAttr(uidAttrs, "uid");
  const uidMasked = uidRaw ? `XXXX-XXXX-${uidRaw.slice(-4)}` : undefined;

  const co = readAttr(poaAttrs, "co");
  const addressParts = [
    readAttr(poaAttrs, "house"),
    readAttr(poaAttrs, "street"),
    readAttr(poaAttrs, "loc"),
    readAttr(poaAttrs, "vtc"),
    readAttr(poaAttrs, "dist"),
    readAttr(poaAttrs, "state"),
    readAttr(poaAttrs, "pc"),
  ].filter(Boolean);

  const address = addressParts.join(", ");
  const pincode = readAttr(poaAttrs, "pc");

  const retFlag = readAttr(kycAttrs, "ret").toUpperCase();
  const hasXmlSignature = /<Signature\b/i.test(trimmed) || retFlag === "Y" || readAttr(kycAttrs, "code") === "00";

  return {
    fullName,
    dateOfBirth,
    gender,
    address,
    pincode,
    careOf: co || undefined,
    uidMasked,
    isSignedValid: Boolean(fullName && dateOfBirth && hasXmlSignature),
    checksumSha256: sha256(trimmed),
    rawXml: trimmed,
  };
}
