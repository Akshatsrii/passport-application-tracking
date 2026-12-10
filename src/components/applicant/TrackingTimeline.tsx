"use client";

import React, { useState, useEffect } from "react";
import {
  Check,
  Truck,
  ChevronDown,
  ChevronUp,
  History,
  ShieldCheck,
  Copy,
} from "lucide-react";
import { ApplicationStatus, AuditLog, PassportApplication } from "@/types";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface TrackingTimelineProps {
  application: PassportApplication;
}

interface PrimaryStage {
  id: string;
  label: string;
  description: string;
  isComplete: (status: ApplicationStatus) => boolean;
  isCurrent: (status: ApplicationStatus) => boolean;
}

const PRIMARY_STAGES: PrimaryStage[] = [
  {
    id: "draft",
    label: "Profile & Draft",
    description: "Demographics saved",
    isComplete: (s) => s !== "DRAFT",
    isCurrent: (s) => s === "DRAFT",
  },
  {
    id: "documents",
    label: "DigiLocker KYC",
    description: "Verified records",
    isComplete: (s) =>
      [
        "DOCUMENTS_FETCHED",
        "SUBMITTED",
        "UNDER_OPERATOR_REVIEW",
        "ADDITIONAL_INFO_REQUESTED",
        "APPROVED",
        "POLICE_VERIFICATION_SIMULATED",
        "PASSPORT_PRINTED_SIMULATED",
        "DISPATCHED_SIMULATED",
      ].includes(s),
    isCurrent: (s) => s === "DOCUMENTS_PENDING" || s === "CONSENT_GRANTED",
  },
  {
    id: "submitted",
    label: "Lodged",
    description: "In review queue",
    isComplete: (s) =>
      [
        "UNDER_OPERATOR_REVIEW",
        "ADDITIONAL_INFO_REQUESTED",
        "APPROVED",
        "POLICE_VERIFICATION_SIMULATED",
        "PASSPORT_PRINTED_SIMULATED",
        "DISPATCHED_SIMULATED",
      ].includes(s),
    isCurrent: (s) => s === "SUBMITTED",
  },
  {
    id: "review",
    label: "Operator Audit",
    description: "Cross-check",
    isComplete: (s) =>
      [
        "APPROVED",
        "POLICE_VERIFICATION_SIMULATED",
        "PASSPORT_PRINTED_SIMULATED",
        "DISPATCHED_SIMULATED",
      ].includes(s),
    isCurrent: (s) =>
      s === "UNDER_OPERATOR_REVIEW" || s === "ADDITIONAL_INFO_REQUESTED",
  },
  {
    id: "dispatched",
    label: "Fulfillment",
    description: "Police & Dispatch (Sim)",
    isComplete: (s) => s === "DISPATCHED_SIMULATED",
    isCurrent: (s) =>
      s === "APPROVED" ||
      s === "POLICE_VERIFICATION_SIMULATED" ||
      s === "PASSPORT_PRINTED_SIMULATED",
  },
];

