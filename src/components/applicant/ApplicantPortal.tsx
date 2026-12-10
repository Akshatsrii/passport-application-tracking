"use client";

import React, { useState, useEffect } from "react";
import {
  PassportApplication,
  DocumentType,
  ApplicationDocument,
  SessionUser,
} from "@/types";
import { TrackingTimeline } from "./TrackingTimeline";
import { DigiLockerModal } from "./DigiLockerModal";
import { CertificateModal } from "./CertificateModal";
import { ApplicationSlipModal } from "./ApplicationSlipModal";
import { ManualDocumentModal } from "./ManualDocumentModal";
import { PaymentAppointmentModal } from "./PaymentAppointmentModal";
import { LocationVerifyModal } from "./LocationVerifyModal";
import { FeeReceiptModal } from "./FeeReceiptModal";
import { AiVerificationPanel } from "../ai/AiVerificationPanel";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import {
  calculatePassportFee,
  evaluateApplicationReadiness,
} from "@/lib/domain/fee-calculator";
import {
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
  Save,
  X,
  CreditCard,
  Calendar,
  MapPin,
  ExternalLink,
  Trash2,
  Receipt,
} from "lucide-react";

interface ApplicantPortalProps {
  applications: PassportApplication[];
  selectedAppId: string;
  onSelectApplication: (id: string) => void;
  onOpenNewApp: () => void;
  onRefresh: () => void;
  currentUser?: SessionUser | null;
}

