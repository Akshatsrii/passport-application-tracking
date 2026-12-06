"use client";

import React, { useState } from "react";
import { AiVerificationReport, PassportApplication } from "@/types";
import { useToast } from "@/components/ui/Toast";
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
} from "lucide-react";

interface AiVerificationPanelProps {
  application: PassportApplication;
  onRefresh: () => void;
  onApplySuggestedRemark?: (remark: string) => void;
}

export const AiVerificationPanel: React.FC<AiVerificationPanelProps> = ({
  application,
  onRefresh,
  onApplySuggestedRemark,
}) => {
  const { showToast } = useToast();
  const [running, setRunning] = useState(false);

  const report: AiVerificationReport | undefined = application.aiVerification;

  const handleRunAgent = async () => {
    setRunning(true);
    try {
      const res = await fetch(`/api/applications/${application.id}/ai-verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);

      showToast({
        type: "success",
        title: "Verification Check Complete",
        description: `${json.data.report.overallVerdict.replace(/_/g, " ")} (${json.data.report.confidenceScore}% confidence).`,
      });
      onRefresh();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Verification Failed",
        description: err.message,
      });
    } finally {
      setRunning(false);
    }
  };

  const riskBadgeClass =
    report?.riskLevel === "LOW"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : report?.riskLevel === "MEDIUM"
      ? "bg-amber-50 text-amber-800 border-amber-200"
      : "bg-rose-50 text-rose-700 border-rose-200";

  return (
    <section className="bg-white rounded-lg border border-neutral-200 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-100">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-semibold text-xs text-neutral-900">
              Automated Pre-Verification Report
            </h4>
            {report && (
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-medium border tabular-nums ${riskBadgeClass}`}
              >
                {report.riskLevel} Risk &middot; {report.confidenceScore}% Confidence
              </span>
            )}
          </div>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            Cryptographic signature check, fuzzy name reconciliation &amp; jurisdiction audit
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunAgent}
          disabled={running}
          className="px-3 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 self-start sm:self-auto shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-neutral-500 ${running ? "animate-spin" : ""}`} />
          <span>{running ? "Running..." : report ? "Re-run Check" : "Run Verification"}</span>
        </button>
      </div>

      {!report ? (
        <div className="py-5 px-4 rounded-md bg-neutral-50 border border-dashed border-neutral-200 text-center space-y-1">
          <p className="text-xs font-medium text-neutral-700">
            No automated verification report generated yet
          </p>
          <p className="text-[11px] text-neutral-500">
            Runs automatically when DigiLocker records are fetched, or click &ldquo;Run Verification&rdquo; anytime.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Executive Summary Row */}
          <div className="px-3.5 py-2.5 rounded-md bg-neutral-50 border border-neutral-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-neutral-900">
                {report.overallVerdict.replace(/_/g, " ")}
              </span>
              <p className="text-[11px] text-neutral-600 mt-0.5 leading-relaxed">
                {report.summary}
              </p>
            </div>
            <div className="text-[11px] font-mono text-neutral-500 shrink-0 tabular-nums">
              Name Match: <strong className="text-neutral-900">{report.nameSimilarityScore}%</strong>
            </div>
          </div>

          {/* Checks List */}
          <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-md">
            {report.checks.map((chk) => (
              <div
                key={chk.id}
                className="px-3.5 py-2.5 bg-white flex items-start justify-between gap-3 text-xs"
              >
                <div className="flex items-start gap-2.5">
                  {chk.status === "PASS" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : chk.status === "WARN" ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-medium text-neutral-900">{chk.label}</div>
                    <p className="text-[11px] text-neutral-500 mt-0.5 leading-snug">
                      {chk.detail}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-neutral-400 shrink-0 tabular-nums">
                  {chk.confidence}%
                </span>
              </div>
            ))}
          </div>

          {/* Operator Helper */}
          {onApplySuggestedRemark && (
            <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
              <span className="text-neutral-500 truncate">
                Suggested Note: &ldquo;{report.suggestedOperatorRemarks}&rdquo;
              </span>
              <button
                type="button"
                onClick={() => onApplySuggestedRemark(report.suggestedOperatorRemarks)}
                className="px-2.5 py-1 rounded border border-neutral-200 hover:bg-neutral-50 text-neutral-700 font-medium shrink-0 self-start sm:self-auto"
              >
                Use Suggested Note
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
