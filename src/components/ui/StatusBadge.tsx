"use client";

import React from "react";
import { ApplicationStatus } from "@/types";

const STATUS_STYLES: Record<
  ApplicationStatus,
  { label: string; badgeClass: string; dotClass: string; simulated?: boolean }
> = {
  DRAFT: {
    label: "Draft",
    badgeClass: "bg-neutral-100 text-neutral-700 border-neutral-200",
    dotClass: "bg-neutral-400",
  },
  DOCUMENTS_PENDING: {
    label: "Documents Pending",
    badgeClass: "bg-amber-50/90 text-amber-800 border-amber-200/80",
    dotClass: "bg-amber-500",
  },
  CONSENT_GRANTED: {
    label: "Consent Active",
    badgeClass: "bg-sky-50/90 text-sky-800 border-sky-200/80",
    dotClass: "bg-sky-600",
  },
  DOCUMENTS_FETCHED: {
    label: "Docs Verified",
    badgeClass: "bg-indigo-50/90 text-indigo-800 border-indigo-200/80",
    dotClass: "bg-indigo-600",
  },
  SUBMITTED: {
    label: "Submitted",
    badgeClass: "bg-blue-50/90 text-blue-800 border-blue-200/80",
    dotClass: "bg-blue-600",
  },
  UNDER_OPERATOR_REVIEW: {
    label: "Under Review",
    badgeClass: "bg-violet-50/90 text-violet-800 border-violet-200/80",
    dotClass: "bg-violet-600",
  },
  ADDITIONAL_INFO_REQUESTED: {
    label: "Clarification Needed",
    badgeClass: "bg-orange-50/90 text-orange-800 border-orange-200/80",
    dotClass: "bg-orange-500",
  },
  APPROVED: {
    label: "Approved",
    badgeClass: "bg-emerald-50/90 text-emerald-800 border-emerald-200/80",
    dotClass: "bg-emerald-600",
  },
  REJECTED: {
    label: "Rejected",
    badgeClass: "bg-rose-50/90 text-rose-800 border-rose-200/80",
    dotClass: "bg-rose-600",
  },
  POLICE_VERIFICATION_SIMULATED: {
    label: "Police Verification",
    badgeClass: "bg-teal-50/90 text-teal-800 border-teal-200/80",
    dotClass: "bg-teal-600",
    simulated: true,
  },
  PASSPORT_PRINTED_SIMULATED: {
    label: "Booklet Printed",
    badgeClass: "bg-cyan-50/90 text-cyan-800 border-cyan-200/80",
    dotClass: "bg-cyan-600",
    simulated: true,
  },
  DISPATCHED_SIMULATED: {
    label: "Dispatched",
    badgeClass: "bg-emerald-50/90 text-emerald-800 border-emerald-200/80",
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
      className={`inline-flex items-center gap-1.5 rounded-md border font-medium whitespace-nowrap ${cfg.badgeClass} ${
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dotClass}`} />
      <span>{cfg.label}</span>
      {cfg.simulated && (
        <span className="text-[9px] uppercase tracking-wider opacity-65 font-semibold">
          Sim
        </span>
      )}
    </span>
  );
};