export const ApplicantPortal: React.FC<ApplicantPortalProps> = ({
  applications,
  selectedAppId,
  onSelectApplication,
  onOpenNewApp,
  onRefresh,
  currentUser,
}) => {
  const { showToast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isManualDocOpen, setIsManualDocOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isRevokeConfirmOpen, setIsRevokeConfirmOpen] = useState(false);
  const [isDeleteDraftConfirmOpen, setIsDeleteDraftConfirmOpen] = useState(false);
  const [isDeletingDraft, setIsDeletingDraft] = useState(false);
  const [isFeeReceiptOpen, setIsFeeReceiptOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [selectedDocForModal, setSelectedDocForModal] = useState<ApplicationDocument | null>(null);
  const [isArnModalOpen, setIsArnModalOpen] = useState(false);
  const [payAptModalMode, setPayAptModalMode] = useState<"payment" | "appointment" | null>(null);
  const [resubmitNote, setResubmitNote] = useState("");

  const currentApp = applications.find((a) => a.id === selectedAppId) || applications[0];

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
      <div className="p-10 text-center bg-white rounded-lg border border-neutral-200 max-w-xl mx-auto my-6 space-y-3">
        <h2 className="text-sm font-semibold text-neutral-900">
          {currentUser ? `Welcome, ${currentUser.fullName}` : "Your Citizen Workspace"}
        </h2>
        <p className="text-xs text-neutral-500 leading-relaxed max-w-md mx-auto">
          You have not created a passport application yet. Start a new application to pin and verify
          your residential location &amp; local Police Station on the map, authorize DigiLocker KYC,
          and book your PSK slot.
        </p>
        <div className="pt-1">
          <button
            onClick={onOpenNewApp}
            className="px-4 py-2 rounded-md bg-[#132B47] hover:bg-[#1B3B61] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Start New Application
          </button>
        </div>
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
      description: `${fetchData.data.documents.length} documents verified (${fetchData.data.aiReport?.confidenceScore ?? 98}% match confidence).`,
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
        description: "OAuth token invalidated and recorded in the audit ledger.",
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

  const handleDeleteDraft = async () => {
    setIsDeletingDraft(true);
    try {
      const res = await fetch(`/api/applications/${currentApp.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Could not withdraw draft");

      showToast({
        type: "info",
        title: "Application Withdrawn",
        description: `${currentApp.id} removed from your workspace.`,
      });
      setIsDeleteDraftConfirmOpen(false);
      onRefresh();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Withdrawal Failed",
        description: err.message,
      });
    } finally {
      setIsDeletingDraft(false);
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
        title: "Profile Saved",
        description: "Demographic changes recorded in the audit log.",
      });
      setIsEditingProfile(false);
      onRefresh();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Update Failed",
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
        description: "Proceed to link DigiLocker documents.",
      });
      onRefresh();
    } catch (err: any) {
      showToast({ type: "error", title: "Transition Failed", description: err.message });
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
              ? resubmitNote || "Applicant provided clarification and resubmitted"
              : "Applicant confirmed self-declaration checklist",
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      showToast({
        type: "success",
        title: "Application Submitted",
        description: `${currentApp.id} routed to the Operator Review queue.`,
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
  const isGeoVerified = Boolean(currentApp.geoVerification?.verified);
  const isEditable =
    currentApp.status === "DRAFT" ||
    currentApp.status === "DOCUMENTS_PENDING" ||
    currentApp.status === "ADDITIONAL_INFO_REQUESTED";

  const canSubmit =
    (currentApp.status === "DOCUMENTS_FETCHED" || currentApp.status === "ADDITIONAL_INFO_REQUESTED") &&
    hasAadhaar &&
    isGeoVerified;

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

  return (
    <div className="space-y-5">
      {/* Clean Applicant Header & Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-neutral-900 tracking-tight">
            {currentApp.profile.fullName}
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
            <span className="font-mono text-neutral-700">{currentApp.id}</span> &middot;{" "}
            {currentApp.serviceType.replace(/_/g, " ")} &middot;{" "}
            {currentApp.bookletType.replace("_", " ")} &middot; {currentApp.rpoLocation}
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-white p-1 rounded-md border border-neutral-200 overflow-x-auto max-w-full self-start md:self-auto">
          <span className="text-[11px] text-neutral-400 px-2 shrink-0">Applicant:</span>
          {applications.map((app) => {
            const isSelected = app.id === currentApp.id;
            return (
              <button
                key={app.id}
                onClick={() => onSelectApplication(app.id)}
                className={`px-2.5 py-1 text-xs rounded transition-colors whitespace-nowrap ${
                  isSelected
                    ? "bg-[#132B47] text-white font-medium"
                    : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50"
                }`}
              >
                {app.profile.fullName.split(" ")[0]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Operator Clarification Banner */}
      {currentApp.status === "ADDITIONAL_INFO_REQUESTED" && latestReview && (
        <div className="bg-orange-50/70 border border-orange-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
            className="px-3.5 py-1.5 rounded-md bg-orange-600 hover:bg-orange-700 text-white text-xs font-medium shrink-0 inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            Attach Supporting Proof
          </button>
        </div>
      )}

      {/* Rejected Banner */}
      {currentApp.status === "REJECTED" && latestReview && (
        <div className="bg-rose-50/70 border border-rose-200 rounded-lg p-4 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-950">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            Application Rejected by {latestReview.operatorName}
          </div>
          <p className="text-xs text-rose-900 pl-6 leading-relaxed">
            Reason: &ldquo;{latestReview.remarks}&rdquo;
          </p>
        </div>
      )}

      {/* Lifecycle Progress */}
      <TrackingTimeline application={currentApp} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Sidebar: Profile, Consent, Fee & PSK Slot (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Demographics */}
          <section className="bg-white rounded-lg border border-neutral-200 p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <h3 className="font-semibold text-xs text-neutral-900">Applicant Profile</h3>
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
                  className="text-[11px] font-medium text-neutral-500 hover:text-neutral-800 inline-flex items-center gap-1"
                >
                  <X className="w-3 h-3" />
                  Cancel
                </button>
              )}
            </div>

            {isEditingProfile ? (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-neutral-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={editDob}
                    onChange={(e) => setEditDob(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-neutral-300 rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">Email</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-neutral-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">Phone</label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-neutral-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">Street Address</label>
                  <input
                    type="text"
                    value={editStreet}
                    onChange={(e) => setEditStreet(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-neutral-300 rounded-md"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">City</label>
                    <input
                      type="text"
                      value={editCity}
                      onChange={(e) => setEditCity(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-neutral-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">
                      Police Station (Map Verified)
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsLocationModalOpen(true)}
                      className="w-full px-2.5 py-1.5 border border-neutral-300 rounded-md bg-neutral-50 hover:bg-neutral-100 text-left text-xs text-neutral-800 flex items-center justify-between gap-1"
                    >
                      <span className="truncate">{editPoliceStation || "Mark on Map"}</span>
                      <MapPin className="w-3 h-3 text-[#132B47] shrink-0" />
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  disabled={isSavingProfile}
                  className="w-full py-2 rounded-md bg-[#132B47] hover:bg-[#1B3B61] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSavingProfile ? "Saving..." : "Save Profile"}
                </button>
              </div>
            ) : (
              <dl className="space-y-3 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-neutral-500">Full Name</dt>
                  <dd className="font-medium text-neutral-900 text-right">{currentApp.profile.fullName}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-neutral-500">Date of Birth</dt>
                  <dd className="font-medium text-neutral-900 tabular-nums">{currentApp.profile.dateOfBirth}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-neutral-500">Gender</dt>
                  <dd className="text-neutral-800">{currentApp.profile.gender}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-neutral-500">Aadhaar (Masked)</dt>
                  <dd className="font-mono text-neutral-900 font-medium">{currentApp.profile.aadhaarNumberMasked}</dd>
                </div>
                <div className="pt-2 border-t border-neutral-100">
                  <dt className="text-neutral-500 text-[11px]">Contact</dt>
                  <dd className="text-neutral-800 mt-0.5">{currentApp.profile.email}</dd>
                  <dd className="text-neutral-600 tabular-nums">{currentApp.profile.phone}</dd>
                </div>
                <div>
                  <dt className="text-neutral-500 text-[11px] flex items-center justify-between">
                    <span>Address &amp; Police Jurisdiction</span>
                    {currentApp.geoVerification?.verified ? (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                        Map Verified
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                        Needs Map Pin
                      </span>
                    )}
                  </dt>
                  <dd className="text-neutral-800 mt-0.5 leading-snug">
                    {currentApp.profile.permanentAddress.street}, {currentApp.profile.permanentAddress.city},{" "}
                    {currentApp.profile.permanentAddress.state} - {currentApp.profile.permanentAddress.pincode}
                  </dd>
                  <dd className="text-neutral-600 text-[11px] mt-0.5 font-medium">
                    PS: {currentApp.profile.permanentAddress.policeStation}
                  </dd>
                  {currentApp.geoVerification?.verified ? (
                    <dd className="mt-1.5 flex items-center justify-between gap-2 text-[10px] font-mono text-neutral-500 bg-neutral-50 px-2 py-1 rounded border border-neutral-200">
                      <span>
                        {currentApp.geoVerification.distanceKm} km &middot;{" "}
                        {currentApp.geoVerification.applicantLat.toFixed(4)},{currentApp.geoVerification.applicantLng.toFixed(4)}
                      </span>
                      <div className="flex items-center gap-2 font-sans">
                        {isEditable && (
                          <button
                            type="button"
                            onClick={() => setIsLocationModalOpen(true)}
                            className="text-neutral-600 hover:text-neutral-900 underline font-medium"
                          >
                            Update Pin
                          </button>
                        )}
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&origin=${currentApp.geoVerification.applicantLat},${currentApp.geoVerification.applicantLng}&destination=${currentApp.geoVerification.policeStationLat},${currentApp.geoVerification.policeStationLng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#0B47A8] hover:underline inline-flex items-center gap-0.5 font-medium"
                        >
                          Google Maps <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    </dd>
                  ) : (
                    !isPostSubmission && (
                      <button
                        type="button"
                        onClick={() => setIsLocationModalOpen(true)}
                        className="mt-2 w-full py-1.5 px-2.5 rounded-md border border-[#132B47] text-[#132B47] hover:bg-neutral-50 text-[11px] font-medium inline-flex items-center justify-center gap-1.5"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        Verify Location &amp; Police Station on Map
                      </button>
                    )
                  )}
                </div>
              </dl>
            )}

            {currentApp.status === "DRAFT" && !isEditingProfile && (
              <button
                type="button"
                onClick={handleMoveDraftToPending}
                disabled={isSubmitting}
                className="w-full py-2 rounded-md bg-[#132B47] hover:bg-[#1B3B61] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5"
              >
                <span>Confirm Profile &amp; Proceed</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {(currentApp.status === "DRAFT" || currentApp.status === "DOCUMENTS_PENDING") &&
              !isEditingProfile && (
                <button
                  type="button"
                  onClick={() => setIsDeleteDraftConfirmOpen(true)}
                  className="w-full py-1.5 rounded-md border border-neutral-200 hover:border-rose-200 hover:bg-rose-50/50 text-neutral-500 hover:text-rose-700 text-[11px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  Withdraw Unsubmitted Application
                </button>
              )}
          </section>

          {/* Statutory Consent Artifact */}
          {currentApp.consent && (
            <section className="bg-white rounded-lg border border-neutral-200 p-4 text-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-neutral-900">DigiLocker Consent</span>
                <span
                  className={`text-[10px] font-medium px-2 py-0.5 rounded border ${
                    currentApp.consent.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-rose-50 text-rose-700 border-rose-200"
                  }`}
                >
                  {currentApp.consent.status}
                </span>
              </div>

              <div className="text-[11px] text-neutral-500 space-y-1">
                <div>Scopes: {currentApp.consent.scopes.join(", ")}</div>
                <div className="font-mono text-[10px] text-neutral-400 truncate">
                  HMAC: {currentApp.consent.consentSignature.slice(0, 22)}...
                </div>
              </div>

              {currentApp.consent.status === "ACTIVE" && (
                <button
                  type="button"
                  onClick={() => setIsRevokeConfirmOpen(true)}
                  className="text-[11px] text-rose-600 hover:text-rose-800 font-medium pt-0.5 transition-colors"
                >
                  Revoke consent access
                </button>
              )}
            </section>
          )}

          {/* Fee Payment & PSK Appointment */}
          <section className="bg-white rounded-lg border border-neutral-200 p-4 text-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
              <span className="font-semibold text-neutral-900">Fee &amp; PSK Appointment</span>
              <span className="font-mono font-semibold text-neutral-900 tabular-nums">
                ₹{feeBreakdown.totalAmountInr}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CreditCard className="w-4 h-4 text-neutral-400 shrink-0" />
                <div className="truncate">
                  <div className="font-medium text-neutral-800">
                    {currentApp.feePayment?.status === "PAID_LIVE_PHONEPE"
                      ? `Paid ₹${currentApp.feePayment.totalAmountInr} (PhonePe)`
                      : currentApp.feePayment?.status === "PAID_SIMULATED"
                      ? `Paid ₹${currentApp.feePayment.totalAmountInr} (Sandbox)`
                      : "Fee Pending"}
                  </div>
                  <div className="text-[10px] text-neutral-500 font-mono truncate">
                    {currentApp.feePayment?.transactionRef ||
                      `Base ₹${feeBreakdown.baseFeeInr}${
                        feeBreakdown.tatkaalSurchargeInr > 0
                          ? ` + Tatkaal ₹${feeBreakdown.tatkaalSurchargeInr}`
                          : ""
                      }`}
                  </div>
                </div>
              </div>
              {currentApp.feePayment?.status === "PAID_SIMULATED" ||
              currentApp.feePayment?.status === "PAID_LIVE_PHONEPE" ? (
                <button
                  type="button"
                  onClick={() => setIsFeeReceiptOpen(true)}
                  className="text-[10px] font-medium px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0 inline-flex items-center gap-1"
                >
                  <Receipt className="w-3 h-3" />
                  Receipt
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setPayAptModalMode("payment")}
                  className="px-2.5 py-1 rounded bg-[#132B47] hover:bg-[#1B3B61] text-white text-[11px] font-medium shrink-0"
                >
                  Pay Fee
                </button>
              )}
            </div>

            <div className="pt-2.5 border-t border-neutral-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Calendar className="w-4 h-4 text-neutral-400 shrink-0" />
                <div className="truncate">
                  <div className="font-medium text-neutral-800 truncate">
                    {currentApp.appointment && currentApp.appointment.status !== "CANCELLED"
                      ? `${currentApp.appointment.tokenNumber} · ${currentApp.appointment.slotDate}`
                      : currentApp.appointment?.status === "CANCELLED"
                      ? "Slot Cancelled"
                      : "No PSK Slot"}
                  </div>
                  <div className="text-[10px] text-neutral-500 truncate">
                    {currentApp.appointment && currentApp.appointment.status !== "CANCELLED"
                      ? `${currentApp.appointment.pskCenter}`
                      : "Choose PSK biometric center"}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPayAptModalMode("appointment")}
                className="px-2.5 py-1 rounded border border-neutral-200 hover:bg-neutral-50 text-neutral-700 text-[11px] font-medium shrink-0"
              >
                {currentApp.appointment && currentApp.appointment.status !== "CANCELLED"
                  ? "Manage Slot"
                  : "Book Slot"}
              </button>
            </div>
          </section>
        </div>

        {/* Right Main Column: Readiness, Documents Checklist, AI Verification (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Readiness & Actionable Checklist */}
          <div className="bg-white rounded-lg border border-neutral-200 px-5 py-4 space-y-3 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-semibold text-neutral-900 tabular-nums">
                    Application Readiness: {readiness.readinessScore}%
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                      readiness.ecnrEligible
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-neutral-100 text-neutral-600 border-neutral-200"
                    }`}
                  >
                    {readiness.ecnrEligible ? "Non-ECR (ECNR) Qualified" : "ECNR Pending Class X"}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Next: <span className="text-neutral-800 font-medium">{readiness.recommendedAction}</span>
                </p>
              </div>

              <div className="w-full sm:w-36 bg-neutral-100 h-1.5 rounded-full overflow-hidden shrink-0">
                <div
                  className="h-full bg-[#132B47] transition-all duration-300"
                  style={{ width: `${readiness.readinessScore}%` }}
                />
              </div>
            </div>

            {!isPostSubmission && (
              <div className="pt-2.5 border-t border-neutral-100 flex flex-wrap items-center gap-1.5">
                {[
                  {
                    label: "Profile",
                    done: currentApp.status !== "DRAFT",
                    onClick: handleMoveDraftToPending,
                  },
                  {
                    label: "Map & Police Station",
                    done: isGeoVerified,
                    onClick: () => setIsLocationModalOpen(true),
                  },
                  {
                    label: "DigiLocker Aadhaar KYC",
                    done: hasAadhaar,
                    onClick: () => setIsModalOpen(true),
                  },
                  {
                    label: "Fee Paid",
                    done: readiness.feePaid,
                    onClick: () => setPayAptModalMode("payment"),
                  },
                  {
                    label: "PSK Slot",
                    done: readiness.appointmentBooked,
                    onClick: () => setPayAptModalMode("appointment"),
                  },
                ].map((step) => (
                  <button
                    key={step.label}
                    type="button"
                    onClick={step.done ? undefined : step.onClick}
                    disabled={step.done}
                    className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 border transition-colors ${
                      step.done
                        ? "bg-emerald-50/70 border-emerald-200 text-emerald-700 cursor-default"
                        : "bg-neutral-50 hover:bg-neutral-100 border-neutral-200 text-neutral-700 cursor-pointer"
                    }`}
                  >
                    {step.done ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    )}
                    {step.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Document Checklist */}
          <section className="bg-white rounded-lg border border-neutral-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-neutral-100 gap-3">
              <div>
                <h3 className="font-semibold text-xs text-neutral-900">
                  Document Checklist &amp; Proofs ({currentApp.documents.length})
                </h3>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  Mandatory Aadhaar identity &amp; Class X date-of-birth records
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {isEditable && (
                  <button
                    type="button"
                    onClick={() => setIsManualDocOpen(true)}
                    className="px-3 py-1.5 rounded-md border border-neutral-200 hover:bg-neutral-50 text-neutral-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                  >
                    <UploadCloud className="w-3.5 h-3.5 text-neutral-500" />
                    Attach Proof
                  </button>
                )}

                {currentApp.status !== "DRAFT" && !isPostSubmission && (
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(true)}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                      !hasAadhaar
                        ? "bg-[#0B47A8] hover:bg-blue-800 text-white"
                        : "border border-neutral-200 hover:bg-neutral-50 text-neutral-700"
                    }`}
                  >
                    {!hasAadhaar ? (
                      <>
                        <Shield className="w-3.5 h-3.5" />
                        Fetch via DigiLocker
                      </>
                    ) : (
                      <>
                        <RotateCw className="w-3.5 h-3.5 text-neutral-500" />
                        Re-sync DigiLocker
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Required Baseline Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="px-3.5 py-2.5 rounded-md border border-neutral-200 bg-neutral-50/70 flex items-center justify-between">
                <div>
                  <div className="font-medium text-neutral-900">Aadhaar (Identity &amp; Address)</div>
                  <div className="text-[11px] text-neutral-500">Mandatory UIDAI KYC</div>
                </div>
                {hasAadhaar ? (
                  <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Verified
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    Required
                  </span>
                )}
              </div>

              <div className="px-3.5 py-2.5 rounded-md border border-neutral-200 bg-neutral-50/70 flex items-center justify-between">
                <div>
                  <div className="font-medium text-neutral-900">Class X (DOB &amp; ECNR)</div>
                  <div className="text-[11px] text-neutral-500">Secondary Board record</div>
                </div>
                {hasClassX ? (
                  <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Verified
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-neutral-600 bg-neutral-100 px-2 py-0.5 rounded border border-neutral-200">
                    Pending
                  </span>
                )}
              </div>
            </div>

            {/* Attached Records List */}
            {currentApp.documents.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-neutral-200 rounded-md bg-neutral-50/40 space-y-1">
                <p className="text-xs font-medium text-neutral-700">No documents attached yet</p>
                <p className="text-[11px] text-neutral-500 max-w-sm mx-auto">
                  {currentApp.status === "DRAFT"
                    ? "Confirm your demographic profile first to unlock DigiLocker verification."
                    : "Click 'Fetch via DigiLocker' above to grant OAuth consent and retrieve digitally signed records."}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-md">
                {currentApp.documents.map((doc) => {
                  const isMismatch = doc.verificationStatus === "MISMATCH_FLAGGED";
                  const isManual = doc.source === "MANUAL_UPLOAD";
                  return (
                    <div
                      key={doc.id}
                      className={`p-3.5 transition-colors ${
                        isMismatch ? "bg-amber-50/40" : "bg-white hover:bg-neutral-50/60"
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-neutral-900 text-xs">{doc.title}</span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-neutral-100 text-neutral-600 border border-neutral-200">
                              {isManual ? "Manual Upload" : "DigiLocker"}
                            </span>
                            {isMismatch ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-100 text-amber-800">
                                Name Variation
                              </span>
                            ) : doc.verificationStatus === "VERIFIED" ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <Check className="w-3 h-3" /> Verified
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-neutral-100 text-neutral-600">
                                Pending Review
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-neutral-500">
                            {doc.issuer} &middot; Ref:{" "}
                            <span className="font-mono">{doc.documentNumberMasked || "—"}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedDocForModal(doc)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-900 px-2 py-1 rounded hover:bg-blue-50 transition-colors self-start sm:self-auto shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Inspect XML
                        </button>
                      </div>

                      {doc.verificationNotes && (
                        <p className="mt-1.5 text-[11px] text-neutral-600">{doc.verificationNotes}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {currentApp.flags.hasNameMismatch && (
              <div className="p-3 rounded-md bg-amber-50/70 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed">
                  <strong>Minor Name Variation Detected:</strong> Customary initials or middle-name difference found on Class X record. You may submit as normal; the operator will verify it.
                </div>
              </div>
            )}

            {currentApp.status === "ADDITIONAL_INFO_REQUESTED" && (
              <div className="space-y-1.5 pt-1">
                <label className="block text-xs font-medium text-neutral-700">
                  Clarification Note for Operator:
                </label>
                <input
                  type="text"
                  value={resubmitNote}
                  onChange={(e) => setResubmitNote(e.target.value)}
                  placeholder="Describe the supporting proof attached or profile update..."
                  className="w-full text-xs px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#132B47]/15"
                />
              </div>
            )}

            {/* Submission Bar */}
            <div className="pt-3 border-t border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-neutral-500">
                {isPostSubmission ? (
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-neutral-700 font-medium tabular-nums">
                      Submitted {new Date(currentApp.submittedAt || currentApp.updatedAt).toLocaleDateString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsArnModalOpen(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-800 hover:text-neutral-950 bg-neutral-100 hover:bg-neutral-200/70 px-2.5 py-1 rounded border border-neutral-200 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      ARN Receipt Slip
                    </button>
                  </div>
                ) : !isGeoVerified ? (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-amber-800 font-medium">
                      Map verification of your home &amp; police station is required before submission.
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsLocationModalOpen(true)}
                      className="text-[11px] font-medium text-[#132B47] underline inline-flex items-center gap-1"
                    >
                      <MapPin className="w-3 h-3" />
                      Verify on Map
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
                  className="px-4 py-2 rounded-md bg-[#132B47] hover:bg-[#1B3B61] text-white text-xs font-medium transition-colors disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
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
          </section>

          {/* Automated Verification Report */}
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
        applicationId={currentApp.id}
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

      <FeeReceiptModal
        isOpen={isFeeReceiptOpen}
        application={currentApp}
        onClose={() => setIsFeeReceiptOpen(false)}
      />

      <PaymentAppointmentModal
        mode={payAptModalMode}
        application={currentApp}
        onClose={() => setPayAptModalMode(null)}
        onCompleted={onRefresh}
      />

      <LocationVerifyModal
        isOpen={isLocationModalOpen}
        application={currentApp}
        onClose={() => setIsLocationModalOpen(false)}
        onVerifiedSaved={onRefresh}
      />

      <ConfirmDialog
        isOpen={isRevokeConfirmOpen}
        title="Revoke DigiLocker Consent?"
        description="Invalidates the active OAuth token and moves unsubmitted applications back to Documents Pending. Logged permanently."
        confirmLabel="Revoke Consent"
        destructive
        isLoading={isRevoking}
        onConfirm={handleRevokeConsent}
        onCancel={() => setIsRevokeConfirmOpen(false)}
      />

      <ConfirmDialog
        isOpen={isDeleteDraftConfirmOpen}
        title="Withdraw Unsubmitted Application?"
        description={`Deletes draft ${currentApp.id} from your workspace and records withdrawal in the audit ledger.`}
        confirmLabel="Withdraw Draft"
        destructive
        isLoading={isDeletingDraft}
        onConfirm={handleDeleteDraft}
        onCancel={() => setIsDeleteDraftConfirmOpen(false)}
      />
    </div>
  );
};
