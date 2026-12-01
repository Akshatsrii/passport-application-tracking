"use client";

import React from "react";
import { ApplicationStatus } from "@/types";

const STATUS_STYLES: Record<
  ApplicationStatus,
  { label: string; badgeClass: string; dotClass: string; simulated?: boolean }
> = {
  DRAFT: {
    label: "Draft",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    dotClass: "bg-slate-400",
  },
  DOCUMENTS_PENDING: {
    label: "Documents Pending",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
  },
  CONSENT_GRANTED: {
    label: "Consent Granted",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    dotClass: "bg-sky-500",
  },
  DOCUMENTS_FETCHED: {
    label: "Documents Verified",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
    dotClass: "bg-indigo-500",
  },
  SUBMITTED: {
    label: "Submitted",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
    dotClass: "bg-blue-600",
  },
  UNDER_OPERATOR_REVIEW: {
    label: "Under Review",
    badgeClass: "bg-violet-50 text-violet-800 border-violet-200",
    dotClass: "bg-violet-600",
  },
  ADDITIONAL_INFO_REQUESTED: {
    label: "Action Required",
    badgeClass: "bg-orange-50 text-orange-800 border-orange-200",
    dotClass: "bg-orange-500",
  },
  APPROVED: {
    label: "Approved",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-600",
  },
  REJECTED: {
    label: "Rejected",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
    dotClass: "bg-rose-600",
  },
  POLICE_VERIFICATION_SIMULATED: {
    label: "Police Verification",
    badgeClass: "bg-teal-50 text-teal-800 border-teal-200",
    dotClass: "bg-teal-600",
    simulated: true,
  },
  PASSPORT_PRINTED_SIMULATED: {
    label: "Booklet Printed",
    badgeClass: "bg-cyan-50 text-cyan-800 border-cyan-200",
    dotClass: "bg-cyan-600",
    simulated: true,
  },
  DISPATCHED_SIMULATED: {
    label: "Dispatched",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-600",
    simulated: true,
  },
};

export const StatusBadge: React.FC<{ status: ApplicationStatus; size?: "sm" | "md" }> = ({
  status,
  size = "sm",
}) => {
  const cfg = STATUS_STYLES[status] || STATUS_STYLES.DRAFT;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${cfg.badgeClass} ${
        size === "sm" ? "px-2.5 py-0.5 text-[11px]" : "px-3 py-1 text-xs"
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dotClass}`} />
      <span>{cfg.label}</span>
      {cfg.simulated && (
        <span className="text-[9px] uppercase tracking-wider opacity-70 font-semibold">
          • Sim
        </span>
      )}
    </span>
  );
};
