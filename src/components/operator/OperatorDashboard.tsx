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
  Download,
  MapPin,
  ExternalLink,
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

  const filterCounts: Record<string, number> = {
    ALL: applications.length,
    SUBMITTED: applications.filter((a) => a.status === "SUBMITTED").length,
    FLAGGED: applications.filter(
      (a) =>
        a.flags.hasNameMismatch ||
        a.flags.hasDobMismatch ||
        a.flags.requiresManualVerification
    ).length,
    ADDITIONAL_INFO_REQUESTED: applications.filter(
      (a) => a.status === "ADDITIONAL_INFO_REQUESTED"
    ).length,
    APPROVED: applications.filter((a) => a.status === "APPROVED").length,
  };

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

  const handleExportQueueCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = [
      "ARN",
      "ApplicantName",
      "ServiceType",
      "RPO",
      "Status",
      "PoliceStation",
      "GeoDistanceKm",
      "FeeStatus",
      "SlotToken",
    ];
    const rows = filteredApps.map((a) => [
      esc(a.id),
      esc(a.profile.fullName),
      esc(a.serviceType),
      esc(a.rpoLocation),
      esc(a.status),
      esc(a.profile.permanentAddress.policeStation),
      esc(a.geoVerification?.verified ? a.geoVerification.distanceKm : "UNVERIFIED"),
      esc(a.feePayment?.status || "UNPAID"),
      esc(a.appointment?.tokenNumber || "NONE"),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `passport_queue_${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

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

  const handleUpdatePoliceCase = async (
    status:
      | "FIELD_VISIT_SCHEDULED_SIMULATED"
      | "CLEAR_SIMULATED"
      | "ADVERSE_FLAGGED_SIMULATED"
  ) => {
    setIsProcessing(true);
    try {
      const res = await fetch(`/api/applications/${activeApp.id}/police-case`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-actor-role": "OPERATOR",
          "x-actor-id": "op_402",
        },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error);

      showToast({
        type: status === "ADVERSE_FLAGGED_SIMULATED" ? "error" : "success",
        title: "Police Case Updated",
        description: `${activeApp.policeVerification?.caseId} marked ${status.replace(/_SIMULATED/g, "").replace(/_/g, " ")}.`,
      });
      onRefresh();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Police Case Update Failed",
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
      <div className="p-12 text-center bg-white rounded-lg border border-neutral-200">
        <p className="text-xs text-neutral-500">No applications in queue.</p>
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
    <div className="space-y-4">
      {/* Header & Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white px-5 py-4 rounded-lg border border-neutral-200">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900 tracking-tight">
            Verification &amp; Audit Queue
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Officer: Vikram Joshi (OP-402) • Regional Passport Desk
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ARN, name, RPO..."
              className="pl-8 pr-3 py-1.5 text-xs border border-neutral-200 rounded-md focus:outline-none focus:border-[#132B47] w-full sm:w-52 text-neutral-900 placeholder:text-neutral-400"
            />
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {[
              { key: "ALL", label: "All" },
              { key: "SUBMITTED", label: "Submitted" },
              { key: "FLAGGED", label: "Flagged" },
              { key: "ADDITIONAL_INFO_REQUESTED", label: "Clarification" },
              { key: "APPROVED", label: "Approved" },
            ].map((f) => (
              <button
                key={f.key}
                onClick={() => setStatusFilter(f.key)}
                className={`px-2.5 py-1.5 text-[11px] rounded-md font-medium transition-colors tabular-nums ${
                  statusFilter === f.key
                    ? "bg-[#132B47] text-white"
                    : "bg-neutral-100 text-neutral-600 hover:text-neutral-900"
                }`}
              >
                {f.label} ({filterCounts[f.key] ?? 0})
              </button>
            ))}

            <button
              type="button"
              onClick={handleExportQueueCsv}
              className="px-2.5 py-1.5 text-[11px] rounded-md border border-neutral-200 hover:bg-neutral-50 text-neutral-700 font-medium inline-flex items-center gap-1 transition-colors ml-1"
              title="Export filtered applications to CSV"
            >
              <Download className="w-3 h-3 text-neutral-500" />
              CSV
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Queue */}
        <div className="lg:col-span-4 bg-white rounded-lg border border-neutral-200 overflow-hidden h-fit">
          <div className="px-4 py-3 border-b border-neutral-200 bg-neutral-50/70 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Queue
            </span>
            <span className="text-[11px] font-mono font-medium text-neutral-700 tabular-nums">
              {filteredApps.length}
            </span>
          </div>

          {filteredApps.length === 0 ? (
            <div className="py-10 text-center text-xs text-neutral-400">
              No matching applications.
            </div>
          ) : (
            <div className="divide-y divide-neutral-200/80">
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
                    className={`px-4 py-3 text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-blue-50/30 border-l-2 border-l-[#132B47]"
                        : "hover:bg-neutral-50/80"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-neutral-900 truncate">
                        {app.profile.fullName}
                      </span>
                      {hasFlag && (
                        <span className="text-[10px] font-medium text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 shrink-0">
                          Flagged
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-neutral-500 text-[11px] mt-1.5">
                      <span className="font-mono tabular-nums">{app.id}</span>
                      <StatusBadge status={app.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Detail Panel */}
        <div className="lg:col-span-8 space-y-4">
          {/* Active Application Summary */}
          <div className="bg-white rounded-lg border border-neutral-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="font-semibold text-sm text-neutral-900">
                  {activeApp.profile.fullName}
                </h3>
                <span className="font-mono text-xs text-neutral-700 bg-neutral-100 border border-neutral-200 px-2 py-0.5 rounded tabular-nums">
                  {activeApp.id}
                </span>
                <StatusBadge status={activeApp.status} />
              </div>
              <p className="text-xs text-neutral-500 mt-1">
                {activeApp.serviceType.replace(/_/g, " ")} • {activeApp.rpoLocation} •{" "}
                {activeApp.bookletType.replace("_", " ")}
              </p>
            </div>

            <div className="text-xs text-neutral-500 flex flex-col sm:items-end gap-1.5">
              <span className="text-[11px] tabular-nums">
                {activeApp.submittedAt
                  ? `Submitted ${new Date(activeApp.submittedAt).toLocaleDateString()}`
                  : "Not submitted yet"}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-medium border tabular-nums ${
                    activeApp.feePayment?.status === "PAID_SIMULATED" ||
                    activeApp.feePayment?.status === "PAID_LIVE_PHONEPE"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-neutral-50 text-neutral-600 border-neutral-200"
                  }`}
                >
                  {activeApp.feePayment?.status === "PAID_SIMULATED" ||
                  activeApp.feePayment?.status === "PAID_LIVE_PHONEPE"
                    ? `Fee Paid ₹${activeApp.feePayment.totalAmountInr}`
                    : "Fee Unpaid"}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-medium border font-mono tabular-nums ${
                    activeApp.appointment
                      ? "bg-blue-50 text-[#0B47A8] border-blue-200"
                      : "bg-neutral-50 text-neutral-600 border-neutral-200"
                  }`}
                >
                  {activeApp.appointment
                    ? `Slot: ${activeApp.appointment.tokenNumber}`
                    : "No PSK Slot"}
                </span>
                {activeApp.geoVerification?.verified && (
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=${activeApp.geoVerification.applicantLat},${activeApp.geoVerification.applicantLng}&destination=${activeApp.geoVerification.policeStationLat},${activeApp.geoVerification.policeStationLng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-0.5 rounded-md text-[10px] font-medium border bg-emerald-50 text-emerald-700 border-emerald-200 hover:underline"
                  >
                    Map Verified ({activeApp.geoVerification.distanceKm} km to PS)
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Pre-Verification Agent Assistant */}
          <AiVerificationPanel
            application={activeApp}
            onRefresh={onRefresh}
            onApplySuggestedRemark={(r) => setRemarks(r)}
          />

          {/* Geo-Jurisdiction & Police Verification Card */}
          <div className="bg-white rounded-lg border border-neutral-200 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#132B47] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-neutral-900 flex items-center gap-2 flex-wrap">
                  <span>Police Jurisdiction: {activeApp.profile.permanentAddress.policeStation}</span>
                  {activeApp.geoVerification?.verified ? (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Map Verified ({activeApp.geoVerification.distanceKm} km)
                    </span>
                  ) : (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                      Not Map-Verified
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-neutral-500 font-mono mt-0.5 tabular-nums">
                  {activeApp.geoVerification?.verified
                    ? `Coords: ${activeApp.geoVerification.applicantLat.toFixed(4)}, ${activeApp.geoVerification.applicantLng.toFixed(4)} • Checksum: ${activeApp.geoVerification.verificationChecksum.slice(0, 14)}...`
                    : `${activeApp.profile.permanentAddress.city}, ${activeApp.profile.permanentAddress.pincode}`}
                </div>
              </div>
            </div>

            {activeApp.geoVerification?.verified && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&origin=${activeApp.geoVerification.applicantLat},${activeApp.geoVerification.applicantLng}&destination=${activeApp.geoVerification.policeStationLat},${activeApp.geoVerification.policeStationLng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-md border border-neutral-200 hover:bg-neutral-50 text-[#0B47A8] text-[11px] font-medium inline-flex items-center gap-1 self-start sm:self-auto shrink-0"
              >
                Inspect Route <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          {/* Side-by-Side Reconciliation Table */}
          <div className="bg-white rounded-lg border border-neutral-200 p-5 space-y-4">
            <h4 className="font-semibold text-[11px] text-neutral-500 uppercase tracking-wider">
              Demographic Cross-Verification
            </h4>

            <div className="overflow-x-auto border border-neutral-200 rounded-md">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-neutral-50 border-b border-neutral-200 text-neutral-500 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3.5">Field</th>
                    <th className="py-2.5 px-3.5">Self-Reported</th>
                    <th className="py-2.5 px-3.5">DigiLocker Issuer Record</th>
                    <th className="py-2.5 px-3.5">Reconciliation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200/80">
                  <tr>
                    <td className="py-2.5 px-3.5 font-medium text-neutral-500">Full Name</td>
                    <td className="py-2.5 px-3.5 text-neutral-900 font-medium">
                      {activeApp.profile.fullName}
                    </td>
                    <td className="py-2.5 px-3.5 text-neutral-900">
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
                        <span className="text-[11px] text-neutral-400">Awaiting fetch</span>
                      ) : activeApp.flags.hasNameMismatch ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                          Name variation
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          <Check className="w-3 h-3" /> Exact match
                        </span>
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2.5 px-3.5 font-medium text-neutral-500">Date of Birth</td>
                    <td className="py-2.5 px-3.5 text-neutral-900 font-mono tabular-nums">
                      {activeApp.profile.dateOfBirth}
                    </td>
                    <td className="py-2.5 px-3.5 text-neutral-900 font-mono tabular-nums">
                      {aadhaarDoc ? aadhaarDoc.metadata?.dobInDoc : "—"}
                    </td>
                    <td className="py-2.5 px-3.5">
                      {!aadhaarDoc ? (
                        <span className="text-[11px] text-neutral-400">Awaiting fetch</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          <Check className="w-3 h-3" /> Verified
                        </span>
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2.5 px-3.5 font-medium text-neutral-500">Aadhaar Ref</td>
                    <td className="py-2.5 px-3.5 font-mono text-neutral-800 tabular-nums">
                      {activeApp.profile.aadhaarNumberMasked}
                    </td>
                    <td className="py-2.5 px-3.5 font-mono text-neutral-800 tabular-nums">
                      {aadhaarDoc?.documentNumberMasked || "—"}
                    </td>
                    <td className="py-2.5 px-3.5">
                      {aadhaarDoc ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          <Check className="w-3 h-3" /> Signed
                        </span>
                      ) : (
                        <span className="text-[11px] text-neutral-400">—</span>
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2.5 px-3.5 font-medium text-neutral-500">Address</td>
                    <td className="py-2.5 px-3.5 text-neutral-900 leading-snug">
                      {activeApp.profile.permanentAddress.street},{" "}
                      {activeApp.profile.permanentAddress.city}
                    </td>
                    <td className="py-2.5 px-3.5 text-neutral-900 leading-snug">
                      {aadhaarDoc?.metadata?.addressInDoc || "—"}
                    </td>
                    <td className="py-2.5 px-3.5">
                      {aadhaarDoc ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          <Check className="w-3 h-3" /> Verified
                        </span>
                      ) : (
                        <span className="text-[11px] text-neutral-400">—</span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Documents Checklist Inspection */}
            {activeApp.documents.length > 0 && (
              <div className="pt-1 space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 block">
                  Attached Proofs ({activeApp.documents.length})
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeApp.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between px-3 py-2.5 rounded-md border border-neutral-200 text-xs hover:bg-neutral-50 transition-colors"
                    >
                      <label className="flex items-center gap-2 cursor-pointer flex-1 truncate">
                        <input
                          type="checkbox"
                          checked={checkedDocs.includes(doc.id)}
                          onChange={() => toggleDocChecked(doc.id)}
                          className="rounded border-neutral-300 text-[#132B47]"
                        />
                        <span className="font-medium text-neutral-800 truncate">
                          {doc.title}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setInspectDoc(doc)}
                        className="text-[11px] text-[#132B47] hover:underline font-medium ml-2 shrink-0 inline-flex items-center gap-1"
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
              <div className="pt-4 border-t border-neutral-200 space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-neutral-800">
                      Official Audit Remarks (Required)
                    </label>
                    <span className="text-[10px] text-neutral-400">
                      Logged permanently in SHA-256 audit ledger
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Enter audit decision rationale..."
                    className="w-full text-xs p-2.5 border border-neutral-300 rounded-md focus:outline-none focus:border-[#132B47] text-neutral-900"
                  />
                  {/* Quick Presets */}
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {REMARK_PRESETS.map((preset, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setRemarks(preset)}
                        className="text-[10px] px-2 py-1 rounded-md bg-neutral-100 hover:bg-neutral-200 text-neutral-700 transition-colors truncate max-w-xs"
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
                    className="px-4 py-2 rounded-md bg-[#132B47] hover:bg-[#1B3B61] text-white text-xs font-medium transition-colors disabled:opacity-40"
                  >
                    Approve Application
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDecision("ADDITIONAL_INFO_REQUESTED")}
                    disabled={isProcessing || !remarks.trim()}
                    className="px-4 py-2 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium transition-colors disabled:opacity-40"
                  >
                    Request Clarification
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDecision("REJECTED")}
                    disabled={isProcessing || !remarks.trim()}
                    className="px-4 py-2 rounded-md border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-medium transition-colors disabled:opacity-40"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ) : (
              <div className="pt-3 border-t border-neutral-200 text-xs text-neutral-500">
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
              <div className="mt-3 p-3.5 rounded-lg bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-neutral-600" />
                  <span className="text-neutral-800 font-medium">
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
                  className="px-3.5 py-1.5 rounded-md bg-[#132B47] text-white text-xs font-medium hover:bg-[#1B3B61] inline-flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <span>Advance to Police Check</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {activeApp.policeVerification && (
              <div className="mt-3 p-3.5 rounded-lg bg-teal-50/50 border border-teal-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-neutral-900 flex items-center gap-2 flex-wrap">
                    <span>
                      Police Case {activeApp.policeVerification.caseId} (
                      {activeApp.policeVerification.policeStation})
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-teal-200 text-teal-800">
                      {activeApp.policeVerification.status.replace(/_SIMULATED/g, "")}
                    </span>
                  </div>
                  <div className="text-[11px] text-neutral-600 mt-0.5">
                    Assigned: {activeApp.policeVerification.officerAssigned} &middot;{" "}
                    {activeApp.policeVerification.verificationMode.replace(/_/g, " ")}
                  </div>
                </div>

                {activeApp.policeVerification.status !== "CLEAR_SIMULATED" && (
                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    {activeApp.policeVerification.status === "INITIATED_SIMULATED" && (
                      <button
                        type="button"
                        onClick={() => handleUpdatePoliceCase("FIELD_VISIT_SCHEDULED_SIMULATED")}
                        disabled={isProcessing}
                        className="px-2.5 py-1.5 rounded-md border border-teal-300 bg-white hover:bg-teal-50 text-teal-900 text-[11px] font-medium"
                      >
                        Schedule Field Visit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleUpdatePoliceCase("CLEAR_SIMULATED")}
                      disabled={isProcessing}
                      className="px-2.5 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-medium"
                    >
                      Mark Police Clear (Sim)
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeApp.status === "POLICE_VERIFICATION_SIMULATED" && (
              <div className="mt-3 p-3.5 rounded-lg bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Printer className="w-4 h-4 text-neutral-600" />
                  <span className="text-neutral-800 font-medium">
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
                  className="px-3.5 py-1.5 rounded-md bg-[#132B47] text-white text-xs font-medium hover:bg-[#1B3B61] inline-flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <span>Advance to Printing</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {activeApp.status === "PASSPORT_PRINTED_SIMULATED" && (
              <div className="mt-3 p-3.5 rounded-lg bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-neutral-600" />
                  <span className="text-neutral-800 font-medium">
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
                  className="px-3.5 py-1.5 rounded-md bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 inline-flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <span>Simulate Dispatch</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Past Reviews History */}
            {activeApp.operatorReviews.length > 0 && (
              <div className="pt-4 border-t border-neutral-200 space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 block">
                  Review Decision History
                </span>
                <div className="space-y-1.5">
                  {activeApp.operatorReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-3 rounded-md bg-neutral-50 border border-neutral-200 text-xs flex items-start justify-between gap-2"
                    >
                      <div>
                        <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-neutral-600" />
                          {rev.operatorName} •{" "}
                          <span className="text-[#132B47]">
                            {rev.decision.replace(/_/g, " ")}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-600 mt-0.5">{rev.remarks}</p>
                      </div>
                      <span className="text-[10px] font-mono text-neutral-400 whitespace-nowrap tabular-nums">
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
