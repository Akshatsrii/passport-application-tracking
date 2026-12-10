"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  CreditCard,
  Calendar,
  Check,
  Shield,
  MapPin,
  Clock,
  QrCode,
  ExternalLink,
  RefreshCw,
  Loader2,
  Smartphone,
} from "lucide-react";
import { PassportApplication, PaymentMethod } from "@/types";
import { calculatePassportFee, PskCenterSlotOption } from "@/lib/domain/fee-calculator";
import { useToast } from "@/components/ui/Toast";

interface PaymentAppointmentModalProps {
  mode: "payment" | "appointment" | null;
  application: PassportApplication;
  onClose: () => void;
  onCompleted: () => void;
}

interface InitiatedQrSession {
  mode: "LIVE_PHONEPE" | "SANDBOX";
  merchantTransactionId: string;
  amountInr: number;
  upiIntentUri: string;
  qrDataUrl: string;
  redirectUrl?: string;
  gatewayMessage: string;
}

export const PaymentAppointmentModal: React.FC<PaymentAppointmentModalProps> = ({
  mode,
  application,
  onClose,
  onCompleted,
}) => {
  const { showToast } = useToast();
  const [method, setMethod] = useState<PaymentMethod>("UPI_QR_DIRECT");
  const [processing, setProcessing] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);

  const [phonepeConfigured, setPhonepeConfigured] = useState(false);
  const [phonepeEnv, setPhonepeEnv] = useState<"SANDBOX" | "PRODUCTION">("SANDBOX");
  const [upiVpa, setUpiVpa] = useState("passportassist@ybl");
  const [qrSession, setQrSession] = useState<InitiatedQrSession | null>(null);

  const [centers, setCenters] = useState<PskCenterSlotOption[]>([]);
  const [selectedCenter, setSelectedCenter] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");

  const initiateQrOrPhonePe = useCallback(
    async (instrumentType: "UPI_QR" | "PAY_PAGE") => {
      setProcessing(true);
      try {
        const res = await fetch("/api/payments/phonepe/initiate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            applicationId: application.id,
            instrumentType,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Failed to initialize payment session");
        }
        setQrSession(json.data);

        if (instrumentType === "PAY_PAGE" && json.data.redirectUrl) {
          window.location.href = json.data.redirectUrl;
        }
      } catch (err: any) {
        showToast({
          type: "error",
          title: "Payment Gateway Error",
          description: err.message,
        });
      } finally {
        setProcessing(false);
      }
    },
    [application.id, showToast]
  );

  useEffect(() => {
    if (!mode) return;
    setQrSession(null);

    if (mode === "payment") {
      fetch("/api/integrations/status")
        .then((r) => r.json())
        .then((json) => {
          if (json.success && json.data?.phonepe) {
            setPhonepeConfigured(Boolean(json.data.phonepe.configured));
            setPhonepeEnv(json.data.phonepe.environment || "SANDBOX");
            setUpiVpa(json.data.phonepe.upiVpa || "passportassist@ybl");
          }
        })
        .catch(() => {});

      initiateQrOrPhonePe("UPI_QR");
      return;
    }

    fetch(`/api/applications/${application.id}/appointment`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data.availableCenters?.length > 0) {
          const list: PskCenterSlotOption[] = json.data.availableCenters;
          setCenters(list);
          setSelectedCenter(application.appointment?.pskCenter || list[0].centerName);
          setSelectedDate(application.appointment?.slotDate || list[0].availableDates[0]);
          setSelectedTime(application.appointment?.slotTime || list[0].timeSlots[1]);
        }
      })
      .catch(() => {});
  }, [mode, application.id]);

  if (!mode) return null;

  const fee = calculatePassportFee(application.serviceType, application.bookletType);
  const activeCenterObj = centers.find((c) => c.centerName === selectedCenter) || centers[0];

  const handleCheckPhonePeStatus = async () => {
    if (!qrSession) return;
    setCheckingStatus(true);
    try {
      const res = await fetch(
        `/api/payments/phonepe/status?merchantTransactionId=${encodeURIComponent(
          qrSession.merchantTransactionId
        )}&applicationId=${encodeURIComponent(application.id)}`
      );
      const json = await res.json();
      if (!json.success) throw new Error(json.error);

      if (json.data.paid) {
        showToast({
          type: "success",
          title: "PhonePe Payment Verified",
          description: `Ref ${json.data.providerTransactionId || qrSession.merchantTransactionId} confirmed.`,
        });
        onCompleted();
        onClose();
      } else {
        showToast({
          type: "info",
          title: `Payment Status: ${json.data.state}`,
          description: json.data.message,
        });
      }
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Status Check Failed",
        description: err.message,
      });
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleConfirmSandboxOrFallbackPay = async () => {
    setProcessing(true);
    try {
      const res = await fetch(`/api/applications/${application.id}/payment`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-actor-role": "APPLICANT",
          "idempotency-key": `pay-${application.id}-${method}-${Date.now()}`,
        },
        body: JSON.stringify({
          method,
          merchantTransactionId: qrSession?.merchantTransactionId,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);

      showToast({
        type: "success",
        title: `Fee Receipt ₹${json.data.payment.totalAmountInr}`,
        description: `Transaction ${json.data.payment.transactionRef} confirmed.`,
      });
      onCompleted();
      onClose();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Payment Failed",
        description: err.message,
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleBookSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    try {
      const res = await fetch(`/api/applications/${application.id}/appointment`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-actor-role": "APPLICANT",
          "idempotency-key": `apt-${application.id}-${selectedDate}-${Date.now()}`,
        },
        body: JSON.stringify({
          pskCenter: selectedCenter,
          slotDate: selectedDate,
          slotTime: selectedTime,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);

      showToast({
        type: "success",
        title: `PSK Token ${json.data.appointment.tokenNumber} Confirmed`,
        description: `${selectedCenter} on ${selectedDate} (${selectedTime}).`,
      });
      onCompleted();
      onClose();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Slot Booking Failed",
        description: err.message,
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleCancelSlot = async () => {
    setProcessing(true);
    try {
      const res = await fetch(`/api/applications/${application.id}/appointment`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error);

      showToast({
        type: "info",
        title: "PSK Slot Cancelled",
        description: "Your appointment slot has been released.",
      });
      onCompleted();
      onClose();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Cancellation Failed",
        description: err.message,
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/45 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full overflow-hidden border border-neutral-200 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between bg-neutral-50">
          <div className="flex items-center gap-2">
            {mode === "payment" ? (
              <CreditCard className="w-4 h-4 text-[#132B47]" />
            ) : (
              <Calendar className="w-4 h-4 text-[#132B47]" />
            )}
            <div>
              <h3 className="font-semibold text-sm text-neutral-900">
                {mode === "payment"
                  ? "Fee Payment — UPI QR & PhonePe PG"
                  : "PSK Biometric Appointment"}
              </h3>
              <p className="text-[11px] text-neutral-500 font-mono">
                {application.id} &middot;{" "}
                {mode === "payment"
                  ? phonepeConfigured
                    ? `PhonePe Live (${phonepeEnv})`
                    : "UPI QR Generator + PhonePe Ready"
                  : "Simulated Slot"}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-neutral-400 hover:text-neutral-700 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode === "payment" ? (
          <div className="p-5 overflow-y-auto space-y-4 text-xs">
            {/* Fee Schedule Summary */}
            <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-3.5 space-y-1.5 tabular-nums">
              <div className="flex justify-between text-neutral-600">
                <span>
                  Base Fee ({application.bookletType.replace("_", " ")} Booklet)
                </span>
                <span className="font-mono font-medium text-neutral-900">₹{fee.baseFeeInr}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>Tatkaal Surcharge</span>
                <span className="font-mono font-medium text-neutral-900">
                  ₹{fee.tatkaalSurchargeInr}
                </span>
              </div>
              <div className="pt-2 border-t border-neutral-200 flex justify-between font-semibold text-sm text-neutral-900">
                <span>Total Payable</span>
                <span className="font-mono">₹{fee.totalAmountInr}</span>
              </div>
            </div>

            {/* Method Selector */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "UPI_QR_DIRECT", label: "Scan UPI QR Code", icon: QrCode },
                { id: "PHONEPE_GATEWAY", label: "PhonePe Checkout", icon: Smartphone },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = method === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setMethod(opt.id as PaymentMethod);
                      if (opt.id === "UPI_QR_DIRECT" && !qrSession) {
                        initiateQrOrPhonePe("UPI_QR");
                      }
                    }}
                    className={`p-2.5 rounded-md border text-left flex items-center justify-between transition-colors ${
                      active
                        ? "border-[#132B47] bg-neutral-50 font-semibold text-neutral-900 ring-1 ring-[#132B47]"
                        : "border-neutral-200 text-neutral-600 hover:bg-neutral-50"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5 text-[#132B47]" />
                      {opt.label}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 text-[#132B47]" />}
                  </button>
                );
              })}
            </div>

            {/* Scannable Dynamic UPI QR Display */}
            {method === "UPI_QR_DIRECT" && (
              <div className="border border-neutral-200 rounded-lg p-4 bg-white flex flex-col items-center text-center space-y-3">
                {processing && !qrSession ? (
                  <div className="py-10 flex flex-col items-center gap-2 text-neutral-500">
                    <Loader2 className="w-6 h-6 animate-spin text-[#132B47]" />
                    <span>Generating dynamic UPI QR...</span>
                  </div>
                ) : qrSession ? (
                  <>
                    <div className="p-2 bg-white border border-neutral-200 rounded-lg">
                      <img
                        src={qrSession.qrDataUrl}
                        alt={`UPI QR Code for ₹${qrSession.amountInr}`}
                        className="w-44 h-44 object-contain"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <div className="font-semibold text-neutral-900">
                        Scan with PhonePe, GPay, Paytm, or BHIM
                      </div>
                      <div className="text-[11px] font-mono text-neutral-500">
                        VPA: {upiVpa} &middot; Ref: {qrSession.merchantTransactionId}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap justify-center">
                      <a
                        href={qrSession.upiIntentUri}
                        className="px-3 py-1.5 rounded-md border border-[#132B47] text-[#132B47] hover:bg-neutral-50 text-[11px] font-medium inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Open UPI App (₹{qrSession.amountInr})
                      </a>
                      <button
                        type="button"
                        onClick={handleCheckPhonePeStatus}
                        disabled={checkingStatus}
                        className="px-3 py-1.5 rounded-md border border-neutral-200 hover:bg-neutral-50 text-neutral-700 text-[11px] font-medium inline-flex items-center gap-1"
                      >
                        <RefreshCw className={`w-3 h-3 ${checkingStatus ? "animate-spin" : ""}`} />
                        Check Gateway Status
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            )}

            {/* PhonePe Standard Checkout Card */}
            {method === "PHONEPE_GATEWAY" && (
              <div className="border border-neutral-200 rounded-lg p-4 bg-white space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-neutral-900">
                      PhonePe Payment Gateway v1 ({phonepeEnv})
                    </div>
                    <p className="text-[11px] text-neutral-500 mt-0.5">
                      Supports PhonePe Wallet, UPI Intent, Cards &amp; NetBanking via SHA-256 X-VERIFY.
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium border ${
                      phonepeConfigured
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}
                  >
                    {phonepeConfigured ? "LIVE KEYS" : "SANDBOX"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => initiateQrOrPhonePe("PAY_PAGE")}
                  disabled={processing}
                  className="w-full py-2.5 px-4 rounded-md bg-[#5F259F] hover:bg-[#4E1E84] text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  {processing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ExternalLink className="w-3.5 h-3.5" />
                  )}
                  {phonepeConfigured
                    ? `Proceed to PhonePe Checkout (₹${fee.totalAmountInr})`
                    : `Initialize PhonePe Session (₹${fee.totalAmountInr})`}
                </button>
              </div>
            )}

            {/* Config Hint */}
            <div className="flex items-start gap-2 text-[11px] text-neutral-500 bg-neutral-50 p-2.5 rounded-md border border-neutral-200">
              <Shield className="w-4 h-4 text-neutral-500 shrink-0 mt-0.5" />
              <span>
                {phonepeConfigured
                  ? "Live PhonePe keys active. Returning from PhonePe automatically verifies checksum and issues receipt."
                  : "Add PHONEPE_MERCHANT_ID and PHONEPE_SALT_KEY in .env.local to go live. Until then, confirm below after scanning QR to test."}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-100 rounded-md"
              >
                Cancel
              </button>
              {!phonepeConfigured && (
                <button
                  type="button"
                  onClick={handleConfirmSandboxOrFallbackPay}
                  disabled={processing}
                  className="px-4 py-2 bg-[#132B47] hover:bg-[#1B3B61] text-white text-xs font-medium rounded-md disabled:opacity-50 tabular-nums"
                >
                  {processing ? "Recording..." : `Confirm Sandbox Payment ₹${fee.totalAmountInr}`}
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleBookSlot} className="p-5 space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="block font-medium text-neutral-700 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-neutral-500" />
                Passport Seva Kendra (PSK) Center
              </label>
              <select
                required
                value={selectedCenter}
                onChange={(e) => setSelectedCenter(e.target.value)}
                className="w-full px-3 py-2 border border-neutral-200 rounded-md bg-white"
              >
                {centers.map((c) => (
                  <option key={c.centerName} value={c.centerName}>
                    {c.centerName}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-neutral-700 mb-1">Slot Date</label>
                <select
                  required
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3 py-2 border border-neutral-200 rounded-md bg-white font-mono"
                >
                  {(activeCenterObj?.availableDates || []).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-neutral-700 mb-1 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-neutral-500" />
                  Time Window
                </label>
                <select
                  required
                  value={selectedTime}
                  onChange={(e) => setSelectedTime(e.target.value)}
                  className="w-full px-3 py-2 border border-neutral-200 rounded-md bg-white"
                >
                  {(activeCenterObj?.timeSlots || []).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-neutral-100">
              <div>
                {application.appointment && application.appointment.status !== "CANCELLED" && (
                  <button
                    type="button"
                    onClick={handleCancelSlot}
                    disabled={processing}
                    className="px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-md"
                  >
                    Release Slot
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-100 rounded-md"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={processing || !selectedCenter}
                  className="px-4 py-2 bg-[#132B47] hover:bg-[#1B3B61] text-white text-xs font-medium rounded-md disabled:opacity-50"
                >
                  {processing ? "Booking..." : "Confirm Slot (Simulated)"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
