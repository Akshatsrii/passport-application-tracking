"use client";

import React, { useState } from "react";
import { PassportApplication, ApplicationDocument } from "@/types";
import { CertificateModal } from "../applicant/CertificateModal";
import { AiVerificationPanel } from "../ai/AiVerificationPanel";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import {
  Check,
  Search,
  Eye,
  ArrowRight,
  ShieldCheck,
  Compass,
  Printer,
  Truck,
} from "lucide-react";

interface OperatorDashboardProps {
  applications: PassportApplication[];
  onRefresh: () => void;
}

const REMARK_PRESETS = [
  "Identity & address proofs reconciled with UIDAI digital signature. Approved.",
  "Customary middle name variation verified against parent record. Approved under MEA guidelines.",
  "Please attach a recent present-address utility bill or driving license for verification.",
];

export const OperatorDashboard: React.FC<OperatorDashboardProps> = ({
  applications,
  onRefresh,
}) => {
  const { showToast } = useToast();
  const [selectedAppId, setSelectedAppId] = useState<string>(
    applications.find(
      (a) => a.status === "SUBMITTED" || a.status === "UNDER_OPERATOR_REVIEW"
    )?.id ||
      applications[0]?.id ||
      ""
  );
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [remarks, setRemarks] = useState<string>("");
  const [checkedDocs, setCheckedDocs] = useState<string[]>([]);
  const [inspectDoc, setInspectDoc] = useState<ApplicationDocument | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const activeApp =
    applications.find((a) => a.id === selectedAppId) || applications[0];

  const filteredApps = applications.filter((app) => {
    const matchesStatus =
      statusFilter === "ALL"
        ? true
        : statusFilter === "FLAGGED"
        ? app.flags.hasNameMismatch ||
          app.flags.hasDobMismatch ||
          app.flags.requiresManualVerification
        : app.status === statusFilter;

    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      app.id.toLowerCase().includes(q) ||
      app.profile.fullName.toLowerCase().includes(q) ||
      app.rpoLocation.toLowerCase().includes(q);

    return matchesStatus && matchesSearch;
  });

  const handleDecision = async (
    decision: "APPROVED" | "REJECTED" | "ADDITIONAL_INFO_REQUESTED"
  ) => {
    if (!remarks || remarks.trim().length < 5) {
      showToast({
        type: "error",
        title: "Remarks required",
        description: "Please enter at least 5 characters of audit remarks.",
      });
      return;
    }
    setIsProcessing(true);
    try {
      const res = await fetch("/api/operator/review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-actor-role": "OPERATOR",
          "x-actor-id": "op_402",
          "idempotency-key": `op-rev-${activeApp.id}-${decision}-${Date.now()}`,
        },
        body: JSON.stringify({
          applicationId: activeApp.id,
          operatorId: "op_402",
          operatorName: "Vikram Joshi",
          decision,
          remarks,
          checkedDocumentIds: checkedDocs,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      showToast({
        type: "success",
        title: `Decision recorded: ${decision.replace(/_/g, " ")}`,
        description: `${activeApp.id} updated and notification dispatched.`,
      });
      setRemarks("");
      onRefresh();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Review action failed",
        description: err.message,
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSimulateStage = async (toStatus: string, actionName: string) => {
    setIsProcessing(true);
    try {
      const res = await fetch(`/api/applications/${activeApp.id}/status`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-actor-role": "OPERATOR",
          "x-actor-id": "op_402",
          "idempotency-key": `op-sim-${activeApp.id}-${toStatus}-${Date.now()}`,
        },
        body: JSON.stringify({
          toStatus,
          actorRole: "OPERATOR",
          actorId: "op_402",
          actorName: "Vikram Joshi",
          notes: `Simulated workflow step: ${actionName}`,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      showToast({
        type: "success",
        title: "Fulfillment stage updated",
        description: `${activeApp.id} moved to ${toStatus.replace(/_/g, " ")}.`,
      });
      onRefresh();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Simulation failed",
        description: err.message,
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleDocChecked = (docId: string) => {
    if (checkedDocs.includes(docId)) {
      setCheckedDocs(checkedDocs.filter((id) => id !== docId));
    } else {
      setCheckedDocs([...checkedDocs, docId]);
    }
  };

  if (!activeApp) {
    return (
      <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
        <p className="text-xs text-slate-500">No applications in queue.</p>
      </div>
    );
  }

  const aadhaarDoc = activeApp.documents.find((d) => d.documentType === "AADHAAR");
  const classXDoc = activeApp.documents.find(
    (d) => d.documentType === "CLASS_X_CERTIFICATE"
  );
  const canReview =
    activeApp.status === "SUBMITTED" || activeApp.status === "UNDER_OPERATOR_REVIEW";

  return (
    <div className="space-y-5">
      {/* Header & Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Verification &amp; Audit Queue
          </h2>
          <p className="text-xs text-slate-500">
            Officer: Vikram Joshi (OP-402) • Regional Passport Desk
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ARN, name, RPO..."
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 w-full sm:w-48"
            />
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {["ALL", "SUBMITTED", "FLAGGED", "APPROVED"].map((f) => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                className={`px-2.5 py-1.5 text-xs rounded-lg font-medium transition-colors ${
                  statusFilter === f
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:text-slate-900"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        {/* Left Queue */}
        <div className="lg:col-span-1 bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3 h-fit">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="text-xs font-semibold text-slate-700">
              Queue ({filteredApps.length})
            </span>
          </div>

          {filteredApps.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No matching applications.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredApps.map((app) => {
                const isSelected = app.id === activeApp.id;
                const hasFlag =
                  app.flags.hasNameMismatch ||
                  app.flags.hasDobMismatch ||
                  app.flags.requiresManualVerification;

                return (
                  <div
                    key={app.id}
                    onClick={() => {
                      setSelectedAppId(app.id);
                      setCheckedDocs([]);
                    }}
                    className={`p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                      isSelected
                        ? "border-slate-900 bg-slate-50 shadow-xs"
                        : "border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-slate-900 truncate">
                        {app.profile.fullName}
                      </span>
                      {hasFlag && (
                        <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200 shrink-0">
                          Flagged
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-slate-500 text-[11px] mt-1.5">
                      <span className="font-mono">{app.id}</span>
                      <StatusBadge status={app.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Detail Panel */}
        <div className="lg:col-span-3 space-y-4">
          {/* Active Application Summary */}
          <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="font-semibold text-sm text-slate-900">
                  {activeApp.profile.fullName}
                </h3>
                <span className="font-mono text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                  {activeApp.id}
                </span>
                <StatusBadge status={activeApp.status} />
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {activeApp.serviceType.replace(/_/g, " ")} • {activeApp.rpoLocation} •{" "}
                {activeApp.bookletType.replace("_", " ")}
              </p>
            </div>

            <div className="text-xs text-slate-500 flex flex-col sm:items-end gap-1">
              <span>
                {activeApp.submittedAt
                  ? `Submitted ${new Date(activeApp.submittedAt).toLocaleDateString()}`
                  : "Not submitted yet"}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                    activeApp.feePayment?.status === "PAID_SIMULATED"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-100 text-slate-600 border-slate-200"
                  }`}
                >
                  {activeApp.feePayment?.status === "PAID_SIMULATED"
                    ? `Fee Paid ₹${activeApp.feePayment.totalAmountInr}`
                    : "Fee Unpaid"}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                    activeApp.appointment
                      ? "bg-blue-50 text-blue-700 border-blue-200"
                      : "bg-slate-100 text-slate-600 border-slate-200"
                  }`}
                >
                  {activeApp.appointment
                    ? `Slot: ${activeApp.appointment.tokenNumber}`
                    : "No PSK Slot"}
                </span>
              </div>
            </div>
          </div>

          {/* AI Verification Agent Assistant */}
          <AiVerificationPanel
            application={activeApp}
            onRefresh={onRefresh}
            onApplySuggestedRemark={(r) => setRemarks(r)}
          />

          {/* Side-by-Side Reconciliation Table */}
          <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-4">
            <h4 className="font-semibold text-xs text-slate-900 uppercase tracking-wider">
              Demographic Cross-Verification
            </h4>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium text-[11px]">
                    <th className="py-2.5 px-3.5">Field</th>
                    <th className="py-2.5 px-3.5">Self-Reported</th>
                    <th className="py-2.5 px-3.5">DigiLocker Issuer Record</th>
                    <th className="py-2.5 px-3.5">Reconciliation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 px-3.5 font-medium text-slate-600">Full Name</td>
                    <td className="py-2.5 px-3.5 text-slate-900 font-medium">
                      {activeApp.profile.fullName}
                    </td>
                    <td className="py-2.5 px-3.5 text-slate-900">
                      {aadhaarDoc ? aadhaarDoc.metadata?.nameInDoc : "—"}
                      {classXDoc &&
                        classXDoc.metadata?.nameInDoc !== aadhaarDoc?.metadata?.nameInDoc && (
                          <span className="block text-[11px] text-amber-700 mt-0.5">
                            Class X: {classXDoc.metadata?.nameInDoc}
                          </span>
                        )}
                    </td>
                    <td className="py-2.5 px-3.5">
                      {!aadhaarDoc ? (
                        <span className="text-[11px] text-slate-400">Awaiting fetch</span>
                      ) : activeApp.flags.hasNameMismatch ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          Name variation
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <Check className="w-3 h-3" /> Exact match
                        </span>
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2.5 px-3.5 font-medium text-slate-600">Date of Birth</td>
                    <td className="py-2.5 px-3.5 text-slate-900">
                      {activeApp.profile.dateOfBirth}
                    </td>
                    <td className="py-2.5 px-3.5 text-slate-900">
                      {aadhaarDoc ? aadhaarDoc.metadata?.dobInDoc : "—"}
                    </td>
                    <td className="py-2.5 px-3.5">
                      {!aadhaarDoc ? (
                        <span className="text-[11px] text-slate-400">Awaiting fetch</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <Check className="w-3 h-3" /> Verified
                        </span>
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2.5 px-3.5 font-medium text-slate-600">Aadhaar Ref</td>
                    <td className="py-2.5 px-3.5 font-mono text-slate-800">
                      {activeApp.profile.aadhaarNumberMasked}
                    </td>
                    <td className="py-2.5 px-3.5 font-mono text-slate-800">
                      {aadhaarDoc?.documentNumberMasked || "—"}
                    </td>
                    <td className="py-2.5 px-3.5">
                      {aadhaarDoc ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <Check className="w-3 h-3" /> Signed
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">—</span>
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2.5 px-3.5 font-medium text-slate-600">Address</td>
                    <td className="py-2.5 px-3.5 text-slate-900 leading-snug">
                      {activeApp.profile.permanentAddress.street},{" "}
                      {activeApp.profile.permanentAddress.city}
                    </td>
                    <td className="py-2.5 px-3.5 text-slate-900 leading-snug">
                      {aadhaarDoc?.metadata?.addressInDoc || "—"}
                    </td>
                    <td className="py-2.5 px-3.5">
                      {aadhaarDoc ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <Check className="w-3 h-3" /> Verified
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Documents Checklist Inspection */}
            {activeApp.documents.length > 0 && (
              <div className="pt-2 space-y-2">
                <span className="text-xs font-medium text-slate-700">
                  Attached Proofs ({activeApp.documents.length}):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeApp.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 text-xs hover:bg-slate-50 transition-colors"
                    >
                      <label className="flex items-center gap-2 cursor-pointer flex-1 truncate">
                        <input
                          type="checkbox"
                          checked={checkedDocs.includes(doc.id)}
                          onChange={() => toggleDocChecked(doc.id)}
                          className="rounded text-slate-900"
                        />
                        <span className="font-medium text-slate-800 truncate">
                          {doc.title}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setInspectDoc(doc)}
                        className="text-[11px] text-blue-700 hover:text-blue-900 font-medium ml-2 shrink-0 inline-flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" />
                        Inspect
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Decision Controls */}
            {canReview ? (
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-slate-700">
                      Official Audit Remarks (Required):
                    </label>
                    <span className="text-[10px] text-slate-400">
                      Logged permanently in SHA-256 audit ledger
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Enter audit decision rationale..."
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                  {/* Quick Presets */}
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {REMARK_PRESETS.map((preset, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setRemarks(preset)}
                        className="text-[10px] px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors truncate max-w-xs"
                      >
                        + {preset.slice(0, 42)}...
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleDecision("APPROVED")}
                    disabled={isProcessing || !remarks.trim()}
                    className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-40"
                  >
                    Approve Application
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDecision("ADDITIONAL_INFO_REQUESTED")}
                    disabled={isProcessing || !remarks.trim()}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors disabled:opacity-40"
                  >
                    Request Clarification
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDecision("REJECTED")}
                    disabled={isProcessing || !remarks.trim()}
                    className="px-4 py-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium transition-colors disabled:opacity-40"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ) : (
              <div className="pt-3 border-t border-slate-100 text-xs text-slate-500">
                {activeApp.status === "DRAFT" ||
                activeApp.status === "DOCUMENTS_PENDING" ||
                activeApp.status === "CONSENT_GRANTED" ||
                activeApp.status === "DOCUMENTS_FETCHED" ? (
                  <span>
                    Awaiting applicant submission before operator decision controls activate.
                  </span>
                ) : activeApp.status === "ADDITIONAL_INFO_REQUESTED" ? (
                  <span>
                    Clarification requested — awaiting applicant resubmission in Applicant Portal.
                  </span>
                ) : null}
              </div>
            )}

            {/* Downstream Fulfillment Simulation */}
            {activeApp.status === "APPROVED" && (
              <div className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-slate-600" />
                  <span className="text-slate-700 font-medium">
                    Next Simulated Stage: Police Verification Check
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleSimulateStage(
                      "POLICE_VERIFICATION_SIMULATED",
                      "Police check initiated"
                    )
                  }
                  disabled={isProcessing}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <span>Advance to Police Check</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {activeApp.status === "POLICE_VERIFICATION_SIMULATED" && (
              <div className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Printer className="w-4 h-4 text-slate-600" />
                  <span className="text-slate-700 font-medium">
                    Next Simulated Stage: Booklet Printing at RPO
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleSimulateStage(
                      "PASSPORT_PRINTED_SIMULATED",
                      "Printing completed"
                    )
                  }
                  disabled={isProcessing}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <span>Advance to Printing</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {activeApp.status === "PASSPORT_PRINTED_SIMULATED" && (
              <div className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-slate-600" />
                  <span className="text-slate-700 font-medium">
                    Next Simulated Stage: India Post SpeedPost Dispatch
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleSimulateStage(
                      "DISPATCHED_SIMULATED",
                      "Handed to India Post"
                    )
                  }
                  disabled={isProcessing}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <span>Simulate Dispatch</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Past Reviews History */}
            {activeApp.operatorReviews.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Review Decision History
                </span>
                <div className="space-y-1.5">
                  {activeApp.operatorReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/70 text-xs flex items-start justify-between gap-2"
                    >
                      <div>
                        <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-slate-600" />
                          {rev.operatorName} •{" "}
                          <span className="text-blue-700">
                            {rev.decision.replace(/_/g, " ")}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">{rev.remarks}</p>
                      </div>
                      <span className="text-[10px] text-slate-400 whitespace-nowrap">
                        {new Date(rev.reviewedAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <CertificateModal
        isOpen={!!inspectDoc}
        document={inspectDoc}
        onClose={() => setInspectDoc(null)}
      />
    </div>
  );
};
