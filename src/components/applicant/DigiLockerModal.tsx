"use client";

import React, { useState } from "react";
import { X, AlertCircle, FileText, Lock, SlidersHorizontal } from "lucide-react";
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
  const [step, setStep] = useState<"scopes" | "otp" | "loading">("scopes");
  const [selectedPersona, setSelectedPersona] = useState<string>("rahul-sharma");
  const [scopes, setScopes] = useState<DocumentType[]>([
    "AADHAAR",
    "CLASS_X_CERTIFICATE",
    "PAN_CARD",
    "ELECTRICITY_BILL",
  ]);
  const [validityMinutes, setValidityMinutes] = useState<number>(1440);
  const [simulateError, setSimulateError] = useState<"NONE" | "CONSENT_DENIED" | "GATEWAY_TIMEOUT">("NONE");
  const [showChaosControls, setShowChaosControls] = useState(false);
  const [hasAgreed, setHasAgreed] = useState<boolean>(true);
  const [otp, setOtp] = useState<string>("123456");
  const [error, setError] = useState<string | null>(null);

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 flex flex-col max-h-[90vh]">
        {/* Authentic DigiLocker Header */}
        <div className="bg-[#0b47a8] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-md bg-white text-[#0b47a8] flex items-center justify-center font-bold text-xs tracking-tighter shadow-xs">
              DL
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm">DigiLocker Consent Gateway</span>
                <span className="bg-white/15 text-white text-[10px] px-1.5 py-0.2 rounded font-medium">
                  SANDBOX
                </span>
              </div>
              <p className="text-[11px] text-blue-100">
                National e-Governance Division (MeitY) • OAuth 2.0
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-md transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {step === "scopes" && (
            <>
              <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/70 text-xs space-y-1">
                <div className="text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">PassportAssist</strong> requests read-only access to digitally signed records for{" "}
                  <strong className="text-slate-900">{applicantName}</strong>.
                </div>
                <div className="text-[11px] text-slate-500 pt-1 flex items-center justify-between">
                  <span>
                    Aadhaar: <span className="font-mono font-semibold text-slate-700">{maskedAadhaar}</span>
                  </span>
                  <select
                    value={validityMinutes}
                    onChange={(e) => setValidityMinutes(Number(e.target.value))}
                    className="text-[11px] bg-white border border-slate-200 rounded px-2 py-0.5 text-slate-700"
                    title="Consent expiry window"
                  >
                    <option value={1440}>Valid for 24 Hours</option>
                    <option value={10080}>Valid for 7 Days</option>
                    <option value={43200}>Valid for 30 Days</option>
                  </select>
                </div>
              </div>

              {/* Sandbox Citizen Persona */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mock Locker Profile:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPersona("rahul-sharma")}
                    className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                      selectedPersona === "rahul-sharma"
                        ? "border-[#0b47a8] bg-blue-50/40 text-blue-950 ring-1 ring-[#0b47a8]"
                        : "border-slate-200 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <div className="font-semibold">Rahul Sharma</div>
                    <div className="text-[11px] text-slate-500">Clean demographic match</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedPersona("priya-patel")}
                    className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                      selectedPersona === "priya-patel"
                        ? "border-[#0b47a8] bg-blue-50/40 text-blue-950 ring-1 ring-[#0b47a8]"
                        : "border-slate-200 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <div className="font-semibold">Priya Patel</div>
                    <div className="text-[11px] text-slate-500">Name variation test case</div>
                  </button>
                </div>
              </div>

              {/* Scopes */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Authorized Document Scopes:
                </label>
                <div className="space-y-1.5">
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
                        className={`flex items-center justify-between p-2.5 rounded-lg border text-xs transition-colors ${
                          doc.mandatory
                            ? "border-slate-200 bg-slate-50 cursor-default"
                            : checked
                            ? "border-slate-300 bg-white cursor-pointer"
                            : "border-slate-200 bg-slate-50/50 opacity-60 cursor-pointer"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <FileText className="w-4 h-4 text-slate-500" />
                          <div>
                            <div className="font-medium text-slate-800">{doc.title}</div>
                            <div className="text-[11px] text-slate-500">{doc.issuer}</div>
                          </div>
                        </div>
                        {doc.mandatory ? (
                          <span className="text-[10px] font-medium text-slate-500 bg-slate-200/70 px-1.5 py-0.5 rounded">
                            Required
                          </span>
                        ) : (
                          <input
                            type="checkbox"
                            checked={checked}
                            readOnly
                            className="rounded text-[#0b47a8] w-4 h-4"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sandbox Failure Mode Simulator Toggle */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowChaosControls(!showChaosControls)}
                  className="text-[11px] text-slate-500 hover:text-slate-700 inline-flex items-center gap-1"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  {showChaosControls ? "Hide Adapter Error Simulation" : "Simulate Adapter Error / Timeout"}
                </button>
                {showChaosControls && (
                  <div className="mt-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] space-y-1.5">
                    <div className="font-medium text-slate-700">Adapter Fault Injection (for testing):</div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: "NONE", label: "Normal Success" },
                        { id: "CONSENT_DENIED", label: "Citizen Denied (403)" },
                        { id: "GATEWAY_TIMEOUT", label: "Gateway Timeout (503)" },
                      ].map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setSimulateError(mode.id as any)}
                          className={`px-2 py-1 rounded border text-[11px] font-medium ${
                            simulateError === mode.id
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-white text-slate-600 border-slate-200"
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <label className="flex items-start gap-2 pt-1 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasAgreed}
                  onChange={(e) => setHasAgreed(e.target.checked)}
                  className="mt-0.5 rounded text-[#0b47a8]"
                />
                <span className="leading-relaxed text-[11px]">
                  I voluntarily consent to sharing my digitally signed DigiLocker records for passport KYC verification. I may revoke access anytime.
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setStep("otp")}
                  disabled={!hasAgreed}
                  className="px-4 py-2 text-xs font-semibold bg-[#0b47a8] hover:bg-blue-800 text-white rounded-lg transition-colors disabled:opacity-50"
                >
                  Authenticate &amp; Continue
                </button>
              </div>
            </>
          )}

          {step === "otp" && (
            <div className="space-y-4 py-2">
              <div className="text-center space-y-1">
                <div className="w-10 h-10 bg-blue-50 text-[#0b47a8] rounded-full flex items-center justify-center mx-auto mb-2">
                  <Lock className="w-5 h-5" />
                </div>
                <h4 className="font-semibold text-slate-900 text-sm">Simulated Consent Confirmation</h4>
                <p className="text-xs text-slate-500">
                  Demo verification code for Aadhaar {maskedAadhaar} (no real OTP sent)
                </p>
              </div>

              <div className="max-w-xs mx-auto">
                <input
                  type="text"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="w-full text-center tracking-[0.5em] font-mono text-xl font-bold py-2 px-3 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep("scopes")}
                  className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleAuthorize}
                  className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors"
                >
                  Authorize &amp; Fetch Records
                </button>
              </div>
            </div>
          )}

          {step === "loading" && (
            <div className="py-10 text-center space-y-3">
              <div className="w-8 h-8 border-2 border-[#0b47a8] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-slate-600 font-medium">
                Exchanging OAuth token and verifying digital signatures...
              </p>
            </div>
          )}
        </div>

        <div className="bg-slate-50 px-6 py-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
          <span>IT Act 2000 Compliant Mock</span>
          <span>Zero Credentials Stored</span>
        </div>
      </div>
    </div>
  );
};
