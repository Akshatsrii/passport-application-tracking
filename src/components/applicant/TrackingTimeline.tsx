"use client";

import React, { useState, useEffect } from "react";
import {
  Check,
  Clock,
  Truck,
  ChevronDown,
  ChevronUp,
  History,
  ShieldCheck,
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
    description: "Demographics entered",
    isComplete: (s) => s !== "DRAFT",
    isCurrent: (s) => s === "DRAFT",
  },
  {
    id: "documents",
    label: "DigiLocker KYC",
    description: "Consent & docs linked",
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
    description: "Queued for review",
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
    description: "Cross-check & approval",
    isComplete: (s) =>
      [
        "APPROVED",
        "POLICE_VERIFICATION_SIMULATED",
        "PASSPORT_PRINTED_SIMULATED",
        "DISPATCHED_SIMULATED",
      ].includes(s),
    isCurrent: (s) => s === "UNDER_OPERATOR_REVIEW" || s === "ADDITIONAL_INFO_REQUESTED",
  },
  {
    id: "dispatched",
    label: "Dispatch (Sim)",
    description: "Police check & SpeedPost",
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

  // Compute progress width percentage cleanly
  const completedCount = PRIMARY_STAGES.filter((s) => s.isComplete(currentStatus)).length;
  const progressPct = isRejected ? 75 : Math.min(100, Math.round((completedCount / (PRIMARY_STAGES.length - 1)) * 100));

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
              Application Progress
            </h3>
            <span className="font-mono text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200/60">
              {application.id}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {application.rpoLocation} • {application.serviceType.replace(/_/g, " ")} •{" "}
            {application.bookletType.replace("_", " ")}
          </p>
        </div>

        <StatusBadge status={currentStatus} size="md" />
      </div>

      {/* Police Verification Case Card */}
      {application.policeVerification && (
        <div className="mt-4 p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5">
            <div className="font-semibold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-teal-600" />
              <span>Police Verification Case: {application.policeVerification.caseId}</span>
              <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-teal-50 text-teal-800 border border-teal-200">
                {application.policeVerification.status.replace(/_/g, " ")}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 pl-6">
              {application.policeVerification.policeStation} •{" "}
              {application.policeVerification.officerAssigned} (
              {application.policeVerification.verificationMode.replace(/_/g, " ")})
            </p>
          </div>
          <span className="text-[10px] font-mono text-slate-400 pl-6 sm:pl-0">
            Updated {new Date(application.policeVerification.updatedAt).toLocaleDateString()}
          </span>
        </div>
      )}

      {/* Dispatched India Post Banner */}
      {application.trackingNumber && (
        <div className="mt-4 p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <Truck className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-semibold text-emerald-950 flex items-center gap-2">
                <span>Dispatched via India Post SpeedPost</span>
                <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">
                  SIMULATED
                </span>
              </div>
              <div className="font-mono text-xs text-emerald-800 mt-0.5">
                Tracking ID: <strong className="font-bold">{application.trackingNumber}</strong>
              </div>
            </div>
          </div>
          <span className="text-[11px] text-emerald-700 font-medium">
            Estimated delivery: 2–3 business days
          </span>
        </div>
      )}

      {/* Horizontal Stepper */}
      <div className="mt-6 mb-2">
        <div className="relative">
          {/* Background & Fill Track */}
          <div className="hidden md:block absolute top-4 left-10 right-10 h-0.5 bg-slate-200 z-0" />
          <div
            className="hidden md:block absolute top-4 left-10 h-0.5 bg-slate-900 z-0 transition-all duration-500"
            style={{ width: `calc(${progressPct}% - 2.5rem)` }}
          />

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative z-10">
            {PRIMARY_STAGES.map((stage, idx) => {
              const completed = stage.isComplete(currentStatus) && !isRejected;
              const current = stage.isCurrent(currentStatus) && !isRejected;

              return (
                <div
                  key={stage.id}
                  className="flex md:flex-col items-center gap-3 md:gap-2"
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 transition-all ${
                      completed
                        ? "bg-slate-900 text-white"
                        : current
                        ? "bg-blue-600 text-white ring-4 ring-blue-50"
                        : "bg-white border-2 border-slate-200 text-slate-400"
                    }`}
                  >
                    {completed ? (
                      <Check className="w-4 h-4" />
                    ) : current ? (
                      <Clock className="w-4 h-4" />
                    ) : (
                      <span>{idx + 1}</span>
                    )}
                  </div>

                  <div className="md:text-center">
                    <div
                      className={`text-xs font-semibold ${
                        current
                          ? "text-blue-700"
                          : completed
                          ? "text-slate-900"
                          : "text-slate-400"
                      }`}
                    >
                      {stage.label}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {stage.description}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Expandable Activity & Review History */}
      <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
        <span className="text-[11px] text-slate-400">
          Last updated {new Date(application.updatedAt).toLocaleString()}
        </span>
        <button
          onClick={() => setShowActivity(!showActivity)}
          className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 transition-colors"
        >
          <History className="w-3.5 h-3.5" />
          <span>{showActivity ? "Hide Activity Log" : "View Activity & Remarks"}</span>
          {showActivity ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {showActivity && (
        <div className="mt-3 pt-3 border-t border-slate-100 space-y-3">
          {application.operatorReviews.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                Operator Review Decisions
              </div>
              {application.operatorReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-start justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-slate-600" />
                      {rev.operatorName} —{" "}
                      <span className="text-blue-700">{rev.decision.replace(/_/g, " ")}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">{rev.remarks}</p>
                  </div>
                  <span className="text-[10px] text-slate-400 whitespace-nowrap">
                    {new Date(rev.reviewedAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
              Audit Events ({appLogs.length})
            </div>
            <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
              {appLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between py-1.5 px-2.5 rounded bg-slate-50/70 text-[11px]"
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                    <span className="font-medium text-slate-800">
                      {log.action.replace(/STATUS_TRANSITION_/g, "Moved to ")}
                    </span>
                    <span className="text-slate-400">by {log.actorName}</span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400 shrink-0 ml-2">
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
    </div>
  );
};
