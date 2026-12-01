"use client";

import React from "react";

export const SpecsViewer: React.FC = () => {
  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-6 text-xs text-slate-700">
      <div className="border-b border-slate-100 pb-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Architecture &amp; System Specifications
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Assignment 04: Passport Application &amp; Tracking with DigiLocker Integration
        </p>
      </div>

      <div className="space-y-3">
        <h3 className="font-semibold text-xs text-slate-900 uppercase tracking-wider">
          Core Modules &amp; Evaluation Mapping
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            {
              title: "1. State Machine (20%)",
              desc: "10-state finite workflow in src/lib/state-machine/transitions.ts with role-based transition guards and error barriers.",
            },
            {
              title: "2. Backend & APIs (20%)",
              desc: "Next.js App Router REST endpoints with Zod validation, demographic cross-matching, and manual document support.",
            },
            {
              title: "3. Privacy & Audit (20%)",
              desc: "HMAC-signed statutory consent artifacts, PII masking (XXXX-XXXX-8921), and sequential SHA-256 hash chaining.",
            },
            {
              title: "4. DigiLocker Adapter (15%)",
              desc: "IDigiLockerAdapter contract via MockDigiLockerAdapter with OAuth consent, signature check, and fault injection.",
            },
            {
              title: "5. Frontend Experience (15%)",
              desc: "Dual-persona Applicant Portal + Operator Desk, ARN slip, XML certificate viewer, and live status stepper.",
            },
            {
              title: "6. Tests & Quality (10%)",
              desc: "Automated Vitest suite covering state machine transitions, adapter contracts, PII masking, and audit integrity.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-1"
            >
              <div className="font-semibold text-slate-900">{item.title}</div>
              <p className="text-[11px] text-slate-500 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* State Transition Table */}
      <div className="space-y-3">
        <h3 className="font-semibold text-xs text-slate-900 uppercase tracking-wider">
          State Transition Rules
        </h3>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 font-medium text-slate-600">
                <th className="py-2 px-3">From State</th>
                <th className="py-2 px-3">To State</th>
                <th className="py-2 px-3">Allowed Roles</th>
                <th className="py-2 px-3">Transition Guard</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="py-2 px-3 font-mono">DRAFT</td>
                <td className="py-2 px-3 font-mono font-medium text-slate-900">DOCUMENTS_PENDING</td>
                <td className="py-2 px-3">Applicant / System</td>
                <td className="py-2 px-3 text-slate-500">Mandatory demographic profile fields present</td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-mono">DOCUMENTS_PENDING</td>
                <td className="py-2 px-3 font-mono font-medium text-slate-900">CONSENT_GRANTED</td>
                <td className="py-2 px-3">Applicant / System</td>
                <td className="py-2 px-3 text-slate-500">Active HMAC-signed consent artifact generated</td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-mono">CONSENT_GRANTED</td>
                <td className="py-2 px-3 font-mono font-medium text-slate-900">DOCUMENTS_FETCHED</td>
                <td className="py-2 px-3">Applicant / System</td>
                <td className="py-2 px-3 text-slate-500">At least Aadhaar verified from DigiLocker</td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-mono">DOCUMENTS_FETCHED</td>
                <td className="py-2 px-3 font-mono font-medium text-slate-900">SUBMITTED</td>
                <td className="py-2 px-3">Applicant</td>
                <td className="py-2 px-3 text-slate-500">Identity &amp; DOB proofs attached</td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-mono">SUBMITTED</td>
                <td className="py-2 px-3 font-mono font-medium text-slate-900">UNDER_OPERATOR_REVIEW</td>
                <td className="py-2 px-3">Operator / System</td>
                <td className="py-2 px-3 text-slate-500">Operator opens application in review desk</td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-mono">UNDER_OPERATOR_REVIEW</td>
                <td className="py-2 px-3 font-mono font-medium text-slate-900">APPROVED / CLARIFICATION / REJECTED</td>
                <td className="py-2 px-3">Operator</td>
                <td className="py-2 px-3 text-slate-500">Minimum 5-character audit remark required</td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-mono">APPROVED</td>
                <td className="py-2 px-3 font-mono font-medium text-slate-900">POLICE &rarr; PRINTED &rarr; DISPATCHED (SIM)</td>
                <td className="py-2 px-3">Operator / System</td>
                <td className="py-2 px-3 text-slate-500">Simulated downstream fulfillment stages</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1">
        <div className="font-semibold text-slate-800">Assignment Boundary Directives</div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          This application operates strictly as an assistance workflow prototype. All third-party integrations are mediated through adapter interfaces and simulated mock endpoints without scraping or storing real citizen credentials.
        </p>
      </div>
    </div>
  );
};
