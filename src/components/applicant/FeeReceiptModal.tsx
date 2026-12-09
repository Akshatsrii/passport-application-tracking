"use client";

import React from "react";
import { PassportApplication } from "@/types";
import { X, Printer, CheckCircle2 } from "lucide-react";

interface FeeReceiptModalProps {
  application: PassportApplication;
  isOpen: boolean;
  onClose: () => void;
}

export const FeeReceiptModal: React.FC<FeeReceiptModalProps> = ({
  application,
  isOpen,
  onClose,
}) => {
  const payment = application.feePayment;
  if (!isOpen || !payment) return null;

  const isLive = payment.status === "PAID_LIVE_PHONEPE";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/45 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden border border-neutral-200 flex flex-col">
        <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between bg-neutral-50">
          <h3 className="font-semibold text-xs text-neutral-900">
            Passport Fee Payment Receipt
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded text-neutral-400 hover:text-neutral-700"
            aria-label="Close fee receipt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
            <div className="flex items-center gap-2 text-emerald-700 font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>{isLive ? "Paid via PhonePe PG" : "Payment Confirmed (Sandbox)"}</span>
            </div>
            <span className="font-mono font-bold text-base text-neutral-900 tabular-nums">
              ₹{payment.totalAmountInr}
            </span>
          </div>

          <dl className="space-y-2 text-[11px]">
            <div className="flex justify-between">
              <dt className="text-neutral-500">Application ID (ARN)</dt>
              <dd className="font-mono font-medium text-neutral-900">{application.id}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-500">Applicant</dt>
              <dd className="font-medium text-neutral-900">{application.profile.fullName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-500">Payment Method</dt>
              <dd className="font-mono text-neutral-800">{payment.method.replace(/_/g, " ")}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-500">Transaction Ref</dt>
              <dd className="font-mono font-semibold text-neutral-900">{payment.transactionRef}</dd>
            </div>
            {payment.merchantTransactionId && (
              <div className="flex justify-between">
                <dt className="text-neutral-500">Merchant Txn ID</dt>
                <dd className="font-mono text-neutral-700">{payment.merchantTransactionId}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-neutral-500">Paid Timestamp</dt>
              <dd className="font-mono text-neutral-700 tabular-nums">
                {payment.paidAt ? new Date(payment.paidAt).toLocaleString() : "—"}
              </dd>
            </div>
          </dl>

          <div className="bg-neutral-50 border border-neutral-200 rounded-md p-3 space-y-1.5 text-[11px] tabular-nums">
            <div className="flex justify-between text-neutral-600">
              <span>Standard Booklet ({application.bookletType.replace("_", " ")})</span>
              <span className="font-mono">₹{payment.baseFeeInr}</span>
            </div>
            <div className="flex justify-between text-neutral-600">
              <span>Tatkaal Priority Surcharge</span>
              <span className="font-mono">₹{payment.tatkaalSurchargeInr}</span>
            </div>
            <div className="flex justify-between font-semibold text-neutral-900 pt-1.5 border-t border-neutral-200">
              <span>Total Amount Paid</span>
              <span className="font-mono">₹{payment.totalAmountInr} INR</span>
            </div>
          </div>

          <div className="text-[10px] font-mono text-neutral-500 break-all bg-neutral-50 px-2.5 py-2 rounded border border-neutral-200">
            SHA-256 Receipt Checksum: {payment.receiptChecksum}
          </div>
        </div>

        <div className="px-5 py-3 bg-neutral-50 border-t border-neutral-200 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-1.5 bg-[#132B47] hover:bg-[#1B3B61] text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Receipt
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 border border-neutral-200 text-xs font-medium text-neutral-600 hover:bg-neutral-100 rounded-md"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
