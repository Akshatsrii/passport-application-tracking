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
      <div className="bg-white px-5 py-4 rounded-lg border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900 tracking-tight">
            Cryptographic Audit Ledger
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Append-only SHA-256 hash-chained log of every state change, consent, and review.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter by App ID..."
              value={filterAppId}
              onChange={(e) => setFilterAppId(e.target.value)}
              className="text-xs pl-8 pr-3 py-1.5 border border-neutral-200 rounded-md focus:outline-none focus:border-[#132B47] w-44 text-neutral-900 placeholder:text-neutral-400"
            />
          </div>
          <button
            onClick={fetchLogs}
            className="px-3 py-1.5 rounded-md border border-neutral-200 hover:bg-neutral-50 text-xs font-medium text-neutral-700 flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                isLoading ? "animate-spin text-[#132B47]" : "text-neutral-400"
              }`}
            />
            Refresh
          </button>
          <button
            onClick={handleExportJson}
            className="px-3 py-1.5 rounded-md border border-neutral-200 hover:bg-neutral-50 text-xs font-medium text-neutral-700 flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-neutral-500" />
            Export JSON
          </button>
        </div>
      </div>

      {/* Integrity Banner */}
      {integrity && (
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between px-4 py-3 rounded-lg border text-xs gap-3 ${
            integrity.isChainIntact
              ? "bg-white border-neutral-200 text-neutral-700"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {integrity.isChainIntact ? (
              <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse shrink-0" />
            )}
            <div>
              <span className="font-semibold text-neutral-900">
                {integrity.isChainIntact
                  ? "Cryptographic Chain Verified"
                  : "Tamper Warning: Hash Mismatch Detected"}
              </span>
              <span className="text-neutral-500 ml-2 tabular-nums">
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
                className="text-[11px] font-medium text-neutral-600 hover:text-neutral-900 underline underline-offset-2 inline-flex items-center gap-1"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Simulate Tamper Attack
              </button>
            ) : (
              <button
                type="button"
                onClick={fetchLogs}
                className="text-[11px] font-semibold text-emerald-800 hover:text-emerald-950 inline-flex items-center gap-1 bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-md"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore Ledger Integrity
              </button>
            )}
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-lg border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-neutral-500 font-semibold uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3 w-8"></th>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Application</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Transition</th>
                <th className="py-2.5 px-3 font-mono">Checksum (SHA-256)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200/80">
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
                          : "hover:bg-neutral-50/70"
                      }`}
                    >
                      <td className="py-2.5 px-3 text-neutral-400">
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-neutral-500 font-mono text-[11px] tabular-nums">
                        {new Date(log.timestamp).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono text-neutral-800">
                        {log.applicationId || "SYSTEM"}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-neutral-700">
                        <span className="font-medium text-neutral-900">{log.actorName}</span>{" "}
                        <span className="text-[10px] text-neutral-400">
                          ({log.actorRole.toLowerCase()})
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-medium text-neutral-900">
                        {log.action.replace(/STATUS_TRANSITION_/g, "TRANSITION: ")}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {log.previousStatus && log.newStatus ? (
                          <span className="text-[11px] text-neutral-500 font-mono">
                            {log.previousStatus} &rarr;{" "}
                            <span className="text-neutral-900 font-medium">
                              {log.newStatus}
                            </span>
                          </span>
                        ) : log.newStatus ? (
                          <span className="text-[11px] text-neutral-900 font-mono font-medium">
                            {log.newStatus}
                          </span>
                        ) : (
                          <span className="text-neutral-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[10px] tabular-nums">
                        {isCorrupted ? (
                          <span className="text-rose-700 font-bold bg-rose-100 border border-rose-200 px-1.5 py-0.5 rounded">
                            {log.checksum.slice(0, 14)}... (BROKEN)
                          </span>
                        ) : (
                          <span className="text-neutral-500">
                            {log.checksum.slice(0, 14)}...
                          </span>
                        )}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-neutral-50/70">
                        <td colSpan={7} className="px-6 py-3 text-[11px] font-mono text-neutral-600 space-y-1.5">
                          <div>
                            <strong className="text-neutral-900">Block ID:</strong> {log.id} •{" "}
                            <strong className="text-neutral-900">Prev Hash:</strong>{" "}
                            {log.prevChecksum?.slice(0, 24)}...
                          </div>
                          <div>
                            <strong className="text-neutral-900">Curr Hash:</strong> {log.checksum}
                          </div>
                          <pre className="p-2.5 bg-white border border-neutral-200 rounded-md text-[10px] overflow-x-auto text-neutral-700">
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
