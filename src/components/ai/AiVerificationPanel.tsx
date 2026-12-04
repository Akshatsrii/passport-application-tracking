"use client";

import React, { useState } from "react";
import { AiVerificationReport, PassportApplication } from "@/types";
import { useToast } from "@/components/ui/Toast";
import {
  Bot,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Sparkles,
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
        title: "AI Forensic Verification Complete",
        description: `Verdict: ${json.data.report.overallVerdict.replace(/_/g, " ")} (${json.data.report.confidenceScore}% confidence).`,
      });
      onRefresh();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "AI Agent Error",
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
    <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-xs text-slate-900 uppercase tracking-wider">
                AI Verification Agent
              </h4>
              {report && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${riskBadgeClass}`}
                >
                  {report.riskLevel} RISK • {report.confidenceScore}% Confidence
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Automated fuzzy demographic matching, signature audit &amp; ECNR eligibility check
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRunAgent}
          disabled={running}
          className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 self-start sm:self-auto shrink-0"
        >
          {running ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-blue-300" />
          )}
          <span>
            {running ? "Analyzing..." : report ? "Re-run AI Check" : "Run AI Verification"}
          </span>
        </button>
      </div>

      {!report ? (
        <div className="p-4 rounded-lg bg-slate-50/70 border border-dashed border-slate-200 text-center space-y-1">
          <p className="text-xs font-medium text-slate-700">
            AI Forensic Audit has not been run on {application.id} yet.
          </p>
          <p className="text-[11px] text-slate-500">
            Click &ldquo;Run AI Verification&rdquo; (or link DigiLocker) to verify SHA-256 checksums, name similarity, DOB, and address jurisdiction.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Summary Banner */}
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div className="font-semibold text-slate-900">
                Verdict: {report.overallVerdict.replace(/_/g, " ")}
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">{report.summary}</p>
            </div>
            <div className="text-[11px] font-mono text-slate-500 shrink-0">
              Name Match: <strong className="text-slate-900">{report.nameSimilarityScore}%</strong>
            </div>
          </div>

          {/* Checks Breakdown */}
          <div className="grid grid-cols-1 gap-2">
            {report.checks.map((chk) => (
              <div
                key={chk.id}
                className="p-2.5 rounded-lg border border-slate-200/80 bg-white flex items-start justify-between gap-3 text-xs"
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
                    <div className="font-semibold text-slate-800">{chk.label}</div>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      {chk.detail}
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                  {chk.confidence}%
                </span>
              </div>
            ))}
          </div>

          {/* Operator Helper */}
          {onApplySuggestedRemark && (
            <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-500 truncate">
                AI Remark: &ldquo;{report.suggestedOperatorRemarks}&rdquo;
              </span>
              <button
                type="button"
                onClick={() => onApplySuggestedRemark(report.suggestedOperatorRemarks)}
                className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium shrink-0 self-start sm:self-auto"
              >
                Use AI Remark
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
