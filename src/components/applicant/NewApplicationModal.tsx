"use client";

import React, { useState } from "react";
import { X, PlusCircle, Sparkles, ShieldCheck } from "lucide-react";
import { PassportApplication, PassportServiceType } from "@/types";
import { useToast } from "@/components/ui/Toast";

interface NewApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (app: PassportApplication) => void;
}

export const NewApplicationModal: React.FC<NewApplicationModalProps> = ({
  isOpen,
  onClose,
  onCreated,
}) => {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const [serviceType, setServiceType] = useState<PassportServiceType>("FRESH_NORMAL");
  const [bookletType, setBookletType] = useState<"36_PAGES" | "60_PAGES">("36_PAGES");
  const [rpoLocation, setRpoLocation] = useState("RPO Bengaluru (Koramangala)");

  const [fullName, setFullName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState<"MALE" | "FEMALE" | "OTHER">("MALE");
  const [placeOfBirth, setPlaceOfBirth] = useState("");
  const [maritalStatus, setMaritalStatus] = useState<"SINGLE" | "MARRIED" | "DIVORCED" | "WIDOWED">("SINGLE");
  const [employmentType, setEmploymentType] = useState<"PRIVATE" | "GOVERNMENT" | "SELF_EMPLOYED" | "STUDENT" | "HOMEMAKER" | "OTHER">("PRIVATE");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [aadhaarLast4, setAadhaarLast4] = useState("");

  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [policeStation, setPoliceStation] = useState("");

  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyRelation, setEmergencyRelation] = useState("Father");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [startInDraft, setStartInDraft] = useState(false);

  if (!isOpen) return null;

  const fillSampleData = () => {
    setServiceType("FRESH_NORMAL");
    setBookletType("36_PAGES");
    setRpoLocation("RPO Delhi (R.K. Puram)");
    setFullName("Rahul Sharma");
    setDateOfBirth("1995-08-15");
    setGender("MALE");
    setPlaceOfBirth("New Delhi");
    setMaritalStatus("SINGLE");
    setEmploymentType("PRIVATE");
    setEmail("rahul.new@example.com");
    setPhone("+91 98765 00112");
    setAadhaarLast4("8921");
    setStreet("42 Kasturba Gandhi Marg");
    setCity("New Delhi");
    setState("Delhi");
    setPincode("110001");
    setPoliceStation("Connaught Place PS");
    setEmergencyName("Mahesh Sharma");
    setEmergencyRelation("Father");
    setEmergencyPhone("+91 98110 12345");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const cleanLast4 = aadhaarLast4.replace(/\D/g, "").slice(-4).padStart(4, "0");
      const maskedAadhaar = `XXXX-XXXX-${cleanLast4}`;

      const res = await fetch("/api/applications", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-actor-role": "APPLICANT",
          "idempotency-key": `create-app-${fullName.trim().toLowerCase()}-${Date.now()}`,
        },
        body: JSON.stringify({
          applicantId: `usr_${Date.now().toString().slice(-6)}`,
          serviceType,
          bookletType,
          rpoLocation,
          submitToDocumentsPending: !startInDraft,
          profile: {
            fullName,
            dateOfBirth,
            gender,
            placeOfBirth,
            maritalStatus,
            employmentType,
            email,
            phone,
            aadhaarNumberMasked: maskedAadhaar,
            permanentAddress: {
              street,
              city,
              state,
              pincode,
              policeStation,
            },
            emergencyContact: {
              name: emergencyName,
              relationship: emergencyRelation,
              phone: emergencyPhone,
            },
          },
        }),
      });

      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || "Failed to create application");
      }

      showToast({
        type: "success",
        title: `Application ${data.data.id} created`,
        description: startInDraft
          ? "Saved as Draft. Review details before proceeding to DigiLocker."
          : "Demographics saved. Ready for DigiLocker document verification.",
      });
      onCreated(data.data);
      onClose();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Could not create application",
        description: err.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const cleanDigits = aadhaarLast4.replace(/\D/g, "");
  const previewMask = cleanDigits.length >= 4 ? `XXXX-XXXX-${cleanDigits.slice(-4)}` : "XXXX-XXXX-____";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div>
            <h3 className="font-semibold text-sm text-slate-900">Start New Passport Application</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter applicant demographics. Aadhaar digits are masked automatically before storage.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fillSampleData}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 inline-flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              Auto-fill Sample
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 text-xs">
          {/* Service Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Service Type</label>
              <select
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value as PassportServiceType)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
              >
                <option value="FRESH_NORMAL">Fresh — Normal</option>
                <option value="FRESH_TATKAAL">Fresh — Tatkaal</option>
                <option value="REISSUE_NORMAL">Re-issue — Normal</option>
                <option value="REISSUE_TATKAAL">Re-issue — Tatkaal</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Booklet Pages</label>
              <select
                value={bookletType}
                onChange={(e) => setBookletType(e.target.value as "36_PAGES" | "60_PAGES")}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
              >
                <option value="36_PAGES">36 Pages (Standard)</option>
                <option value="60_PAGES">60 Pages (Jumbo)</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Passport Office (RPO)</label>
              <select
                value={rpoLocation}
                onChange={(e) => setRpoLocation(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
              >
                <option value="RPO Delhi (R.K. Puram)">RPO Delhi (R.K. Puram)</option>
                <option value="RPO Mumbai (Worli)">RPO Mumbai (Worli)</option>
                <option value="RPO Bengaluru (Koramangala)">RPO Bengaluru (Koramangala)</option>
                <option value="RPO Ahmedabad (Gujarat)">RPO Ahmedabad (Gujarat)</option>
                <option value="RPO Hyderabad (Secunderabad)">RPO Hyderabad (Secunderabad)</option>
              </select>
            </div>
          </div>

          {/* Personal Info */}
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Applicant Demographics
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Full Name (as per records)</label>
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aarav Verma"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Date of Birth</label>
                <input
                  required
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Place of Birth</label>
                <input
                  required
                  type="text"
                  value={placeOfBirth}
                  onChange={(e) => setPlaceOfBirth(e.target.value)}
                  placeholder="City"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Marital Status</label>
                <select
                  value={maritalStatus}
                  onChange={(e) => setMaritalStatus(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="SINGLE">Single</option>
                  <option value="MARRIED">Married</option>
                  <option value="DIVORCED">Divorced</option>
                  <option value="WIDOWED">Widowed</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Employment</label>
                <select
                  value={employmentType}
                  onChange={(e) => setEmploymentType(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="PRIVATE">Private</option>
                  <option value="GOVERNMENT">Government</option>
                  <option value="SELF_EMPLOYED">Self-Employed</option>
                  <option value="STUDENT">Student</option>
                  <option value="HOMEMAKER">Homemaker</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Email Address</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="citizen@example.com"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Mobile Number</label>
                <input
                  required
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1 flex items-center justify-between">
                  <span>Aadhaar (Last 4 or Full)</span>
                  <span className="font-mono text-[10px] text-emerald-700">{previewMask}</span>
                </label>
                <input
                  required
                  type="text"
                  maxLength={14}
                  value={aadhaarLast4}
                  onChange={(e) => setAadhaarLast4(e.target.value)}
                  placeholder="Last 4 digits (e.g. 8921)"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </div>
            </div>
          </div>

          {/* Address & Jurisdiction */}
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Permanent Address & Police Jurisdiction
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Street / House / Locality</label>
                <input
                  required
                  type="text"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="House no, street, area"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">City</label>
                <input
                  required
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="New Delhi"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">State</label>
                <input
                  required
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="Delhi"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">6-Digit Pincode</label>
                <input
                  required
                  type="text"
                  maxLength={6}
                  pattern="\d{6}"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="110001"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Police Station</label>
                <input
                  required
                  type="text"
                  value={policeStation}
                  onChange={(e) => setPoliceStation(e.target.value)}
                  placeholder="Local Police Station"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* Emergency Contact */}
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Emergency Contact
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Contact Name</label>
                <input
                  required
                  type="text"
                  value={emergencyName}
                  onChange={(e) => setEmergencyName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Relationship</label>
                <input
                  required
                  type="text"
                  value={emergencyRelation}
                  onChange={(e) => setEmergencyRelation(e.target.value)}
                  placeholder="Father / Mother / Spouse"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Contact Phone</label>
                <input
                  required
                  type="text"
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                  placeholder="+91 98110 12345"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={startInDraft}
              onChange={(e) => setStartInDraft(e.target.checked)}
              className="rounded text-slate-900"
            />
            <span>Save as Draft first (keep in DRAFT state before proceeding to Document Checklist)</span>
          </label>

          {/* Footer */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>PII masked automatically</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                {submitting ? "Creating..." : "Create Application"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
