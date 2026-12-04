"use client";

import React, { useState, useEffect } from "react";
import {
  PassportApplication,
  DocumentType,
  ApplicationDocument,
} from "@/types";
import { TrackingTimeline } from "./TrackingTimeline";
import { DigiLockerModal } from "./DigiLockerModal";
import { CertificateModal } from "./CertificateModal";
import { ApplicationSlipModal } from "./ApplicationSlipModal";
import { ManualDocumentModal } from "./ManualDocumentModal";
import { PaymentAppointmentModal } from "./PaymentAppointmentModal";
import { AiVerificationPanel } from "../ai/AiVerificationPanel";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import {
  calculatePassportFee,
  evaluateApplicationReadiness,
} from "@/lib/domain/fee-calculator";
import {
  ShieldCheck,
  AlertCircle,
  Check,
  ArrowRight,
  Shield,
  RotateCw,
  Eye,
  Download,
  Plus,
  Pencil,
  UploadCloud,
  FileCheck2,
  Save,
  X,
  CreditCard,
  Calendar,
  Award,
} from "lucide-react";

interface ApplicantPortalProps {
  applications: PassportApplication[];
  selectedAppId: string;
  onSelectApplication: (id: string) => void;
  onOpenNewApp: () => void;
  onRefresh: () => void;
}

