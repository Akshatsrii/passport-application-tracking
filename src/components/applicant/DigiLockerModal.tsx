"use client";

import React, { useState, useEffect } from "react";
import { X, AlertCircle, FileText, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { DocumentType } from "@/types";

interface DigiLockerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGrantConsent: (
    personaKey: string,
    scopes: DocumentType[],
    validityMinutes: number,
    simulateError: "NONE" | "CONSENT_DENIED" | "GATEWAY_TIMEOUT"
  ) => Promise<void>;
  applicantName: string;
  maskedAadhaar: string;
}

export const DigiLockerModal: React.FC<DigiLockerModalProps> = ({
  isOpen,
  onClose,
  onGrantConsent,
  applicantName,
  maskedAadhaar,
}) => {
  const [step, setStep] = useState<"scopes" | "confirm" | "loading">("scopes");
  const [selectedPersona, setSelectedPersona] = useState<string>("current-applicant");
  const [scopes, setScopes] = useState<DocumentType[]>([
    "AADHAAR",
    "CLASS_X_CERTIFICATE",
    "PAN_CARD",
    "ELECTRICITY_BILL",
  ]);
  const [validityMinutes, setValidityMinutes] = useState<number>(1440);
  const [simulateError, setSimulateError] = useState<
    "NONE" | "CONSENT_DENIED" | "GATEWAY_TIMEOUT"
  >("NONE");
  const [showChaosControls, setShowChaosControls] = useState(false);
  const [hasAgreed, setHasAgreed] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStep("scopes");
      setError(null);
      if (applicantName.toLowerCase().includes("priya")) {
        setSelectedPersona("priya-patel");
      } else if (applicantName.toLowerCase().includes("rahul")) {
        setSelectedPersona("rahul-sharma");
      } else {
        setSelectedPersona("current-applicant");
      }
    }
  }, [isOpen, applicantName]);

  if (!isOpen) return null;

  const toggleScope = (scope: DocumentType) => {
    if (scope === "AADHAAR") return;
    if (scopes.includes(scope)) {
      setScopes(scopes.filter((s) => s !== scope));
    } else {
      setScopes([...scopes, scope]);
    }
  };

  const handleAuthorize = async () => {
    if (!hasAgreed) {
      setError("Please accept the statutory consent terms to proceed.");
      return;
    }
    setError(null);
    setStep("loading");
    try {
      await onGrantConsent(selectedPersona, scopes, validityMinutes, simulateError);
      setStep("scopes");
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to authorize DigiLocker");
      setStep("scopes");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full overflow-hidden border border-neutral-200 flex flex-col max-h-[90vh]">
        {/* Authentic DigiLocker OAuth Header */}
        <div className="bg-[#0B47A8] text-white px-5 py-3.5 flex items-center justify-between border-b border-blue-900/20">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-md bg-white text-[#0B47A8] flex items-center justify-center font-bold text-xs tracking-tighter">
              DL
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[13px] tracking-tight">DigiLocker Consent Gateway</span>
                <span className="bg-white/15 text-white text-[10px] px-1.5 py-0.5 rounded font-mono font-medium">
                  SANDBOX
                </span>
              </div>
              <p className="text-[11px] text-blue-100/90">
                National e-Governance Division (MeitY) • OAuth 2.0
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-md transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {step === "scopes" && (
            <>
              <div className="border border-neutral-200 rounded-lg p-3.5 bg-neutral-50 text-xs space-y-1.5">
                <div className="text-neutral-700 leading-relaxed">
                  <strong className="text-neutral-900">PassportAssist</strong> requests read-only access to digitally signed records for{" "}
                  <strong className="text-neutral-900">{applicantName}</strong>.
                </div>
                <div className="text-[11px] text-neutral-500 pt-1 flex items-center justify-between border-t border-neutral-200/70">
                  <span>
                    Aadhaar: <span className="font-mono font-medium text-neutral-800 tabular-nums">{maskedAadhaar}</span>
                  </span>
                  <select
                    value={validityMinutes}
                    onChange={(e) => setValidityMinutes(Number(e.target.value))}
                    className="text-[11px] bg-white border border-neutral-200 rounded-md px-2 py-1 text-neutral-700 focus:outline-none focus:border-[#0B47A8]"
                    title="Consent expiry window"
                  >
                    <option value={1440}>Valid for 24 Hours</option>
                    <option value={10080}>Valid for 7 Days</option>
                    <option value={43200}>Valid for 30 Days</option>
                  </select>
                </div>
              </div>

              {/* Dynamic Citizen Locker Selector */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-500 mb-2">
                  Sandbox Citizen Locker Profile
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPersona("current-applicant")}
                    className={`p-2.5 rounded-md border text-left text-xs transition-colors ${
                      selectedPersona === "current-applicant"
                        ? "border-[#0B47A8] bg-blue-50/40 text-blue-950 ring-1 ring-[#0B47A8]"
                        : "border-neutral-200 hover:bg-neutral-50 text-neutral-700"
                    }`}
                  >
                    <div className="font-semibold truncate">{applicantName} (Exact)</div>
                    <div className="text-[11px] text-neutral-500">Matches your profile</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedPersona("current-applicant-variation")}
                    className={`p-2.5 rounded-md border text-left text-xs transition-colors ${
                      selectedPersona === "current-applicant-variation"
                        ? "border-[#0B47A8] bg-blue-50/40 text-blue-950 ring-1 ring-[#0B47A8]"
                        : "border-neutral-200 hover:bg-neutral-50 text-neutral-700"
                    }`}
                  >
                    <div className="font-semibold truncate">{applicantName.split(" ")[0]} (Name Var.)</div>
                    <div className="text-[11px] text-neutral-500">Tests mismatch check</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedPersona("rahul-sharma")}
                    className={`p-2 rounded-md border text-left text-[11px] transition-colors ${
                      selectedPersona === "rahul-sharma"
                        ? "border-[#0B47A8] bg-blue-50/40 text-blue-950 ring-1 ring-[#0B47A8]"
                        : "border-neutral-200 hover:bg-neutral-50 text-neutral-600"
                    }`}
                  >
                    <span className="font-semibold">Preset: Rahul Sharma</span> (Clean)
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedPersona("priya-patel")}
                    className={`p-2 rounded-md border text-left text-[11px] transition-colors ${
                      selectedPersona === "priya-patel"
                        ? "border-[#0B47A8] bg-blue-50/40 text-blue-950 ring-1 ring-[#0B47A8]"
                        : "border-neutral-200 hover:bg-neutral-50 text-neutral-600"
                    }`}
                  >
                    <span className="font-semibold">Preset: Priya Patel</span> (Mismatch)
                  </button>
                </div>
              </div>

              {/* Scopes */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Authorized Document Scopes
                </label>
                <div className="border border-neutral-200 rounded-lg divide-y divide-neutral-200 overflow-hidden bg-white">
                  {[
                    {
                      type: "AADHAAR" as DocumentType,
                      title: "e-Aadhaar Verification Record",
                      issuer: "UIDAI • Identity & Address",
                      mandatory: true,
                    },
                    {
                      type: "CLASS_X_CERTIFICATE" as DocumentType,
                      title: "Class X Passing Certificate",
                      issuer: "CBSE / State Board • Date of Birth",
                      mandatory: false,
                    },
                    {
                      type: "PAN_CARD" as DocumentType,
                      title: "PAN Verification Record",
                      issuer: "Income Tax Dept • Identity",
                      mandatory: false,
                    },
                    {
                      type: "ELECTRICITY_BILL" as DocumentType,
                      title: "Electricity Utility Bill",
                      issuer: "Power Discom • Address Proof",
                      mandatory: false,
                    },
                  ].map((doc) => {
                    const checked = scopes.includes(doc.type);
                    return (
                      <div
                        key={doc.type}
                        onClick={() => toggleScope(doc.type)}
                        className={`flex items-center justify-between px-3 py-2.5 text-xs transition-colors ${
                          doc.mandatory
                            ? "bg-neutral-50/70 cursor-default"
                            : checked
                            ? "bg-white hover:bg-neutral-50/60 cursor-pointer"
                            : "bg-neutral-50/40 opacity-60 cursor-pointer"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <FileText className="w-4 h-4 text-neutral-400 shrink-0" />
                          <div>
                            <div className="font-medium text-neutral-900">{doc.title}</div>
                            <div className="text-[11px] text-neutral-500">{doc.issuer}</div>
                          </div>
                        </div>
                        {doc.mandatory ? (
                          <span className="text-[10px] font-medium text-neutral-500 bg-neutral-200/70 px-1.5 py-0.5 rounded">
                            Required
                          </span>
                        ) : (
                          <input
                            type="checkbox"
                            checked={checked}
                            readOnly
                            className="rounded border-neutral-300 text-[#0B47A8] w-4 h-4"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sandbox Failure Mode Simulator */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowChaosControls(!showChaosControls)}
                  className="text-[11px] text-neutral-500 hover:text-neutral-800 inline-flex items-center gap-1.5"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  {showChaosControls ? "Hide Adapter Error Simulation" : "Simulate Adapter Error / Timeout"}
                </button>
                {showChaosControls && (
                  <div className="mt-2 p-3 rounded-md bg-neutral-50 border border-neutral-200 text-[11px] space-y-2">
                    <div className="font-medium text-neutral-700">Adapter Fault Injection (for testing):</div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: "NONE", label: "Normal Success" },
                        { id: "CONSENT_DENIED", label: "Citizen Denied (403)" },
                        { id: "GATEWAY_TIMEOUT", label: "Gateway Timeout (503)" },
                      ].map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setSimulateError(mode.id as any)}
                          className={`px-2.5 py-1 rounded border text-[11px] font-medium transition-colors ${
                            simulateError === mode.id
                              ? "bg-[#132B47] text-white border-[#132B47]"
                              : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <label className="flex items-start gap-2 pt-1 text-xs text-neutral-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasAgreed}
                  onChange={(e) => setHasAgreed(e.target.checked)}
                  className="mt-0.5 rounded border-neutral-300 text-[#0B47A8]"
                />
                <span className="leading-relaxed text-[11px]">
                  I voluntarily consent to sharing my digitally signed DigiLocker records for passport KYC verification. No passwords or OTP secrets are collected.
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-100 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setStep("confirm")}
                  disabled={!hasAgreed}
                  className="px-4 py-2 text-xs font-medium bg-[#0B47A8] hover:bg-[#093B8D] text-white rounded-md transition-colors disabled:opacity-50"
                >
                  Review Consent &amp; Continue
                </button>
              </div>
            </>
          )}

          {step === "confirm" && (
            <div className="space-y-4 py-1">
              <div className="text-center space-y-1.5">
                <div className="w-10 h-10 bg-blue-50 border border-blue-200 text-[#0B47A8] rounded-lg flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h4 className="font-semibold text-neutral-900 text-sm">
                  Confirm Sandbox OAuth 2.0 Authorization
                </h4>
                <p className="text-xs text-neutral-500 max-w-sm mx-auto leading-relaxed">
                  Authorizing will generate an HMAC-signed consent artifact for{" "}
                  <strong className="text-neutral-800">{scopes.length} document scope(s)</strong> and run automated cross-verification.
                </p>
              </div>

              <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-3.5 text-[11px] space-y-1.5 text-neutral-600">
                <div className="flex justify-between gap-4">
                  <span className="text-neutral-500">Applicant</span>
                  <span className="font-medium text-neutral-900 font-mono">{applicantName} ({maskedAadhaar})</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-neutral-500">Locker Source</span>
                  <span className="font-medium text-neutral-900">{selectedPersona} (Sandbox Mock)</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-neutral-500">Scopes</span>
                  <span className="font-mono text-neutral-800 text-right">{scopes.join(", ")}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setStep("scopes")}
                  className="px-3.5 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-100 rounded-md"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleAuthorize}
                  className="px-4 py-2 text-xs font-medium bg-[#0B47A8] hover:bg-[#093B8D] text-white rounded-md transition-colors"
                >
                  Grant Consent &amp; Verify Documents
                </button>
              </div>
            </div>
          )}

          {step === "loading" && (
            <div className="py-10 text-center space-y-3">
              <div className="w-7 h-7 border-2 border-[#0B47A8] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-neutral-600 font-medium">
                Pulling DigiLocker records, validating SHA256withRSA signatures, and running pre-verification...
              </p>
            </div>
          )}
        </div>

        <div className="bg-neutral-50 px-5 py-2.5 border-t border-neutral-200 flex items-center justify-between text-[11px] text-neutral-500">
          <span>IT Act 2000 Compliant Mock</span>
          <span>No Passwords / OTP Secrets Stored</span>
        </div>
      </div>
    </div>
  );
};
