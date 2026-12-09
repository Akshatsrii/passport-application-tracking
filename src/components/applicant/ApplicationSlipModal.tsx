"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { PassportApplication } from "@/types";
import { X, Printer, Check, ShieldCheck } from "lucide-react";

interface ApplicationSlipModalProps {
  application: PassportApplication;
  isOpen: boolean;
  onClose: () => void;
}

export const ApplicationSlipModal: React.FC<ApplicationSlipModalProps> = ({
  application,
  isOpen,
  onClose,
}) => {
  const [qrUrl, setQrUrl] = useState<string>("");

  useEffect(() => {
    if (!isOpen) return;
    const payload = [
      `ARN:${application.id}`,
      `NAME:${application.profile.fullName}`,
      `RPO:${application.rpoLocation}`,
      `PS:${application.profile.permanentAddress.policeStation}`,
      `STATUS:${application.status}`,
    ].join("|");

    QRCode.toDataURL(payload, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 112,
      color: { dark: "#132B47", light: "#FFFFFF" },
    })
      .then(setQrUrl)
      .catch(() => setQrUrl(""));
  }, [isOpen, application]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/45 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full overflow-hidden border border-neutral-200 flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between bg-neutral-50">
          <h3 className="font-semibold text-xs text-neutral-900">
            Application Reference Slip (ARN Receipt)
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded text-neutral-400 hover:text-neutral-700 transition-colors"
            aria-label="Close slip"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Slip Content */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs" id="printable-arn-receipt">
          <div className="border-b-2 border-[#132B47] pb-3 flex items-start justify-between gap-3">
            <div>
              <div className="font-bold text-sm tracking-tight text-neutral-900">
                PASSPORT APPLICATION ASSISTANCE RECEIPT
              </div>
              <div className="text-[11px] text-neutral-500 mt-0.5">
                Regional Passport Office: {application.rpoLocation}
              </div>
              {application.geoVerification?.verified && (
                <div className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 mt-1">
                  <ShieldCheck className="w-3 h-3" />
                  Map-Verified Police Jurisdiction ({application.geoVerification.distanceKm} km)
                </div>
              )}
            </div>

            {qrUrl && (
              <div className="border border-neutral-200 rounded p-1 bg-white shrink-0 text-center">
                <img src={qrUrl} alt={`Verification QR for ${application.id}`} className="w-16 h-16" />
                <span className="text-[8px] font-mono text-neutral-500 block">ARN VERIFY</span>
              </div>
            )}
          </div>

          {/* Reference Numbers */}
          <div className="grid grid-cols-2 gap-3 p-3 bg-neutral-50 rounded-md border border-neutral-200">
            <div>
              <span className="text-[10px] text-neutral-500 block uppercase font-semibold tracking-wider">
                Application Reference No (ARN)
              </span>
              <span className="font-mono font-bold text-sm text-neutral-900 tabular-nums">
                {application.id}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-neutral-500 block uppercase font-semibold tracking-wider">
                Submission Date
              </span>
              <span className="font-medium text-neutral-900 tabular-nums">
                {application.submittedAt
                  ? new Date(application.submittedAt).toLocaleDateString()
                  : new Date(application.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>

          {/* Applicant Summary */}
          <dl className="grid grid-cols-2 gap-2.5 text-[11px] py-1 border-b border-neutral-200 pb-3">
            <div>
              <dt className="text-neutral-500">Applicant Name</dt>
              <dd className="font-semibold text-neutral-900">{application.profile.fullName}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Date of Birth</dt>
              <dd className="font-medium text-neutral-900 font-mono tabular-nums">
                {application.profile.dateOfBirth}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500">Service Category</dt>
              <dd className="font-medium text-neutral-900">{application.serviceType.replace(/_/g, " ")}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Booklet Type</dt>
              <dd className="font-medium text-neutral-900">{application.bookletType.replace("_", " ")}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-neutral-500">Registered Address &amp; Police Station</dt>
              <dd className="text-neutral-800 leading-snug">
                {application.profile.permanentAddress.street}, {application.profile.permanentAddress.city},{" "}
                {application.profile.permanentAddress.state} - {application.profile.permanentAddress.pincode}
              </dd>
              <dd className="text-neutral-600 font-medium mt-0.5">
                Jurisdiction PS: {application.profile.permanentAddress.policeStation}
              </dd>
            </div>
            {application.feePayment && (
              <div>
                <dt className="text-neutral-500">
                  Fee Payment ({application.feePayment.status === "PAID_LIVE_PHONEPE" ? "PhonePe" : "Sandbox"})
                </dt>
                <dd className="font-semibold text-emerald-700 font-mono tabular-nums">
                  ₹{application.feePayment.totalAmountInr} &middot; {application.feePayment.transactionRef}
                </dd>
              </div>
            )}
            {application.appointment && (
              <div>
                <dt className="text-neutral-500">PSK Appointment Slot</dt>
                <dd className="font-semibold text-neutral-900 tabular-nums">
                  {application.appointment.tokenNumber} &middot; {application.appointment.slotDate} ({application.appointment.slotTime})
                </dd>
              </div>
            )}
          </dl>

          {/* Verified Documents Attached */}
          <div className="space-y-1.5">
            <span className="font-semibold text-neutral-800 text-[11px]">
              Attached DigiLocker Verified Documents:
            </span>
            <div className="space-y-1">
              {application.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-2 rounded bg-neutral-50 border border-neutral-200 text-[11px]"
                >
                  <span className="font-medium text-neutral-800">{doc.title}</span>
                  <span className="text-emerald-700 font-semibold flex items-center gap-1 shrink-0">
                    <Check className="w-3 h-3" /> Validated
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-[10px] text-neutral-400 text-center pt-1">
            Electronic lodgment confirmation receipt. Retain your ARN for verification tracking.
          </p>
        </div>

        {/* Modal Footer */}
        <div className="p-3 bg-neutral-50 border-t border-neutral-200 flex items-center justify-end gap-2">
          <button
            onClick={() => window.print()}
            className="px-3.5 py-1.5 bg-[#132B47] text-white text-xs font-medium rounded-md hover:bg-[#1B3B61] transition-colors flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Receipt
          </button>
          <button
            onClick={onClose}
            className="px-3 py-1.5 border border-neutral-200 text-xs font-medium text-neutral-600 hover:bg-neutral-100 rounded-md transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
