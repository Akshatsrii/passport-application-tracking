"use client";

import React, { useState } from "react";
import { X, Search, ShieldCheck, Calendar, Truck } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ApplicationStatus } from "@/types";

interface TrackArnModalProps {
  isOpen: boolean;
  onClose: () => void;
  requireDob?: boolean;
}

interface TrackResult {
  id: string;
  applicantMasked: string;
  status: ApplicationStatus;
  serviceType: string;
  bookletType: string;
  rpoLocation: string;
  submittedAt: string | null;
  updatedAt: string;
  estimatedCompletionDate: string | null;
  trackingNumber: string | null;
  policeJurisdiction: {
    station: string;
    mapVerified: boolean;
    caseId: string | null;
    caseStatus: string | null;
  };
  appointmentSummary: {
    pskCenter: string;
    slotDate: string;
    slotTime: string;
    status: string;
  } | null;
}

export const TrackArnModal: React.FC<TrackArnModalProps> = ({
  isOpen,
  onClose,
  requireDob = true,
}) => {
  const [arn, setArn] = useState("");
  const [dob, setDob] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackResult | null>(null);

  if (!isOpen) return null;

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const qs = new URLSearchParams({ arn: arn.trim() });
      if (dob) qs.set("dob", dob);

      const res = await fetch(`/api/applications/track?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not locate application");
      }
      setResult(json.data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/45 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden border border-neutral-200 flex flex-col">
        <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between bg-neutral-50">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-[#132B47]" />
            <div>
              <h3 className="font-semibold text-xs text-neutral-900">
                Track Passport Status (ARN Lookup)
              </h3>
              <p className="text-[11px] text-neutral-500">
                PII-safe verification status by Reference No &amp; DOB
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-neutral-400 hover:text-neutral-700"
            aria-label="Close tracker"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleTrack} className="p-5 space-y-3 text-xs">
          <div>
            <label className="block font-medium text-neutral-700 mb-1">
              Application Reference No (ARN)
            </label>
            <input
              required
              type="text"
              value={arn}
              onChange={(e) => setArn(e.target.value)}
              placeholder="e.g. APP-2026-12345"
              className="w-full px-3 py-2 border border-neutral-200 rounded-md font-mono uppercase focus:outline-none focus:border-[#132B47]"
            />
          </div>

          {requireDob && (
            <div>
              <label className="block font-medium text-neutral-700 mb-1">Date of Birth</label>
              <input
                required
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full px-3 py-2 border border-neutral-200 rounded-md font-mono focus:outline-none focus:border-[#132B47]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 px-4 rounded-md bg-[#132B47] hover:bg-[#1B3B61] text-white font-medium text-xs disabled:opacity-50"
          >
            {loading ? "Checking status..." : "Check Application Status"}
          </button>

          {error && (
            <div className="p-2.5 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-[11px]">
              {error}
            </div>
          )}

          {result && (
            <div className="mt-2 p-3.5 rounded-md border border-neutral-200 bg-neutral-50 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-mono font-semibold text-neutral-900">{result.id}</div>
                  <div className="text-[11px] text-neutral-500">
                    {result.applicantMasked} &middot; {result.rpoLocation}
                  </div>
                </div>
                <StatusBadge status={result.status} />
              </div>

              <div className="pt-2 border-t border-neutral-200 space-y-1.5 text-[11px] text-neutral-700">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-neutral-500">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#132B47]" /> Police Jurisdiction
                  </span>
                  <span className="font-medium text-right">{result.policeJurisdiction.station}</span>
                </div>
                {result.policeJurisdiction.caseStatus && (
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500">Police Case Status</span>
                    <span className="font-mono font-medium text-teal-800">
                      {result.policeJurisdiction.caseStatus.replace(/_/g, " ")}
                    </span>
                  </div>
                )}
                {result.appointmentSummary && (
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-neutral-500">
                      <Calendar className="w-3.5 h-3.5 text-neutral-400" /> PSK Slot
                    </span>
                    <span className="font-mono">
                      {result.appointmentSummary.slotDate} ({result.appointmentSummary.slotTime})
                    </span>
                  </div>
                )}
                {result.trackingNumber && (
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-neutral-500">
                      <Truck className="w-3.5 h-3.5 text-emerald-600" /> SpeedPost
                    </span>
                    <span className="font-mono font-semibold text-emerald-700">
                      {result.trackingNumber}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
