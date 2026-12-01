"use client";

import React, { useState, useEffect } from "react";
import { AuditLog } from "@/types";
import {
  RefreshCw,
  Download,
  AlertTriangle,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  Search,
} from "lucide-react";

export const AuditTrailViewer: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [integrity, setIntegrity] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [filterAppId, setFilterAppId] = useState<string>("");
  const [isTampered, setIsTampered] = useState<boolean>(false);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const fetchLogs = async () => {
    setIsLoading(true);
    setIsTampered(false);
    try {
      const url = filterAppId
        ? `/api/audit-logs?applicationId=${encodeURIComponent(filterAppId.trim())}`
        : "/api/audit-logs";
      const res = await fetch(url);
      const json = await res.json();
      if (json.success) {
        setLogs(json.data);
        setIntegrity(json.integrity);
      }
    } catch (err) {
      console.error("Failed to load audit logs:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [filterAppId]);

  const handleSimulateTamper = () => {
    if (logs.length < 1) return;
    setIsTampered(true);
    const tamperedLogs = [...logs];
    const targetIdx = Math.floor(tamperedLogs.length / 2);
    tamperedLogs[targetIdx] = {
      ...tamperedLogs[targetIdx],
      checksum: "f83a000000000000000000000000000000000000000000000000000000000000",
      details: { ...tamperedLogs[targetIdx].details, unauthorizedModification: true },
    };
    setLogs(tamperedLogs);
    setIntegrity({
      isChainIntact: false,
      verifiedRecordsCount: tamperedLogs.length,
      corruptedLogId: tamperedLogs[targetIdx].id,
      algorithm: "SHA-256 Chained Hash Sequence",
      tamperDetail: `Hash mismatch at block ${tamperedLogs[targetIdx].id}. Chain integrity broken.`,
    });
  };

  const handleExportJson = () => {
    const dataStr =
      "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(logs, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `passport_audit_trail_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Cryptographic Audit Ledger
          </h2>
          <p className="text-xs text-slate-500">
            Append-only SHA-256 hash-chained log of every state change, consent, and review.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter by App ID..."
              value={filterAppId}
              onChange={(e) => setFilterAppId(e.target.value)}
              className="text-xs pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 w-44"
            />
          </div>
          <button
            onClick={fetchLogs}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                isLoading ? "animate-spin text-blue-600" : "text-slate-400"
              }`}
            />
            Refresh
          </button>
          <button
            onClick={handleExportJson}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            Export JSON
          </button>
        </div>
      </div>

      {/* Integrity Banner */}
      {integrity && (
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-xl border text-xs gap-3 ${
            integrity.isChainIntact
              ? "bg-white border-slate-200 text-slate-700 shadow-xs"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {integrity.isChainIntact ? (
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
            ) : (
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse shrink-0" />
            )}
            <div>
              <span className="font-semibold text-slate-900">
                {integrity.isChainIntact
                  ? "Cryptographic Chain Verified"
                  : "Tamper Warning: Hash Mismatch Detected"}
              </span>
              <span className="text-slate-500 ml-2">
                {integrity.isChainIntact
                  ? `${integrity.verifiedRecordsCount} sequential records validated.`
                  : integrity.tamperDetail}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {!isTampered ? (
              <button
                type="button"
                onClick={handleSimulateTamper}
                className="text-[11px] font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2 inline-flex items-center gap-1"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Simulate Tamper Attack
              </button>
            ) : (
              <button
                type="button"
                onClick={fetchLogs}
                className="text-[11px] font-semibold text-emerald-800 hover:text-emerald-950 inline-flex items-center gap-1 bg-emerald-100 px-2.5 py-1 rounded-md"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore Ledger Integrity
              </button>
            )}
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600 font-medium text-[11px]">
                <th className="py-2.5 px-3 w-8"></th>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Application</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Transition</th>
                <th className="py-2.5 px-3 font-mono">Checksum (SHA-256)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => {
                const isCorrupted =
                  !integrity?.isChainIntact && log.id === integrity?.corruptedLogId;
                const isExpanded = expandedLogId === log.id;

                return (
                  <React.Fragment key={log.id}>
                    <tr
                      onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                      className={`cursor-pointer transition-colors ${
                        isCorrupted
                          ? "bg-rose-50/80 font-medium"
                          : "hover:bg-slate-50/60"
                      }`}
                    >
                      <td className="py-2.5 px-3 text-slate-400">
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-500 font-mono text-[11px]">
                        {new Date(log.timestamp).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono text-slate-700">
                        {log.applicationId || "SYSTEM"}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                        <span className="font-medium">{log.actorName}</span>{" "}
                        <span className="text-[10px] text-slate-400">
                          ({log.actorRole.toLowerCase()})
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-medium text-slate-900">
                        {log.action.replace(/STATUS_TRANSITION_/g, "TRANSITION: ")}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {log.previousStatus && log.newStatus ? (
                          <span className="text-[11px] text-slate-500">
                            {log.previousStatus} &rarr;{" "}
                            <span className="text-slate-900 font-medium">
                              {log.newStatus}
                            </span>
                          </span>
                        ) : log.newStatus ? (
                          <span className="text-[11px] text-slate-900 font-medium">
                            {log.newStatus}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[10px]">
                        {isCorrupted ? (
                          <span className="text-rose-700 font-bold bg-rose-100 px-1.5 py-0.5 rounded">
                            {log.checksum.slice(0, 14)}... (BROKEN)
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            {log.checksum.slice(0, 14)}...
                          </span>
                        )}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={7} className="px-6 py-3 text-[11px] font-mono text-slate-600 space-y-1.5">
                          <div>
                            <strong className="text-slate-800">Block ID:</strong> {log.id} •{" "}
                            <strong className="text-slate-800">Prev Hash:</strong>{" "}
                            {log.prevChecksum?.slice(0, 24)}...
                          </div>
                          <div>
                            <strong className="text-slate-800">Curr Hash:</strong> {log.checksum}
                          </div>
                          <pre className="p-2.5 bg-white border border-slate-200 rounded-lg text-[10px] overflow-x-auto text-slate-700">
                            {JSON.stringify(log.details, null, 2)}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