export const TrackingTimeline: React.FC<TrackingTimelineProps> = ({ application }) => {
  const [showActivity, setShowActivity] = useState(false);
  const [appLogs, setAppLogs] = useState<AuditLog[]>([]);
  const [copiedTracking, setCopiedTracking] = useState(false);
  const currentStatus = application.status;
  const isRejected = currentStatus === "REJECTED";

  useEffect(() => {
    if (!showActivity) return;
    fetch(`/api/audit-logs?applicationId=${application.id}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setAppLogs(json.data);
      })
      .catch(() => {});
  }, [showActivity, application.id, application.updatedAt]);

  const completedCount = PRIMARY_STAGES.filter((s) => s.isComplete(currentStatus)).length;
  const progressPct = isRejected
    ? 75
    : Math.min(100, Math.round((completedCount / (PRIMARY_STAGES.length - 1)) * 100));

  return (
    <section className="bg-white rounded-lg border border-neutral-200 p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-neutral-100 gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-xs font-semibold text-neutral-900">
              Application Lifecycle
            </h3>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 border border-neutral-200/70">
              {application.id}
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            {application.rpoLocation} &middot; {application.serviceType.replace(/_/g, " ")} &middot;{" "}
            {application.bookletType.replace("_", " ")}
          </p>
        </div>

        <StatusBadge status={currentStatus} size="md" />
      </div>

      {/* Police Verification Case Banner */}
      {application.policeVerification && (
        <div className="mt-4 px-3.5 py-2.5 rounded-md bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
            <div>
              <span className="font-medium text-neutral-900">
                Police Case {application.policeVerification.caseId}
              </span>
              <span className="text-neutral-500 ml-2 text-[11px]">
                {application.policeVerification.policeStation} &middot;{" "}
                {application.policeVerification.officerAssigned}
              </span>
            </div>
          </div>
          <span className="text-[11px] font-medium text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200/70 self-start sm:self-auto">
            {application.policeVerification.status.replace(/_/g, " ")}
          </span>
        </div>
      )}

      {/* Dispatched Banner */}
      {application.trackingNumber && (
        <div className="mt-3 px-3.5 py-2.5 rounded-md bg-emerald-50/70 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Truck className="w-4 h-4 text-emerald-700 shrink-0" />
            <div>
              <span className="font-medium text-emerald-950">
                India Post SpeedPost Dispatched (Simulated)
              </span>
              <span className="font-mono text-emerald-800 ml-2 font-semibold">
                {application.trackingNumber}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(application.trackingNumber || "");
                setCopiedTracking(true);
                setTimeout(() => setCopiedTracking(false), 1800);
              }}
              className="px-2 py-0.5 rounded border border-emerald-300 bg-white hover:bg-emerald-100/70 text-[10px] font-medium text-emerald-800 inline-flex items-center gap-1"
            >
              <Copy className="w-3 h-3" />
              {copiedTracking ? "Copied" : "Copy"}
            </button>
          </div>
          <span className="text-[11px] text-emerald-800">Estimated delivery: 2–3 days</span>
        </div>
      )}

      {/* Minimal Stepper */}
      <div className="mt-6 mb-2">
        <div className="relative">
          <div className="hidden md:block absolute top-3.5 left-10 right-10 h-px bg-neutral-200 z-0" />
          <div
            className="hidden md:block absolute top-3.5 left-10 h-[2px] bg-[#132B47] z-0 transition-all duration-500"
            style={{ width: `calc(${progressPct}% - 2.5rem)` }}
          />

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative z-10">
            {PRIMARY_STAGES.map((stage, idx) => {
              const completed = stage.isComplete(currentStatus) && !isRejected;
              const current = stage.isCurrent(currentStatus) && !isRejected;

              return (
                <div key={stage.id} className="flex md:flex-col items-center gap-3 md:gap-2">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 transition-colors tabular-nums ${
                      completed
                        ? "bg-[#132B47] text-white"
                        : current
                        ? "bg-blue-700 text-white ring-4 ring-blue-50"
                        : "bg-white border border-neutral-300 text-neutral-400"
                    }`}
                  >
                    {completed ? <Check className="w-3.5 h-3.5" /> : <span>{idx + 1}</span>}
                  </div>

                  <div className="md:text-center">
                    <div
                      className={`text-xs font-medium ${
                        current
                          ? "text-blue-700 font-semibold"
                          : completed
                          ? "text-neutral-900"
                          : "text-neutral-400"
                      }`}
                    >
                      {stage.label}
                    </div>
                    <div className="text-[11px] text-neutral-500 mt-0.5">{stage.description}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer Toggle */}
      <div className="mt-5 pt-3 border-t border-neutral-100 flex items-center justify-between">
        <span className="text-[11px] text-neutral-400 tabular-nums">
          Updated {new Date(application.updatedAt).toLocaleString()}
        </span>
        <button
          onClick={() => setShowActivity(!showActivity)}
          className="text-xs font-medium text-neutral-600 hover:text-neutral-900 inline-flex items-center gap-1 transition-colors"
        >
          <History className="w-3.5 h-3.5" />
          <span>{showActivity ? "Hide Activity" : "Activity & Review Log"}</span>
          {showActivity ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {showActivity && (
        <div className="mt-3 pt-3 border-t border-neutral-100 space-y-3">
          {application.operatorReviews.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-neutral-500">Operator Decisions</div>
              {application.operatorReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-2.5 rounded-md bg-neutral-50 border border-neutral-200/80 text-xs flex items-start justify-between gap-2"
                >
                  <div>
                    <div className="font-medium text-neutral-900">
                      {rev.operatorName}{" "}
                      <span className="text-neutral-400">&middot;</span>{" "}
                      <span className="text-blue-700">{rev.decision.replace(/_/g, " ")}</span>
                    </div>
                    <p className="text-[11px] text-neutral-600 mt-0.5">{rev.remarks}</p>
                  </div>
                  <span className="text-[10px] text-neutral-400 tabular-nums whitespace-nowrap">
                    {new Date(rev.reviewedAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1">
            <div className="text-[11px] font-medium text-neutral-500">
              Audit Events ({appLogs.length})
            </div>
            <div className="divide-y divide-neutral-100 border border-neutral-200/80 rounded-md max-h-44 overflow-y-auto">
              {appLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between py-1.5 px-3 text-[11px] bg-white"
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="font-medium text-neutral-800">
                      {log.action.replace(/STATUS_TRANSITION_/g, "Moved to ")}
                    </span>
                    <span className="text-neutral-400">by {log.actorName}</span>
                  </div>
                  <span className="font-mono text-[10px] text-neutral-400 shrink-0 ml-2 tabular-nums">
                    {new Date(log.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
