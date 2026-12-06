"use client";

import React, { useState, useEffect } from "react";
import { X, CreditCard, Calendar, Check, Shield, MapPin, Clock } from "lucide-react";
import { PassportApplication, PaymentMethod } from "@/types";
import { calculatePassportFee, PskCenterSlotOption } from "@/lib/domain/fee-calculator";
import { useToast } from "@/components/ui/Toast";

interface PaymentAppointmentModalProps {
  mode: "payment" | "appointment" | null;
  application: PassportApplication;
  onClose: () => void;
  onCompleted: () => void;
}

export const PaymentAppointmentModal: React.FC<PaymentAppointmentModalProps> = ({
  mode,
  application,
  onClose,
  onCompleted,
}) => {
  const { showToast } = useToast();
  const [method, setMethod] = useState<PaymentMethod>("UPI_SIMULATED");
  const [processing, setProcessing] = useState(false);

  const [centers, setCenters] = useState<PskCenterSlotOption[]>([]);
  const [selectedCenter, setSelectedCenter] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");

  useEffect(() => {
    if (mode !== "appointment") return;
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

  const handlePay = async () => {
    setProcessing(true);
    try {
      const res = await fetch(`/api/applications/${application.id}/payment`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-actor-role": "APPLICANT",
          "idempotency-key": `pay-${application.id}-${method}-${Date.now()}`,
        },
        body: JSON.stringify({ method }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);

      showToast({
        type: "success",
        title: `Payment Receipt ₹${json.data.payment.totalAmountInr}`,
        description: `Simulated transaction ${json.data.payment.transactionRef} confirmed.`,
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/45 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden border border-neutral-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between bg-neutral-50">
          <div className="flex items-center gap-2">
            {mode === "payment" ? (
              <CreditCard className="w-4 h-4 text-neutral-700" />
            ) : (
              <Calendar className="w-4 h-4 text-neutral-700" />
            )}
            <div>
              <h3 className="font-semibold text-sm text-neutral-900">
                {mode === "payment"
                  ? "Simulated Fee Checkout"
                  : "PSK Biometric Appointment"}
              </h3>
              <p className="text-[11px] text-neutral-500 font-mono">
                {application.id} &middot; Sandbox
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-neutral-400 hover:text-neutral-700 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode === "payment" ? (
          <div className="p-5 space-y-4 text-xs">
            <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4 space-y-2 tabular-nums">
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
                <span>Total Payable (Simulated)</span>
                <span className="font-mono">₹{fee.totalAmountInr}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block font-medium text-neutral-700">
                Payment Method:
              </label>
              <div className="space-y-1.5">
                {[
                  { id: "UPI_SIMULATED", label: "UPI / BHIM (Sandbox)" },
                  { id: "NETBANKING_SIMULATED", label: "Partner NetBanking (Simulated)" },
                  { id: "CARD_SIMULATED", label: "RuPay / Visa Debit (Simulated)" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMethod(opt.id as PaymentMethod)}
                    className={`w-full p-2.5 rounded-md border text-left flex items-center justify-between transition-colors ${
                      method === opt.id
                        ? "border-[#132B47] bg-neutral-50 font-medium text-neutral-900"
                        : "border-neutral-200 text-neutral-600 hover:bg-neutral-50"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {method === opt.id && <Check className="w-3.5 h-3.5 text-[#132B47]" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-neutral-500 bg-neutral-50 p-2.5 rounded-md border border-neutral-200">
              <Shield className="w-4 h-4 text-neutral-500 shrink-0" />
              <span>Zero real financial credentials or card numbers are collected.</span>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-100 rounded-md"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePay}
                disabled={processing}
                className="px-4 py-2 bg-[#132B47] hover:bg-[#1B3B61] text-white text-xs font-medium rounded-md disabled:opacity-50 tabular-nums"
              >
                {processing ? "Processing..." : `Simulate Payment ₹${fee.totalAmountInr}`}
              </button>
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

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-100 rounded-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={processing || !selectedCenter}
                className="px-4 py-2 bg-[#132B47] hover:bg-[#1B3B61] text-white text-xs font-medium rounded-md disabled:opacity-50"
              >
                {processing ? "Booking..." : "Confirm Slot (Simulated)"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