export const ApplicantPortal: React.FC<ApplicantPortalProps> = ({
  applications,
  selectedAppId,
  onSelectApplication,
  onOpenNewApp,
  onRefresh,
}) => {
  const { showToast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isManualDocOpen, setIsManualDocOpen] = useState(false);
  const [isRevokeConfirmOpen, setIsRevokeConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [selectedDocForModal, setSelectedDocForModal] = useState<ApplicationDocument | null>(null);
  const [isArnModalOpen, setIsArnModalOpen] = useState(false);
  const [payAptModalMode, setPayAptModalMode] = useState<"payment" | "appointment" | null>(null);
  const [resubmitNote, setResubmitNote] = useState("");

  const currentApp = applications.find((a) => a.id === selectedAppId) || applications[0];

  // Editable profile fields
  const [editFullName, setEditFullName] = useState("");
  const [editDob, setEditDob] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editStreet, setEditStreet] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editPoliceStation, setEditPoliceStation] = useState("");

  useEffect(() => {
    if (currentApp) {
      setEditFullName(currentApp.profile.fullName);
      setEditDob(currentApp.profile.dateOfBirth);
      setEditPhone(currentApp.profile.phone);
      setEditEmail(currentApp.profile.email);
      setEditStreet(currentApp.profile.permanentAddress.street);
      setEditCity(currentApp.profile.permanentAddress.city);
      setEditPoliceStation(currentApp.profile.permanentAddress.policeStation);
      setIsEditingProfile(false);
    }
  }, [currentApp?.id]);

  if (!currentApp) {
    return (
      <div className="p-12 text-center bg-white rounded-xl border border-slate-200 space-y-3">
        <p className="text-xs text-slate-500">No applications loaded yet.</p>
        <button
          onClick={onOpenNewApp}
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          Start New Application
        </button>
      </div>
    );
  }

  const handleGrantConsent = async (
    personaKey: string,
    scopes: DocumentType[],
    validityMinutes: number,
    simulateError: "NONE" | "CONSENT_DENIED" | "GATEWAY_TIMEOUT"
  ) => {
    const consentRes = await fetch("/api/digilocker/consent", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-actor-role": "APPLICANT",
        "idempotency-key": `consent-${currentApp.id}-${Date.now()}`,
      },
      body: JSON.stringify({
        applicationId: currentApp.id,
        citizenAadhaarMasked: currentApp.profile.aadhaarNumberMasked,
        purpose: "Passport Application Verification KYC",
        scopes,
        personaKey,
        validityMinutes,
        simulateError,
      }),
    });
    const consentData = await consentRes.json();
    if (!consentData.success) {
      showToast({
        type: "error",
        title: "DigiLocker Gateway Error",
        description: consentData.error,
      });
      throw new Error(consentData.error);
    }

    const fetchRes = await fetch("/api/digilocker/fetch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicationId: currentApp.id,
        personaKey,
      }),
    });
    const fetchData = await fetchRes.json();
    if (!fetchData.success) {
      showToast({
        type: "error",
        title: "Document Fetch Failed",
        description: fetchData.error,
      });
      throw new Error(fetchData.error);
    }

    showToast({
      type: "success",
      title: "DigiLocker Records Linked",
      description: `Consent recorded and ${fetchData.data.documents.length} documents cryptographically verified.`,
    });
    onRefresh();
  };

  const handleRevokeConsent = async () => {
    setIsRevoking(true);
    try {
      const res = await fetch("/api/digilocker/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: currentApp.id }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      showToast({
        type: "info",
        title: "DigiLocker Consent Revoked",
        description: "Access token revoked and event logged in audit ledger.",
      });
      setIsRevokeConfirmOpen(false);
      onRefresh();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Revocation Failed",
        description: err.message,
      });
    } finally {
      setIsRevoking(false);
    }
  };

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    try {
      const res = await fetch(`/api/applications/${currentApp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: {
            fullName: editFullName,
            dateOfBirth: editDob,
            phone: editPhone,
            email: editEmail,
            permanentAddress: {
              ...currentApp.profile.permanentAddress,
              street: editStreet,
              city: editCity,
              policeStation: editPoliceStation,
            },
          },
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      showToast({
        type: "success",
        title: "Profile updated",
        description: "Demographic changes saved and audited.",
      });
      setIsEditingProfile(false);
      onRefresh();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Update failed",
        description: err.message,
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleMoveDraftToPending = async () => {
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/applications/${currentApp.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toStatus: "DOCUMENTS_PENDING",
          actorRole: "APPLICANT",
          actorId: currentApp.applicantId,
          actorName: currentApp.profile.fullName,
          notes: "Applicant finalized demographic profile",
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      showToast({
        type: "success",
        title: "Profile Confirmed",
        description: "Proceed to connect DigiLocker and verify your documents.",
      });
      onRefresh();
    } catch (err: any) {
      showToast({ type: "error", title: "Transition failed", description: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitApplication = async () => {
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/applications/${currentApp.id}/status`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-actor-role": "APPLICANT",
          "x-actor-id": currentApp.applicantId,
          "idempotency-key": `submit-${currentApp.id}-${Date.now()}`,
        },
        body: JSON.stringify({
          toStatus: "SUBMITTED",
          actorRole: "APPLICANT",
          actorId: currentApp.applicantId,
          actorName: currentApp.profile.fullName,
          notes:
            currentApp.status === "ADDITIONAL_INFO_REQUESTED"
              ? resubmitNote || "Applicant provided requested clarification and resubmitted"
              : "Applicant confirmed self-declaration checklist",
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      showToast({
        type: "success",
        title: "Application Submitted",
        description: `${currentApp.id} is now in the Operator Review queue.`,
      });
      setResubmitNote("");
      onRefresh();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Submission Blocked",
        description: err.message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasAadhaar = currentApp.documents.some((d) => d.documentType === "AADHAAR");
  const hasClassX = currentApp.documents.some((d) => d.documentType === "CLASS_X_CERTIFICATE");
  const isEditable =
    currentApp.status === "DRAFT" ||
    currentApp.status === "DOCUMENTS_PENDING" ||
    currentApp.status === "ADDITIONAL_INFO_REQUESTED";

  const canSubmit =
    (currentApp.status === "DOCUMENTS_FETCHED" || currentApp.status === "ADDITIONAL_INFO_REQUESTED") &&
    hasAadhaar;

  const isPostSubmission = [
    "SUBMITTED",
    "UNDER_OPERATOR_REVIEW",
    "APPROVED",
    "POLICE_VERIFICATION_SIMULATED",
    "PASSPORT_PRINTED_SIMULATED",
    "DISPATCHED_SIMULATED",
  ].includes(currentApp.status);

  const latestReview = currentApp.operatorReviews[currentApp.operatorReviews.length - 1];
  const readiness = evaluateApplicationReadiness(currentApp);
  const feeBreakdown = calculatePassportFee(currentApp.serviceType, currentApp.bookletType);

  const initials = currentApp.profile.fullName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-5">
      {/* Applicant Switcher Bar */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-semibold text-xs shrink-0">
            {initials || "AP"}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">{currentApp.profile.fullName}</h2>
              <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                {currentApp.id}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentApp.serviceType.replace(/_/g, " ")} • {currentApp.bookletType.replace("_", " ")} •{" "}
              {currentApp.rpoLocation}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-lg border border-slate-200/70 overflow-x-auto max-w-full">
            <span className="text-[11px] text-slate-500 px-2 shrink-0">Switch:</span>
            {applications.map((app) => {
              const isSelected = app.id === currentApp.id;
              return (
                <button
                  key={app.id}
                  onClick={() => onSelectApplication(app.id)}
                  className={`px-2.5 py-1 text-xs rounded-md font-medium transition-all whitespace-nowrap ${
                    isSelected
                      ? "bg-white text-slate-900 shadow-xs font-semibold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {app.profile.fullName.split(" ")[0]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Operator Clarification Needed Banner */}
      {currentApp.status === "ADDITIONAL_INFO_REQUESTED" && latestReview && (
        <div className="bg-orange-50/80 border border-orange-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-orange-950">
              <AlertCircle className="w-4 h-4 text-orange-600" />
              Clarification Requested by {latestReview.operatorName}
            </div>
            <p className="text-xs text-orange-900 pl-6 leading-relaxed">
              &ldquo;{latestReview.remarks}&rdquo;
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsManualDocOpen(true)}
            className="px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            Attach Supporting Proof
          </button>
        </div>
      )}

      {/* Rejected Banner */}
      {currentApp.status === "REJECTED" && latestReview && (
        <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-950">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            Application Rejected by {latestReview.operatorName}
          </div>
          <p className="text-xs text-rose-900 pl-6 leading-relaxed">
            Reason: &ldquo;{latestReview.remarks}&rdquo;
          </p>
        </div>
      )}

      {/* Progress Tracker */}
      <TrackingTimeline application={currentApp} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Applicant Demographics & Consent Card */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-semibold text-xs text-slate-900 uppercase tracking-wider">
                Applicant Profile
              </h3>
              {isEditable && !isEditingProfile && (
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(true)}
                  className="text-[11px] font-medium text-blue-700 hover:text-blue-900 inline-flex items-center gap-1"
                >
                  <Pencil className="w-3 h-3" />
                  Edit
                </button>
              )}
              {isEditingProfile && (
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(false)}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-700 inline-flex items-center gap-1"
                >
                  <X className="w-3 h-3" />
                  Cancel
                </button>
              )}
            </div>

            {isEditingProfile ? (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={editDob}
                    onChange={(e) => setEditDob(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Email</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Phone</label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Street Address</label>
                  <input
                    type="text"
                    value={editStreet}
                    onChange={(e) => setEditStreet(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">City</label>
                    <input
                      type="text"
                      value={editCity}
                      onChange={(e) => setEditCity(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Police Station</label>
                    <input
                      type="text"
                      value={editPoliceStation}
                      onChange={(e) => setEditPoliceStation(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  disabled={isSavingProfile}
                  className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSavingProfile ? "Saving..." : "Save Changes"}
                </button>
              </div>
            ) : (
              <dl className="space-y-3 text-xs">
                <div>
                  <dt className="text-slate-400 text-[11px]">Full Name</dt>
                  <dd className="font-medium text-slate-900 mt-0.5">{currentApp.profile.fullName}</dd>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <dt className="text-slate-400 text-[11px]">Date of Birth</dt>
                    <dd className="font-medium text-slate-800 mt-0.5">{currentApp.profile.dateOfBirth}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 text-[11px]">Gender</dt>
                    <dd className="font-medium text-slate-800 mt-0.5">{currentApp.profile.gender}</dd>
                  </div>
                </div>

                <div>
                  <dt className="text-slate-400 text-[11px]">Aadhaar Reference (Masked)</dt>
                  <dd className="font-mono text-slate-800 font-medium mt-0.5">
                    {currentApp.profile.aadhaarNumberMasked}
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-400 text-[11px]">Contact Details</dt>
                  <dd className="text-slate-700 mt-0.5">{currentApp.profile.email}</dd>
                  <dd className="text-slate-700">{currentApp.profile.phone}</dd>
                </div>

                <div>
                  <dt className="text-slate-400 text-[11px]">Permanent Address</dt>
                  <dd className="text-slate-700 mt-0.5 leading-snug">
                    {currentApp.profile.permanentAddress.street}, {currentApp.profile.permanentAddress.city},{" "}
                    {currentApp.profile.permanentAddress.state} - {currentApp.profile.permanentAddress.pincode}
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-400 text-[11px]">Police Jurisdiction</dt>
                  <dd className="text-slate-700 mt-0.5">{currentApp.profile.permanentAddress.policeStation}</dd>
                </div>
              </dl>
            )}

            {currentApp.status === "DRAFT" && !isEditingProfile && (
              <button
                type="button"
                onClick={handleMoveDraftToPending}
                disabled={isSubmitting}
                className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <span>Confirm Profile &amp; Proceed</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Consent Artifact Card */}
          {currentApp.consent && (
            <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs text-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  DigiLocker Consent
                </span>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                    currentApp.consent.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-rose-50 text-rose-700 border-rose-200"
                  }`}
                >
                  {currentApp.consent.status}
                </span>
              </div>

              <div className="text-[11px] text-slate-500 space-y-1">
                <div>Scopes: {currentApp.consent.scopes.join(", ")}</div>
                <div className="font-mono text-[10px] text-slate-400 truncate">
                  HMAC: {currentApp.consent.consentSignature.slice(0, 22)}...
                </div>
              </div>

              {currentApp.consent.status === "ACTIVE" && (
                <button
                  type="button"
                  onClick={() => setIsRevokeConfirmOpen(true)}
                  className="text-[11px] text-rose-600 hover:text-rose-800 font-medium pt-1 inline-flex items-center gap-1 transition-colors"
                >
                  Revoke consent access
                </button>
              )}
            </div>
          )}

          {/* Fee Payment & PSK Appointment Card */}
          <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs text-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="font-semibold text-slate-900 uppercase tracking-wider text-[11px]">
                Fee &amp; PSK Slot (Simulated)
              </span>
              <span className="font-mono font-bold text-slate-900">
                ₹{feeBreakdown.totalAmountInr}
              </span>
            </div>

            {/* Fee Status */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CreditCard className="w-4 h-4 text-slate-500 shrink-0" />
                <div className="truncate">
                  <div className="font-medium text-slate-800">
                    {currentApp.feePayment?.status === "PAID_SIMULATED"
                      ? `Paid ₹${currentApp.feePayment.totalAmountInr}`
                      : "Application Fee Pending"}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono truncate">
                    {currentApp.feePayment?.transactionRef ||
                      `Base ₹${feeBreakdown.baseFeeInr}${
                        feeBreakdown.tatkaalSurchargeInr > 0
                          ? ` + Tatkaal ₹${feeBreakdown.tatkaalSurchargeInr}`
                          : ""
                      }`}
                  </div>
                </div>
              </div>
              {currentApp.feePayment?.status === "PAID_SIMULATED" ? (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  Paid
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setPayAptModalMode("payment")}
                  className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold shrink-0"
                >
                  Pay Fee
                </button>
              )}
            </div>

            {/* PSK Appointment Status */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
                <div className="truncate">
                  <div className="font-medium text-slate-800 truncate">
                    {currentApp.appointment
                      ? `${currentApp.appointment.tokenNumber} • ${currentApp.appointment.slotDate}`
                      : "No PSK Slot Booked"}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {currentApp.appointment
                      ? `${currentApp.appointment.pskCenter} (${currentApp.appointment.slotTime})`
                      : "Select PSK biometric center"}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPayAptModalMode("appointment")}
                className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] font-medium shrink-0"
              >
                {currentApp.appointment ? "Reschedule" : "Book Slot"}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Document Checklist & Verification */}
        <div className="lg:col-span-2 space-y-4">
          {/* Readiness & ECNR Eligibility Banner */}
          <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-blue-600" />
                  Readiness: {readiness.readinessScore}%
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                    readiness.ecnrEligible
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-100 text-slate-600 border-slate-200"
                  }`}
                >
                  {readiness.ecnrEligible ? "Non-ECR (ECNR) Eligible" : "ECNR Pending Class X"}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Next step: <span className="text-slate-700 font-medium">{readiness.recommendedAction}</span>
              </p>
            </div>
            <div className="w-full sm:w-32 bg-slate-100 h-2 rounded-full overflow-hidden shrink-0">
              <div
                className="h-full bg-slate-900 transition-all duration-300"
                style={{ width: `${readiness.readinessScore}%` }}
              />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-3">
              <div>
                <h3 className="font-semibold text-xs text-slate-900 uppercase tracking-wider">
                  Document Checklist &amp; Proofs ({currentApp.documents.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Mandatory identity &amp; birth proofs verified via DigiLocker or manual attachment
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {isEditable && (
                  <button
                    type="button"
                    onClick={() => setIsManualDocOpen(true)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                  >
                    <UploadCloud className="w-3.5 h-3.5 text-slate-500" />
                    Attach Proof
                  </button>
                )}

                {currentApp.status !== "DRAFT" && !isPostSubmission && (
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(true)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      !hasAadhaar
                        ? "bg-[#0b47a8] hover:bg-blue-800 text-white shadow-xs"
                        : "border border-slate-200 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    {!hasAadhaar ? (
                      <>
                        <Shield className="w-3.5 h-3.5" />
                        Fetch via DigiLocker
                      </>
                    ) : (
                      <>
                        <RotateCw className="w-3.5 h-3.5 text-slate-500" />
                        Re-sync DigiLocker
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Required Baseline Indicators */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div
                className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                  hasAadhaar ? "border-emerald-200 bg-emerald-50/40" : "border-slate-200 bg-slate-50/60"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <FileCheck2 className={`w-4 h-4 ${hasAadhaar ? "text-emerald-600" : "text-slate-400"}`} />
                  <div>
                    <div className="font-semibold text-slate-900">Identity &amp; Address (Aadhaar)</div>
                    <div className="text-[11px] text-slate-500">Mandatory primary KYC</div>
                  </div>
                </div>
                {hasAadhaar ? (
                  <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-full">
                    Verified
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    Required
                  </span>
                )}
              </div>

              <div
                className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                  hasClassX ? "border-emerald-200 bg-emerald-50/40" : "border-slate-200 bg-slate-50/60"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <FileCheck2 className={`w-4 h-4 ${hasClassX ? "text-emerald-600" : "text-slate-400"}`} />
                  <div>
                    <div className="font-semibold text-slate-900">Date of Birth (Class X)</div>
                    <div className="text-[11px] text-slate-500">Non-ECR &amp; DOB validation</div>
                  </div>
                </div>
                {hasClassX ? (
                  <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-full">
                    Verified
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                    Pending
                  </span>
                )}
              </div>
            </div>

            {/* Attached Documents List */}
            {currentApp.documents.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/40 space-y-2">
                <p className="text-xs font-medium text-slate-700">No documents linked yet</p>
                <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                  {currentApp.status === "DRAFT"
                    ? "Confirm your profile details on the left to unlock DigiLocker verification."
                    : "Click 'Fetch via DigiLocker' above to grant OAuth consent and retrieve digitally signed records."}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {currentApp.documents.map((doc) => {
                  const isMismatch = doc.verificationStatus === "MISMATCH_FLAGGED";
                  const isManual = doc.source === "MANUAL_UPLOAD";
                  return (
                    <div
                      key={doc.id}
                      className={`p-3.5 rounded-xl border transition-colors ${
                        isMismatch
                          ? "border-amber-200 bg-amber-50/40"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-slate-900 text-xs">{doc.title}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                                isManual
                                  ? "bg-slate-100 text-slate-700 border-slate-200"
                                  : "bg-blue-50 text-blue-700 border-blue-200"
                              }`}
                            >
                              {isManual ? "Manual Upload" : "DigiLocker"}
                            </span>
                            {isMismatch ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                                Name Variation
                              </span>
                            ) : doc.verificationStatus === "VERIFIED" ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <Check className="w-3 h-3" /> Verified
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600">
                                Pending Review
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Issuer: {doc.issuer} • Ref:{" "}
                            <span className="font-mono">{doc.documentNumberMasked || "—"}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedDocForModal(doc)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-900 px-2.5 py-1 rounded-md hover:bg-blue-50 transition-colors self-start sm:self-auto shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Inspect XML &amp; Cert
                        </button>
                      </div>

                      {doc.verificationNotes && (
                        <p className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                          {doc.verificationNotes}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Discrepancy Notice */}
            {currentApp.flags.hasNameMismatch && (
              <div className="p-3.5 rounded-lg bg-amber-50/60 border border-amber-200 text-xs text-amber-900 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  Minor Name Variation Detected
                </div>
                <p className="text-[11px] text-amber-800 leading-relaxed pl-5">
                  The name on your Class X record contains customary initials/middle name differences. You can still submit; the verification officer will reconcile it during review.
                </p>
              </div>
            )}

            {/* Resubmit Clarification Note Box */}
            {currentApp.status === "ADDITIONAL_INFO_REQUESTED" && (
              <div className="space-y-1.5 pt-2">
                <label className="block text-xs font-medium text-slate-700">
                  Response / Clarification Note for Operator:
                </label>
                <input
                  type="text"
                  value={resubmitNote}
                  onChange={(e) => setResubmitNote(e.target.value)}
                  placeholder="Describe the supporting proof attached or demographic update..."
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
              </div>
            )}

            {/* Footer Submission Area */}
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                {isPostSubmission ? (
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-slate-800 font-medium">
                      Submitted {new Date(currentApp.submittedAt || currentApp.updatedAt).toLocaleDateString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsArnModalOpen(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200/70 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      ARN Receipt Slip
                    </button>
                  </div>
                ) : (
                  <span>Verify mandatory Aadhaar &amp; Class X records before submission.</span>
                )}
              </div>

              {(currentApp.status === "DOCUMENTS_FETCHED" ||
                currentApp.status === "ADDITIONAL_INFO_REQUESTED") && (
                <button
                  type="button"
                  onClick={handleSubmitApplication}
                  disabled={!canSubmit || isSubmitting}
                  className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                >
                  <span>
                    {isSubmitting
                      ? "Submitting..."
                      : currentApp.status === "ADDITIONAL_INFO_REQUESTED"
                      ? "Resubmit Application"
                      : "Submit Application"}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* AI Verification Agent Panel */}
          <AiVerificationPanel application={currentApp} onRefresh={onRefresh} />
        </div>
      </div>

      {/* Modals */}
      <DigiLockerModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onGrantConsent={handleGrantConsent}
        applicantName={currentApp.profile.fullName}
        maskedAadhaar={currentApp.profile.aadhaarNumberMasked}
      />

      <ManualDocumentModal
        isOpen={isManualDocOpen}
        applicationId={currentApp.id}
        onClose={() => setIsManualDocOpen(false)}
        onUploaded={onRefresh}
      />

      <CertificateModal
        isOpen={!!selectedDocForModal}
        document={selectedDocForModal}
        onClose={() => setSelectedDocForModal(null)}
      />

      <ApplicationSlipModal
        isOpen={isArnModalOpen}
        application={currentApp}
        onClose={() => setIsArnModalOpen(false)}
      />

      <PaymentAppointmentModal
        mode={payAptModalMode}
        application={currentApp}
        onClose={() => setPayAptModalMode(null)}
        onCompleted={onRefresh}
      />

      <ConfirmDialog
        isOpen={isRevokeConfirmOpen}
        title="Revoke DigiLocker Consent?"
        description="Revoking consent invalidates the active OAuth token and moves unsubmitted applications back to Documents Pending. This action is permanently logged."
        confirmLabel="Revoke Consent"
        destructive
        isLoading={isRevoking}
        onConfirm={handleRevokeConsent}
        onCancel={() => setIsRevokeConfirmOpen(false)}
      />
    </div>
  );
};
